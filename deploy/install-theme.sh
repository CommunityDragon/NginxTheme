#!/usr/bin/env bash
# Installs a built theme on the CDragon server. Run by .github/workflows/deploy.yml as the `deploy`
# user, once per theme, from a copy uploaded next to the tarballs:
#
#   bash install-theme.sh <explore|raw> <theme.tgz> <commit-sha> [--dry-run]
#
# The tarball is the contents of the theme's dist/ plus a SHA256SUMS manifest at its root. Its
# pages.json (written by the build, shared/tooling/pages.ts) names the page files: the listing's
# fancyindex header and footer, the whole pages (the root, the status pages nginx's error_page
# sends), each also under cn/, the Chinese edition on communitydragon.cn.
#   explore  /srv/theme/client, served as /.theme/ on explore.communitydragon.org
#   raw      /srv/storage/raw/.theme, the /.theme/ folder of raw.communitydragon.org itself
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

# per theme: live tree, vhost, assets folder, files besides the pages, the URLs to fetch from nginx
# (under its .org and its .cn name),
# a URL that must be its themed 404 (empty: the vhost doesn't send one yet), and the script
# reference that identifies a build (each build names it differently)
case $name in
  explore)
    LIVE=$THEME/client HOST=explore.communitydragon.org ASSETS=v5 PREFIX=client-ci
    EXTRA=favicon.ico
    SERVED="/ /lol/latest/"
    MISSING=/lol/latest/install-check/missing/
    MARK_RE='v5/core\.[A-Za-z0-9_-]+\.js'
    ;;
  raw)
    LIVE=/srv/storage/raw/.theme HOST=raw.communitydragon.org ASSETS=r PREFIX=raw-ci
    EXTRA=
    SERVED="/ /latest/"
    MISSING=
    MARK_RE='r/search\.[A-Za-z0-9_-]+\.js'
    ;;
  *) die "$usage" ;;
esac

CN_HOST=${HOST%.org}.cn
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
for f in pages.json SHA256SUMS; do
  [ -s "$f" ] || die "build is missing $f"
done
sha256sum --quiet --strict -c SHA256SUMS || die "tarball does not match its manifest"
# FILES: every page file; HEADER, FOOTER: the listing's; WHOLE: the pages served as they are;
# CN_HEADER, CN_FOOTER: the listing's on /cn/
vars=$(python3 - <<'PY'
import json, re, shlex, sys
m = json.load(open("pages.json"))
files, listing, cn = m["files"], m["listing"], m["cn"]
halves = [listing["header"], listing["footer"], cn["header"], cn["footer"]]
bad = [f for f in files if not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9._/-]*", f) or ".." in f]
if bad or set(halves) - set(files):
    sys.exit(f"pages.json: bad file names or a page it doesn't list: {bad or m}")
whole = [f for f in files if f not in halves]
print("FILES=" + shlex.quote(" ".join(files)))
print("HEADER=" + shlex.quote(listing["header"]), "FOOTER=" + shlex.quote(listing["footer"]))
print("CN_HEADER=" + shlex.quote(cn["header"]), "CN_FOOTER=" + shlex.quote(cn["footer"]))
print("WHOLE=" + shlex.quote(" ".join(whole)))
PY
) || die "pages.json is not a valid page list"
eval "$vars"
PAGES="$FILES $EXTRA"
for f in $PAGES; do
  [ -s "$f" ] || die "build is missing $f"
done
[ -d "$ASSETS" ] || die "build is missing $ASSETS/"
# every /.theme/ file a page or script references must ship in this build (folder prefixes such as
# explore's /.theme/v5/i18n/, which its boot script completes, must exist as folders)
for ref in $(grep -ohE "/\\.theme/$ASSETS/[A-Za-z0-9._/-]+" $FILES "$ASSETS"/*.js | sort -u); do
  [ -e ".${ref#/.theme}" ] || die "the build references ${ref}, which is not in it"
done
# the build's mark: the one script reference the listing has; every whole page loads it too
mark=$(cat "$HEADER" "$FOOTER" | grep -oE "$MARK_RE" | sort -u)
[ -n "$mark" ] && [ "$(wc -l <<< "$mark")" -eq 1 ] || die "not one $MARK_RE in $HEADER, $FOOTER: $mark"
cat "$CN_HEADER" "$CN_FOOTER" | grep -qF "/.theme/$mark" || die "the Chinese listing does not load /.theme/$mark"
for f in $WHOLE; do
  grep -qF "/.theme/$mark" "$f" || die "$f does not load /.theme/$mark"
done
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
  # tar asks for thousands of small files one by one, which takes minutes while the disks are busy
  find "$LIVE" -type f -print0 | xargs -0 -P 32 -n 50 cat > /dev/null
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
# An nginx that takes connections but never answers must fail the deploy, not hold it.
origin() { curl -fsS --max-time 30 -H "Host: $HOST" "http://127.0.0.1$1" || die "nginx did not serve $1"; }
# the same path on the Chinese domain, which nginx has only with TLS
origin_cn() {
  curl -fsS --max-time 30 --resolve "$CN_HOST:443:127.0.0.1" "https://$CN_HOST$1" || die "nginx did not serve $CN_HOST$1"
}
loads() { # <origin|origin_cn> <path>
  body=$("$1" "$2") # whole body first: grep -q closing the pipe early would fail curl
  [[ $body == *"/.theme/$mark"* ]] || die "$2 ($1) does not load /.theme/$mark"
}
for u in $SERVED; do loads origin "$u"; loads origin_cn "$u"; done
for p in $WHOLE; do loads origin "/.theme/$p"; done
for p in $PAGES; do origin "/.theme/$p" > /dev/null; done
if [ -n "$MISSING" ]; then
  code=$(curl -sS --max-time 30 -o missing.html -w '%{http_code}' -H "Host: $HOST" "http://127.0.0.1$MISSING") ||
    die "nginx did not answer $MISSING"
  [ "$code" = 404 ] || die "$MISSING at the origin is $code, not 404"
  grep -qF "/.theme/$mark" missing.html || die "$MISSING at the origin is not the theme's 404"
fi
got=$(origin "/.theme/$mark" | sha256sum | cut -d' ' -f1)
[ "$got" = "$(sha256sum "$mark" | cut -d' ' -f1)" ] || die "nginx serves a different /.theme/$mark"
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
