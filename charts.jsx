import { useState, useRef, useEffect, useId } from 'preact/hooks'
import { useApp, I, Tool, Blank, Menu, Action } from './ui.jsx'
import { series, catName } from './model.mjs'
const colors = ['#07966c', '#7958ed', '#ed9532', '#3584eb']
const keys = ['revenue', 'profit', 'margin', 'units']
export const names = [
  'Total revenue|Umsatz',
  'Net profit|Nettogewinn',
  'Profit margin|Gewinnmarge',
  'Units sold|Verkaufte Stück',
]
const icons = ['Wallet', 'TrendingUp', 'Percent', 'Package']
function line(values, X, Y) {
  const points = values.map((v, i) => [X(i), Y(v)])
  if (points.length === 1) return 'M0 ' + points[0][1] + 'H' + X(0) * 2
  return points
    .map(([x, y], i) => {
      if (!i) return 'M' + x + ' ' + y
      const [px, py] = points[i - 1],
        s = (x - px) / 3
      const slope = (j) => {
        if (j <= 0 || j >= points.length - 1) return 0
        const a = points[j][1] - points[j - 1][1],
          b = points[j + 1][1] - points[j][1]
        return a * b > 0 ? (2 * a * b) / (a + b) : 0
      }
      return (
        'C' +
        (px + s) +
        ' ' +
        (py + slope(i - 1) / 3) +
        ' ' +
        (x - s) +
        ' ' +
        (y - slope(i) / 3) +
        ' ' +
        x +
        ' ' +
        y
      )
    })
    .join(' ')
}
function Fill({ uid, c }) {
  return (
    <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
      <stop offset="0%" stop-color={c} stop-opacity=".21" />
      <stop offset="100%" stop-color={c} stop-opacity=".005" />
    </linearGradient>
  )
}
function Spark({ vs, color }) {
  const uid = 's' + useId(),
    high = Math.max(...vs),
    low = Math.min(...vs)
  const d = line(
    vs,
    (i) => (vs.length === 1 ? 52 : 1 + (i / (vs.length - 1)) * 102),
    (v) => (high === low ? 22 : 34 - (29 * (v - low)) / (high - low)),
  )
  return (
    <svg viewBox="0 0 104 44" class="spark" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <Fill uid={uid} c={color} />
      </defs>
      <path d={d + 'V44H0Z'} fill={'url(#' + uid + ')'} />
      <path
        d={d}
        fill="none"
        stroke={color}
        stroke-width="2.1"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  )
}
export function KPIs() {
  const { stats, prior, range, t, money, pct, num, open } = useApp()
  const s = series(
    stats,
    range,
    Math.max(1, Math.ceil((Date.parse(range.to) - Date.parse(range.from) + 86400000) / 86400000 / 18)),
  )
  return (
    <div class="kpis">
      {keys.map((k, i) => {
        const v = stats.total[k],
          b = prior.total[k],
          isMargin = i === 2
        const change =
          v == null || b == null || (!isMargin && !b)
            ? null
            : isMargin
              ? v - b
              : ((v - b) * 100) / Math.abs(b)
        const value = i === 3 ? num(v) : isMargin ? pct(v) : money(v)
        return (
          <button class={'card kpi c' + i} key={k} onClick={() => open({ kind: 'metrics', metric: k })}>
            <span class="klabel">
              <span class="tile">
                <I n={icons[i]} s={18} />
              </span>
              {t(names[i])}
            </span>
            <strong class={(value.length > 12 ? 'long ' : '') + (v < 0 ? 'negative' : '')}>{value}</strong>
            <span class="kfoot">
              {change != null ? (
                <span class={'delta ' + (change < 0 ? 'down' : '')}>
                  {change !== 0 && <I n={change < 0 ? 'ArrowDownRight' : 'ArrowUpRight'} s={15} />}
                  {isMargin ? num(Math.abs(change), 1) + ' ' + t('pp|Pkt.') : pct(Math.abs(change))}
                </span>
              ) : (
                <span>—</span>
              )}
              <span>{t('vs prev. period|zum Vorzeitraum')}</span>
            </span>
            <Spark color={colors[i]} vs={s.map((x) => x[k] ?? 0)} />
          </button>
        )
      })}
    </div>
  )
}
function nice(n) {
  const k = 10 ** Math.floor(Math.log10(Math.max(1, n)))
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((v) => Math.max(1, Math.ceil(v * k))).find((v) => v >= n)
}
function Plot({ rows, visible }) {
  const ref = useRef(),
    uid = 'chart' + useId(),
    [hover, focus] = useState(null),
    [width, set] = useState(620)
  const { money, date, t, num } = useApp()
  useEffect(() => {
    const obs = new ResizeObserver(([e]) => set(Math.max(100, Math.round(e.contentRect.width))))
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])
  const w = width,
    h = 190,
    vs = visible.flatMap((k) => rows.map((x) => x[k]))
  const min = Math.min(...vs, 0),
    max = Math.max(...vs, 0),
    step = nice((max - min) / 4 || 100)
  const lo = Math.floor(min / step) * step,
    hi = Math.max(lo + step, Math.ceil(max / step) * step),
    ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => i * step + lo)
  const len = rows.length,
    X = (i) => (len === 1 ? w / 2 : (i * w) / (len - 1)),
    Y = (v) => h - ((v - lo) * h) / (hi - lo)
  const paths = visible.map((k) => ({
    k,
    c: colors[keys.indexOf(k)],
    d: line(
      rows.map((x) => x[k]),
      X,
      Y,
    ),
  }))
  const labelCount = Math.min(len, Math.max(2, Math.floor(w / 90) + 1))
  const labels = Array.from({ length: labelCount }, (_, i) =>
    Math.round((i * (len - 1)) / Math.max(1, labelCount - 1)),
  )
  const hit = hover == null ? null : Math.min(len - 1, hover),
    p = rows[hit]
  const pointer = (e) => {
    const box = ref.current.getBoundingClientRect()
    focus(Math.max(0, Math.min(len - 1, Math.round(((len - 1) * (e.clientX - box.left)) / box.width))))
  }
  const key = (e) => {
    if (e.key === 'Escape') focus(null)
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      focus(Math.min(len - 1, Math.max(0, (hit ?? 0) + (e.key === 'ArrowRight' ? 1 : -1))))
    }
  }
  return (
    <div class="plot">
      <div
        class="graph"
        ref={ref}
        onPointerMove={pointer}
        onPointerDown={pointer}
        onPointerLeave={() => focus(null)}
        tabIndex={0}
        role="group"
        aria-label={t(
          'Revenue and profit. Use arrow keys for daily values.|Umsatz und Gewinn. Pfeiltasten zeigen die Werte.',
        )}
        onKeyDown={key}
        onFocus={() => focus((x) => x ?? len - 1)}
        onBlur={() => focus(null)}
      >
        <svg width="100%" height={h} viewBox={'0 0 ' + w + ' ' + h} preserveAspectRatio="none">
          <defs>
            {paths.map(({ k, c }) => (
              <Fill uid={uid + k} c={c} />
            ))}
          </defs>
          {ticks.map((v) => (
            <path
              d={'M0 ' + Y(v) + 'H' + w}
              stroke={v === 0 ? '#dce2e6' : '#dfe5eb'}
              stroke-dasharray={v === 0 ? undefined : '4 4'}
            />
          ))}
          {paths.map(({ k, d }) => (
            <path d={d + 'V' + Y(0) + 'H0Z'} fill={'url(#' + uid + k + ')'} />
          ))}
          {paths.map(({ k, c, d }) => (
            <path d={d} fill="none" stroke={c} stroke-width="2.8" stroke-linecap="round" />
          ))}
          {p && (
            <>
              <line x1={X(hit)} x2={X(hit)} y1="0" y2={h} stroke="#8fa2b2" stroke-dasharray="4 4" />
              {paths.map(({ k, c }) => (
                <circle cx={X(hit)} cy={Y(p[k])} r={5} fill={c} stroke="white" stroke-width="2.5" />
              ))}
            </>
          )}
        </svg>
        {ticks.map((v) => (
          <span class="yTick" style={{ top: Y(v) }}>
            {money(v, true)}
          </span>
        ))}
        {labels.map((i) => (
          <span class="xTick" style={{ left: X(i) }}>
            {date(rows[i].date)}
          </span>
        ))}
        {p && (
          <div
            class="tip"
            aria-live="polite"
            style={{ left: Math.max(-42, Math.min(w - 165, X(hit) + (X(hit) > w * 0.55 ? -180 : 13))) }}
          >
            <b>
              {date(p.date)}
              {p.end !== p.date ? ' – ' + date(p.end) : ''}
            </b>
            {paths.map(({ k, c }) => (
              <div>
                <span class="dot" style={{ background: c }} />
                {t(k === 'revenue' ? 'Revenue|Umsatz' : 'Profit|Gewinn')}
                <strong>{money(p[k])}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
export function Trend() {
  const { t, stats, range } = useApp(),
    [vis, set] = useState(['revenue', 'profit'])
  const long = (Date.parse(range.to) - Date.parse(range.from)) / 86400000 > 59
  const [step, group] = useState(null),
    days = step || (long ? 7 : 1)
  const opts = [
    [1, 'Daily|Täglich'],
    [7, 'Weekly|Wöchentlich'],
    [30, '30 days|30 Tage'],
  ]
  const rows = series(stats, range, days)
  return (
    <section class="card panel trend">
      <div class="panelH">
        <h2>{t('Revenue & profit|Umsatz & Gewinn')}</h2>
        <Menu
          cls="small"
          label="Group by|Gruppieren"
          button={
            <>
              {t(opts.find((x) => x[0] === days)[1])}
              <I n="ChevronDown" s={15} />
            </>
          }
        >
          {opts.map(([v, n]) => (
            <Action key={v} selected={days === v} fn={() => group(v)}>
              {t(n)}
            </Action>
          ))}
        </Menu>
      </div>
      <div class="legend">
        {['revenue', 'profit'].map((k, i) => (
          <button
            key={k}
            aria-pressed={vis.includes(k)}
            onClick={() =>
              set(
                vis.includes(k)
                  ? vis.length > 1
                    ? vis.filter((x) => x !== k)
                    : [i ? 'revenue' : 'profit']
                  : ['revenue', 'profit'],
              )
            }
          >
            <span class="dot" style={{ background: colors[i] }} />
            {t(i ? 'Net profit|Nettogewinn' : 'Revenue|Umsatz')}
          </button>
        ))}
      </div>
      <Plot rows={rows} visible={vis} />
    </section>
  )
}
const segments = [
  ['cost', '#139b76'],
  ['ads', '#8463ed'],
  ['shipping', '#f4ac42'],
  ['fee', '#4b91f6'],
  ['other', '#f57982'],
]
export function Breakdown() {
  const { stats, t, money, pct, open } = useApp(),
    [hover, mark] = useState(null)
  const r = stats.total
  let offset = 0
  const arcs = segments.map(([k, c]) => {
    const portion = r.spent ? r[k] / r.spent : 0
    const a = { k, c, portion, offset }
    offset += portion
    return a
  })
  const current = arcs.find((x) => x.k === hover)
  return (
    <section class="card panel breakdown">
      <div class="panelH">
        <h2>{t('Cost breakdown|Kostenübersicht')}</h2>
        <Tool
          i="Info"
          label="How costs work|Kosten erklärt"
          onClick={() => open({ kind: 'metrics', metric: 'spent' })}
        />
      </div>
      <div class="breakContent">
        <div class="ring">
          <svg
            viewBox="0 0 200 200"
            role="img"
            aria-label={t('Total costs|Gesamtkosten') + ' ' + money(r.spent)}
          >
            <circle
              cx="100"
              cy="100"
              r="85"
              fill="none"
              stroke-width="23"
              stroke={r.spent ? 'none' : '#eff2f5'}
            />
            {arcs
              .filter((a) => a.portion > 0)
              .map(({ k, c, portion, offset }) => {
                const gap = portion === 1 ? 0 : Math.min(0.6, portion * 28)
                return (
                  <circle
                    key={k}
                    cx="100"
                    cy="100"
                    r="85"
                    fill="none"
                    transform="rotate(-90 100 100)"
                    pathLength="100"
                    stroke={c}
                    stroke-width={hover === k ? 27 : 23}
                    stroke-dasharray={portion * 100 - gap + ' 100'}
                    stroke-dashoffset={-100 * offset - gap / 2}
                    onPointerEnter={() => mark(k)}
                    onPointerLeave={() => mark(null)}
                    onClick={() => open({ kind: 'metrics', metric: k })}
                  />
                )
              })}
          </svg>
          <div>
            <span>{t(current ? catName[current.k] : 'Total costs|Gesamtkosten')}</span>
            <strong>
              {current ? pct(current.portion * 100) : money(r.spent, r.spent >= 100000 ? 'whole' : false)}
            </strong>
          </div>
        </div>
        <div class="costList">
          {arcs.map(({ k, c, portion }) => (
            <button
              key={k}
              onPointerEnter={() => mark(k)}
              onPointerLeave={() => mark(null)}
              onFocus={() => mark(k)}
              onBlur={() => mark(null)}
              onClick={() => open({ kind: 'metrics', metric: k })}
            >
              <span class="dot" style={{ background: c }} />
              <span>{t(catName[k])}</span>
              <b>{money(r[k], r[k] >= 100000 ? 'whole' : false)}</b>
            </button>
          ))}
        </div>
      </div>
      <div class="costFoot">
        <span>{t('Cost per unit|Kosten pro Stück')}</span>
        <b>{r.units ? money(Math.round(r.spent / r.units)) : '—'}</b>
      </div>
    </section>
  )
}
