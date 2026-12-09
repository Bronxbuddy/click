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
  echo "Added bonfire_click from branch ${BONFIRE_CLICK_REF}"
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
