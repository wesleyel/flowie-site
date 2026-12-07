# Flowie Website & Documentation (`flowie.org`)

Official bilingual (`en` + `zh-CN`) website, user & build documentation, statically indexed download center, changelog timeline, and RSS feeds for [Flowie](https://github.com/wesleyel/flowie), built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build).

## Architecture

- **Zero dual-maintenance**: `scripts/sync-upstream.mjs` pulls `CHANGELOG.md`, `CHANGELOG.zh-CN.md`, published GitHub Releases (`src/generated/releases.json`), and the prebuilt WebAssembly app (`public/app/`) from `wesleyel/flowie` at build time.
- **Static downloads**: Every version and asset link on `/download/` and `/zh-cn/download/` is baked into static HTML during CI — visitors' browsers never hit `api.github.com/repos/.../releases`.
- **Full-text search**: Pagefind indexes both English and Simplified Chinese documentation and changelogs (`⌘K` / `Ctrl+K`).
- **Community Q&A**: Starlight documentation pages embed [Giscus](https://giscus.app) backed by [wesleyel/flowie Discussions](https://github.com/wesleyel/flowie/discussions), sharing threads across English and Chinese versions of the same guide.

## Commands

```bash
npm install
npm run dev       # syncs upstream (from ../flowie if present, else GitHub) and starts Astro dev server
npm run build     # syncs upstream, builds dist/ + Pagefind index, and verifies all internal links & #fragments
npm run preview   # serves dist/ locally
```

## Deploying on Cloudflare Pages (`flowie.org`)

1. Push this repository to `https://github.com/wesleyel/flowie-site`.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select `wesleyel/flowie-site`:
   - **Production branch**: `main`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - *(Node 22 is selected automatically via `.node-version`.)*
3. Under **Custom domains**, bind `flowie.org` (and optionally redirect `www.flowie.org` → `flowie.org`).
4. Under **Settings → Builds & deployments → Deploy hooks**, create a hook (e.g. `upstream-release`) and add its URL as the `FLOWIE_SITE_DEPLOY_HOOK` repository secret in `wesleyel/flowie` so new Flowie releases and `web/dist` updates automatically rebuild `flowie.org`.
