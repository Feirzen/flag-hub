# Flag Hub

Home base for flags across every app and project, plus the shared kit every app loads.

- **Flag Hub:** https://feirzen.github.io/flag-hub/ (raise flags for any project, night shift switch, approve or deny proposals)
- **data/flags.json:** every flag, proposal, and night shift run. The Hub, the kit, and the night shift all read and write this file.
- **App flags:** with the device connected (key saved once in the Hub), flags from any app go straight into data/flags.json. Without it, they open a filled-in GitHub Issue labeled `flag`.
- **data/apps.json:** the app library. Each app's state (on, focus, paused), lane (cloud or PC), labels, north-star vision, and suggestions he turned down. Edited from the Apps tab in the Hub. `group` puts an app in a section of the PC page (doghouse, retrobat, homebox), and `parts` gives pieces of it their own tile. A flag for a part keeps the parent's label plus `part`.
- **Suggestions:** concept flags (kind `concept`, purple) that only Claude creates. Plant one and it becomes a normal flag; turn it down and it's remembered in apps.json so it never comes back.
- **data/progress.json + progress.html:** the Progress board. One card per project (stage, where it stands, next step, whose move). Open flags, waiting proposals and tests are counted live. Any Claude that changes a project updates its card in the same commit.
- **data/tests.json + tests.html:** the To test list. Only things that need his hands or his decision, 15 at most. Read `night-shift/to-test-standard.md` before adding a step. `tests-rules.js` decides what counts (active, Later, expired) for the page, the Progress board and the Hub's bubble.
- **status.json:** what the Scriptable widget and Claude OS read (mode, open flags, waiting proposals, last run).
- **Claude OS:** https://feirzen.github.io/flag-hub/os/ (desk display on the old iPhone: clock, weather, the day, timers, alarms, flags, and a message board). Personal data in `os/data/` is locked so only the phone can read it. Tasks post to it with `os/POSTING.md`.

## The kit (`kit/kit.js`)

One line before `</body>` in any app:

```html
<script src="https://feirzen.github.io/flag-hub/kit/kit.js"
        data-app="study-decks" data-name="Study Decks" defer></script>
```

It adds the settings gear (top right) with:
- **Look:** Light, Dark, Sepia, Chameleon. When Chameleon is on, the gecko token sits next to the gear: tap it for new colors, tap its lock to freeze.
- **Flags (no button on the page, since Dec 11 2026):** press **Ctrl+Alt+F** (computer) or **hold two fingers still** for a second (phone, iPad) to open a small flag card. Drag it anywhere; it remembers its spot for each app. It has Flag (tap the exact thing), Feedback (about the app as a whole), a list of this app's open and recently done flags, and X (or Esc). `Kit.flag.menu()` / `Kit.flag.card()` open it from an app's own button. Public copies never show it.
- **Shared hotkey with the HomeBox PC tray tool (planned):** the tray flag planter also uses Ctrl+Alt+F, but it must let the key through when Chrome or Edge is in front, so a web app's own card handles it (it knows the exact element). Outside the browser, the tray tool takes it.

Apps color themselves with these CSS variables:
`--bg --surface --surface2 --border --border2 --text --dim --muted --accent --accBg --ok --bad --star --scrim --shadow`

Optional hooks: `Kit.tray.add({id, icon, label, onClick})`, `Kit.theme.reroll()` (call on screen change), `Kit.theme.onChange(fn)`.


## Night shift rules

| Mode | What runs |
|---|---|
| Off (grey, no bars) | Nothing (the runs stop without writing anything) |
| Light (green, 1 bar) | Cloud: up to 2 items a night. PC: 2 |
| Medium (yellow, 2 bars) | Cloud: up to 5, PC: up to 4, plus a few suggestions when there's room |
| Heavy (red, 3 bars) | Cloud: up to 8, PC: up to 8 (up to 4 new proposals each). For clearing a backlog |

Each run has its own switch: `mode` (cloud) and `pcMode` (PC) in status.json. The old value "big" means Medium.
The PC run can't rewrite the big data/flags.json, so it drops one small JSON note per run in `data/inbox/`. The Hub folds those in (and deletes them) the moment it opens; the cloud run does the same each night as a backup.

- Order every night: his decisions (approved, sent back) → priority flags → normal flags → suggestions. Focus apps go first inside every step; paused apps are skipped.
- Small, low-risk fixes ship directly. Anything bigger becomes a proposal in the Hub.
- Prompts live in `night-shift/` (cloud-run-prompt.md, pc-run-prompt.md).
