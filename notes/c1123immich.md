# Immich plan for the Z240

For your Immich idea (fmw16immich). Notes only, nothing gets installed. Your new 10TB drive is in, so this is ready whenever you are.

## Heads up first

Immich officially wants Linux. On Windows it runs through Docker Desktop, and their docs call that "strongly discouraged" because they can't help much when it breaks. Plenty of people run it this way and it's fine, it just means we follow the Windows rules below exactly and keep iCloud as the safety net for a good while.

The Z240 is plenty: Immich wants 8GB RAM and 4 cores, you have 16GB and an i7-6700.

## Step 1: Backups before anything

1. Finish moving everything onto the new drive and give it its final letter (R:, per the HomeBox plan). Do Immich after that, so no paths change later.
2. Make sure the essentials backup is running to the GoBox or your dad's 4TB, and it has finished at least once.
3. Leave iCloud Photos on. Don't delete anything from iCloud or your phone during any of this.

## Step 2: Install (about an hour)

1. Install Docker Desktop (it sets up WSL 2 for you). Restart.
2. Your C: drive is small: in Docker Desktop, Settings, Resources, Advanced, move the disk image location to the big drive, like `R:\HomeBox\Docker`. That keeps C: above your 15 GB floor.
3. Make `R:\HomeBox\Immich` and put Immich's `docker-compose.yml` and `.env` there (from their install page).
4. In `.env`:
   - `UPLOAD_LOCATION=R:/HomeBox/Immich/library` (your photos live here)
   - `DB_DATA_LOCATION=pgdata` (important: the database can't live on an NTFS folder on Windows, it has to be a Docker volume)
5. In `docker-compose.yml`, add `pgdata:` under the `volumes:` section at the bottom.
6. Open a terminal in that folder and run `docker compose up -d`. Open `http://localhost:2283`, make your admin account.
7. Make it start on boot: Docker Desktop, "Start when you sign in". This also covers your "auto-restart after a power cut" wish, as long as Windows signs in on its own.

## Step 3: Make it safe

1. Administration, Settings, Database Dump Settings: make sure automatic dumps are on (daily, keep 14). They land in `library/backups`.
2. Add the whole `R:\HomeBox\Immich\library` folder to the essentials backup. Photos plus the database dumps is everything you need to rebuild.
3. Read their backup and restore page once, so you know the restore steps before you ever need them.

## Step 4: Reach it from your phone anywhere

You already run Caddy and DuckDNS for Jellyfin. Same pattern:
1. Add a second free DuckDNS name, like `naverogphotos.duckdns.org`.
2. Add a Caddy block for it that points to `localhost:2283`. Caddy handles the https.
3. Each person gets their own login, same as Jellyfin.

## Step 5: iPhone auto-backup

1. Install Immich from the App Store, sign in with the DuckDNS address.
2. Turn on Backup, pick Recents (all photos). Turn on Background App Refresh for Immich in iPhone settings.
3. First upload: leave the phone on Wi-Fi and charging overnight with the app open. iOS decides when background uploads run, so opening the app now and then keeps it moving.
4. If your phone uses "Optimize iPhone Storage", Immich pulls originals down from iCloud as it goes. Slower and uses some space temporarily, but it works.

## Step 6: Partner sharing with your wife

1. She makes her own account and backs up her phone the same way.
2. Account settings, Partner sharing: add each other. You each see the other's photos in your timeline, like iCloud's shared library, but each person still owns their own.
3. Your parents' old home photos and videos can go in as their own account or an external library, so they stay separate.

## Step 7: Side by side with iCloud

Run both for a few months. Check that new photos show up in Immich within a day, and that a backup copy exists off the Z240. Only once you trust it should you use Immich's "free up space" on the phone, and still keep iCloud until you've done a real restore test.

## What I'd need from you

- When the drive move is done and it's R:, plant a flag and I can turn steps 2 to 4 into exact copy-paste files for your setup.

## Links

- Immich requirements (Windows notes): https://docs.immich.app/install/requirements
- Immich mobile backup: https://docs.immich.app/features/mobile-backup
- Latest releases: https://immich.app/blog
- Docker Desktop on Windows: https://docs.docker.com/desktop/setup/install/windows-install/
