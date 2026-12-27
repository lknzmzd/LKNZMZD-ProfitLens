# LKNZMZD ProfitLens 1.0

A free English and German web app for online sellers. Track actual sales and costs, test pricing decisions and compare up to four forecasts side by side. The app runs in the browser without registration.

[Cloudflare setup](CLOUDFLARE.md) · [Google Search launch](SEO.md) · [Example products](products.csv) · [Example transactions](sales.csv)

## First steps

1. Open the **Demo store** to explore 90 days of fictional data. Change the date range or select a cost category. Hover, touch or focus the trend chart and use the arrow keys to inspect a point.
2. Select **Demo store → Use my own data** to open a separate workspace. Set the store name and currency in **Settings** before creating products, transactions or scenarios. Choose among 19 two-decimal currencies. Each store uses one currency. No exchange rate conversion takes place.
3. Add a product under **Products**, import a catalog or create an item directly from **Add sale**. Enter amounts excluding taxes. Defaults apply to new sales. Changing a product later leaves past sale prices and costs intact.
4. Record shared costs under **Sales → Expense**. Leave **Whole store** selected for overhead. Assign an expense to one product to reduce that product's profit. Avoid entering costs already included in a sale.
5. Select a product and choose **Test price**. Change the discount, fees, quantity or ad spend in **Calculator**. Save each alternative with its own name. Open **Compare** to check how each affects profit and margin. Saved scenarios never change actual sales.
6. In **Export**, download CSV reports, print the current view or choose the browser's Save as PDF destination. The printed view shows the current table page. Use CSV for the complete selection.

## Calculation rules

- Enter per-unit values using a dot or comma decimal separator without thousands separators. Money is calculated in integer cents. Percentage amounts round half up for each unit.
- Revenue equals units times discounted selling price, less the total refund for that sale. The percentage fee uses the discounted unit price. Add the fixed fee for each unit. For a fee charged per order, divide it between items or book a separate expense.
- A refund reduces revenue on the original sale date. Unit counts, product costs and fees stay recorded. Adjust the sale manually for any reimbursed fees. Inventory returns are outside the scope of this tool.
- Dashboard net profit is a pre-tax estimate from the revenue and costs entered. It subtracts product cost, shipping, fees, ad spend, other costs and separate expenses. Whole-store costs appear in the overall result and a separate row in the profit report. Product margins exclude that shared overhead.
- Margin divides profit by revenue. Markup divides the difference between the discounted selling price and purchase cost by the purchase cost. A dash indicates a missing denominator or unavailable result. The overview compares against the preceding period of equal length. Changes in margin are percentage points.
- The forecast subtracts total fixed costs once. Break-even quantity rounds fixed costs divided by positive unit contribution up to a whole unit. A dash appears when contribution is zero or negative. The price solver tests cents after discount and fee rounding. Target and break-even prices require positive revenue and a price within the entry limit.
- Reports depend on the costs and rates supplied. Check them against actual statements. There are no live bank, marketplace or tax integrations, account subscriptions, ads or payment processing.

## CSV import

Use UTF-8. Import the [product example](products.csv) before the [sales example](sales.csv). The example transactions are dated January 2, 2026. A date range can cover up to 366 days. For a longer import the latest 366 days are shown initially.

- **Products** requires `name`, `sku`, `cost` and `price`. A StockFlow inventory CSV works directly. Stock counts are ignored. Duplicate SKUs or a conflicting currency stop the import.
- **Sales** requires columns `date`, `sku` and `qty`. Use YYYY-MM-DD. A sale references an existing SKU. Blank pricing fields use catalog defaults. An expense uses `type=expense`, a positive `amount` and a `bucket` of `cost`, `shipping`, `ads`, `fee` or `other`. Leave its SKU blank for a store-wide expense.
- Include stable, unique entry IDs when importing repeatedly. A duplicate ID rejects the batch. With no ID, a new one is generated for every row. Check the preview and number of records before importing. Calculated CSV output columns are ignored on import.

## Local data

This site uses IndexedDB and local storage. Sessions in the same browser profile and on the same origin can access the records. There is no login, cloud database or automatic backup. Clearing browser data or losing access to a device may erase records. A stale tab is blocked from overwriting newer changes.

Download a JSON file in **Settings → Backup & restore** regularly, and before changing domain or browser. Keep the unencrypted file private. At the destination, open your own store and restore the file. Restore replaces that store's contents. Keep a separate backup of the destination first. CSV exports cover individual tables. Use JSON for a complete transfer.

The workspace supports 1,000 products, 10,000 entries and 30 saved scenarios, subject to browser storage. Import files must be below 8 MB for CSV and 20 MB for JSON. Each sale or forecast allows up to 10,000 units. The per-unit price limit is 999,999.99.

## Development

Use Node.js 24 and npm at the repository root.

```sh
npm ci
npm run check
npm run dry-run
npx wrangler dev
```

Open the localhost URL printed by Wrangler. Use `/` or `/de/`. After editing, run `npm run build` to recreate `dist/`. The check command runs calculation and import tests, builds the site and verifies all 18 localized URLs. Wrangler's dry run checks deployment packaging locally.

Built with Preact, Lucide, Inter, Papa Parse, esbuild and Sharp. Third-party notices ship at `/licenses.txt`. The catalog image contains six generated product illustrations for the fictional demo store.
