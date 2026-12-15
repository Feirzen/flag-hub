# One setup for every app (plan for flag fmxjenys1)

Short version: let your Cloudflare login be the only login, let each app's own Cloudflare worker hold the GitHub key, and keep each app's data in its own (now private) repo. Nothing here is built yet. Each step below would be its own proposal in the Hub.

## What it looks like today

| App | Where data lives | How it's protected |
|---|---|---|
| Flag Hub | its own repo (data/) | Cloudflare login, key kept on the worker. **This is the model.** |
| Music Space | separate repo music-space-library | family password unlocks a GitHub key saved in the app |
| Panic Button | separate repo panicbutton-data | sync password unlocks a GitHub key saved in the app |
| Bulk Manager | same repo, data/ folder | GitHub key pasted into the page |
| Interview Prep | same repo, `data` branch | GitHub key pasted into the app |
| Study Decks | this browser only (Transfer to move it) | nothing in the app |
| Trip Board | same repo, written by Claude | Cloudflare login only |

So there are four different ways of doing the same thing, and three passwords or keys you have to retype on every new device.

## One thing to know first

The Cloudflare login closes the *websites*. It does not close the *GitHub repos*. Music Space, Bulk Manager, Interview Prep and Flag Hub's repos are public on GitHub right now, so anything in their data folders (like Bulk Manager's body and food logs) can be read by anyone who finds the repo. That's the real reason the separate private data repos made sense before.

## The setup I'd use

1. **Cloudflare login is the only login.** Each private app's worker checks that it's you (the same check Flag Hub's hub.js does with ALLOWED_EMAILS). No family password, no sync password, no pasted keys.
2. **The worker holds the GitHub key.** Each app saves through its own `/_api/` door on its worker, like the flag card already does through `/_fh/`. The key is a Cloudflare secret, never in the browser, so a new device just works after you sign in.
3. **One private repo per app, data inside it.** Make the app repos private (Cloudflare still builds them fine), then fold the separate data repos back in: music-space-library into music-space, panicbutton-data into panicbutton. One repo per app, data in `data/`. Claude can still read it all for the night shift.
4. **Public copies stay as they are.** Study Decks Public and Music Space Public are built from the same repo with their own settings and only show public stuff, so making the repo private doesn't change them.
5. **Study Decks gets saved progress.** Right now progress lives in one browser only, which is why it looked empty on the new Cloudflare address. With step 2 it can save to `data/progress.json` in its repo like the others, so it follows you to every device.

## Order (one proposal each, smallest first)

1. Make the public app repos private (a 1-minute switch you flip on GitHub; Claude can't change repo settings). Check Bulk Manager first, since it has the most personal data.
2. A shared `/_api/` save door in the kit's worker pattern, tried on Interview Prep (smallest).
3. Move Bulk Manager, then Music Space, then Panic Button onto it, and drop their passwords and keys.
4. Study Decks progress sync.
5. Fold the two separate data repos back in and archive them.

Each move keeps a copy of the old data and a way back until you've tested it.
