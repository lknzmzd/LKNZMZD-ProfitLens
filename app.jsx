import { render } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Context, I, Button, Tool, Menu, Action, Modal } from './ui.jsx'
import { basePlan, translate, period, previous, summary, day } from './model.mjs'
import { readSpace, writeSpace } from './data.mjs'
import { Overview, Records } from './tables.jsx'
import { Edit, Detail, Metrics, Settings, Custom, Backup, Import, Export } from './forms.jsx'
import { Calculator, Compare, SavePlan } from './plans.jsx'
const nav = [
  ['overview', 'LayoutDashboard', 'Overview|Übersicht'],
  ['products', 'Package', 'Products|Produkte'],
  ['sales', 'ShoppingCart', 'Sales|Verkäufe'],
  ['calculator', 'Calculator', 'Calculator|Rechner'],
  ['compare', 'Columns2', 'Compare|Vergleich'],
]
const titles = [
  'Profit overview|Gewinnübersicht',
  'Products|Produkte',
  'Sales & expenses|Verkäufe & Ausgaben',
  'Profit calculator|Gewinnrechner',
  'Compare scenarios|Szenarien vergleichen',
]
const lang = document.documentElement.lang,
  t = (s) => translate(s, lang),
  base = lang === 'de' ? '/de/' : '/',
  locale = lang === 'de' ? 'de-DE' : 'en-US'
const num = (n, d = 0) => n.toLocaleString(locale, { maximumFractionDigits: d, minimumFractionDigits: d })
const pct = (v) => (v == null ? '—' : num(v, 1) + '%')
const date = (v, year = false) =>
  new Date(v + 'T12:00:00Z').toLocaleDateString(locale, {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
  })
const formats = new Map()
function currencyFormat(v, currency, mode) {
  const key = currency + String(mode)
  if (!formats.has(key))
    formats.set(
      key,
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        currencyDisplay: 'narrowSymbol',
        ...(mode === 'whole'
          ? { minimumFractionDigits: 0, maximumFractionDigits: 0 }
          : mode
            ? { minimumFractionDigits: 0, maximumFractionDigits: 2 }
            : {}),
      }),
    )
  if ((mode === true && Math.abs(v) >= 1000000) || (mode === 'whole' && Math.abs(v) >= 100000000))
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(v / 100)
  return formats.get(key).format(v / 100)
}
const route = () =>
  Math.max(
    0,
    nav.findIndex(([k]) => location.hash === '#' + k),
  )
