/* Flag Hub server code (runs on Cloudflare).

   The Hub page and kit are plain files. This code only runs for paths under /_fh/:

     /_fh/kit.js          the shared settings kit, so apps load it from their own address
     /_fh/ping            "is this you?" check the kit uses to decide how to send flags
     /_fh/contents/<path> a narrow stand-in for GitHub's contents API, for THIS repo only.
                          The Hub and the kit read and save data/flags.json and friends
                          through it. GitHub's key lives here as a secret, never in a browser.

   Two ways in, same rules:
   - Straight to the Hub's own address (Cloudflare Access login sits in front).
   - From another app through the private link ("Inbox" below). Those requests carry
     that app's Access pass, so the same check applies.

   Who counts as you: a valid Cloudflare Access pass from your team whose email is in
   ALLOWED_EMAILS. No pass (a public app, a stranger) means no saving: the kit then falls
   back to opening a filled-in GitHub issue, exactly like before.

   Settings (Cloudflare > flag-hub > Settings > Variables and Secrets):
     ACCESS_TEAM     your Zero Trust team name (the part before .cloudflareaccess.com)
     ALLOWED_EMAILS  your email (comma-separate if more than one)
     GITHUB_TOKEN    secret: fine-grained token, flag-hub only, Contents read and write */

import { WorkerEntrypoint } from "cloudflare:workers";

const REPO = "Feirzen/flag-hub";
/* Paths the browser side may change. Code (index.html, kit/, _cf/, night-shift/) is never writable from here. */
const WRITABLE = [/^data\//, /^shots\//, /^status\.json$/];

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

/* ---------- Access pass check (same as the BB Hub's) ---------- */
let certCache = { at: 0, team: "", keys: [] };
const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function whoIs(request, env) {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || !env.ACCESS_TEAM) return null;
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  let header, payload;
  try {
    header = JSON.parse(new TextDecoder().decode(b64url(h)));
    payload = JSON.parse(new TextDecoder().decode(b64url(p)));
  } catch { return null; }
  const team = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
  if (payload.iss !== team || !(payload.exp * 1000 > Date.now())) return null;
  if (certCache.team !== team || Date.now() - certCache.at > 3600e3) {
    const r = await fetch(`${team}/cdn-cgi/access/certs`);
    if (!r.ok) return null;
    certCache = { at: Date.now(), team, keys: (await r.json()).keys || [] };
  }
  const jwk = certCache.keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) return null;
  const email = String(payload.email || "").toLowerCase();
  const allowed = String(env.ALLOWED_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  return allowed.includes(email) ? { email } : null;
}

/* ---------- the /_fh/ routes ---------- */
async function handle(request, env) {
  const url = new URL(request.url);
  const p = url.pathname;

  if (p === "/_fh/kit.js") {
    const r = await env.ASSETS.fetch(new Request(new URL("/kit/kit.js", url), { headers: request.headers }));
    const out = new Response(r.body, r);
    out.headers.set("cache-control", "public, max-age=300");
    out.headers.set("access-control-allow-origin", "*");
    return out;
  }

  if (p === "/_fh/ping") {
    const who = await whoIs(request, env);
    return json(200, { ok: !!who && !!env.GITHUB_TOKEN });
  }

  if (p.startsWith("/_fh/contents/")) {
    const who = await whoIs(request, env);
    if (!who) return json(401, { message: "Sign in to save to the Flag Hub." });
    if (!env.GITHUB_TOKEN) return json(503, { message: "The Flag Hub's GitHub key isn't set yet." });
    const rawPath = p.slice("/_fh/contents/".length);
    const path = decodeURIComponent(rawPath);
    if (!path || path.includes("..") || path.startsWith("/")) return json(400, { message: "Bad path." });
    const method = request.method.toUpperCase();
    if (!["GET", "PUT", "DELETE"].includes(method)) return json(405, { message: "Not allowed." });
    if (method !== "GET" && !WRITABLE.some((re) => re.test(path))) return json(403, { message: "That file can't be changed from here." });
    const gh = await fetch(`https://api.github.com/repos/${REPO}/contents/${rawPath}${url.search}`, {
      method,
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: request.headers.get("accept") || "application/vnd.github+json",
        "user-agent": "flag-hub-worker",
        "x-github-api-version": "2022-11-28",
        ...(method === "GET" ? {} : { "content-type": "application/json" }),
      },
      body: method === "GET" ? undefined : await request.text(),
    });
    return new Response(gh.body, {
      status: gh.status,
      headers: { "content-type": gh.headers.get("content-type") || "application/json", "cache-control": "no-store" },
    });
  }

  if (p === "/_fh/song-request") return songRequest(request, env);

  return json(404, { message: "Not found." });
}

