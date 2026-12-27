import { useState } from 'preact/hooks'
import { I, Button, Tool, Blank, Product, Faces, useApp, Field, saveFile } from './ui.jsx'
import { decimal, catName } from './model.mjs'
import { csv, csvRows } from './data.mjs'
import { KPIs, Trend, Breakdown } from './charts.jsx'
export function Overview() {
  return (
    <>
      <KPIs />
      <div class="charts">
        <Trend />
        <Breakdown />
      </div>
      <Records top />
    </>
  )
}
export const listRows = (db, stats) =>
  db.products.map((p) => ({
    p,
    units: 0,
    revenue: 0,
    profit: 0,
    spent: 0,
    margin: null,
    ...stats.products.get(p.id),
  }))
export const productCSV = (data, currency) =>
  csv([
    ['product', 'sku', 'units', 'revenue', 'costs', 'profit', 'margin_pct', 'currency'],
    ...data.map((x) => [
      x.p?.name || 'Store expenses',
      x.p?.sku,
      x.units,
      decimal(x.revenue),
      decimal(x.spent),
      decimal(x.profit),
      x.margin?.toFixed(2),
      currency,
    ]),
  ])
export function Records({ top = false, sales = false }) {
  const { db, stats, open, t, money, date, num, currency, range } = useApp()
  const [query, search] = useState(''),
    [type, filter] = useState('all'),
    [[sort, dir], order] = useState([sales ? 'date' : 'profit', -1]),
    [page, set] = useState(0)
  const map = new Map(db.products.map((p) => [p.id, p]))
  let rows = sales ? stats.entries.map((e) => ({ ...e, p: map.get(e.product) })) : listRows(db, stats)
  if (top) rows = rows.filter((x) => stats.products.has(x.p.id))
  const val = (x) => (sort === 'product' ? x.p?.name || '' : x[sort])
  rows = rows
    .filter(
      (x) =>
        [x.p?.name, x.p?.sku, x.note].join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
        (type === 'all' ||
          (sales
            ? x.type === type
            : type === 'loss'
              ? x.profit < 0
              : type === 'profit'
                ? x.profit > 0
                : !x.units)),
    )
    .sort((a, b) => {
      const v = val(a),
        w = val(b)
      return v == null
        ? w == null
          ? 0
          : 1
        : w == null
          ? -1
          : dir * (typeof v === 'string' ? v.localeCompare(w) : v - w)
    })
  const size = top ? 5 : 12,
    pages = Math.ceil(rows.length / size),
    index = Math.max(0, Math.min(pages - 1, page))
  const fields = [
    ...(sales ? [['date', 'Date|Datum']] : []),
    ['product', sales ? 'Product or expense|Produkt oder Ausgabe' : 'Product|Produkt'],
    ['units', 'Units sold|Verkäufe'],
    ['revenue', 'Revenue|Umsatz'],
    ['spent', 'Total costs|Kosten'],
    ['profit', 'Net profit|Gewinn'],
    ['margin', 'Margin|Marge'],
  ]
  const edit = (x) =>
    sales
      ? open({ kind: x.type, entry: db.entries.find((e) => e.id === x.id) })
      : open({ kind: 'detail', p: x.p })
  const byId = new Map(db.entries.map((e) => [e.id, e]))
  const download = () =>
    saveFile(
      (sales ? 'Sales-' : 'Results-') + range.to + '.csv',
      sales
        ? csv(
            csvRows(
              db,
              'entries',
              rows.map((x) => byId.get(x.id)),
            ),
          )
        : productCSV(rows, currency),
    )
  return (
    <section class="card records">
      <div class="panelH">
        {top ? (
          <>
            <h2>{t('Top products|Top-Produkte')}</h2>
            <a class="view" href="#products">
              {t('View all products|Alle Produkte')}
            </a>
          </>
        ) : (
          <>
            <label class="search">
              <I n="Search" />
              <input
                type="search"
                aria-label={t('Search|Suchen')}
                placeholder={t(
                  sales
                    ? 'Search sales & expenses|Buchungen suchen'
                    : 'Search products or SKU|Produkt oder SKU suchen',
                )}
                value={query}
                onInput={(e) => {
                  search(e.target.value)
                  set(0)
                }}
              />
            </label>
            <div class="actions">
              <Field
                aria-label={t('Filter|Filtern')}
                value={type}
                onChange={(v) => {
                  filter(v)
                  set(0)
                }}
                options={(sales
                  ? [
                      ['all', 'All entries|Alle Buchungen'],
                      ['sale', 'Sales|Verkäufe'],
                      ['expense', 'Expenses|Ausgaben'],
                    ]
                  : [
                      ['all', 'All products|Alle Produkte'],
                      ['profit', 'Profitable|Profitabel'],
                      ['loss', 'Losses|Verluste'],
                      ['inactive', 'No sales|Keine Verkäufe'],
                    ]
                ).map(([v, s]) => [v, t(s)])}
              />
              <Tool
                i="Upload"
                label="Import CSV|CSV importieren"
                onClick={() => open({ kind: 'import', type: sales ? 'entries' : 'products' })}
              />
              <Tool
                i="Download"
                label="Export filtered CSV|Gefilterte CSV exportieren"
                disabled={!rows.length}
                onClick={download}
              />
            </div>
          </>
        )}
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              {fields.map(([k, label]) => (
                <th
                  key={k}
                  class={['product', 'date'].includes(k) ? 'start' : ''}
                  aria-sort={sort === k ? (dir === 1 ? 'ascending' : 'descending') : 'none'}
                >
                  <button
                    onClick={() => {
                      order([k, sort === k ? -dir : k === 'product' ? 1 : -1])
                      set(0)
                    }}
                  >
                    {t(label)}
                    <I s={14} n={sort === k ? (dir === 1 ? 'ArrowUp' : 'ArrowDown') : 'ArrowUpDown'} />
                  </button>
                </th>
              ))}
              <th aria-label={t('Options|Optionen')} />
            </tr>
          </thead>
          <tbody>
            {rows.slice(index * size, (index + 1) * size).map((x) => (
              <tr key={sales ? x.id : x.p.id} onClick={() => edit(x)}>
                {sales && <td class="start">{date(x.date, true)}</td>}
                <td class="start">
                  <button class="prodLink">
                    <Product p={x.p} sub={!sales || (x.type === 'sale' && !x.note)} />
                    {sales && (x.note || x.type === 'expense') && (
                      <small class="note">
                        {x.type === 'expense' ? t(catName[x.bucket]) + ' · ' : ''}
                        {x.note}
                      </small>
                    )}
                  </button>
                </td>
                <td>{num(x.units)}</td>
                <td>{money(x.revenue)}</td>
                <td>{money(x.spent)}</td>
                <td class={x.profit < 0 ? 'negative profit' : 'profit'}>{money(x.profit)}</td>
                <td>
                  <Faces val={x.margin} />
                </td>
                <td class="opt" onClick={(e) => e.stopPropagation()}>
                  <Tool
                    i={sales ? 'Pencil' : 'Ellipsis'}
                    label={sales ? 'Edit entry|Buchung bearbeiten' : 'Product details|Produktdetails'}
                    onClick={() => edit(x)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <Blank>
          {t('No matching records for this period.|Keine passenden Daten für diesen Zeitraum.')}
          {top && (
            <Button small i="Store" onClick={() => open({ kind: 'settings' })}>
              {t('Set up store|Shop einrichten')}
            </Button>
          )}
        </Blank>
      )}
      {!top && (
        <div class="pager">
          <span>
            {num(rows.length)} {t(rows.length === 1 ? 'result|Ergebnis' : 'results|Ergebnisse')}
          </span>
          {pages > 1 && (
            <div class="actions">
              <Tool
                i="ChevronLeft"
                label="Previous|Zurück"
                disabled={!index}
                onClick={() => set(index - 1)}
              />
              {index + 1} / {pages}
              <Tool
                i="ChevronRight"
                label="Next|Weiter"
                disabled={index + 1 === pages}
                onClick={() => set(index + 1)}
              />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
