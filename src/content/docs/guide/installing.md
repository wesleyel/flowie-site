---
title: Install & Update Flowie
description: Choose Stable, RC or Nightly, install Flowie for your platform, and update safely without changing your outline.
---

Start from the [download center](/download/). Use **Stable** for your everyday outline; opt into **RC** if you want to test upcoming changes. All open-source desktop packages are free.

## Choose your channel

| Channel | What you receive | Best for |
|---|---|---|
| **Stable** | The newest published final version (`X.Y.Z`), including patch fixes | Everyday use |
| **RC** | The newest final release or release candidate (`X.Y.Z-rc.N`) by version order | Testing upcoming features and fixes; back up first |
| **Nightly** | Experimental builds from the main development branch, separate from tagged releases | Advanced testing with isolated data |

RC also receives final releases. If there is no newer candidate, the RC channel follows Stable until the next candidate appears. Stable never receives an RC. There is no separate Alpha or Beta desktop channel.

:::caution
Nightly staging in CI does not mean a build is publicly available. Check the [Nightly section on the download page](/download/#nightly) for an approved package. Do not substitute an RC or Stable package for Nightly. Switching to or from Nightly requires a compatible manual installation; keep test data separate.
:::

## Install for your platform

| Platform | Recommended installation | Updates |
|---|---|---|
| macOS 13+, Apple silicon or Intel | [Homebrew](#homebrew-on-macos) or signed, notarized [DMG](/download/#macos) | Direct DMG: in-app; Homebrew: matching cask |
| Windows 10/11, x64 | Per-user [installer or portable ZIP](/download/#windows) | Direct desktop updater |
| Linux x86_64, glibc 2.35+ | [AppImage or tar.gz](/download/#linux) | Direct desktop updater |
| Mac, iPhone, iPad | [App Store](https://apps.apple.com/app/id6835913837), with private iCloud sync as available | App Store |
| Browser | [Open Flowie](/app/) (rolling preview) | Website build |

Windows and Linux desktop builds are still previews, even when downloaded from the Stable release channel. ARM64 desktop packages for either platform are not currently offered. The ARM64 Docker image is for the separate [sync server](/guide/sync/). Package-manager validation for additional repositories is not the same as public availability.

### Homebrew on macOS

Choose only one cask. They install the same application at `/Applications/Flowie.app`, share the open-source edition's data directory, and conflict with each other.

**Stable (recommended)**

```bash
brew install --cask wesleyel/tap/flowie
brew upgrade --cask wesleyel/tap/flowie
```

**RC (opt-in testing)**

```bash
brew install --cask wesleyel/tap/flowie@rc
brew upgrade --cask wesleyel/tap/flowie@rc
```

:::tip[Homebrew 6 trust]
A fully qualified install as shown above trusts only the named cask. If an existing installation or a short-name command reports that its cask is untrusted, grant trust to the specific cask you intend to use, not the entire tap:

```bash
brew trust --cask wesleyel/tap/flowie
# Or, for the RC cask:
brew trust --cask wesleyel/tap/flowie@rc
```

See Homebrew's [Tap Trust documentation](https://docs.brew.sh/Tap-Trust) for details. Older Homebrew versions may not have the `brew trust` command.
:::

Homebrew owns updates to an app it installed. Use the matching `brew upgrade --cask` command rather than replacing that copy from inside Flowie. If an older Flowie build still offers automatic updates, turn those off for a Homebrew-owned copy.

### Direct desktop packages

Use the package for your OS and architecture from the [Stable](/download/) or [RC](/download/#rc) download section. When available, compare the archive or installer with the release's SHA-256 checksums before running it. The Windows installer installs for the current user; the portable ZIP is an alternative. Keep using the same installation type to update.

Direct desktop builds containing the 1.3.1 RC channel interface let you choose **Stable**, **RC**, or **Nightly** in **Settings → About**. Older builds may instead have a prerelease toggle. Changing channels never forces a downgrade: if the installed RC is newer, Stable will not replace it with an older release.

### App Store and browser

The App Store edition is a separate distribution path with Apple-managed updates. For invited testers, [TestFlight](https://developer.apple.com/testflight/) is Apple's preview mechanism when the maintainer makes a build available. No active public TestFlight invitation is implied by this guide. Desktop RC and Nightly installers do not update the App Store edition.

The [browser app](/app/) is a continuously updated preview from the main branch, not the desktop RC or Nightly channel. For local storage and offline backups, see [Sync & Self-Hosting](/guide/sync/#in-a-browser-preview).

## Switch safely without losing data

1. Quit Flowie and back up the [local database, images and settings](/guide/usage/#where-data-lives). An exported `.flowie` package is another way to keep a portable copy.
2. For Homebrew, uninstall the cask you **currently** use, without `--zap`. For example, to switch from Stable to RC:

   ```bash
   brew uninstall --cask wesleyel/tap/flowie
   brew install --cask wesleyel/tap/flowie@rc
   ```

3. To return to Stable, wait until the available Stable version is not older than your installed RC and is compatible with your data. Uninstall `wesleyel/tap/flowie@rc` without `--zap`, then install `wesleyel/tap/flowie`.
4. Do not install a second copy over the Mac App Store edition. Those editions use separate storage paths; follow the [data migration instructions](/guide/usage/#where-data-lives) if you need to move your outline.
5. For Nightly or an unproven downgrade, use a separate test database or a verified compatible backup rather than your everyday outline.

:::danger
`brew uninstall --zap` can remove Flowie's outline data. It is not part of a channel switch.
:::

Next: [Getting Started](/guide/getting-started/) · [Using Flowie](/guide/usage/) · [Release notes](/changelog/)
