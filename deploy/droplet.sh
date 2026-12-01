#!/usr/bin/env bash
# Install on the existing Ubuntu Tanner Droplet, or run from its systemd timer.
set -euo pipefail

repository=https://github.com/Embee-hack/Tanner_greenhouses
base=/opt/tanner-deploy
legacy=/srv/tanner/app

activate() {
  ln -sfnT "$1" "$base/$2.next"
  mv -Tf "$base/$2.next" "$base/$2"
}

healthy() {
  systemctl is-active --quiet tanner.service &&
    curl -fsS --max-time 4 http://127.0.0.1:3001/api/health | jq -e '.ok == true' >/dev/null &&
    curl -fsS --max-time 4 http://127.0.0.1:3001/ | cmp -s - "$base/current/dist/index.html"
}

install_timer() {
  # The existing service owns the database credentials, port and uploads path.
  command -v git >/dev/null || apt-get install -y git
  command -v jq >/dev/null || apt-get install -y jq
  test -f /etc/tanner/tanner.env
  test -f "$legacy/dist/index.html"
  test "$(systemctl show -p User --value tanner.service)" = tanner
  install -d -m 0755 "$base/releases" /etc/systemd/system/tanner.service.d
  install -m 0755 "$0" /usr/local/sbin/tanner-release-update
  if [[ ! -L $base/stable ]]; then activate "$legacy" stable; fi
  if [[ ! -L $base/current ]]; then activate "$(readlink -e "$base/stable")" current; fi
  cat > /etc/systemd/system/tanner.service.d/release.conf <<'UNIT'
[Service]
WorkingDirectory=/opt/tanner-deploy/current
ExecStart=
ExecStart=/usr/bin/node server/index.js
UNIT
  cat > /etc/systemd/system/tanner-release.service <<'UNIT'
[Unit]
Description=Install the tested GitHub release for Tanner
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/tanner-release-update update
TimeoutStartSec=15min
UNIT
  cat > /etc/systemd/system/tanner-release.timer <<'UNIT'
[Unit]
Description=Check GitHub for a new Tanner release

[Timer]
OnBootSec=1min
OnUnitInactiveSec=2min
AccuracySec=10s

[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload
  systemctl enable --now tanner-release.timer
  systemctl start tanner-release.service
  echo "Automatic updates enabled. Current release: $(readlink "$base/current")"
}

update_release() {
  exec 9>"$base/update.lock"
  flock -n 9 || return 0
  local stable sha destination url status stage old attempt head
  stable=$(readlink -e "$base/stable")
  if [[ $(readlink -e "$base/current") != "$stable" ]]; then
    activate "$stable" current
    systemctl restart tanner.service
  fi
  sha=$(git ls-remote --exit-code "$repository.git" refs/heads/main | cut -f1)
  [[ $sha =~ ^[0-9a-f]{40}$ ]] || return 1
  destination="$base/releases/$sha"
  [[ $stable != "$destination" ]] || return 0
  if [[ -f $base/failed && $(cat "$base/failed") == "$sha" ]]; then return 0; fi
  url="$repository/releases/download/droplet-db-$sha"
  stage=$(mktemp -d "$base/.stage.XXXXXXXX")
  # Keep the cleanup path available after this function returns.
  trap "rm -rf -- '$stage'" EXIT
  status=$(curl -sSL --max-time 30 --output "$stage/tanner.tar.gz.sha256" --write-out '%{http_code}' "$url/tanner.tar.gz.sha256")
  if [[ $status == 404 ]]; then echo "Waiting for the GitHub build of $sha"; return 0; fi
  [[ $status == 200 ]] || { echo "GitHub HTTP $status" >&2; return 1; }
  curl -fsSL --retry 2 --max-time 120 "$url/tanner.tar.gz" -o "$stage/tanner.tar.gz"
  (cd "$stage" && grep -Eq '^[0-9a-f]{64}  tanner\.tar\.gz$' tanner.tar.gz.sha256 &&
    sha256sum --check tanner.tar.gz.sha256)
  chmod 0755 "$stage"
  install -d -o tanner -g tanner "$stage/app"
  runuser -u tanner -- tar --no-same-owner -xz -C "$stage/app" < "$stage/tanner.tar.gz"
  (cd "$stage/app" && runuser -u tanner -- npm ci --omit=dev --no-audit --no-fund &&
    runuser -u tanner -- npm run db:generate)
  head=$(git ls-remote --exit-code "$repository.git" refs/heads/main | cut -f1)
  [[ $head == "$sha" ]] || { echo "A newer push is waiting"; return 0; }
  if [[ -d $destination ]]; then rm -rf -- "$destination"; fi
  mv "$stage/app" "$destination"
  # Run pending SQL with Tanner's existing database credentials while the old app serves traffic.
  systemd-run --quiet --wait --pipe --collect -p User=tanner -p Group=tanner \
    -p "WorkingDirectory=$destination" -p EnvironmentFile=/etc/tanner/tanner.env \
    /usr/bin/node prisma/deploy-migrations.cjs
  activate "$destination" current
  if systemctl restart tanner.service; then
    for attempt in {1..20}; do
      if healthy; then
        activate "$destination" stable
        echo "Deployed $sha"
        for old in "$base"/releases/*; do
          if [[ -d $old && $old != "$destination" && $old != "$stable" ]]; then rm -rf -- "$old"; fi
        done
        return 0
      fi
      sleep 2
    done
  fi
  echo "Health check failed. Restoring $stable" >&2
  echo "$sha" > "$base/failed"
  activate "$stable" current
  systemctl reset-failed tanner.service
  systemctl restart tanner.service
  return 1
}

case "${1:-}" in
  install) install_timer ;;
  update) update_release ;;
  *) echo "Usage: $0 install|update" >&2; exit 2 ;;
esac
