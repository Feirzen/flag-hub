# Moving to Cloudflare

Status (Dec 9-10): **live.** Every app below runs on Cloudflare at
`https://<name>.wills-steven02.workers.dev/`, built automatically from `main`. GitHub Pages
still works too, until it gets turned off.

## Who can open what

- **Just you** (sign-in with your Cloudflare account): flag-hub, study-decks, music-space,
  panicbutton, resilience-notes, bulk-manager, trip-board, interview-prep, gre-quant-daily.
  Preview links (branch builds) are behind the same sign-in.
- **Public:** camp-map, dance-index.
- **Change who can open an app:** Zero Trust > Access controls > Applications > the app > Policies.
  To let friends or coworkers in, make a reusable policy (Access controls > Policies) that
  allows their emails, and add it to that app. Free for up to 50 people.
- **Saving flags** only works for the email in flag-hub's `ALLOWED_EMAILS`, even for people
  who can open an app.
- **Make an app public:** delete its Access application. **Make a public app private:** add one
  (Workers & Pages > the app > Settings > Domains & Routes > Enable Cloudflare Access).

## What's on the `cloudflare` branches

| Repo | Cloudflare name | Login | Notes |
|---|---|---|---|
| flag-hub | flag-hub | Private | The Hub, plus the new flag inbox. Goes first: every app links to it. |
| study-decks | study-decks | Private for now | Public platform comes later as its own project. |
| music-space | music-space | Private | |
| panicbutton | panicbutton | Private | |
| Resilience-notes | resilience-notes | Private | Coworkers need their emails on the login list, or leave it open. Decide on go day. |
| camp-map | camp-map | Public | No login needed. |
| Dance-index | dance-index | Public | No login needed. |
| bulk-manager | bulk-manager | Private | Archived. Showcase version later. |
| Trip-Board | trip-board | Private | Archived. |
| interview-prep | interview-prep | Private | Archived. |
| gre-quant-daily | gre-quant-daily | Private | Archived. |

Not on the list on purpose: **RetroBat Wizard** (waiting until the Doghouse drive move is done),
**My Tastes** (already on Cloudflare), **Claude OS** (archived, rides along inside flag-hub at `/os/`).

