// Vercel Serverless Function — Project Clarity ClickUp proxy
// ────────────────────────────────────────────────────────────────
// Catch-all route at /api/[...path] so the dashboard's existing
// "/tree", "/fields", "/tasks", "/health" calls all land here.
// Set the dashboard's Worker URL to:  https://<your-project>.vercel.app/api
//
// Set ONE env var in Vercel project settings: CLICKUP_TOKEN

const CU = 'https://api.clickup.com/api/v2';

export default async function handler(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const slug = Array.isArray(req.query.path) ? req.query.path[0] : (req.query.path || '');
  const token = process.env.CLICKUP_TOKEN;
  if (!token && slug !== 'health') return res.status(500).json({ error: 'CLICKUP_TOKEN env var not set' });

  try {
    if (slug === 'health') return res.json({ ok: true, hasToken: !!token });
    if (slug === 'tree')   return res.json(await getTree(token));
    if (slug === 'fields') return res.json(await getFields(token, req.query.list_id));
    if (slug === 'tasks')  return res.json(await getTasks(token, req.query));
    return res.status(404).json({ error: 'Not found', path: slug });
  } catch (e) {
    return res.status(500).json({ error: e.message || String(e) });
  }
}

async function cu(path, token) {
  const r = await fetch(CU + path, { headers: { Authorization: token } });
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    throw new Error(`ClickUp ${r.status} on ${path}: ${text.slice(0, 200)}`);
  }
  return r.json();
}

async function getTree(token) {
  const { teams = [] } = await cu('/team', token);
  const out = [];
  for (const team of teams) {
    const { spaces = [] } = await cu(`/team/${team.id}/space?archived=false`, token);
    const spacesOut = [];
    for (const space of spaces) {
      const [folderResp, looseListResp] = await Promise.all([
        cu(`/space/${space.id}/folder?archived=false`, token),
        cu(`/space/${space.id}/list?archived=false`, token),
      ]);
      const folders = (folderResp.folders || []).map((f) => ({
        id: f.id, name: f.name,
        lists: (f.lists || []).map((l) => ({ id: l.id, name: l.name })),
      }));
      const looseLists = (looseListResp.lists || []).map((l) => ({ id: l.id, name: l.name }));
      spacesOut.push({ id: space.id, name: space.name, folders, lists: looseLists });
    }
    out.push({ id: team.id, name: team.name, spaces: spacesOut });
  }
  return { tree: out };
}

async function getFields(token, listId) {
  if (!listId) throw new Error('list_id required');
  const r = await cu(`/list/${listId}/field`, token);
  const fields = (r.fields || []).map((f) => ({
    id: f.id, name: f.name, type: f.type,
    options: f.type_config && Array.isArray(f.type_config.options)
      ? f.type_config.options.map((o) => ({ id: o.id, name: o.name != null ? o.name : (o.label != null ? o.label : '') }))
      : [],
  }));
  return { fields };
}

async function getTasks(token, q) {
  const listId = q.list_id;
  if (!listId) throw new Error('list_id required');
  let path = `/list/${listId}/task?archived=false&include_closed=true&subtasks=false&page=0`;
  if (q.field_id && q.value) {
    const filter = encodeURIComponent(JSON.stringify([{ field_id: q.field_id, operator: '=', value: q.value }]));
    path += `&custom_fields=${filter}`;
  }
  const r = await cu(path, token);
  const tasks = (r.tasks || []).map((t) => ({
    id: t.id,
    name: t.name,
    status: t.status && t.status.status ? t.status.status : 'open',
    statusColor: t.status && t.status.color ? t.status.color : '',
    due:   t.due_date   ? Number(t.due_date)   : null,
    start: t.start_date ? Number(t.start_date) : null,
    url: t.url,
    customFields: (t.custom_fields || []).map((cf) => ({ id: cf.id, name: cf.name, type: cf.type, value: cf.value })),
  }));
  return { tasks };
}
