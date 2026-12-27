import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Papa from 'papaparse'
import {
  sale,
  cents,
  plan,
  period,
  previous,
  summary,
  series,
  validate,
  decimal,
  validDate,
  shift,
  empty,
  basePlan,
  zeros,
  day,
  currencies,
} from './model.mjs'
import { demo, parseCSV, csvRows, csv } from './data.mjs'
const now = '2026-03-01'
const read = (file) => fs.readFileSync(file, 'utf8')
function setup() {
  const db = empty('USD')
  db.products = parseCSV(db, 'products', read('products.csv'))
  db.entries = parseCSV(db, 'entries', read('sales.csv'), now)
  return validate(db)
}
const span = { from: '2026-01-02', to: '2026-01-02' }
test('money input accepts comma decimals and rejects invalid values', () => {
  assert.equal(cents('0,05'), 5)
  assert.equal(cents('.2'), 20)
  for (const n of ['-2', '1e9', 'one', '1.009', '1,200.3', '', Infinity, null])
    assert.throws(() => cents(n))
})
test('sell two, discount then fee, refund once', () => {
  const x = sale({
    ...zeros,
    price: '100',
    cost: '35',
    shipping: '5',
    ads: '10',
    rate: '5',
    flat: '0.3',
    discount: '10',
    refund: '5',
    qty: 2,
  })
  assert.equal(x.revenue, 17500)
  assert.equal(x.fee, 960)
  assert.equal(x.profit, 6540)
  assert.equal(x.margin.toFixed(1), '37.4')
})
test('half cents round up per unit and fees apply after discounts', () => {
  const x = sale({ ...zeros, qty: 3, price: '0.05', discount: 50, rate: 25 })
  assert.equal(x.revenue, 6)
  assert.equal(x.fee, 3)
  assert.equal(x.profit, 3)
})
test('over-refunds, invalid rates and units are blocked', () => {
  for (const bad of [
    { qty: 0 },
    { qty: 1.5 },
    { qty: 10001 },
    { refund: '59.01' },
    { discount: '100.01' },
    { rate: 101 },
  ])
    assert.throws(() => sale({ ...basePlan(), qty: 1, ...bad }))
})
test('zero revenue preserves losses without a fictitious margin', () => {
  const x = sale({ ...zeros, qty: 2, cost: '1', price: '4', refund: 8 })
  assert.equal(x.profit, -200)
  assert.equal(x.margin, null)
})
test('guide examples reconcile margin, markup and break-even units', () => {
  const p = { ...basePlan(), ...zeros, qty: 1, fixed: 0 }
  assert.equal(plan({ ...p, price: '80', cost: 32, shipping: 6, flat: 4, ads: 10 }).margin, 35)
  const x = plan({ ...p, price: '90', cost: 60, shipping: 9 })
  assert.equal(x.markup, 50)
  assert.equal(x.margin.toFixed(1), '23.3')
  assert.equal(plan({ ...p, price: 40, cost: 25, fixed: 320 }).breakeven, 22)
})
test('rounded fee allows break-even one cent below the unrounded estimate', () => {
  const p = basePlan(),
    x = plan(p)
  assert.equal(x.breakPrice, 3663)
  assert.equal(x.targetPrice, 4972)
  assert.equal(plan({ ...p, price: '36.63' }).profit, 0)
  assert.equal(plan({ ...p, price: '36.62' }).profit, -100)
  assert.equal(plan({ ...p, price: '49.72' }).margin, 25)
})
test('inverse price agrees with exhaustive search for 250 fee and discount combinations', () => {
  for (let i = 0; i < 250; i++) {
    const c = (i % 71) + 1,
      q = (i % 9) + 1,
      f = i % 13,
      r = (i * 379) % 3100,
      d = (i * 53) % 3800,
      t = (i * 137) % 4700
    const p = {
      ...zeros,
      cost: decimal(c),
      qty: q,
      fixed: decimal(f),
      target: decimal(t),
      rate: decimal(r),
      discount: decimal(d),
    }
    const x = plan(p)
    for (const [target, key] of [
      [0, 'breakPrice'],
      [t, 'targetPrice'],
    ]) {
      let price = 1
      while (price < 2000) {
        const revenue = price - Math.round((price * d) / 10000),
          fee = Math.round((revenue * r) / 10000)
        if (revenue > 0 && ((revenue - fee - c) * q - f) * 10000 >= target * revenue * q) break
        price++
      }
      assert.equal(x[key], price, 'case ' + i + ' ' + key)
    }
  }
})
test('impossible forecasts and negative contribution', () => {
  const x = plan({ ...basePlan(), price: '1', rate: 45, target: 55 })
  assert.equal(x.targetPrice, null)
  assert.equal(x.breakeven, null)
  assert(x.maxAd < 0)
  assert.equal(plan({ ...basePlan(), discount: 100 }).breakPrice, null)
})
test('periods include both endpoints and leap day', () => {
  const range = period('7', '2024-03-03')
  assert.equal(range.from, '2024-02-26')
  assert.equal(previous(range).to, '2024-02-25')
  assert.equal(shift('2024-02-28', 1), '2024-02-29')
  assert(!validDate('2026-02-29'))
  assert(!validDate('2026-2-29'))
})
test('StockFlow inventory import excludes quantity and rejects mixed currency', () => {
  const db = empty('EUR')
  const products = parseCSV(
    db,
    'products',
    'name,sku,quantity,cost,price,currency\nBin,ABC,300,1.10,2.50,EUR',
  )
  assert.equal(products[0].cost, '1.10')
  assert(!('qty' in products[0]))
  assert.throws(() => parseCSV(db, 'products', 'name,sku,quantity,cost,price,currency\nBin,ABC,20,1,3,USD'))
})
test('sales retain recorded costs and store expenses stay separate', () => {
  const d = setup(),
    stats = summary(d, span)
  assert.equal(stats.total.revenue, 10000)
  assert.equal(stats.products.get(d.products[0].id).profit, 3080)
  assert.equal(stats.total.profit, 2580)
  assert.equal(stats.total.spent, 7420)
  d.products[0].cost = 400
  assert.equal(summary(d, span).total.profit, 2580)
  assert.equal(summary(d, previous(span)).total.revenue, 0)
})
test('weekly chart buckets reconcile with daily data and the dashboard', () => {
  const db = demo('de', now),
    range = period('90', now),
    stats = summary(db, range)
  for (const step of [1, 7, 30])
    for (const field of ['revenue', 'profit', 'units', 'spent'])
      assert.equal(
        series(stats, range, step).reduce((s, x) => s + x[field], 0),
        stats.total[field],
      )
  assert.equal(stats.total.profit, stats.total.revenue - stats.total.spent)
})
test('duplicate IDs, missing products and bad backups rejected', () => {
  const db = setup()
  assert.throws(() => parseCSV(db, 'entries', read('sales.csv'), now))
  assert.throws(() => parseCSV(db, 'products', read('products.csv')))
  for (const changes of [
    { schema: 2 },
    { products: [] },
    { entries: [...db.entries, db.entries[0]] },
    { currency: 'BAD' },
    { entries: [{ ...db.entries[0], date: '2024-99-99' }] },
  ])
    assert.throws(() => validate({ ...db, ...changes }))
})
test('invalid import leaves original data intact', () => {
  const d = setup(),
    snapshot = structuredClone(d)
  assert.throws(() =>
    parseCSV(d, 'entries', 'date,sku,qty\n2026-02-15,MUG-01,2\n2026-02-15,missing,1', now),
  )
  assert.deepEqual(d, snapshot)
})
test('catalog and entry CSV round-trip reconciles reporting totals', () => {
  const d = demo('en', now),
    x = empty('USD')
  for (const kind of ['products', 'entries'])
    x[kind] = parseCSV(x, kind, csv(csvRows(d, kind, d[kind])), now)
  const r = period('90', now)
  assert.deepEqual(summary(d, r).total, summary(x, r).total)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(d))), d)
})
test('CSV quotes fields and guards against formula-like strings', () => {
  const row = Papa.parse(csv([['Test, item', ' =SUM(A1)', '+3+2', '-1.23', '"quoted"']])).data[0]
  assert.deepEqual(row, ['Test, item', "' =SUM(A1)", "'+3+2", '-1.23', '"quoted"'])
})
test('all supported currencies have two decimal places', () => {
  assert.equal(currencies.length, 19)
  for (const currency of currencies)
    assert.equal(
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits,
      2,
    )
})
