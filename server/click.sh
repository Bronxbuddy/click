#!/usr/bin/env bash
# Click on Mac and Linux: one script for everything.
#
#   ./click.sh install   first time: makes your settings, downloads Click, starts it
#   ./click.sh start     starts Click
#   ./click.sh stop      stops Click
#   ./click.sh update    makes a backup, downloads the newest Click, restarts
#   ./click.sh backup    saves the database and uploads into backups/ (keeps 14)
#   ./click.sh logs      shows what the server is doing (Ctrl+C to leave)
#
# Set CLICK_NO_BROWSER=1 to skip opening the browser.
set -euo pipefail
cd "$(dirname "$0")"

URL="http://localhost:4000"
say()  { printf '%s\n' "$*"; }
good() { printf '\033[32m%s\033[0m\n' "$*"; }
fail() { printf '\n\033[33m%s\033[0m\n' "$*" >&2; exit 1; }

need_docker() {
  command -v docker >/dev/null 2>&1 || fail "Docker is not installed. Install Docker Desktop (Mac) or Docker Engine (Linux) first, see LEESMIJ.md."
  docker info >/dev/null 2>&1 || fail "Docker is not running (or you need sudo on Linux). Start Docker Desktop, wait until it says 'Engine running', and try again."
  docker compose version >/dev/null 2>&1 || fail "Your Docker has no 'docker compose'. Update Docker Desktop, or install the docker-compose-plugin package on Linux."
}

secret() { openssl rand -hex "$1" 2>/dev/null || head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }

open_browser() {
  [ -n "${CLICK_NO_BROWSER:-}" ] && return 0
  if command -v open >/dev/null 2>&1; then open "$1"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$1" >/dev/null 2>&1 || true
  fi
}

wait_until_up() {
  say "Starting up (the first time this can take 2 minutes)..."
  for _ in $(seq 1 90); do
    [ "$(curl -s -o /dev/null -w '%{http_code}' "$URL/" || true)" = "200" ] && return 0
    sleep 5
  done
  return 1
}

add_missing_settings() {
  # settings that newer versions of Click need; older .env files get them added
  grep -q '^ENABLE_SSO_PROVIDER=' .env || { echo "ENABLE_SSO_PROVIDER=true" >> .env; say "Added the new setting ENABLE_SSO_PROVIDER"; }
}

cmd_install() {
  need_docker
  if [ ! -f .env ]; then
    umask 077
    cat > .env <<ENV
# Click settings. Keep this file private: it holds your server's passwords.
HOSTNAME=localhost
PUBLIC_PORT=4000
SERVER_PORT=4000
POSTGRES_USER=postgres
POSTGRES_DB=bonfire_db
POSTGRES_PASSWORD=$(secret 32)
SECRET_KEY_BASE=$(secret 64)
SIGNING_SALT=$(secret 32)
ENCRYPTION_SALT=$(secret 32)
RELEASE_COOKIE=$(secret 32)
MAIL_BACKEND=none
SEARCH_ADAPTER=none
FEDERATE=no
ENABLE_SSO_PROVIDER=true
DB_MIGRATE_INDEXES_CONCURRENTLY=false
LANG=en_US.UTF-8
ENV
    umask 022
    say "Created your settings file (.env) with new passwords."
  else
    say "Keeping your existing settings file (.env)."
    add_missing_settings
  fi
  mkdir -p data/uploads backups
  say "Downloading Click (the first time takes a few minutes)..."
  docker compose pull || fail "Could not download Click. Check your internet connection. If it says 'unauthorized', the Click package on GitHub isn't public yet (see LEESMIJ.md)."
  docker compose up -d || fail "Click could not start. Run './click.sh logs' and share what it says."
  wait_until_up || fail "Click is taking longer than usual. Wait a few minutes, then open $URL in your browser."
  say ""
  good "Click is running at $URL"
  say "1. Make your account at $URL/signup (the first account becomes the admin)."
  say "2. Then open the Click app at $URL/app/"
  open_browser "$URL/signup"
}

cmd_start()  { need_docker; docker compose up -d; wait_until_up || true; good "Click is running at $URL/app/"; open_browser "$URL/app/"; }
cmd_stop()   { need_docker; docker compose stop; good "Click is stopped."; }
cmd_logs()   { need_docker; docker compose logs -f --tail 100 web; }

cmd_backup() {
  need_docker
  mkdir -p backups
  local stamp sql
  stamp=$(date +%Y-%m-%d_%H%M)
  sql="backups/click-$stamp.sql"
  docker compose exec -T db pg_dump -U postgres bonfire_db > "$sql" || true
  if [ "$(wc -c < "$sql")" -lt 1000 ]; then rm -f "$sql"; fail "Backup failed: is Click running?"; fi
  tar -czf "backups/uploads-$stamp.tar.gz" data/uploads 2>/dev/null || true
  # keep the 14 newest of each (names sort by date)
  ls -1 backups/click-*.sql 2>/dev/null | sort -r | tail -n +15 | while read -r f; do rm -f "$f"; done
  ls -1 backups/uploads-*.tar.gz 2>/dev/null | sort -r | tail -n +15 | while read -r f; do rm -f "$f"; done
  good "Backup saved: $sql"
}

cmd_update() {
  need_docker
  say "Making a backup first..."
  cmd_backup
  add_missing_settings
  say "Downloading the newest Click..."
  docker compose pull
  docker compose up -d
  docker image prune -f >/dev/null
  wait_until_up || true
  good "Click is updated and running at $URL/app/"
}

case "${1:-}" in
  install) cmd_install ;;
  start)   cmd_start ;;
  stop)    cmd_stop ;;
  update)  cmd_update ;;
  backup)  cmd_backup ;;
  logs)    cmd_logs ;;
  *) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
