# What belongs on To test

For every Claude that writes to `data/tests.json`: chats, the cloud run and the PC run. The list once hit 178 steps and he stopped using it. A short list he trusts beats a complete one.

## Before you add a step

Ask in this order, and stop at the first yes:

1. **Can you check it yourself?** Load the page, run it offline, read the log, look at the file. Do that and add nothing.
2. **Would he notice by himself if it looked bad or broke?** (looks, animations, a new screen, game feel) Add nothing. He'll flag it.
3. **Is the app paused or archived, or is the thing over** (an exam, a trip)? Add nothing.
4. **Does it need his hands or his decision?** (a real iPhone, a controller at the TV, a one-time setup, deleting his stuff, sending something to other people, or a quiet failure he'd find out about too late, like a backup) Add it.

Most things you ship need **no step**. One feature gets one step, two at most. A bigger group is only for something he asked to have checked.

## The limits

- **15 active steps in all**, cloud and PC together. If yours would make 16, first fold steps together or retire the weakest one. Never go over.
- Waiting on something first? Give the group a `waitFor`. It goes under Later and stays out of the bubble. When that thing happens, delete `waitFor` and set the group's `readyAt` to now.
- Steps expire by themselves: 21 days active, 90 days in Later (counted from `created` or `readyAt`, whichever is newer). `tests-rules.js` does it, even when the night shift is off.
- Never delete a step. Set `status: "retired"`, `retiredAt`, and `retiredWhy` (one plain sentence). It shows in the page's Archive, where he can bring it back.
- Never touch steps he marked done or broken.

## How to write one

Step: `{id, app, lane "cloud"|"pc", for (group name), step, status: "open", created, tip?}`. One thing to do, a colon, what should happen. Exact button names and paths. No jargon, no em dashes.

Every group needs a guide, `guides["app|for"]`:
`{order, do, mins, where, about, open?, waitFor?, readyAt?}`

- `do`: the one line he sees under the title. Plain words, what to do. The page adds "About N minutes" from `mins`, so leave the time out.
- `mins`: honest time for the whole group.
- `open`: a link to the thing itself, not to a pull request.
- `about`: why it exists, for other Claudes.
- No `tags`. He found them confusing and the page doesn't show them.

A decision is a step too: say how to answer. The green note button sends what he types to Claude as a flag, so "tap the green note button and write X" works.

Good: "On your own drive, open the Wizard, press Update now, and download one small game. If both work, tap the green note button here and write "move 3.6 to Stable"."
Bad: "Freeze a boss: one big ice shell, no spikes." (he'd see it)
Bad: "Open the Progress page: it loads." (you can check that)

## Nightly tidy (cloud run)

After folding the inbox, go over every open step, PC ones included:

1. Retire what fails the four questions above, and anything past its expiry.
2. Fold duplicates into one step.
3. Give any group without `do` and `mins` a guide.
4. Clear `waitFor` where the thing has clearly happened.
5. Count active steps. Over 15? Retire the weakest until it's 15.

Not worth a run entry by itself. Mention it only if you retired something he might look for.