Each branch adds three small files and changes one line per page:
- `wrangler.jsonc`: tells Cloudflare the app's name and to serve its files as-is.
- `_cf/worker.js`: about 10 lines. Passes `/_fh/...` requests to the Flag Hub.
- `.assetsignore`: keeps those setup files from being served.
- The kit `<script>` tag now loads `/_fh/kit.js` (the app's own address). If that's missing,
  like on the old github.io address, it automatically falls back to the old kit. So these
  branches can merge into `main` without breaking the GitHub Pages copy.

flag-hub's branch also has:
- `_cf/hub.js`: the flag inbox. It keeps the GitHub key as a Cloudflare secret, so no browser
  ever needs it again. It only saves for you (checked through your Cloudflare login), and only
  to the data files (`data/`, `shots/`, `status.json`). It can never change app code.
- `kit/kit.js`: on a Cloudflare address it sends flags through the inbox. On github.io it
  works exactly like today.
- `index.html`: the Hub reads and saves through the inbox when it's on Cloudflare, and hides
  the "connect this device" key box there, since you don't need one.
- `night-shift/cloud-run-prompt.md`: checks apps with a local Cloudflare preview instead of
  waiting on GitHub Pages.

Tested before saving: every app served from a local copy of the Cloudflare setup with no new
errors, the inbox accepted a signed-in save and refused strangers, other people with a login
(friends), expired or faked passes, and any attempt to change code files. The old-address
fallback loaded the kit fine too.

## Go-day checklist

**You (about 2 minutes per app):**
1. Cloudflare dashboard > Workers & Pages > Create > **Import a repository** > pick the repo.
2. Keep the name it suggests (it matches the table) and the production branch `main`. Deploy.
3. Do `flag-hub` first. Then in flag-hub > Settings > Variables and Secrets, add:
   - `ACCESS_TEAM` = your Zero Trust team name (Claude will look it up)
   - `ALLOWED_EMAILS` = your email
   - `GITHUB_TOKEN` (type: Secret) = a GitHub key for flag-hub with Contents: Read and write.
     You type this one yourself. Claude never handles keys.
4. For each **private** app: Settings > Domains & Routes > workers.dev > turn on
   **Cloudflare Access**, and allow your email. Skip this for Camp Map and Dance Index.

**Claude (done Dec 10):**
- [x] `url` and `icon` for each app in `data/apps.json`.
- [x] Social preview links on the public apps (Camp Map, Dance Index). The private apps sit
  behind the login, so link previews can't read them anyway; left as is.
- [x] Scriptable widgets open the new addresses (Music Space Campfire, Flag Hub large,
  Night Shift, Bulk Manager, Interview Prep). Campfire and Interview Prep now read their data
  from raw.githubusercontent.com, so they keep working once Pages is off.
- [x] "Flag this" share-sheet instructions in the Hub point at the new address.
- [x] All 11 Workers checked in Cloudflare.
- About a week later, once nothing's missed: turns off GitHub Pages for each repo, except Resilience-notes (NoteMaker, on hold) and retrobat-wizard (until its repo goes private).

## Things that won't carry over by themselves

Each new address starts with fresh browser storage (it's a different website as far as your
phone is concerned):
- **Look/theme choice:** pick it again once per app.
- **Study Decks progress and heroes:** use Settings > Transfer > Export on the old address,
  then Import on the new one. Do this before Pages turns off.
- **Music Space:** type the family password once on the new address; everything syncs back.
- **Panic Button:** turn Sync on (Settings > Sync across devices) before the move, then type
  the sync password on the new address. If Sync was off, the log only lives on that device.
- **Camp Map:** re-download any offline areas.
- **Home-screen icons:** delete the old ones and Add to Home Screen again from the new address.

Unchanged: Plant a Flag and Flag This (Siri / share sheet) still save straight to GitHub. The
night shift still works through GitHub. All flags and data stay in this repo.

## Public copies (Dec 10)

Each app can have a second, public Worker built from the same repo: `<app>-public.wills-steven02.workers.dev`.
- `wrangler.public.jsonc` + `_cf/public.js` in the app repo. The public Worker serves the same files,
  blocks private paths (`BLOCK` in the config), serves the settings kit from this repo, and never reaches the Hub.
- The app sees the `-public` address (or `?public=1` for testing) and turns off sync, Spotify, flags and anything personal.
- The kit shows Look only on `-public` addresses.
- To add one: Workers & Pages > Create > Import a repository > the repo. Name `<app>-public`. Deploy command
  `npx wrangler deploy -c wrangler.public.jsonc`, non-production deploy command
  `npx wrangler versions upload -c wrangler.public.jsonc`. No Access.
- Built so far: Music Space, Study Decks (PRs waiting). Study Decks public also has accounts and share links
  (`_cf/sd-public.js` + D1 database `study-decks-public`). Not planned: Panic Button (stays private, his call Dec 10),
  Flag Hub, NoteMaker, Trip Board, Interview Prep, GRE. Bulk Manager waits for its rebuild.

## Private repos (Jan 1, 2027)

- Nothing live needs study-decks or music-space to be public. Making a repo private also turns off its github.io page.
- flag-hub: public copies and the RetroBat Wizard website get `kit.js` through Workers, and the Scriptable widgets can use a key. The PC side still has to be checked (flag `f0101pcraw`).
- Study Decks progress lives in the D1 database `study-decks-progress` (private app only). Older versions are in `progress_history`.

## Bilingual Blueprints

- The BB Hub already runs on Cloudflare (`bb-flag-hub` Worker + `bb-hub` database + login).
- Org access is granted. The BB night shift rulebook is `night-shift/bb-run-prompt.md` in
  BB-flag-hub, and the scheduled task "Night Shift: Bilingual Blueprints" runs it nightly at
  2:47 AM (Denver). It suggests quotes to you instead of sending them to owners.
- Not tested yet: no flag has gone through BB Hub so far. Plant a test flag on the example site
  and check an issue shows up in BB-flag-hub. If none does, finish README step 5 (GITHUB_TOKEN).

## Undo

Until the merge, nothing on `main` has changed: delete the Cloudflare Worker and you're
exactly where you started. After the merge, GitHub Pages keeps working (thanks to the
fallback) until you turn it off.