/* ---------- song requests (public: guests on Jam Index can ask for songs) ----------
   One inbox for every app: data/requests.json, each entry tagged with its app and room.
   Anyone may ADD a request (no login), but only through this narrow door: short text
   fields, known apps/tags only, 6 a minute per network (REQ_LIMIT in wrangler.jsonc), 40 an hour
   in all, 300 open max. Finished ones are trimmed to the newest 200 so the file stays small.
   Reading and marking them done happens in requests.html, signed in like the rest of the Hub. */
const REQUEST_APPS = { jam: ["dance", "rock", "sing", "step"] };
const REQ_FILE = "data/requests.json";
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
async function songRequest(request, env) {
  if (request.method !== "POST") return json(405, { error: "Send a POST." });
  if (!env.GITHUB_TOKEN) return json(503, { error: "Requests aren't switched on yet." });
  let body; try { body = await request.json(); } catch { return json(400, { error: "That didn't look right. Try again." }); }
  if (body.hp) return json(200, { ok: true }); // the hidden "leave empty" box was filled: a bot. Pretend it worked.
  const app = clip(body.app, 20), tag = clip(body.room || body.tag, 20).toLowerCase();
  if (!REQUEST_APPS[app] || !REQUEST_APPS[app].includes(tag)) return json(400, { error: "Pick a room first." });
  const song = clip(body.song, 120), artist = clip(body.artist, 120), name = clip(body.name, 40);
  if (song.length < 2) return json(400, { error: "Type the song name." });
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (env.REQ_LIMIT && !(await env.REQ_LIMIT.limit({ key: "req:" + ip })).success) return json(429, { error: "Lots of requests just now. Try again in a minute." });
  const gh = (method, payload) => fetch(`https://api.github.com/repos/${REPO}/contents/${REQ_FILE}`, {
    method,
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "flag-hub-worker", "x-github-api-version": "2022-11-28", "content-type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const entry = { id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), app, tag, song, artist, name, at: new Date().toISOString(), status: "new" };
  for (let tries = 0; tries < 3; tries++) {
    const cur = await gh("GET");
    let data = { version: 1, requests: [] }, sha;
    if (cur.ok) {
      const j = await cur.json(); sha = j.sha;
      try { data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g, "")), (c) => c.charCodeAt(0)))); } catch { return json(500, { error: "The inbox file is damaged. Nothing was saved." }); }
    } else if (cur.status !== 404) return json(502, { error: "Couldn't reach the inbox. Try again in a bit." });
    data.requests = Array.isArray(data.requests) ? data.requests : [];
    if (data.requests.filter((r) => r.status === "new").length >= 300) return json(429, { error: "The request box is full right now. Tell the host!" });
    const hourAgo = new Date(Date.now() - 3600e3).toISOString();
    if (data.requests.filter((r) => String(r.at) > hourAgo).length >= 40) return json(429, { error: "Lots of requests this hour. Try again a little later." });
    let old = 0; data.requests = data.requests.slice().reverse().filter((r) => r.status === "new" || ++old <= 200).reverse();
    const dupe = data.requests.find((r) => r.status === "new" && r.tag === tag && r.song.toLowerCase() === song.toLowerCase());
    if (dupe) { dupe.votes = (dupe.votes || 1) + 1; } else data.requests.push(entry);
    const text = JSON.stringify(data, null, 1);
    const b64 = btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));
    const put = await gh("PUT", { message: `Song request (${tag})`, content: b64, ...(sha ? { sha } : {}) });
    if (put.ok) return json(200, { ok: true, votes: dupe ? dupe.votes : 1 });
    if (put.status !== 409 && put.status !== 422) return json(502, { error: "Couldn't save the request. Try again in a bit." });
  }
  return json(503, { error: "Lots of requests at once. Try again in a minute." });
}

/* The private door other apps use (their wrangler.jsonc points HUB at this entrypoint). */
export class Inbox extends WorkerEntrypoint {
  async fetch(request) { return handle(request, this.env); }
}

/* The Hub's own address: /_fh/* runs the code above, everything else is a plain file. */
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname.startsWith("/_fh/")) return handle(request, env);
    return env.ASSETS.fetch(request);
  },
};
