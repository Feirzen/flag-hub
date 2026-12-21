# PC run (Night Shift: HomeBox PC)

Since Dec 9, 2026 the PC run is the scheduled task "Night Shift: HomeBox PC" (3:13 AM, needs the HomeBox PC, folder R:\HomeBox).
Its rulebook lives on the PC: R:\HomeBox\NIGHTSHIFT.md. It has its own switch: `pcMode` in status.json
(the cloud run uses `mode`).

## To test steps
The PC run follows the same list rules as everyone else: flag-hub `night-shift/to-test-standard.md`. In short: most things need no step, one step per feature, only what needs his hands or his decision. Send `tests` and their `guides` together in the data/inbox/ note.
Flags for a piece of HomeBox (Classics, Guide menu, Jellyfin, Go-Box...) come in under HomeBox with `part: "<name>"`, and the text starts with that name.
