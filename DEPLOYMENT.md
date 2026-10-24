# LOCKIN single-workspace edition — deployment notes

## Live Netlify preview

The working preview is <https://dailytrackerlockin.netlify.app>.

It uses:

- the official `@netlify/plugin-nextjs` runtime
- Netlify Blobs for the workspace JSON when `NETLIFY_BLOBS_CONTEXT` is present
- Netlify's production context for public access; deploy previews can stay private

To deploy this branch again:

```bash
npm install
netlify link --id ad5b89d9-4001-4987-9624-be0afe986083
npm run deploy:netlify
```

`npm run deploy:netlify` runs:

```bash
netlify build --offline
netlify deploy --no-build --prod --dir .netlify/static --functions .netlify/functions-internal
```

Two details matter here:

- `netlify build --offline` avoids the local extension lookup, which can time out in some WSL/Node environments.
- Do **not** run plain `netlify deploy --no-build`. It uses `publish = ".next"` from `netlify.toml`, so the static assets land at `/static/...` instead of the `/_next/static/...` paths that the HTML requests. Pointing `--dir` at `.netlify/static`, which the Next.js plugin produces, keeps the correct `_next` prefix.

The Next.js runtime plugin is included as a dev dependency.

The Blob store is named `lockin`, with key `workspace`. To seed or back it up from the CLI:

```bash
netlify blobs:set lockin workspace --input .lockin-data/data.json --force
netlify blobs:get lockin workspace --output ./lockin-backup.json
```

There is no login. Anyone who can open the production URL can edit the same workspace. Add real authentication and per-user storage before sharing it publicly.

## Recommended local mode

```bash
npm install
npm run build
npm start
```

The app is available at <http://localhost:3000>.

Data is stored in `.lockin-data/data.json` beside the project unless `LOCKIN_DATA_DIR` is set. Back it up before moving machines.

## VPS with persistent storage

Use any Node 22 host that provides a persistent disk:

1. Copy or clone the project.
2. Run `npm ci` and `npm run build`.
3. Set `LOCKIN_DATA_DIR` to a private directory on the persistent volume.
4. Run `npm start` behind a reverse proxy such as Caddy or nginx.
5. Restrict access with the proxy or a private network if the VPS is public.

Example:

```bash
LOCKIN_DATA_DIR=/var/lib/lockin PORT=3000 npm start
```

## Serverless caveat

Do not deploy the file-backed mode to a serverless host without a durable storage adapter. Netlify works only because this branch uses Netlify Blobs. Vercel, Cloudflare Pages and similar platforms would need their own object-store adapter; the local JSON file is not durable there.

## Backups

- Use **Settings → Export data** to download JSON/CSV.
- Copy `.lockin-data/data.json` while the app is stopped.
- Keep the data directory private; it contains personal daily records.

## AI narration

Disabled by default. Enabling `ENABLE_AI_INSIGHTS=true` with a provider key sends recap statistics and notes to the configured external provider. Leave it off for a fully local workspace.
