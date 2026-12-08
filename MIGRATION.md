# Moving to Cloudflare

Status: **groundwork done, nothing live has changed.** Every app still runs from GitHub Pages
exactly like before. The Cloudflare setup sits on a branch called `cloudflare` in each repo and
does nothing until you connect it.

When you're ready, tell Claude **"go"** and work through the checklist below together.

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
2. Keep the name it suggests (it matches the table). Set the **production branch** to
   `cloudflare` for now (if the import screen doesn't ask, it's under the app's
   Settings > Build > Branch control). Deploy.
3. Do `flag-hub` first. Then in flag-hub > Settings > Variables and Secrets, add:
   - `ACCESS_TEAM` = your Zero Trust team name (Claude will look it up)
   - `ALLOWED_EMAILS` = your email
   - `GITHUB_TOKEN` (type: Secret) = a GitHub key for flag-hub with Contents: Read and write.
     You type this one yourself. Claude never handles keys.
4. For each **private** app: Settings > Domains & Routes > workers.dev > turn on
   **Cloudflare Access**, and allow your email. Skip this for Camp Map and Dance Index.

**Claude:**
- Checks every new address loads, the gear shows, and a test flag lands in the Hub.
- After you've tried them for a bit: merges each `cloudflare` branch into `main`, then you
  flip each app's production branch back to `main` (one dropdown each).
- Updates `url` and `icon` for each app in `data/apps.json`, the social preview links
  (`og:image`), and the Scriptable widgets that point at github.io (Music Space Campfire,
  Bulk Manager, Interview Prep).
- About a week later, once nothing's missed: turns off GitHub Pages for each repo.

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

## Bilingual Blueprints

- The BB Hub already runs on Cloudflare (`bb-flag-hub` Worker + `bb-hub` database + login).
- Its night shift never ran because Claude's GitHub access doesn't include the
  **Bilingual-Blueprints** org. Fix: GitHub > Settings > Applications > Claude > Configure >
  grant access to the org. Then Claude sets up a separate BB night shift.

## Undo

Until the merge, nothing on `main` has changed: delete the Cloudflare Worker and you're
exactly where you started. After the merge, GitHub Pages keeps working (thanks to the
fallback) until you turn it off.
