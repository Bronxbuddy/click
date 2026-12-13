# Click

Click is a pro-social, events-first platform on the fediverse. You *click* with friends, gather in *cliques*, and make *plans* to meet in real life. It is built on [Bonfire](https://bonfirenetworks.org), so it talks to Mastodon, Mobilizon, Gancio, Lemmy and the rest of the fediverse.

**Base principles**

1. **Conviviality:** the app is always secondary to real life.
2. **Subsidiarity:** everything happens at the lowest possible level, and anyone can use it, or run it, without technical knowledge.
3. **You decide who sees what.**

## Run it on your own computer

Everything is in the [`server`](server/) folder: double-click `install.bat` on Windows, or run `./click.sh install` on Mac and Linux. Step-by-step guide: [server/LEESMIJ.md](server/LEESMIJ.md) (Nederlands) or [server/README.md](server/README.md) (English).

## What is in this repo

Click does not change Bonfire's own code. It takes the latest stable Bonfire release with its Social flavour and adds a small layer on top:

| Path | What it is |
| --- | --- |
| `overlay/extensions.txt` | Extra Bonfire extensions Click turns on (events) |
| `overlay/click.exs` | Click's settings (events first in the menu, and later the wording) |
| `scripts/prepare.sh` | Applies the overlay to a Bonfire checkout |
| `.github/workflows/build.yml` | Builds the Click image and publishes it to `ghcr.io/bronxbuddy/click` |
| `app/` | The Click app, an installable web app served at `/app/` |
| `server/` | Run Click on your own computer (Docker Compose, Windows buttons, `click.sh`) |

Click's own features (rings, cliques, hangouts) will live in the separate [`bonfire_click`](https://github.com/Bronxbuddy/bonfire_click) extension.

## Updating

The image rebuilds by itself on the 1st of every month from the newest stable Bonfire release. Builds that include Click's own extension are also tagged `:stable`, which is what `server/` runs. To rebuild now: open the **Actions** tab, pick **Build Click image**, press **Run workflow**. Then run `update.bat` (or `./click.sh update`) to pick up the new image.

## License

AGPL-3.0, the same as Bonfire.
