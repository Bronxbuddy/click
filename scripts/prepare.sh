#!/usr/bin/env bash
# Prepares a Bonfire source tree for building the Click image.
# Usage: scripts/prepare.sh <path-to-bonfire-app-checkout> <path-to-this-repo>
set -euo pipefail
APP="$1"; CLICK="$2"
cd "$APP"

# 1. Get the Social flavour and the Ember base at the commits Bonfire's mix.lock pins
FLAVOUR=social just _clone_flavour_apps

# 2. Turn on Click's extra extensions
grep -v '^\s*#' "$CLICK/overlay/extensions.txt" | sed '/^\s*$/d' | while read -r ext; do
  sed -i "s|^#\s*${ext} = |${ext} = |" extensions/social/deps.git
  grep -q "^${ext} = " extensions/social/deps.git || { echo "Could not enable ${ext}: not found in the Social flavour's deps.git"; exit 1; }
  echo "Enabled ${ext}"
done

# 2b. Test builds: include Click's own extension (bonfire_click) from a branch.
#     It is not in the Social flavour's list, so add it there.
if [ -n "${BONFIRE_CLICK_REF:-}" ]; then
  echo "bonfire_click = \"https://github.com/Bronxbuddy/bonfire_click#${BONFIRE_CLICK_REF}\"" >> extensions/social/deps.git
  # name the branch's current commit too: the image build caches fetched deps by this
  # file's contents, so without it a new push to the same branch would not be picked up
  SHA=$(git ls-remote https://github.com/Bronxbuddy/bonfire_click "refs/heads/${BONFIRE_CLICK_REF}" | cut -f1)
  echo "# bonfire_click commit: ${SHA:-unknown}" >> extensions/social/deps.git
  echo "Added bonfire_click from branch ${BONFIRE_CLICK_REF} at ${SHA:-unknown commit}"
fi

# 3. Layer Click's settings on top of the Social flavour's
{ echo; echo "# ---- Click overlay ----"; grep -v '^import Config' "$CLICK/overlay/click.exs"; } >> extensions/social/config/social.exs

# 4. The usual Bonfire flavour setup
FLAVOUR=social just _config_flavour social
FLAVOUR=social just _flavour_install social --yes
FLAVOUR=social just flavour_make_symlinks social
FLAVOUR=social just _rel-prepare

# 5. Work around a packaging gap in Bonfire's release Dockerfile: its docs step
#    needs FEDERATION.md, which the Dockerfile never copies in. Docs only go into
#    the source archive, so a docs hiccup should never stop the image.
if [ -f FEDERATION.md ] && ! grep -q '^COPY --link FEDERATION.md' Dockerfile.release; then
  sed -i 's|^COPY --link README.md ./$|COPY --link README.md ./\nCOPY --link FEDERATION.md ./|' Dockerfile.release
fi
sed -i 's|^RUN MIX_ENV=prod mix docs$|RUN MIX_ENV=prod mix docs \|\| echo "Docs skipped"|' Dockerfile.release
grep -n 'FEDERATION.md\|mix docs' Dockerfile.release

# 6. The Click app (an installable web app), served by bonfire_click at /app/.
#    The workflow builds it into $CLICK/app/dist; without it the folder stays
#    empty and /app/ simply answers "Not found".
rm -rf click_app && mkdir -p click_app
if [ -d "$CLICK/app/dist" ]; then cp -R "$CLICK/app/dist/." click_app/ && echo "Included the Click app"; else echo "No Click app build found, /app/ will be empty"; fi
touch click_app/.keep
if ! grep -q 'click_app' Dockerfile.release; then
  sed -i 's|^COPY --from=final-builder /opt/app/_build/prod/rel/bonfire /opt/app$|&\nCOPY --link click_app /opt/app/click_app|' Dockerfile.release
fi
grep -n 'click_app' Dockerfile.release
