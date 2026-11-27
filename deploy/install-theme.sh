#!/usr/bin/env bash
# Installs a built theme on the CDragon server. Run by .github/workflows/deploy.yml as the `deploy`
# user, once per theme, from a copy uploaded next to the tarballs:
#
#   bash install-theme.sh <explore|raw> <theme.tgz> <commit-sha> [--dry-run]
#
# The tarball is the contents of the theme's dist/ plus a SHA256SUMS manifest at its root.
#   explore  /srv/theme/client, served as /.theme/ (and /_wr_theme/) on explore.communitydragon.org:
#            header.html/footer.html around every listing, home.html, 404.html as the error page
#   raw      /srv/storage/raw/.theme, the /.theme/ folder of raw.communitydragon.org itself:
#            nginx-before.html/nginx-after.html are its fancyindex header and footer
# The order matters:
#   1. back up the live tree and check the backup holds every live file (no backup, no deploy)
#   2. add the new assets (v5/ or r/) without deleting any: pages Cloudflare still caches, up to an
#      hour old, keep loading the files they reference
#   3. swap the pages last, each by an atomic rename
#   4. verify every installed file against the manifest, then ask the local nginx for them
# A build whose every file is already live is not installed again (no backup either), only checked.
# No nginx restart: these are static files.
set -euo pipefail
umask 002

THEME=/srv/theme
BACKUPS=$THEME/backups
KEEP_BACKUPS=30
usage="usage: install-theme.sh <explore|raw> <theme.tgz> <commit-sha> [--dry-run]"
name=${1:?$usage}
tgz=${2:?$usage}
sha=${3:?commit sha missing}
dry=${4:-}
die() { echo "install-theme[$name]: $*" >&2; exit 1; }

# per theme: live tree, vhost, assets folder, required pages, the pages to fetch from nginx, and the
# script reference that identifies a build (each build names it differently)
case $name in
  explore)
    LIVE=$THEME/client HOST=explore.communitydragon.org ASSETS=v5 PREFIX=client-ci
    PAGES="nginx-before.html nginx-after.html header.html footer.html home.html 404.html favicon.ico"
    SERVED="/.theme/header.html /.theme/404.html /"
    MARK_IN=nginx-before.html MARK_RE='v5/core\.[A-Za-z0-9_-]+\.js'
    ;;
  raw)
    LIVE=/srv/storage/raw/.theme HOST=raw.communitydragon.org ASSETS=r PREFIX=raw-ci
    PAGES="nginx-before.html nginx-after.html"
    SERVED="/ /latest/"
    MARK_IN=nginx-after.html MARK_RE='r/search[.A-Za-z0-9_-]*\.js(\?v=[0-9a-f]+)?'
    ;;
  *) die "$usage" ;;
esac

short=${sha:0:12}
stamp=$(date -u +%Y%m%dT%H%M%SZ)
stage=$THEME/incoming/$name-$short
log=$stage.log

exec 9>"$THEME/.install.lock"
flock -w 600 9 || die "another install holds $THEME/.install.lock"

rm -rf "$stage" && mkdir -p "$stage"
trap 'rm -rf "$stage" "$log" "$tgz"' EXIT
tar -xzf "$tgz" -C "$stage"
cd "$stage"
for f in $PAGES SHA256SUMS; do
  [ -s "$f" ] || die "build is missing $f"
