export const day = () => {
  const a = new Date()
  return new Date(+a - a.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const shift = (d, i) => new Date(Date.parse(d) + i * 86400000).toISOString().slice(0, 10)
export const validDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  d >= '1900-01-01' &&
  d < '2200-01-01' &&
  Number.isFinite(Date.parse(d)) &&
  shift(d, 0) === d
export const diff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
export const id = () => crypto.randomUUID()
export const currencies = [
  'USD',
  'EUR',
  'GBP',
  'AZN',
  'TRY',
  'PLN',
  'CAD',
  'AUD',
  'CHF',
  'BRL',
  'INR',
  'NZD',
  'AED',
  'SGD',
  'CNY',
  'NOK',
  'DKK',
  'SEK',
  'ZAR',
]
export const translate = (s, lang = 'en') =>
  lang === 'de' ? s.split('|')[1] || s.split('|')[0] : s.split('|')[0]
export const categories = ['cost', 'shipping', 'fee', 'ads', 'other']
export const catName = {
  cost: 'Product costs|Warenkosten',
  shipping: 'Shipping|Versand',
  fee: 'Fees|Gebühren',
  ads: 'Advertising|Werbung',
  other: 'Other costs|Sonstiges',
}
export const fields = ['price', 'cost', 'shipping', 'ads', 'rate', 'flat', 'other', 'discount']
export const zeros = Object.fromEntries(fields.map((x) => [x, '0']))
export const empty = (currency) => ({
  schema: 1,
  rev: 0,
  currency,
  name: '',
  products: [],
  entries: [],
  plans: [],
})
export const check = (v, m = 'Invalid data. Check your entries.|Ungültige Eingaben. Bitte prüfen.') => {
  if (!v) throw Error(m)
}
export function cents(v, max = 99999999) {
  const s = String(v ?? '')
    .trim()
    .replace(',', '.')
  check(
    /^(?:[0-9]+(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$/.test(s) && s.length <= 15,
    'Enter a nonnegative amount with up to two decimals.|Nichtnegativen Betrag mit bis zu zwei Nachkommastellen eingeben.',
  )
  const [a, b = ''] = s.split('.'),
    n = Number(a + b.padEnd(2, '0'))
  check(
    n <= max,
    max === 10000
      ? 'Use a percentage from 0 to 100.|Prozentsatz zwischen 0 und 100 eingeben.'
      : 'Amount exceeds the limit.|Betrag zu groß.',
  )
  return n
}
export const decimal = (n) => (n / 100).toFixed(2)
const pct = (n, r) => Math.floor((n * r + 5000) / 10000)
function costs(o) {
  const c = {}
  for (const k of fields) {
    check(['string', 'number'].includes(typeof o[k]))
    c[k] = cents(o[k], ['rate', 'discount'].includes(k) ? 10000 : 99999999)
  }
  return c
}
function perUnit(c, p = c.price) {
  const revenue = p - pct(p, c.discount)
  const fee = pct(revenue, c.rate) + c.flat
  const spent = c.cost + c.shipping + c.ads + fee + c.other
  return { revenue, fee, spent, profit: revenue - spent }
}
const qty = (v) => {
  check(
    /^\d{1,5}$/.test(String(v)) && +v >= 1 && +v <= 10000,
    'Units must be a whole number from 1 to 10,000.|Stückzahl von 1 bis 10.000 eingeben.',
  )
  return Number(v)
}
export const margin = (n, d) => (d ? (n * 100) / d : null)
export function sale(o) {
  const c = costs(o),
    q = qty(o.qty),
    u = perUnit(c),
    refund = cents(o.refund ?? 0, 1e12)
  check(
    refund <= q * u.revenue,
    'Refund exceeds discounted revenue.|Erstattung übersteigt den Umsatz nach Rabatt.',
  )
  const revenue = q * u.revenue - refund,
    spent = u.spent * q,
    profit = revenue - spent
  return {
    revenue,
    spent,
    profit,
    units: q,
    margin: margin(profit, revenue),
    fee: u.fee * q,
    cost: c.cost * q,
    shipping: c.shipping * q,
    ads: c.ads * q,
    other: c.other * q,
  }
}
export function plan(o) {
  const c = costs(o),
    u = perUnit(c),
    q = qty(o.qty),
    fixed = cents(o.fixed, 1e10),
    target = cents(o.target, 10000),
    revenue = u.revenue * q
  const spent = q * u.spent + fixed,
    profit = revenue - spent
  // The discount and fee are rounded per item. Revenue less the fee is
  // monotonic, but the margin test can fail again at a fee step. Search
  // over discounted cents inside the tight half-cent fee rounding band.
  function goal(t) {
    if (c.discount === 10000) return null
    const base = (c.cost + c.shipping + c.ads + c.flat + c.other) * q + fixed
    const ratio = 10000 - c.rate - t
    if (ratio <= 0 && base > 0) return null
    const limit = perUnit(c, 99999999).revenue
    const unitBound = BigInt(base) * 10000n,
      half = 5000n * BigInt(q)
    const d = BigInt(Math.max(1, ratio) * q)
    const first = ratio <= 0 ? 1 : Math.max(1, Number((unitBound - half) / d))
    const last = ratio <= 0 ? 1 : Math.min(limit, Number((unitBound + half) / d) + 1)
    for (let r = first; r <= last; r++) {
      const contribution = r - pct(r, c.rate)
      if (BigInt(contribution * q - base) * 10000n < BigInt(r * q) * BigInt(t)) continue
      // First listed price p such that p minus its rounded discount reaches r.
      const price = Math.floor((r * 10000 - 5000) / (10000 - c.discount)) + 1
      if (price <= 99999999 && perUnit(c, price).revenue === r) return price
    }
    return null
  }
  return {
    revenue,
    spent,
    profit,
    margin: margin(profit, revenue),
    contribution: u.profit,
    units: q,
    unitRevenue: u.revenue,
    fee: u.fee,
    breakeven: u.profit > 0 ? Math.ceil(fixed / u.profit) : null,
    breakPrice: goal(0),
    targetPrice: goal(target),
    markup: margin(u.revenue - c.cost, c.cost),
    maxAd: u.profit + c.ads - Math.ceil(fixed / q),
  }
}
export const basePlan = () => ({
  ...zeros,
  price: '59',
  cost: '20',
  shipping: '4',
  ads: '6',
  rate: '5',
  flat: '0.30',
  other: '1',
  qty: '100',
  fixed: '350',
  target: '25',
  name: '',
})
const blankSummary = () => ({
  revenue: 0,
  profit: 0,
  spent: 0,
  units: 0,
  cost: 0,
  shipping: 0,
  ads: 0,
  fee: 0,
  other: 0,
})
export function result(e) {
  if (e.type === 'sale') return sale(e)
  const n = cents(e.amount, 1e10)
  check(
    categories.includes(e.bucket) && n > 0,
    'Choose a category and positive expense.|Kategorie und positive Ausgabe wählen.',
  )
  return { ...blankSummary(), [e.bucket]: n, spent: n, profit: -n }
}
export function period(value, now = day()) {
  if (typeof value === 'object') return value
  if (value === 'month') return { from: now.slice(0, 7) + '-01', to: now }
  const count = Number(value)
  return { from: shift(now, 1 - count), to: now }
}
export const previous = ({ from, to }) => ({ from: shift(from, -diff(to, from) - 1), to: shift(from, -1) })
export const within = (e, r) => e.date >= r.from && e.date <= r.to
export function summary(data, range) {
  const total = blankSummary(),
    products = new Map(),
    dates = new Map(),
    entries = []
  const keys = Object.keys(total)
  function add(a, x) {
    for (const k of keys) {
      a[k] += x[k]
      check(Number.isSafeInteger(a[k]), 'Totals exceed range.|Summen zu groß.')
    }
  }
  for (const e of data.entries)
    if (within(e, range)) {
      const x = result(e)
      add(total, x)
      for (const [map, key] of [
        [products, e.product],
        [dates, e.date],
      ]) {
        if (!map.has(key)) map.set(key, blankSummary())
        add(map.get(key), x)
      }
      entries.push({ ...e, ...x })
    }
  for (const v of [total, ...products.values(), ...dates.values()]) v.margin = margin(v.profit, v.revenue)
  return { total, products, dates, entries: entries.sort((a, b) => b.date.localeCompare(a.date)) }
}
export function series({ dates }, range, step = 1) {
  const rows = []
  for (let i = range.from; i <= range.to; i = shift(i, step)) {
    const row = blankSummary(),
      end = shift(i, step - 1) > range.to ? range.to : shift(i, step - 1)
    for (let d = i; d <= end; d = shift(d, 1)) {
      const v = dates.get(d)
      if (v) for (const k of Object.keys(row)) row[k] += v[k]
    }
    row.margin = margin(row.profit, row.revenue)
    rows.push({ ...row, date: i, end })
  }
  return rows
}
const txt = (x, n = 80) => typeof x === 'string' && x.length <= n && !/[\x00-\x1f]/.test(x)
export const skuKey = (s) => s.trim().toLowerCase()
export function validate(data) {
  check(
    data?.schema === 1 &&
      Number.isSafeInteger(data.rev) &&
      data.rev >= 0 &&
      currencies.includes(data.currency) &&
      txt(data.name, 60),
    'Choose a ProfitLens v1 backup.|ProfitLens-v1-Sicherung auswählen.',
  )
  for (const [k, n] of [
    ['products', 1000],
    ['entries', 10000],
    ['plans', 30],
  ])
    check(
      Array.isArray(data[k]) && data[k].length <= n,
      'Invalid workspace or limit exceeded.|Ungültiger Arbeitsbereich oder Grenze erreicht.',
    )
  const ids = new Set(),
    skus = new Set(),
    products = new Set()
  const key = (x) => {
    check(x && typeof x.id === 'string' && /^[\w-]{1,60}$/.test(x.id) && !ids.has(x.id))
    ids.add(x.id)
  }
  for (const p of data.products) {
    key(p)
    check(p.id !== 'new')
    products.add(p.id)
    check(
      txt(p.name) && p.name.trim() && txt(p.sku, 40) && p.sku.trim(),
      'Enter a product name and SKU.|Produktnamen und SKU eingeben.',
    )
    check(!skus.has(skuKey(p.sku)), 'This SKU already exists.|Diese SKU existiert bereits.')
    skus.add(skuKey(p.sku))
    costs(p)
    check(p.photo == null || (Number.isInteger(p.photo) && p.photo >= 0 && p.photo < 6))
  }
  let volume = 0,
    spending = 0
  for (const e of data.entries) {
    key(e)
    check(
      validDate(e.date) && txt(e.note, 120) && ['expense', 'sale'].includes(e.type),
      'Check the date or description.|Datum oder Beschreibung prüfen.',
    )
    check(
      products.has(e.product) || (e.type === 'expense' && e.product === ''),
      'Choose a product first.|Zuerst ein Produkt wählen.',
    )
    if (e.type === 'sale')
      check(['string', 'number'].includes(typeof e.qty) && ['string', 'number'].includes(typeof e.refund))
    else check(['string', 'number'].includes(typeof e.amount))
    const x = result(e)
    volume += x.revenue
    spending += x.spent
    check(
      Number.isSafeInteger(volume) && Number.isSafeInteger(spending),
      'Totals exceed range.|Summen zu groß.',
    )
  }
  for (const p of data.plans) {
    key(p)
    check(
      txt(p.name) &&
        p.name.trim() &&
        ['qty', 'fixed', 'target'].every((k) => ['string', 'number'].includes(typeof p[k])),
    )
    plan(p)
  }
  return data
}
