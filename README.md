# Flowie Website & Documentation (`flowie.org`)

Official bilingual (`en` + `zh-CN`) website, user & build documentation, statically indexed download center, changelog timeline, and RSS feeds for [Flowie](https://github.com/wesleyel/flowie), built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build).

## Architecture

- **Zero dual-maintenance**: `scripts/sync-upstream.mjs` pulls `CHANGELOG.md`, `CHANGELOG.zh-CN.md`, published GitHub Releases (`src/generated/releases.json`), and the prebuilt WebAssembly app (`public/app/`) from `wesleyel/flowie` at build time.
- **Release channels**: Stable uses the highest published final SemVer; RC uses the highest published final or `-rc.N` version. Both Pages and R2 publish `updates/stable.json` and `updates/rc.json`, with the legacy `latest.json` and `candidate.json` aliases. Stable never points to an RC, while RC receives final releases as they become available. The browser app remains the rolling `web-preview` build from main, separate from desktop update channels.
- **Static downloads**: Every version and asset link on `/download/` and `/zh-cn/download/` is baked into static HTML during CI — visitors' browsers never hit `api.github.com/repos/.../releases`.
- **Full-text search**: Pagefind indexes both English and Simplified Chinese documentation and changelogs (`⌘K` / `Ctrl+K`).
- **Community Discussions (`/discussions/`)**: Thin Cloudflare Pages Function (`functions/api/discussions.js`) queries GitHub GraphQL with a read-only `GH_DISSCUSSION_TOKEN` to render the thread list and 1st-floor OP Markdown, while thread detail pages (`?id=<number>`) mount [Giscus](https://giscus.app) with `mapping="number"` for comments, reactions, and GitHub OAuth sign-in.

### Nightly publishing contract

The public Nightly feed is independent of both tagged release discovery and the rolling browser preview. The site only ingests the approved `updates/nightly.json` from the configured R2 origin; `sync-r2.mjs` never writes or replaces that object. Its version must be `X.Y.Z-nightly.YYYYMMDD.RUN_NUMBER.RUN_ATTEMPT`, with `channel: "nightly"`, `published: true`, `prerelease: true`, `source: "main"`, full 40-character hex `commit`, and integer `run_number` and `run_attempt` matching the version. It must provide all six platform assets, exact versioned filenames, positive byte sizes and SHA-256 digests. Assets must reside at `<R2_PUBLIC_URL>/nightly/<version>/<filename>`, not in the tagged releases namespace.

A separate approval-gated, signed publisher is responsible for uploading complete immutable assets before atomically replacing the single Nightly pointer. CI-only `nightly-staging.json` is not public and must have `published: false` with no download links. Missing, malformed, or unpublished feeds produce no Pages Nightly manifest and no Nightly download links. Never substitute Stable/RC; Nightly installation is explicitly manual until cross-channel version/format safety is implemented.

## Commands

```bash
cp .env.example .env   # set GH_DISSCUSSION_TOKEN=... for local /api/discussions
npm install
npm run dev            # syncs upstream and starts Astro dev server (with /api/discussions middleware)
npm run build          # syncs upstream, builds dist/ + Pagefind index, and verifies all links & #fragments
npm run preview        # serves dist/ + Cloudflare Pages Function (/api/discussions) on http://127.0.0.1:4321
```

## Deploying on Cloudflare Pages (`flowie.org`)

1. Push this repository to `https://github.com/wesleyel/flowie-site`.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select `wesleyel/flowie-site`:
   - **Production branch**: `main`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Environment variables (Encrypted)**: `GH_DISSCUSSION_TOKEN` (read-only GitHub token for Discussions GraphQL)
   - *(Node 22 is selected automatically via `.node-version`, and `functions/api/discussions.js` deploys automatically as a Pages Function.)*
3. Under **Custom domains**, bind `flowie.org` (and optionally redirect `www.flowie.org` → `flowie.org`).
4. Under **Settings → Builds & deployments → Deploy hooks**, create a hook (e.g. `upstream-release`) and add its URL as the `FLOWIE_SITE_DEPLOY_HOOK` repository secret in `wesleyel/flowie` so new Flowie releases and `web/dist` updates automatically rebuild `flowie.org`.
