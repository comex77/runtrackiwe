# `garmin-sync` Cloudflare Worker

This folder holds the Cloudflare Worker backend for `https://garmin-sync.syazwan-ghani.workers.dev`.

## Setup Steps

1. **Add your current Worker code first (before enabling Git auto-deploy):**
   - Open Cloudflare Dashboard → **Workers & Pages** → `garmin-sync` → **Edit Code**.
   - Copy your current script into `worker/index.js` (or paste it in chat so it can be added and patched with 30-day bulk RHR).
   - If your Worker uses any KV namespace or R2 bindings (check **Settings → Bindings** in Cloudflare), uncomment and add them to `worker/wrangler.toml`.

2. **Connect Git auto-deploy in Cloudflare:**
   - Open Cloudflare Dashboard → **Workers & Pages** → `garmin-sync` → **Settings → Build**.
   - Connect GitHub repo `comex77/runtrackiwe`.
   - Set **Root directory** to `worker` and deploy command to `npx wrangler deploy`.

3. **Keep secrets in Cloudflare only:**
   - Never commit Garmin credentials, OAuth tokens, or admin PINs to GitHub — keep them in Cloudflare **Variables and Secrets** (`env.*`).
