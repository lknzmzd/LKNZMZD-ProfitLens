import Papa from 'papaparse'
import {
  id,
  shift,
  day,
  zeros,
  basePlan,
  empty,
  fields,
  validate,
  check,
  translate,
  skuKey,
  result,
  plan,
  decimal,
} from './model.mjs'
const items = [
  ['Studio Headphones|Studio-Kopfhörer', 'HP-100', 129, 55, 7, 17, 6.8],
  ['Cloud Runner Sneakers|Cloud Laufschuhe', 'SN-205', 99, 42, 8, 14, 7.8],
  ['Steel Water Bottle|Edelstahlflasche', 'BT-310', 34, 11, 4, 4, 5],
  ['Canvas Backpack|Canvas-Rucksack', 'BP-450', 79, 31, 6, 9, 7],
  ['Active Smartwatch|Active Smartwatch', 'SW-530', 119, 60, 5, 21, 6.2],
  ['Mini Speaker|Mini-Lautsprecher', 'SP-611', 49, 24, 4, 6, 7],
]
export const pick = (o) => Object.fromEntries(fields.map((k) => [k, o[k]]))
export function demo(lang = 'en', now = day()) {
  const db = empty(lang === 'de' ? 'EUR' : 'USD'),
    t = (s) => translate(s, lang)
  db.products = items.map(([name, sku, price, cost, shipping, ads, rate], photo) => ({
    id: id(),
    name: t(name),
    sku,
    photo,
    ...zeros,
    price,
    cost,
    shipping,
    ads,
    rate,
    other: '2.20',
    flat: '0.30',
  }))
  const counts = [
    12, 15, 14, 18, 16, 13, 16, 18, 23, 20, 19, 24, 22, 17, 19, 23, 26, 21, 18, 22, 25, 24, 29, 25, 22, 24,
    28, 27, 30, 34,
  ]
  for (let j = 0; j < 90; j++) {
    const i = j % 30,
      weight = j < 30 ? 1 : j < 60 ? 0.82 : 0.68
    const q = Math.round(counts[29 - i] * weight)
    const parts = [0.25, 0.18, 0.23, 0.13, 0.09]
    let left = q
    for (const [k, p] of db.products.entries()) {
      const units =
        k === 5 ? left : Math.max(1, Math.round(q * parts[k] + 0.6 * Math.sin(i + k * 3 + j * 0.26)))
      left -= units
      if (units <= 0) continue
      db.entries.push({
        ...pick(p),
        id: id(),
        product: p.id,
        type: 'sale',
        date: shift(now, -j),
        qty: String(units),
        note: '',
        refund: '0',
        ads: (p.ads * ((j < 30 ? 1 : 1.28) + 0.32 * Math.sin(i * 1.14) + 0.13 * Math.cos(i * 3))).toFixed(
          2,
        ),
        discount: (i + k) % 8 === 0 ? '10' : '0',
      })
    }
  }
  db.plans = [
    { ...basePlan(), ...pick(db.products[0]), id: id(), name: t('Regular price|Normalpreis') },
    {
      ...basePlan(),
      ...pick(db.products[0]),
      discount: '10',
      qty: '135',
      id: id(),
      name: t('Holiday offer|Saisonangebot'),
    },
  ]
  return validate(db)
}
export const csvRows = (db, kind, rows) => {
  const byId = new Map(db.products.map((p) => [p.id, p]))
  if (kind === 'products')
    return [
      ['name', 'sku', ...fields, 'currency'],
      ...rows.map((p) => [p.name, p.sku, ...fields.map((k) => p[k]), db.currency]),
    ]
  if (kind === 'plans')
    return [
      ['name', ...fields, 'qty', 'fixed', 'target', 'revenue', 'profit', 'margin_pct', 'currency'],
      ...rows.map((p) => {
        const x = plan(p)
        return [
          p.name,
          ...fields.map((k) => p[k]),
          p.qty,
          p.fixed,
          p.target,
          decimal(x.revenue),
          decimal(x.profit),
          x.margin?.toFixed(2) ?? '',
          db.currency,
        ]
      }),
    ]
  return [
    [
      'id',
      'date',
      'type',
      'sku',
      'qty',
      ...fields,
      'refund',
      'bucket',
      'amount',
      'note',
      'currency',
      'revenue',
      'total_cost',
      'net_profit',
      'margin_pct',
    ],
    ...rows.map((e) => {
      const x = result(e)
      return [
        e.id,
        e.date,
        e.type,
        byId.get(e.product)?.sku || '',
        e.qty,
        ...fields.map((k) => e[k]),
        e.refund,
        e.bucket,
        e.amount,
        e.note,
        db.currency,
        decimal(x.revenue),
        decimal(x.spent),
        decimal(x.profit),
        x.margin?.toFixed(2),
      ]
    }),
  ]
}
export function csv(rows) {
  return (
    '\ufeff' +
    Papa.unparse(
      rows.map((row) =>
        row.map((v) =>
          typeof v === 'string' && /^\s*[=+\-@＝＋－＠]/.test(v) && !/^-\d+(\.\d+)?$/.test(v) ? "'" + v : v,
        ),
      ),
    )
  )
}
export function parseCSV(db, kind, raw, now = day()) {
  check(raw.length < 8000000)
  const res = Papa.parse(raw.replace(/^\ufeff/, ''), {
    skipEmptyLines: 'greedy',
    header: true,
    transformHeader: (s) => s.trim().toLowerCase(),
    transform: (v) => v.trim(),
  })
  const headers = res.meta.fields
  const required = kind === 'products' ? ['name', 'sku', 'cost', 'price'] : ['date', 'sku', 'qty']
  check(
    !res.errors.length &&
      res.data.length &&
      required.every((k) => headers.includes(k)) &&
      !res.meta.renamedHeaders,
    'Check CSV headings and columns. Use the template.|Spaltenüberschriften und CSV-Spalten prüfen. Vorlage verwenden.',
  )
  check(
    res.data.length + db[kind].length <= (kind === 'entries' ? 10000 : 1000),
    'Workspace row limit reached.|Zeilenlimit erreicht.',
  )
  const lookup = new Map(db.products.map((p) => [skuKey(p.sku), p]))
  const existing = new Set([...db.entries, ...db.products, ...db.plans].map((x) => x.id))
  const rows = res.data.map((r, i) => {
    try {
      check(
        !r.currency || r.currency === db.currency,
        'Currency differs from workspace.|Währung weicht ab.',
      )
      const product = lookup.get(skuKey(r.sku))
      if (kind === 'products') check(!product, 'This SKU already exists.|Diese SKU existiert bereits.')
      const key = kind === 'products' ? id() : r.id || id()
      check(!existing.has(key), 'Duplicate entry ID.|Doppelte Buchungs-ID.')
      existing.add(key)
      const amounts = {}
      for (const k of fields) amounts[k] = r[k] || product?.[k] || '0'
      if (kind === 'products') {
        const p = { id: key, name: r.name, sku: r.sku, ...amounts }
        validate({ ...empty(db.currency), products: [p] })
        lookup.set(skuKey(r.sku), p)
        return p
      }
      check(!r.type || r.type === 'sale' || r.type === 'expense')
      check(
        !r.sku || product,
        'Unknown SKU. Import products first.|Unbekannte SKU. Zuerst Produkte importieren.',
      )
      check(r.date <= now, 'Future entry date.|Buchungsdatum in der Zukunft.')
      const e = {
        id: key,
        type: r.type || 'sale',
        date: r.date,
        product: product?.id || '',
        note: r.note || '',
        ...(r.type === 'expense'
          ? { bucket: r.bucket, amount: r.amount }
          : { ...amounts, qty: r.qty, refund: r.refund || '0' }),
      }
      validate({ ...empty(db.currency), products: product ? [product] : [], entries: [e] })
      return e
    } catch (err) {
      throw Error(
        'Row ' +
          (i + 2) +
          ' · ' +
          translate(err.message) +
          '|Zeile ' +
          (i + 2) +
          ' · ' +
          translate(err.message, 'de'),
      )
    }
  })
  validate({ ...db, [kind]: [...rows, ...db[kind]] })
  return rows
}
let dbPromise
function openDB() {
  return (dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('profitlens-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('spaces')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}
async function tx(key, fn) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('spaces', 'readwrite'),
      store = transaction.objectStore('spaces'),
      req = store.get(key)
    let result, problem
    req.onsuccess = () => {
      try {
        result = fn(req.result)
        if (result !== req.result) store.put(result, key)
      } catch (e) {
        problem = e
        transaction.abort()
      }
    }
    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () =>
      reject(problem || transaction.error || Error('Unable to save.|Speichern fehlgeschlagen.'))
  })
}
export const readSpace = (space, lang) =>
  tx(space, (a) => a || (space === 'demo' ? demo(lang) : empty(lang === 'de' ? 'EUR' : 'USD')))
export const writeSpace = (space, old, fn) =>
  tx(space, (a) => {
    check(
      a && a.rev === old.rev,
      'Workspace changed in another tab. Reload before editing.|In einem anderen Tab geändert. Vor dem Bearbeiten neu laden.',
    )
    const next = structuredClone(a)
    fn(next)
    next.rev = old.rev + 1
    return validate(next)
  })
