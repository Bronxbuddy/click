# Run Click on your own computer

This folder is everything you need to run Click on your PC. No server or programming knowledge needed. Click then runs on your computer, and only you can reach it.

*Nederlands: zie [LEESMIJ.md](LEESMIJ.md) (the most detailed guide).*

## One-time setup

1. **Make the Click package public** (repo owner, once): open <https://github.com/Bronxbuddy/click/pkgs/container/click>, click **Package settings**, go to **Danger Zone → Change visibility → Public**. Until then, downloading fails with "unauthorized".
2. **Install Docker Desktop** from <https://www.docker.com/products/docker-desktop/> (on Linux: Docker Engine with the compose plugin). Open it and wait for **Engine running**.
3. **Get this folder:** on <https://github.com/Bronxbuddy/click> press **Code → Download ZIP**, unzip, and keep the `server` folder somewhere permanent.

## Install

- **Windows:** double-click **`install.bat`**. If Windows says it protected your PC, click **More info → Run anyway**.
- **Mac / Linux:** in Terminal, inside this folder: `./click.sh install`

It writes your settings file (`.env`) with fresh random passwords, downloads Click, starts it and opens the sign-up page. **The first account becomes the admin.** Then open the Click app at <http://localhost:4000/app/> press **Continue** (your server is filled in) and then **Allow**.

## Everyday

| Windows | Mac / Linux | What it does |
| --- | --- | --- |
| `start.bat` | `./click.sh start` | Starts Click and opens the app |
| `stop.bat` | `./click.sh stop` | Stops Click |
| `update.bat` | `./click.sh update` | Backs up, downloads the newest Click, restarts |
| `backup.bat` | `./click.sh backup` | Saves the database and uploads into `backups` (keeps 14) |
| `schedule-backup.bat` | | Nightly backup at 03:00 |
| | `./click.sh logs` | Shows the server log |

## Good to know

- **Keep `.env` private** and keep a copy somewhere safe; backups can't be restored without it.
- Click listens on `127.0.0.1:4000` only, and federation is off (`FEDERATE=no`) until you choose otherwise.
- `CLICK_VERSION=0.1` in `.env` pins a version; without it you follow `:stable`, the newest complete Click.
- Already know Docker? With a filled-in `.env` (see `.env.example`), `docker compose up -d` in this folder is all it takes.