const startSpace = () => {
  try {
    return localStorage.getItem('pl.space') === 'mine' ? 'mine' : 'demo'
  } catch {
    return 'demo'
  }
}
const timeChoices = [
  ['7', 'Last 7 days|Letzte 7 Tage'],
  ['30', 'Last 30 days|Letzte 30 Tage'],
  ['90', 'Last 90 days|Letzte 90 Tage'],
  ['month', 'This month|Dieser Monat'],
  ['custom', 'Custom dates|Eigener Zeitraum'],
]
function App() {
  const [page, go] = useState(route),
    [space, which] = useState(startSpace),
    [db, set] = useState(null),
    [error, fail] = useState(''),
    [selection, setRange] = useState('30'),
    [modal, open] = useState(null),
    [forecast, setForecast] = useState(basePlan),
    [toast, msg] = useState(''),
    timer = useRef()
  const now = day(),
    range = period(selection, now),
    close = () => open(null),
    currency = db?.currency || 'USD',
    money = (n, mode) => currencyFormat(n, currency, mode)
  const [stats, prior] = useMemo(
    () => (db ? [summary(db, range), summary(db, previous(range))] : []),
    [db, range.from, range.to],
  )
  const demo = space === 'demo'
  function switchTo(s) {
    if (s === space) return
    try {
      localStorage.setItem('pl.space', s)
    } catch {}
    close()
    set(null)
    which(s)
    setForecast(basePlan())
    setRange('30')
    location.hash = 'overview'
  }
  function loadPlan(p) {
    setForecast({ ...p })
    close()
    location.hash = 'calculator'
  }
  async function commit(fn) {
    const result = await writeSpace(space, db, fn)
    set(result)
    msg(t('Saved in this browser|Im Browser gespeichert'))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => msg(''), 2450)
  }
  useEffect(() => {
    const change = () => {
      go(route())
      close()
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    let active = true
    readSpace(space, lang)
      .then((d) => {
        if (active) set(d)
      })
      .catch((e) => fail(e.message || 'Storage'))
    return () => {
      active = false
    }
  }, [space])
  if (error)
    return (
      <main>
        <h1>ProfitLens</h1>
        <p>
          {t(
            'Browser storage is unavailable. Allow site data and reload.|Speicherung nicht möglich. Websitedaten zulassen und neu laden.',
          )}
        </p>
        <Button onClick={() => location.reload()}>{t('Reload|Neu laden')}</Button>
      </main>
    )
  if (!db)
    return (
      <div class="loading">
        <img src="/logo.svg" width="36" alt="" />
        ProfitLens
      </div>
    )
  const context = {
    page,
    t,
    lang,
    num,
    date,
    base,
    open,
    close,
    db,
    space,
    switchTo,
    commit,
    stats,
    prior,
    range,
    setRange,
    pct,
    currency,
    money,
    loadPlan,
    forecast,
    setForecast,
  }
  const storeName = db.name || t(demo ? 'Demo store|Demo-Shop' : 'My store|Mein Shop')
  const overlay = () => {
    switch (modal?.kind) {
      case 'product':
      case 'sale':
      case 'expense':
        return <Edit modal={modal} />
      case 'detail':
        return <Detail p={modal.p} />
      case 'export':
        return <Export />
      case 'import':
        return <Import type={modal.type} />
      case 'metrics':
        return <Metrics metric={modal.metric} />
      case 'custom':
        return <Custom />
      case 'settings':
        return <Settings />
      case 'backup':
        return <Backup />
      case 'savePlan':
        return <SavePlan />
      case 'help':
        return (
          <Modal title="Using ProfitLens|ProfitLens verwenden">
            <div class="stack">
              <p>
                {t(
                  'Add products, sales and expenses. Select a metric or product to see the details. In Calculator, change assumptions and save scenarios to compare them without changing recorded sales.|Produkte, Verkäufe und Ausgaben erfassen. Kennzahl oder Produkt für Details auswählen. Im Rechner Szenarien unabhängig von erfassten Verkäufen testen und vergleichen.',
                )}
              </p>
              <p>
                {t(
                  'All amounts exclude taxes. Records stay in this browser on this site. Back up before switching devices or clearing storage.|Alle Beträge ohne Steuern. Daten bleiben im Browser dieser Website. Vor Gerätewechsel oder Löschen eine Sicherung erstellen.',
                )}
              </p>
              {demo && (
                <Button i="Store" primary onClick={() => switchTo('mine')}>
                  {t('Use my own data|Eigene Daten nutzen')}
                </Button>
              )}
              <Button i="Database" onClick={() => open({ kind: 'backup' })}>
                {t('Backup & restore|Sicherung & Import')}
              </Button>
              <a href={base + 'help/'}>{t('Read the guide|Anleitung lesen')}</a>
            </div>
          </Modal>
        )
    }
  }
  const dates = t(timeChoices.find((x) => x[0] === selection)?.[1] || 'Custom dates|Eigener Zeitraum')
  return (
    <Context.Provider value={context}>
      <header>
        <div class="wrapMain bar">
          <a class="brand" href="#overview">
            <img src="/logo.svg" width="35" height="35" alt="" />
            ProfitLens
          </a>
          <nav>
            {nav.map(([key, i, label], j) => (
              <a
                key={key}
                href={'#' + key}
                class={j === page ? 'active' : ''}
                aria-current={j === page ? 'page' : undefined}
              >
                <I n={i} s={17} />
                {t(label)}
              </a>
            ))}
          </nav>
          <div class="rightTools">
            <Tool i="CircleHelp" label="Help|Hilfe" onClick={() => open({ kind: 'help' })} />
            <Tool i="Settings" label="Settings|Einstellungen" onClick={() => open({ kind: 'settings' })} />
            <span class="divider" />
            <Menu
              cls="store"
              label="Switch store|Shop wechseln"
              button={
                <>
                  <span class="avatar">
                    <I n="Store" s={18} />
                  </span>
                  <span class="storeName">{storeName}</span>
                  <I n="ChevronDown" s={16} />
                </>
              }
            >
              <Action i="Store" selected={demo} fn={() => switchTo('demo')}>
                {t('Demo store|Demo-Shop')}
              </Action>
              <Action i="BriefcaseBusiness" selected={!demo} fn={() => switchTo('mine')}>
                {t(demo ? 'Use my own data|Eigene Daten nutzen' : 'My store|Mein Shop')}
              </Action>
              <hr />
              <Action i="Settings" fn={() => open({ kind: 'settings' })}>
                {t('Store settings|Shop-Einstellungen')}
              </Action>
              <Action i="Database" fn={() => open({ kind: 'backup' })}>
                {t('Backup & restore|Sicherung & Import')}
              </Action>
              <Action i="Globe" fn={() => (location.href = (lang === 'de' ? '/' : '/de/') + location.hash)}>
                {lang === 'de' ? 'English' : 'Deutsch'}
              </Action>
            </Menu>
          </div>
        </div>
      </header>
      <main class="wrapMain">
        <div class="head">
          <h1>{t(titles[page])}</h1>
          <span class="printRange">
            {storeName} · {currency}
            {page < 3 && ' · ' + range.from + ' – ' + range.to}
          </span>
          <div class="actions tools">
            {page < 3 && (
              <Menu
                cls="rangeBtn"
                label={dates}
                button={
                  <>
                    <I n="CalendarDays" />
                    {typeof selection === 'object' ? date(range.from) + ' – ' + date(range.to) : dates}
                    <I n="ChevronDown" s={15} />
                  </>
                }
              >
                {timeChoices.map(([k, n]) => (
                  <Action
                    key={k}
                    selected={k === selection}
                    fn={() => (k === 'custom' ? open({ kind: 'custom' }) : setRange(k))}
                  >
                    {t(n)}
                  </Action>
                ))}
              </Menu>
            )}
            {page !== 3 && (
              <Button
                i="Download"
                cls="export"
                aria-label={t('Export|Exportieren')}
                onClick={() => open({ kind: 'export' })}
              >
                <span>{t('Export|Exportieren')}</span>
              </Button>
            )}
            {page === 2 && (
              <Button i="Plus" onClick={() => open({ kind: 'expense' })}>
                {t('Expense|Ausgabe')}
              </Button>
            )}
            {page < 3 ? (
              <Button i="Plus" primary onClick={() => open({ kind: page === 1 ? 'product' : 'sale' })}>
                {t(page === 1 ? 'Add product|Produkt anlegen' : 'Add sale|Verkauf')}
              </Button>
            ) : page === 3 ? (
              <a href="#compare" class="btn">
                <I n="Columns2" />
                {t('Compare|Vergleichen')} ({db.plans.length})
              </a>
            ) : (
              <Button primary i="Plus" onClick={() => loadPlan(basePlan())}>
                {t('New scenario|Neues Szenario')}
              </Button>
            )}
          </div>
        </div>
        {page === 0 ? (
          <Overview />
        ) : page <= 2 ? (
          <Records key={page} sales={page === 2} />
        ) : page === 3 ? (
          <Calculator />
        ) : (
          <Compare key={db.rev} />
        )}
        <footer>
          <span>LKNZMZD · ProfitLens v1.0</span>
          <button onClick={() => open({ kind: 'backup' })}>
            <I n="HardDrive" s={16} />
            {t('Saved locally|Lokal gespeichert')}
          </button>
          <a href={base + 'help/'}>{t('Help|Hilfe')}</a>
          <a href={base + 'privacy/'}>{t('Privacy|Datenschutz')}</a>
          <a href={lang === 'de' ? '/' : '/de/'}>{lang === 'de' ? 'English' : 'Deutsch'}</a>
        </footer>
      </main>
      {overlay()}
      {toast && !modal && (
        <div role="status" class="toast">
          <I n="Check" />
          {toast}
        </div>
      )}
    </Context.Provider>
  )
}
render(<App />, document.querySelector('#root'))
