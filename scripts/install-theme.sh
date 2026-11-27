#!/usr/bin/env bash
# Installs a built theme into /srv/theme/client on the CDragon server. Run by
# .github/workflows/deploy.yml as the `deploy` user (who owns /srv/theme), from a copy uploaded next
# to the tarball:
#
#   bash install-theme.sh <theme.tgz> <commit-sha> [--dry-run]
#
# The tarball is the contents of dist/ plus a SHA256SUMS manifest at its root. nginx serves
# /srv/theme/client as /.theme/ (and /_wr_theme/), with header.html/footer.html around every
# listing and 404.html as the error page, so the order matters:
#   1. back up the live tree and check the backup holds every live file (no backup, no deploy)
#   2. add the new hashed assets under v5/ (never delete: pages Cloudflare still caches, up to an
#      hour old, keep loading the hashes they reference)
#   3. swap the pages last, each by an atomic rename
#   4. verify every installed file against the manifest, then ask the local nginx for them
# No nginx restart: these are static files.
set -euo pipefail
umask 002

THEME=/srv/theme
LIVE=$THEME/client
BACKUPS=$THEME/backups
KEEP_BACKUPS=30
HOST=explore.communitydragon.org

tgz=${1:?usage: install-theme.sh <theme.tgz> <commit-sha> [--dry-run]}
sha=${2:?commit sha missing}
dry=${3:-}
short=${sha:0:12}
stamp=$(date -u +%Y%m%dT%H%M%SZ)
stage=$THEME/incoming/$short
die() { echo "install-theme: $*" >&2; exit 1; }

exec 9>"$THEME/.install.lock"
flock -w 600 9 || die "another install holds $THEME/.install.lock"

log=$THEME/incoming/$short.log
rm -rf "$stage" && mkdir -p "$stage"
trap 'rm -rf "$stage" "$log" "$tgz" "${BASH_SOURCE[0]}"' EXIT
tar -xzf "$tgz" -C "$stage"
cd "$stage"
for f in nginx-before.html nginx-after.html header.html footer.html home.html 404.html favicon.ico SHA256SUMS; do
  [ -s "$f" ] || die "build is missing $f"
done
sha256sum --quiet --strict -c SHA256SUMS || die "tarball does not match its manifest"
# every /.theme/ file a page references must ship in this build (folder prefixes such as
# /.theme/v5/i18n/, which the boot script completes, must exist as folders)
for ref in $(grep -ohE '/\.theme/v5/[A-Za-z0-9._/-]+' ./*.html | sort -u); do
  [ -e ".${ref#/.theme}" ] || die "a page references ${ref}, which is not in the build"
done
echo "build $short: $(grep -c . SHA256SUMS) files, core $(grep -oE 'v5/core\.[A-Za-z0-9_-]+\.js' nginx-before.html | head -1)"

if [ "$dry" = --dry-run ]; then
  echo "dry run: files that would change in $LIVE:"
  rsync -rcn --itemize-changes --exclude=/SHA256SUMS ./ "$LIVE/" | grep -v '^\.' || echo "(none)"
  exit 0
fi

backup=$BACKUPS/client-ci-$stamp-$short.tar.gz
tar -C "$THEME" -czf "$backup" client
live_n=$(find "$LIVE" -type f | wc -l)
back_n=$(tar -tzf "$backup" | grep -vc '/$')
[ -s "$backup" ] && [ "$back_n" -ge "$live_n" ] && [ "$live_n" -gt 0 ] ||
  die "backup $backup is incomplete ($back_n of $live_n files); nothing installed"
echo "backup $backup ($back_n files, $(du -h "$backup" | cut -f1))"

rsync -rc --chmod=D775,F664 --itemize-changes ./v5/ "$LIVE/v5/" > "$log"
assets=$(grep -c '^>f' "$log" || true)
rsync -rc --chmod=F664 --delay-updates --itemize-changes \
  --exclude=/v5/ --exclude=/SHA256SUMS ./ "$LIVE/" > "$log"
pages=$(awk '/^>f/ {printf "%s ", $2}' "$log")
echo "installed: $assets new/changed assets; pages: ${pages:-unchanged}"

(cd "$LIVE" && sha256sum --quiet --strict -c "$stage/SHA256SUMS") || die "live tree does not match the build"
cp SHA256SUMS "$BACKUPS/client-ci-$stamp-$short.sha256"

# ask the local nginx. The vhost's sub_filter rewrites the analytics tag in every HTML response,
# so pages are checked for the new core script, and the (unfiltered) core script by its hash.
core=$(grep -oE 'v5/core\.[A-Za-z0-9_-]+\.js' nginx-before.html | head -1)
origin() { curl -fsS -H "Host: $HOST" "http://127.0.0.1$1" || die "nginx did not serve $1"; }
for u in /.theme/header.html /.theme/404.html /; do
  body=$(origin "$u") # whole body first: grep -q closing the pipe early would fail curl
  [[ $body == *"/.theme/$core"* ]] || die "$u at the origin does not load $core"
done
origin /.theme/footer.html > /dev/null
got=$(origin "/.theme/$core" | sha256sum | cut -d' ' -f1)
[ "$got" = "$(sha256sum "$core" | cut -d' ' -f1)" ] || die "nginx serves a different /.theme/$core"
echo "origin serves the new build ($core)"

# prune only the backups this script made
ls -1t "$BACKUPS"/client-ci-*.tar.gz 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | while read -r old; do
  rm -f "$old" "${old%.tar.gz}.sha256"
done
echo "$stamp $sha assets=$assets pages=[${pages% }] backup=$(basename "$backup")" >> "$THEME/deploys.log"