done
[ -d "$ASSETS" ] || die "build is missing $ASSETS/"
sha256sum --quiet --strict -c SHA256SUMS || die "tarball does not match its manifest"
# every /.theme/ file a page or script references must ship in this build (folder prefixes such as
# explore's /.theme/v5/i18n/, which its boot script completes, must exist as folders)
for ref in $(grep -ohE "/\\.theme/$ASSETS/[A-Za-z0-9._/-]+" ./*.html "$ASSETS"/*.js | sort -u); do
  [ -e ".${ref#/.theme}" ] || die "the build references ${ref}, which is not in it"
done
mark=$(grep -oE "$MARK_RE" "$MARK_IN" | head -1)
[ -n "$mark" ] || die "no $MARK_RE in $MARK_IN"
echo "$name build $short: $(grep -c . SHA256SUMS) files, $mark"

if [ -w "$LIVE" ] && [ -w "$LIVE/$ASSETS" ]; then writable=1; else writable=; fi
if (cd "$LIVE" && sha256sum --quiet --strict -c "$stage/SHA256SUMS" > /dev/null 2>&1); then
  unchanged=1
  echo "every file of this build is already live in $LIVE; nothing to install"
else
  unchanged=
fi

if [ "$dry" = --dry-run ]; then
  [ -n "$writable" ] || echo "warning: $LIVE or $LIVE/$ASSETS is not writable by $(id -un)"
  echo "dry run: files that would change in $LIVE:"
  rsync -rcn --itemize-changes --exclude=/SHA256SUMS ./ "$LIVE/" | grep -v '^\.' || echo "(none)"
  exit 0
fi
[ -n "$unchanged" ] || [ -n "$writable" ] || die "$LIVE or $LIVE/$ASSETS is not writable by $(id -un)"

if [ -z "$unchanged" ]; then
  backup=$BACKUPS/$PREFIX-$stamp-$short.tar.gz
  tar -C "$(dirname "$LIVE")" -czf "$backup" "$(basename "$LIVE")"
  live_n=$(find "$LIVE" -type f | wc -l)
  back_n=$(tar -tzf "$backup" | grep -vc '/$')
  [ -s "$backup" ] && [ "$back_n" -ge "$live_n" ] && [ "$live_n" -gt 0 ] ||
    die "backup $backup is incomplete ($back_n of $live_n files); nothing installed"
  echo "backup $backup ($back_n files, $(du -h "$backup" | cut -f1))"

  rsync -rc --chmod=D775,F664 --itemize-changes "./$ASSETS/" "$LIVE/$ASSETS/" > "$log"
  assets=$(grep -c '^>f' "$log" || true)
  rsync -rc --chmod=F664 --delay-updates --itemize-changes \
    --exclude="/$ASSETS/" --exclude=/SHA256SUMS ./ "$LIVE/" > "$log"
  pages=$(awk '/^>f/ {printf "%s ", $2}' "$log")
  echo "installed: $assets new/changed assets; pages: ${pages:-unchanged}"

  (cd "$LIVE" && sha256sum --quiet --strict -c "$stage/SHA256SUMS") || die "live tree does not match the build"
  cp SHA256SUMS "$BACKUPS/$PREFIX-$stamp-$short.sha256"
fi

# ask the local nginx. The vhosts' sub_filter rewrites the analytics tag in HTML responses, so
# pages are checked for the build's script reference, and that (unfiltered) script by its hash.
origin() { curl -fsS -H "Host: $HOST" "http://127.0.0.1$1" || die "nginx did not serve $1"; }
for u in $SERVED; do
  body=$(origin "$u") # whole body first: grep -q closing the pipe early would fail curl
  [[ $body == *"/.theme/$mark"* ]] || die "$u at the origin does not load /.theme/$mark"
done
for p in $PAGES; do origin "/.theme/$p" > /dev/null; done
file=${mark%%\?*}
got=$(origin "/.theme/$mark" | sha256sum | cut -d' ' -f1)
[ "$got" = "$(sha256sum "$file" | cut -d' ' -f1)" ] || die "nginx serves a different /.theme/$file"
echo "origin serves the $name build ($mark)"

if [ -n "$unchanged" ]; then
  echo "$stamp $sha theme=$name unchanged" >> "$THEME/deploys.log"
  exit 0
fi
# prune only the backups this script made for this theme
ls -1t "$BACKUPS"/"$PREFIX"-*.tar.gz 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | while read -r old; do
  rm -f "$old" "${old%.tar.gz}.sha256"
done
echo "$stamp $sha theme=$name assets=$assets pages=[${pages% }] backup=$(basename "$backup")" >> "$THEME/deploys.log"
