# Running Click on your Windows PC

You only need **Docker Desktop** (already installed) and this folder. Everything else is a double-click.

## One-time setup

1. **Make the Click image downloadable.** On GitHub, open your profile, then **Packages**, then **click**, then **Package settings**, then under "Danger Zone" choose **Change visibility** and pick **Public**. (The code stays private; this only lets your PC download the finished Click program without a password.)
2. **Get this folder onto your PC.** On the [click repo page](https://github.com/Bronxbuddy/click), press the green **Code** button, then **Download ZIP**. Unzip it, and move the `windows` folder somewhere permanent, for example `C:\Click`.
3. **Open Docker Desktop** and wait until it shows "Engine running".
4. **Double-click `install.bat`.** The first time it downloads Click (a few minutes), starts it, and opens your browser.
5. **Create your account.** The first account becomes the admin.
6. Optional: **double-click `schedule-backup.bat`** so Windows backs Click up every night at 03:00.

Click is then at <http://localhost:4000> on this PC. Other people can reach it once we set up your domain (later).

## Everyday buttons

| Double-click | What it does |
| --- | --- |
| `start.bat` | Starts Click (it also starts by itself when Docker Desktop starts) |
| `stop.bat` | Stops Click |
| `update.bat` | Makes a backup, downloads the newest Click, restarts |
| `backup.bat` | Saves the database and uploads into the `backups` folder (keeps the newest 14) |

## Good to know

- **Keep `.env` private.** It holds your server's passwords. Back it up somewhere safe; without it, backups can't be restored.
- **New versions** are built automatically on the 1st of every month. Run `update.bat` after that.
- **Docker Desktop must be running** for Click to work. In Docker Desktop's settings, turn on "Start Docker Desktop when you sign in to your computer".
- **If something breaks**, take a screenshot of the window and share it in the Click project.
