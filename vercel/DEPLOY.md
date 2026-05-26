# Deploying on Vercel

A 5–10 minute setup. Free tier is plenty.

## Easiest path: GitHub + Vercel

### 1. Put the code on GitHub

You only need two files: `api/[...path].js` and `package.json`.

1. Go to <https://github.com> → **New repository** → call it `clarity-clickup-proxy` → **Create**
2. On the empty repo page, click **uploading an existing file**
3. Drag the entire `vercel/` folder's contents (the `api/` folder and `package.json`) into the upload area
4. **Commit changes**

### 2. Connect Vercel

1. Sign up at <https://vercel.com> with the same GitHub account
2. **Add New… → Project**
3. Pick the `clarity-clickup-proxy` repo → **Import**
4. Leave all framework / build settings on default
5. Expand **Environment Variables**:
   - Key: `CLICKUP_TOKEN`
   - Value: your `pk_…` token (ClickUp → Settings → Apps → Generate)
6. Click **Deploy**

Wait ~30 seconds. You'll get a URL like `https://clarity-clickup-proxy.vercel.app`.

### 3. The Worker URL to paste into the dashboard

It's that base URL **plus `/api`**:

```
https://clarity-clickup-proxy.vercel.app/api
```

Sanity check:
```
https://clarity-clickup-proxy.vercel.app/api/health
```
should return `{"ok":true,"hasToken":true}`.

Then `…/api/tree` should return your ClickUp workspaces.

## Alternative: Vercel CLI (no GitHub)

If you don't want to use GitHub:

```sh
npm i -g vercel
cd vercel/
vercel
# follow prompts (links to your Vercel account)
vercel env add CLICKUP_TOKEN
# paste your pk_... token when prompted
vercel --prod
```

Same result — you get a `*.vercel.app` URL. Append `/api` and paste into the dashboard.

## CORS

The function allows any origin by default. Vercel doesn't need a CORS env var the way Cloudflare did — the `Access-Control-Allow-Origin: *` header is set in code.

## Endpoints (for reference)

- `/api/health`
- `/api/tree`
- `/api/fields?list_id=…`
- `/api/tasks?list_id=…[&field_id=…&value=…]`
