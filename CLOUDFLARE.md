# ProfitLens on Cloudflare Workers

Deploy a static Worker from [lknzmzd/LKNZMZD-ProfitLens](https://github.com/lknzmzd/LKNZMZD-ProfitLens). The repository contains the configuration and build scripts. Connecting the repository and enabling the production domain happen in your Cloudflare account.

## Workers Builds settings

| Setting | Value |
| --- | --- |
| Worker name | `lknzmzd-profitlens` |
| Production branch | `main` |
| Root directory | Repository root `/` |
| Build command | `npm run check` |
| Deploy command | `npx wrangler deploy` |
| Build environment | `NODE_VERSION=24` |
| Assets directory | `./dist` in `wrangler.jsonc` |
| Proposed custom domain | `profitlens.lknzmzd.com` |
| Optional build variable | `SITE_ORIGIN=https://profitlens.lknzmzd.com` |

Workers Builds installs npm dependencies using the committed lockfile. Include development dependencies for the build. No application secrets, D1, KV, R2 or Worker entry script are required. The assets directory belongs in the Wrangler configuration. Only the contents of `dist` should be served.

## Connect and launch

1. In Workers & Pages, create a Worker and choose the option to import a Git repository. Authorize the Cloudflare GitHub app for the ProfitLens repository and select it. Confirm the repository owner before proceeding.
2. Enter the settings above. If you choose a different public hostname, set `SITE_ORIGIN` **at build time** to its complete HTTPS origin without a path. This controls sitemaps, canonical links and social cards. Changing this variable does not create DNS records.
3. Save and deploy. Confirm the build log shows passing tests and verification of 18 pages. The deploy command runs only after a successful build. After connection, pushes to the production branch can update the public site.
4. Test the temporary Worker URL using the sample workspace. Check the English and German routes, price forecast, CSV and backup. Avoid entering live customer data on this temporary origin.
5. Verify the proposed hostname is free in the correct Cloudflare zone. If a record or service already uses the name, choose an unused hostname and rebuild with that origin. In the Worker's **Settings → Domains & Routes**, add a custom domain and confirm HTTPS is active.
6. Verify the production site, then disable any unnecessary public workers.dev URL or redirect it to the canonical hostname. Keep previews private where available. Follow the [Google Search checklist](SEO.md).

## Local preflight and manual alternative

```sh
npm ci
npm run check
npm run dry-run
npx wrangler dev
```

The dry run does not publish. For manual deployment instead of Git integration, sign in with `npx wrangler login`, confirm the account using `npx wrangler whoami`, then run `npx wrangler deploy` after the checks. Never commit tokens or business backups.

## Production checks and recovery

- Expect HTTP 200 on `/`, `/de/`, `/profit-margin-calculator/`, `/de/profit-margin-calculator/`, `/robots.txt`, `/social.png` and `/sitemap.xml`. An unknown path should return HTTP 404. The app uses hash navigation for the workspace. Keep static 404 handling in place.
- If the build cannot find package.json, use the repository root. If assets are missing, confirm the build succeeded and `wrangler.jsonc` points to `./dist`. A stale canonical URL requires rebuilding with the correct origin.
- A different domain gets separate browser storage. Transfer records using a private JSON backup. A Worker rollback restores the app code only. It cannot restore browser records.
- To recover from a broken rollout, roll back to the last working deployment in Cloudflare, then correct or revert the source change on GitHub before the next build.

[Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Static site routing](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/)
