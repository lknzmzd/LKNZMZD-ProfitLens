# Google Search launch checklist

## Included in the build

There are nine public paths per language. The English homepage is `/` and the German homepage is `/de/`. The remaining pages use the same path under each language root.

| Path | Visitor goal |
| --- | --- |
| `profit-margin-calculator/` | Calculate margin after recorded costs |
| `break-even-calculator/` | Find a price or volume that covers costs |
| `markup-calculator/` | Compare cost markup with sales margin |
| `marketplace-fee-calculator/` | Model percentage and per-unit selling fees |
| `discount-profit-calculator/` | Compare the effect of a sale price |
| `sales-tracker/` | Start a sales log from a product catalog |
| `help/` | Set up a workspace and transfer records |
| `privacy/` | Understand browser storage and downloads |

Each localized page contains HTML copy, internal links, a unique title and description, a self-referencing canonical URL, reciprocal English and German language links, an English x-default fallback, Open Graph metadata and JSON-LD. The homepages describe a WebApplication. Guide pages describe a WebPage. The build also creates a 1200 × 630 share image, robots.txt, sitemap.xml and a noindex error page.

The app uses hash links for workspace actions. Sales, product details, filters and pricing scenarios have no public document pages. Keep sales data out of URLs, page metadata, screenshots and example files.

## Before launch

1. Confirm the production domain in [Cloudflare setup](CLOUDFLARE.md). The default is `https://profitlens.lknzmzd.com`. Set `SITE_ORIGIN` during the build if it changes. Use `npm run check` to validate all 18 paths.
2. Check both languages on mobile and desktop. Try a calculator link, save a pricing scenario and export a sample CSV. Verify the public copy and applicable business, contact and privacy disclosures for your market.
3. Keep test hosts out of search. Restrict access or redirect duplicate hosts after setup. Maintain one production hostname with valid HTTPS.

## After the domain is live

1. In [Google Search Console](https://search.google.com/search-console), select a verified property that covers the production domain. If necessary add a domain property using Google's supplied DNS verification record, or verify the exact HTTPS URL prefix.
2. Open the public `/robots.txt` and `/sitemap.xml`. Verify every URL uses the production hostname, returns 200 and points to the correct language. Submit `https://profitlens.lknzmzd.com/sitemap.xml` in **Sitemaps**, substituting your actual host if different.
3. Use **URL Inspection** to run a live test of both homepages and key calculator pages. Review the rendered content and canonical URLs. Request indexing of the main pages. Check structured data using the [Schema.org validator](https://validator.schema.org/).
4. Review indexing, mobile usability, performance and search terms after launch. Compare the profit margin and break-even queries by language. Improve the relevant guide with worked examples based on real user questions. Keep sample figures fictional.

This setup prepares discovery and crawling. It does not submit a site automatically or guarantee indexing, rich results, rankings or revenue. The app includes no tracking scripts. Update the price metadata, disclosures and tests if the business model changes.

[Google guidance on language versions](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Building and submitting a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
