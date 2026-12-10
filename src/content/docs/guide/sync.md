---
title: Sync & Self-Hosting
description: Sync Flowie across desktop and browser devices with a self-hosted flowie-server Docker container, or use iCloud on App Store builds.
---

Your outline is always stored locally first. To keep multiple devices in step without accounts or vendor lock-in, Flowie offers two sync paths:

> **Syncing only across Mac, iPhone, and iPad?** The [App Store edition](https://apps.apple.com/app/id6835913837) (a one-time Universal Purchase, no subscription) syncs automatically through **iCloud** with no server to run. To sync Windows, Linux, or browser builds, deploy `flowie-server` below.

Open **Settings → Sync** and pick a backend:

- **iCloud**: Included in the [App Store edition](https://apps.apple.com/app/id6835913837) across Mac, iPhone, and iPad.
- **My own server (`flowie-server`)**: Supported on every desktop build (macOS, Windows, Linux) and the browser version.

## Sync with your own server (`flowie-server`)

`flowie-server` stores records and image blobs without inspecting your workflow. Every client merges changes **field by field** using Hybrid Logical Clocks (HLC), so offline edits and simultaneous changes across devices converge cleanly.

### Run with Docker (recommended)

Multi-arch images (`linux/amd64` and `linux/arm64`) are published to GitHub Container Registry at `ghcr.io/wesleyel/flowie-server`.

With the repository's [`docker/docker-compose.yml`](https://github.com/wesleyel/flowie/blob/main/docker/docker-compose.yml):

```bash
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml exec flowie-server flowie-server token add laptop   # one token per device, shown once
```

Or directly with `docker run`:

```bash
docker run -d --name flowie-server --restart unless-stopped \
  -p 127.0.0.1:8787:8787 -v flowie-data:/data \
  ghcr.io/wesleyel/flowie-server:latest

docker exec flowie-server flowie-server token add laptop
```

`flowie-server` listens over plain HTTP on `127.0.0.1:8787` by default. Place a TLS reverse proxy in front (for example Caddy) so devices connect over `https://`:

```text
# Caddyfile
sync.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

Every issued token has read and write access to the outline stored on that server. Manage tokens any time with `token list` and `token revoke <name>`.

### Run from source

```bash
cargo build --release -p flowie-server
./target/release/flowie-server token add laptop
./target/release/flowie-server serve --listen 127.0.0.1:8787
```

Available flags:

- `--db PATH` — SQLite database path (default `flowie-server.sqlite`)
- `--blobs DIR` — directory for synced image attachments (default `blobs`)
- `--listen ADDR` — bind address (default `127.0.0.1:8787`)
- `--web DIR` — optionally host a static browser build (e.g. `web/dist`) from the same origin

### Turn on sync in Flowie

In **Settings → Sync**, select **My own server** and enter your `https://` server URL and device token. The top-bar cloud indicator shows live sync status; offline edits queue automatically and sync when connectivity returns.

- **Pre-sync safety backup**: Before the very first sync, Flowie saves a local snapshot as `flowie.sqlite.before-sync-<timestamp>`.
- **Conflict copies**: If two devices edit the exact same bullet text concurrently while offline, the winning version stays inline and the losing text is preserved under **Settings → Sync → Conflict copies** so nothing is ever lost.
- **Start over from the server**: Replaces this device's local outline with the server copy while backing up the old local database to `flowie.sqlite.replaced-<timestamp>`.
- **Per-device view state**: Collapsed bullets, active page, and scroll position stay local to each device.

## In a browser (preview)

[https://flowie.org/app/](/app/) runs in your browser with no server required, storing your outline and images inside the browser's Origin Private File System (**OPFS**). It works offline and can be installed as a standalone PWA. Enable **Settings → Sync** as above to sync it with your `flowie-server`.

You can also self-host the web app by building `web/dist` (`cargo xtask web build`) and serving it from any HTTPS static host or via `flowie-server serve --web web/dist`.

> **Tip**: Some browsers evict site storage after extended inactivity unless installed as a PWA (for example Safari after 7 days unused). Install the PWA, connect a sync server, or export periodic backups. In private/incognito windows where OPFS is unavailable, **Settings → About** displays *In memory (not saved)*.

## iCloud (App Store editions)

The Mac (macOS 14+), iPhone, and iPad Universal Purchase edition on the [App Store](https://apps.apple.com/app/id6835913837) syncs automatically through your private iCloud database with encrypted fields (on Mac, select **iCloud** in **Settings → Sync**; on iPhone and iPad, signing in to iCloud enables it automatically). Open-source desktop builds (GitHub Releases, Homebrew, or source) do not carry Apple CloudKit entitlements and use `flowie-server` instead. Signing out of iCloud pauses sync while keeping your local outline intact on the device.
