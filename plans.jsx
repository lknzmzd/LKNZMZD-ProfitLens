import { useState, useEffect } from 'preact/hooks'
import {
  useApp,
  I,
  Button,
  Tool,
  Blank,
  Num,
  Field,
  Pair,
  ErrorBox,
  Faces,
  Prices,
  useTask,
  safe,
  bind,
  Modal,
} from './ui.jsx'
import { plan, id, check, decimal, basePlan } from './model.mjs'
import { pick } from './data.mjs'
const results = [
  ['revenue', 'Revenue|Umsatz'],
  ['spent', 'Total costs|Gesamtkosten'],
  ['profit', 'Net profit|Nettogewinn'],
  ['margin', 'Profit margin|Gewinnmarge'],
  ['contribution', 'Contribution per unit|Deckungsbeitrag pro Stück'],
  ['markup', 'Markup on cost|Aufschlag auf Einkaufspreis'],
  ['breakPrice', 'Break-even price|Kostendeckender Preis'],
  ['breakeven', 'Break-even units|Gewinnschwelle in Stück'],
  ['targetPrice', 'Price for target margin|Preis für Zielmarge'],
  ['maxAd', 'Ad budget per unit at break-even|Werbebudget pro Stück an der Gewinnschwelle'],
]
function output(k, x, { t, num, pct, money }) {
  if (x[k] == null) return '—'
  if (['margin', 'markup'].includes(k)) return pct(x[k])
  if (k === 'breakeven') return num(x[k])
  return money(x[k])
}
export function Calculator() {
  const ctx = useApp(),
    { t, open, db, forecast: o, setForecast: set, money, num, pct, base } = ctx,
    x = safe(() => plan(o))
  const [selection, choose] = useState('')
  function select(v) {
    choose(v)
    if (!v) return
    const p = db.products.find((y) => y.id === v)
    set({ ...basePlan(), ...pick(p), fixed: '0', name: p.name })
  }
  return (
    <div class="calc">
      <section class="card panel stack">
        <div class="panelH">
          <h2>{t('Pricing inputs|Preisangaben')}</h2>
          <Button
            small
            i="RotateCcw"
            onClick={() => {
              choose('')
              set(basePlan())
            }}
          >
            {t('Reset|Zurücksetzen')}
          </Button>
        </div>
        {db.products.length > 0 && (
          <Field
            label="Load product defaults|Produktvorgaben übernehmen"
            optional
            options={[
              ['', t('Custom inputs|Eigene Werte')],
              ...db.products.map((p) => [p.id, p.name + ' · ' + p.sku]),
            ]}
            value={selection}
            onChange={select}
          />
        )}
        <div>
          <h3>{t('Per unit, excluding tax|Pro Stück, ohne Steuern')}</h3>
          <Prices o={o} set={set} />
        </div>
        <div>
          <h3>{t('Sales forecast|Verkaufsprognose')}</h3>
          <div class="grid2">
            {['qty', 'fixed', 'target'].map((k) => (
              <Num k={k} o={o} set={set} />
            ))}
          </div>
        </div>
        <p class="muted">
          {t(
            'Fees apply to the discounted price. Enter the fixed fee per unit and fixed costs once for the whole forecast.|Gebühren gelten für den rabattierten Preis. Grundgebühr pro Stück, Fixkosten einmal für die gesamte Prognose eintragen.',
          )}
        </p>
      </section>
      <div class="stack">
        <section class="card panel results">
          <h2>{t('Projected profit|Gewinnprognose')}</h2>
          {x.error ? (
            <ErrorBox msg={x.error} />
          ) : (
            <>
              <div class="heroSum">
                <strong class={x.profit < 0 ? 'negative' : ''}>{money(x.profit)}</strong>
                <Faces val={x.margin} />
              </div>
              {results
                .filter(([k]) => !['profit', 'margin'].includes(k))
                .map(([k, label]) => (
                  <Pair value={output(k, x, ctx)} cls={k === 'targetPrice' ? 'positive' : ''}>
                    {t(label)}
                  </Pair>
                ))}
              {x.targetPrice != null && (
                <Button cls="full" onClick={() => set({ ...o, price: decimal(x.targetPrice) })}>
                  {t('Apply suggested price|Preis übernehmen')}
                </Button>
              )}
              <p class="muted">
                {t(
                  'A dash means unavailable. A negative ad budget means a loss even without ad spend. Suggested prices include fixed costs for the selected volume.|Ein Strich bedeutet nicht verfügbar. Ein negatives Werbebudget zeigt einen Verlust auch ohne Werbung. Preisvorschläge berücksichtigen die Fixkosten bei der gewählten Menge.',
                )}
              </p>
            </>
          )}
          <Button
            primary
            cls="full"
            i="Bookmark"
            disabled={!!x.error}
            onClick={() => open({ kind: 'savePlan' })}
          >
            {t('Save scenario|Szenario speichern')}
          </Button>
        </section>
        <div class="guidelinks">
          <a href={base + 'profit-margin-calculator/'}>{t('How margin works|Marge verstehen')}</a>
          <a href={base + 'break-even-calculator/'}>{t('Break-even formulas|Gewinnschwelle berechnen')}</a>
        </div>
      </div>
    </div>
  )
}
export function SavePlan() {
  const { t, commit, close, forecast: o, db } = useApp()
  const [name, set] = useState(o.name || t('Scenario |Szenario ') + (db.plans.length + 1)),
    { busy, err, run } = useTask()
  return (
    <Modal title="Save scenario|Szenario speichern">
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            check(name.trim())
            await commit((d) => d.plans.unshift({ ...o, name: name.trim(), id: id() }))
            close()
            location.hash = 'compare'
          })
        }}
      >
        <Field label="Scenario name|Szenarioname" maxLength={80} value={name} onChange={set} />
        <p>
          {t(
            'Save a new copy to compare with other scenarios. Sales and products stay unchanged.|Eine neue Kopie für den Vergleich speichern. Verkäufe und Produkte bleiben unverändert.',
          )}
        </p>
        <ErrorBox msg={err} />
        <Button primary type="submit" disabled={busy}>
          {t('Save & compare|Speichern & vergleichen')}
        </Button>
      </form>
    </Modal>
  )
}
export function Compare() {
  const ctx = useApp(),
    { t, db, loadPlan, money, num, commit, pct } = ctx
  const [ids, set] = useState(db.plans.slice(0, 4).map((x) => x.id)),
    { err, busy, run } = useTask()
  const active = db.plans.filter((p) => ids.includes(p.id)),
    plans = active.map((p) => plan(p)),
    best = Math.max(...plans.map((x) => x.profit))
  const remove = (p) =>
    run(async () => {
      if (confirm(t('Delete this saved scenario?|Gespeichertes Szenario löschen?'))) {
        await commit((d) => {
          d.plans = d.plans.filter((x) => x.id !== p.id)
        })
        set(ids.filter((i) => i !== p.id))
      }
    })
  return (
    <div class="stack">
      <section class="card panel stack">
        <h2>{t('Choose up to four scenarios|Bis zu vier Szenarien auswählen')}</h2>
        <div class="actions wrap">
          {db.plans.map((p) => (
            <button
              type="button"
              class={'choice ' + (ids.includes(p.id) ? 'on' : '')}
              aria-pressed={ids.includes(p.id)}
              disabled={!ids.includes(p.id) && ids.length >= 4}
              onClick={() => set(ids.includes(p.id) ? ids.filter((i) => i !== p.id) : [...ids, p.id])}
            >
              {ids.includes(p.id) && <I n="Check" s={16} />}
              {p.name}
            </button>
          ))}
        </div>
        <ErrorBox msg={err} />
        {!db.plans.length && (
          <Blank>
            {t('Save a forecast in the calculator to compare prices.|Speichere eine Prognose im Rechner.')}
          </Blank>
        )}
      </section>
      {!!active.length && (
        <section class="card scroll comparison">
          <table>
            <thead>
              <tr>
                <th class="start">{t('Scenario|Szenario')}</th>
                {active.map((p, i) => (
                  <th class="scenario">
                    {p.name}
                    {plans.length > 1 && plans[i].profit === best && (
                      <small>{t('Highest profit|Höchster Gewinn')}</small>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                'price',
                'qty',
                'discount',
                'cost',
                'shipping',
                'ads',
                'rate',
                'flat',
                'other',
                'fixed',
                'target',
              ].map((k, i) => (
                <tr>
                  <td class="start">
                    {t(
                      [
                        'Price|Preis',
                        'Units|Stückzahl',
                        'Discount|Rabatt',
                        'Unit cost|Einkaufspreis',
                        'Shipping|Versand',
                        'Advertising|Werbung',
                        'Fee rate|Gebührensatz',
                        'Fixed fee|Grundgebühr',
                        'Other per unit|Sonstiges pro Stück',
                        'Total fixed costs|Fixkosten gesamt',
                        'Target margin|Zielmarge',
                      ][i],
                    )}
                  </td>
                  {active.map((p) => (
                    <td>
                      {k === 'qty'
                        ? num(+p[k])
                        : ['rate', 'discount', 'target'].includes(k)
                          ? pct(+String(p[k]).replace(',', '.'))
                          : money(Math.round(+String(p[k]).replace(',', '.') * 100))}
                    </td>
                  ))}
                </tr>
              ))}
              {results.map(([k, label]) => (
                <tr class={k === 'profit' ? 'emph' : ''}>
                  <td class="start">{t(label)}</td>
                  {plans.map((x) => (
                    <td>{output(k, x, ctx)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <td />
                {active.map((p) => (
                  <td>
                    <Button small i="Calculator" onClick={() => loadPlan(p)}>
                      {t('Open|Öffnen')}
                    </Button>{' '}
                    <Tool i="Trash2" label="Delete|Löschen" disabled={busy} onClick={() => remove(p)} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
