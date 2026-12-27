#!/usr/bin/env bash
# Puts the newest version of Pettagam on the server. The same command the first time and for every update:
#
#   bash ~/pettagam/source/scripts/update-server.sh
#
# The folders (the README says how to make the first two):
#   ~/pettagam/source     the code, from Git
#   ~/pettagam/shared     .env, and storage/ for files the app makes itself
#   ~/pettagam/releases   each version, built, in a folder of its own
#   ~/pettagam/current    points to the one that is running
#
# The new version is built beside the running one. If anything fails before the switch, the old one simply keeps
# running. If the new one doesn't answer after the switch, the old one is started again.

set -euo pipefail

SOURCE=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
ROOT=$(dirname "$SOURCE")
PORT=${PORT:-3000}
LOG="$ROOT/update.log"
MEMORY_NEEDED_MB=1600 # libraries and build together took up to 1,460 MB when measured

say() { echo "$(date +%H:%M:%S)  $*" | tee -a "$LOG"; }
stop() { say "STOPPED: $*"; exit 1; }

# A long step: its output goes to the log, and to the screen only when it fails.
step() {
  local what=$1 from
  shift
  say "$what …"
  from=$(wc -l < "$LOG")
  if ! "$@" >> "$LOG" 2>&1 9>&-; then
    tail -n "+$((from + 1))" "$LOG" | tail -n 25
    stop "$what failed. The full output is in $LOG."
  fi
}

# PM2 runs whatever stands in the ecosystem file of that version. (9>&-: PM2 goes on running, and must not
# hold the lock below.)
start() {
  pm2 delete pettagam > /dev/null 2>&1 9>&- || true
  PORT="$PORT" pm2 start "$1/deploy/ecosystem.config.cjs" >> "$LOG" 2>&1 9>&-
}

# Waits until this version, and no other, answers.
answers() {
  local page
  for _ in $(seq 1 45); do
    page=$(curl -fsS -m 5 "http://127.0.0.1:$PORT/login" 2> /dev/null || true)
    [[ $page == *"data-dpl-id=\"$1\""* ]] && return 0
    sleep 1
  done
  return 1
}

version_of() { cat "$1/version.txt"; }

main() {
  [ "$(id -u)" -ne 0 ] || stop "Don't run this as root. Log in as the user the app runs under."
  [ -f "$ROOT/shared/.env" ] || stop "$ROOT/shared/.env is missing (README, \"On a server\")."
  local program
  for program in git node npm pm2 curl flock mariadb-dump; do
    command -v "$program" > /dev/null || stop "$program isn't installed (README, \"On a server\")."
  done
  exec 9> "$ROOT/.update.lock"
  flock -n 9 || stop "An update is already running."

  if [ "${PETTAGAM_FETCHED:-}" != 1 ]; then
    say "Fetching the newest version …"
    git -C "$SOURCE" pull --ff-only --quiet || stop "Git couldn't fetch the newest version. Was something changed in $SOURCE?"
    # This script may have changed too: go on with the new one.
    PETTAGAM_FETCHED=1 exec bash "$SOURCE/scripts/update-server.sh" "$@" 9>&-
  fi

  local commit old="" new version
  commit=$(git -C "$SOURCE" rev-parse --short=10 HEAD)
  [ -L "$ROOT/current" ] && old=$(readlink -f "$ROOT/current")
  if [ -n "$old" ] && [[ $(version_of "$old") == *"-$commit" ]] && [ "${1:-}" != "--again" ]; then
    say "This is already the newest version ($(version_of "$old")). To build it once more: add --again"
    return
  fi

  local free
  free=$(awk '/^(MemAvailable|SwapFree):/ { sum += $2 } END { print int(sum / 1024) }' /proc/meminfo)
  [ "$free" -ge "$MEMORY_NEEDED_MB" ] || stop "Only $free MB of memory are free, and building needs $MEMORY_NEEDED_MB MB. Add swap (README, \"On a server\")."

  version="$(date +%Y%m%d-%H%M%S)-$commit"
  new="$ROOT/releases/$version"
  mkdir -p "$new" "$ROOT/shared/storage"
  # Until the switch, a half-finished version is of no use to anybody.
  trap 'rm -rf -- "${new:?}"' EXIT
  git -C "$SOURCE" archive HEAD | tar -x -C "$new"
  echo "$version" > "$new/version.txt"
  ln -s "$ROOT/shared/.env" "$new/.env"

  cd "$new"
  step "Installing the libraries" npm ci --no-audit --no-fund
  step "Building version $version (a few minutes)" env NEXT_DEPLOYMENT_ID="$version" nice -n 10 npm run build
  ln -s "$ROOT/shared/storage" "$new/storage" # only now: the build doesn't like links that lead outside
  [ -z "$old" ] || step "Saving a backup" npm run --silent backup
  step "Bringing the database up to date" npx prisma migrate deploy

  say "Switching to the new version …"
  trap - EXIT
  if start "$new" && answers "$version"; then
    ln -sfn "releases/$version" "$ROOT/current"
    pm2 save >> "$LOG" 2>&1 9>&-
  else
    pm2 logs pettagam --lines 20 --nostream 9>&- 2> /dev/null | tee -a "$LOG" || true
    if [ -n "$old" ]; then
      say "The new version doesn't answer. Starting the old one again …"
      if start "$old" && answers "$(version_of "$old")"; then
        stop "The old version is running again. What the new one said is in $LOG."
      fi
    fi
    stop "The app isn't running. See: pm2 logs pettagam"
  fi

  # The version before stays, just in case. Older ones go.
  local folder name
  for folder in "$ROOT"/releases/*/; do
    name=$(basename "$folder")
    [[ $name =~ ^[0-9]{8}-[0-9]{6}-[0-9a-f]+$ ]] || continue
    [ "$ROOT/releases/$name" = "$new" ] || [ "$ROOT/releases/$name" = "$old" ] || rm -rf -- "${ROOT:?}/releases/$name"
  done
  say "Done. Version $version is running."
}

main "$@"
