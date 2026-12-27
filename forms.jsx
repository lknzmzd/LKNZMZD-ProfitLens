import { useState } from 'preact/hooks'
import {
  useApp,
  Modal,
  Field,
  Button,
  Tool,
  ErrorBox,
  Pair,
  Product,
  Num,
  Prices,
  useTask,
  safe,
  bind,
  saveFile,
  Action,
  I,
} from './ui.jsx'
import {
  shift,
  catName,
  categories,
  check,
  currencies,
  day,
  id,
  zeros,
  sale,
  basePlan,
  within,
  period,
  diff,
  validDate,
  decimal,
} from './model.mjs'
import { csv, csvRows, demo, parseCSV, pick } from './data.mjs'
import { productCSV, listRows } from './tables.jsx'
import { names } from './charts.jsx'
export function Identity({ o, set }) {
  return (
    <div class="grid2">
      <Field label="Product name|Produktname" maxLength={80} {...bind(o, set, 'name')} />
      <Field label="SKU" maxLength={40} {...bind(o, set, 'sku')} />
    </div>
  )
}
export function Edit({ modal }) {
  const { t, db, close, commit, money, pct, range, setRange, open } = useApp()
  const { kind, entry, p } = modal,
    isProduct = kind === 'product',
    expense = kind === 'expense'
  const existing = isProduct ? p : entry
  const [o, set] = useState(() => {
    if (existing) return { ...existing }
    if (isProduct) return { ...zeros, name: '', sku: '', id: id() }
    const prod = p || db.products[0],
      date = range.to < day() ? range.to : day()
    const base = { id: id(), date, product: '', note: '', type: kind }
    return expense
      ? { ...base, amount: '', bucket: 'other' }
      : { ...base, ...(prod ? pick(prod) : zeros), qty: '1', refund: '0', product: prod?.id || 'new' }
  })
  const [newP, update] = useState({ name: '', sku: '', id: id() })
  const { run, err, busy } = useTask()
  const target = isProduct ? 'products' : 'entries'
  const amount = expense ? null : safe(() => sale({ ...o, qty: isProduct ? '1' : o.qty }))
  const opts = db.products.map((p) => [p.id, p.name + ' · ' + p.sku])
  if (expense) opts.unshift(['', t('Whole store|Gesamter Shop')])
  else opts.push(['new', t('+ Create product|+ Produkt anlegen')])
  const choose = (v) => {
    const prod = db.products.find((p) => p.id === v)
    set({ ...o, product: v, ...(!expense ? (prod ? pick(prod) : zeros) : {}) })
  }
  const save = (e) => {
    e.preventDefault()
    run(async () => {
      if (!isProduct)
        check(
          validDate(o.date) && o.date <= day(),
          'Enter today or an earlier date.|Heute oder ein früheres Datum eingeben.',
        )
      await commit((a) => {
        const next = { ...o }
        if (!isProduct && o.product === 'new') {
          a.products.unshift({ ...newP, ...pick(o) })
          next.product = newP.id
        }
        a[target] = [next, ...a[target].filter((x) => x.id !== o.id)]
      })
      if (!isProduct && !within(o, range)) setRange({ from: o.date, to: o.date })
      close()
    })
  }
  const used = isProduct && existing && db.entries.some((x) => x.product === o.id)
  const remove = () =>
    run(async () => {
      check(!used, 'This product still has entries.|Zu diesem Produkt gibt es noch Buchungen.')
      if (confirm(t('Delete this record? This cannot be undone.|Eintrag endgültig löschen?'))) {
        await commit((a) => {
          a[target] = a[target].filter((x) => x.id !== o.id)
        })
        close()
      }
    })
  const title = isProduct
    ? existing
      ? 'Edit product|Produkt bearbeiten'
      : 'Add product|Produkt anlegen'
    : expense
      ? existing
        ? 'Edit expense|Ausgabe bearbeiten'
        : 'Add expense|Ausgabe erfassen'
      : existing
        ? 'Edit sale|Verkauf bearbeiten'
        : 'Add sale|Verkauf erfassen'
  return (
    <Modal title={title}>
      <form onSubmit={save} class="stack">
        {isProduct ? (
          <Identity o={o} set={set} />
        ) : (
          <>
            <Field
              label="Product|Produkt"
              optional={expense}
              options={opts}
              value={o.product}
              onChange={choose}
            />
            {o.product === 'new' && <Identity o={newP} set={update} />}
            <div class="grid2">
              <Field
                type="date"
                label="Date|Datum"
                min="1900-01-01"
                max={day()}
                {...bind(o, set, 'date')}
              />
              {expense ? <Num k="amount" o={o} set={set} /> : <Num k="qty" o={o} set={set} />}
            </div>
          </>
        )}
        {expense ? (
          <>
            <Field
              label="Category|Kategorie"
              options={categories.map((k) => [k, t(catName[k])])}
              {...bind(o, set, 'bucket')}
            />
            <p class="muted">
              {t(
                'Add only costs not already counted on a sale. Store expenses affect the overview without reducing individual product margins.|Nur zusätzliche Kosten erfassen. Allgemeine Ausgaben ändern die Übersicht, aber keine einzelnen Produktmargen.',
              )}
            </p>
          </>
        ) : (
          <>
            <div>
              <h3>{t('Per unit, excluding tax|Pro Stück, ohne Steuern')}</h3>
              <Prices o={o} set={set} />
            </div>
            {!isProduct && (
              <div class="grid2">
                <Num k="refund" o={o} set={set} />
                <Field
                  optional
                  label="Note or order ID|Notiz oder Bestellung"
                  maxLength={120}
                  {...bind(o, set, 'note')}
                />
              </div>
            )}
            {isProduct && (
              <p class="muted">
                {t(
                  'These defaults apply to new sales. Existing sales keep their original amounts.|Diese Vorgaben gelten für neue Verkäufe. Bisherige Beträge bleiben erhalten.',
                )}
              </p>
            )}
            {amount.error ? (
              <ErrorBox msg={amount.error} />
            ) : (
              <div class="summary">
                <Pair value={money(amount.revenue)}>
                  {t(isProduct ? 'Unit revenue|Stückumsatz' : 'Revenue|Umsatz')}
                </Pair>
                <Pair
                  value={money(amount.profit) + ' · ' + pct(amount.margin)}
                  cls={amount.profit < 0 ? 'negative' : 'positive'}
                >
                  {t('Net profit|Nettogewinn')}
                </Pair>
              </div>
            )}
          </>
        )}
        {expense && (
          <Field optional label="Description|Beschreibung" maxLength={120} {...bind(o, set, 'note')} />
        )}
        {used && (
          <small>
            {t('Linked sales or expenses prevent deletion.|Löschen wegen verknüpfter Buchungen gesperrt.')}
          </small>
        )}
        <ErrorBox msg={err} />
        <div class="modalFoot">
          {existing && (
            <Tool cls="danger" i="Trash2" label="Delete|Löschen" disabled={busy || used} onClick={remove} />
          )}
          <Button onClick={close}>{t('Cancel|Abbrechen')}</Button>
          <Button primary type="submit" disabled={busy || !!amount?.error}>
            {t(
              existing
                ? 'Save changes|Speichern'
                : isProduct
                  ? 'Save product|Produkt speichern'
                  : expense
                    ? 'Save expense|Ausgabe speichern'
                    : 'Save sale|Verkauf speichern',
            )}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
export function Detail({ p }) {
  const { stats, t, open, money, pct, num, loadPlan, range, date } = useApp(),
    x = stats.products.get(p.id)
  return (
    <Modal title="Product details|Produktdetails">
      <div class="stack">
        <Product p={p} />
        <div class="summary">
          <Pair value={money(sale({ ...p, qty: '1' }).revenue)}>
            {t('Unit revenue after discount|Stückumsatz nach Rabatt')}
          </Pair>
          <Pair value={money(sale({ ...p, qty: '1' }).profit)}>
            {t('Default profit per unit|Gewinn pro Stück laut Vorgaben')}
          </Pair>
        </div>
        <h3>
          {date(range.from, true)} – {date(range.to, true)}
        </h3>
        {x ? (
          <div>
            <Pair value={num(x.units)}>{t(names[3])}</Pair>
            <Pair value={money(x.revenue)}>{t(names[0])}</Pair>
            {categories.map((k) => (
              <Pair value={money(x[k])}>{t(catName[k])}</Pair>
            ))}
            <Pair
              cls={x.profit < 0 ? 'negative' : 'positive'}
              value={money(x.profit) + ' · ' + pct(x.margin)}
            >
              {t(names[1])}
            </Pair>
          </div>
        ) : (
          <p>{t('No entries in this period.|Keine Buchungen in diesem Zeitraum.')}</p>
        )}
        <div class="actions wrap">
          <Button i="Pencil" onClick={() => open({ kind: 'product', p })}>
            {t('Edit|Bearbeiten')}
          </Button>
          <Button
            i="Calculator"
            onClick={() => loadPlan({ ...basePlan(), ...pick(p), name: p.name, fixed: '0' })}
          >
            {t('Test price|Preis testen')}
          </Button>
          <Button primary i="Plus" onClick={() => open({ kind: 'sale', p })}>
            {t('Add sale|Verkauf erfassen')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
export function Custom() {
  const { t, range, setRange, close } = useApp(),
    [o, set] = useState(range),
    [err, msg] = useState('')
  function apply(e) {
    e.preventDefault()
    if (!validDate(o.from) || !validDate(o.to) || o.from > o.to || o.to > day() || diff(o.to, o.from) > 365)
      return msg('Choose up to 366 days through today.|Bis zu 366 Tage bis heute auswählen.')
    setRange(o)
    close()
  }
  return (
    <Modal title="Custom range|Eigener Zeitraum">
      <form onSubmit={apply} class="stack">
        <div class="grid2">
          <Field type="date" label="From|Von" min="1901-01-01" max={day()} {...bind(o, set, 'from')} />
          <Field type="date" label="To|Bis" min={o.from} max={day()} {...bind(o, set, 'to')} />
        </div>
        <ErrorBox msg={err} />
        <Button primary type="submit">
          {t('Apply dates|Zeitraum anwenden')}
        </Button>
      </form>
    </Modal>
  )
}
export function Metrics({ metric }) {
  const { stats, prior, t, money, pct, num, date, range } = useApp()
  const keyNames = {
    ...catName,
    revenue: names[0],
    profit: names[1],
    margin: names[2],
    units: names[3],
    spent: 'Total costs|Gesamtkosten',
  }
  const format = (k, x) => (k === 'units' ? num(x) : k === 'margin' ? pct(x) : money(x))
  return (
    <Modal title={keyNames[metric]}>
      <div class="stack">
        <div class="summary">
          <Pair value={format(metric, stats.total[metric])}>
            {date(range.from)} – {date(range.to)}
          </Pair>
          <Pair value={format(metric, prior.total[metric])}>
            {t('Previous equal period|Gleich langer Vorzeitraum')}
          </Pair>
        </div>
        <div>
          {['revenue', ...categories, 'spent', 'profit', 'margin', 'units'].map((k) => (
            <Pair cls={metric === k ? 'positive' : ''} value={format(k, stats.total[k])}>
              {t(keyNames[k])}
            </Pair>
          ))}
        </div>
        <p>
          {t(
            'Revenue includes discounts and refunds. Net profit is revenue less all recorded costs, before taxes. Margin divides profit by revenue. A zero denominator is shown as a dash. Units count sales even when refunded.|Umsatz nach Rabatt und Erstattung. Gewinn ist Umsatz abzüglich erfasster Kosten vor Steuern. Marge ist Gewinn durch Umsatz. Bei einem Nenner von null steht ein Strich. Erstattete Einheiten zählen mit.',
          )}
        </p>
        <p>
          {t(
            'Margin changes use percentage points. Other changes use the previous absolute value as the base. Whole-store expenses count only in total results.|Margenänderungen in Prozentpunkten. Sonstige Veränderungen beziehen sich auf den Absolutwert des Vorzeitraums. Shop-Ausgaben zählen nur im Gesamtergebnis.',
          )}
        </p>
      </div>
    </Modal>
  )
}
export function Settings() {
  const { t, db, space, commit, close, open, base, lang } = useApp(),
    [o, set] = useState({ name: db.name, currency: db.currency })
  const { run, busy, err } = useTask(),
    locked = !!(db.entries.length || db.plans.length || db.products.length)
  return (
    <Modal title="Settings|Einstellungen">
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            await commit((a) => Object.assign(a, o))
            close()
          })
        }}
      >
        <Field
          label="Store name|Shopname"
          optional
          placeholder={t(space === 'demo' ? 'Demo store|Demo-Shop' : 'My store|Mein Shop')}
          maxLength={60}
          {...bind(o, set, 'name')}
        />
        <div class="grid2">
          <Field
            label="Currency|Währung"
            options={currencies.map((k) => [k, k])}
            disabled={locked}
            {...bind(o, set, 'currency')}
          />
          <Field
            label="Language|Sprache"
            options={['en', 'de'].map((k) => [k, k === 'de' ? 'Deutsch' : 'English'])}
            value={lang}
            onChange={(v) => (location.href = (v === 'de' ? '/de/' : '/') + location.hash)}
          />
        </div>
        <p>
          {t(
            'Set currency before adding products, entries or plans. Amounts exclude taxes. One currency per store, without exchange rates.|Währung vor Produkten, Buchungen und Szenarien festlegen. Beträge ohne Steuern. Eine Währung pro Shop, keine Umrechnung.',
          )}
        </p>
        <Button i="Database" onClick={() => open({ kind: 'backup' })}>
          {t('Backup & restore|Sicherung & Import')}
        </Button>
        <a href={base + 'privacy/'}>{t('Privacy and local storage|Datenschutz und lokaler Speicher')}</a>
        <ErrorBox msg={err} />
        <Button primary type="submit" disabled={busy}>
          {t('Save changes|Speichern')}
        </Button>
      </form>
    </Modal>
  )
}
export function Backup() {
  const { t, db, space, commit, close, lang } = useApp(),
    [file, pickFile] = useState(null),
    { busy, err, run } = useTask()
  const backup = () => saveFile(space + '-' + day() + '.json', JSON.stringify(db), 'application/json')
  const restore = (reset) =>
    run(async () => {
      if (!reset)
        check(
          file && file.size < 20000000,
          'Choose a JSON backup below 20 MB.|JSON-Sicherung unter 20 MB auswählen.',
        )
      const data = reset ? demo(lang) : JSON.parse(await file.text())
      const { validate } = await import('./model.mjs')
      validate(data)
      if (
        confirm(
          t(
            'Replace all records in this workspace? Save the current backup first.|Alle Daten dieses Bereichs ersetzen? Vorher aktuelle Sicherung speichern.',
          ),
        )
      ) {
        backup()
        await commit((a) =>
          Object.assign(a, {
            schema: data.schema,
            name: data.name,
            currency: data.currency,
            products: data.products,
            entries: data.entries,
            plans: data.plans,
          }),
        )
        close()
      }
    })
  return (
    <Modal title="Backup & restore|Sicherung & Import">
      <div class="stack">
        <p>
          {t(
            'Data stays in this browser profile on this site. Clearing site storage removes it. Download a private JSON backup regularly. Restore replaces this workspace.|Daten bleiben im Browserprofil dieser Website. Beim Löschen der Websitedaten gehen sie verloren. Regelmäßig eine private JSON-Sicherung speichern. Der Import ersetzt diesen Arbeitsbereich.',
          )}
        </p>
        <Button primary i="Download" onClick={backup}>
          {t('Download backup|Sicherung herunterladen')}
        </Button>
        <h3>{t('Restore from backup|Sicherung wiederherstellen')}</h3>
        <input aria-label="JSON" type="file" accept=".json" onChange={(e) => pickFile(e.target.files[0])} />
        <ErrorBox msg={err} />
        <div class="actions wrap">
          {space === 'demo' && (
            <Button disabled={busy} onClick={() => restore(true)}>
              {t('Reset demo|Demo zurücksetzen')}
            </Button>
          )}
          <Button i="Upload" disabled={busy || !file} onClick={() => restore(false)}>
            {t('Restore|Wiederherstellen')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
export function Import({ type }) {
  const { t, db, commit, close, setRange, range } = useApp(),
    [rows, set] = useState(null),
    { busy, err, run } = useTask(),
    catalog = type === 'products'
  const upload = (e) => {
    const file = e.target.files[0]
    set(null)
    if (file)
      run(async () => {
        check(file.size < 8000000, 'Maximum file size is 8 MB.|Maximale Dateigröße 8 MB.')
        set(parseCSV(db, type, await file.text()))
      })
  }
  const go = () =>
    run(async () => {
      await commit((a) => a[type].unshift(...rows))
      if (!catalog && rows.some((x) => !within(x, range))) {
        const dates = rows.map((x) => x.date).sort(),
          to = dates.at(-1),
          from = diff(to, dates[0]) > 365 ? shift(to, -365) : dates[0]
        setRange({ from, to })
      }
      close()
    })
  return (
    <Modal
      title={
        catalog ? 'Import products|Produkte importieren' : 'Import sales & expenses|Buchungen importieren'
      }
    >
      <div class="stack">
        <p>
          {t(
            catalog
              ? 'Import new products by SKU. Use our CSV template or StockFlow inventory CSV. Stock counts are ignored. Duplicate SKUs stop the import.|Neue Produkte per SKU hinzufügen. CSV-Vorlage oder StockFlow-Inventar verwenden. Bestände werden ignoriert. Doppelte SKUs stoppen den Import.'
              : 'Add entries to existing products by SKU. Use YYYY-MM-DD. Blank unit prices and costs use product defaults. Keep the ID column to detect repeated imports. Rows without IDs are always added.|Buchungen anhand vorhandener SKU hinzufügen. JJJJ-MM-TT verwenden. Leere Preise und Kosten nutzen die Produktvorgaben. Gleiche IDs werden erkannt. Zeilen ohne ID werden immer hinzugefügt.',
          )}
        </p>
        <a href={catalog ? '/products.csv' : '/sales.csv'} download>
          {t('Download CSV template|CSV-Vorlage herunterladen')}
        </a>
        <input type="file" aria-label="CSV" accept=".csv,text/csv" disabled={busy} onChange={upload} />
        <ErrorBox msg={err} />
        {rows && (
          <div class="summary">
            {rows.length} {t('new rows|neue Zeilen')} · {db.currency}
            <p>
              {rows
                .slice(0, 3)
                .map((x) =>
                  catalog
                    ? x.name
                    : x.date + ' · ' + (db.products.find((p) => p.id === x.product)?.sku || x.bucket),
                )
                .join(', ')}
            </p>
          </div>
        )}
        <Button primary disabled={!rows || busy} onClick={go}>
          {t('Import CSV|CSV importieren')}
        </Button>
      </div>
    </Modal>
  )
}
export function Export() {
  const { db, t, stats, close, open, range, space } = useApp()
  const output = (kind) => {
    let rows = kind === 'entries' ? db.entries.filter((x) => within(x, range)) : db[kind]
    saveFile(kind + '-' + range.to + '.csv', csv(csvRows(db, kind, rows)))
    close()
  }
  return (
    <Modal title="Export|Exportieren">
      <div class="stack">
        <p>
          {range.from} – {range.to} · {db.currency}
        </p>
        <Button
          i="FileSpreadsheet"
          onClick={() => {
            const rows = listRows(db, stats)
            if (stats.products.has('')) rows.push({ ...stats.products.get(''), p: null })
            saveFile('profit-' + range.to + '.csv', productCSV(rows, db.currency))
            close()
          }}
        >
          {t('Product profit report · CSV|Produktgewinne · CSV')}
        </Button>
        <Button i="ReceiptText" onClick={() => output('entries')}>
          {t('Sales & expenses · CSV|Buchungen · CSV')}
        </Button>
        <Button i="Package" onClick={() => output('products')}>
          {t('Full product catalog · CSV|Alle Produkte · CSV')}
        </Button>
        {!!db.plans.length && (
          <Button i="Columns2" onClick={() => output('plans')}>
            {t('All scenarios · CSV|Alle Szenarien · CSV')}
          </Button>
        )}
        <Button
          i="Printer"
          onClick={() => {
            close()
            requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
          }}
        >
          {t('Print this view / save PDF|Ansicht drucken / PDF speichern')}
        </Button>
        <Button i="Database" onClick={() => open({ kind: 'backup' })}>
          {t('Backup & restore|Sicherung & Import')}
        </Button>
      </div>
    </Modal>
  )
}
