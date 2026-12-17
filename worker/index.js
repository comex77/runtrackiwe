/**
 * garmin-sync Cloudflare Worker
 *
 * Paste your existing code from:
 * Cloudflare Dashboard -> Workers & Pages -> garmin-sync -> Edit Code
 *
 * Security reminder: keep all Garmin credentials, tokens, and admin PINs
 * in Cloudflare Dashboard -> Settings -> Variables and Secrets (via `env.*`).
 */

export default {
  async fetch(request, env, ctx) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Placeholder worker — replace worker/index.js with your existing garmin-sync script before connecting auto-deploy."
      }),
      {
        status: 501,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*"
        }
      }
    );
  }
};
