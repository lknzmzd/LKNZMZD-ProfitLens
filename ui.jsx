import { createContext } from 'preact'
import { useContext, useRef, useEffect, useState } from 'preact/hooks'
import { currencies, fields, margin } from './model.mjs'
export const Context = createContext()
export const useApp = () => useContext(Context)
export function I({ n, s = 18 }) {
  return (
    <svg aria-hidden="true" width={s} height={s} class="icon">
      <use href={'#i-' + n} />
    </svg>
  )
}
export function Button({ i, children, primary = false, cls = '', small = false, ...a }) {
  return (
    <button
      type="button"
      class={'btn ' + (primary ? 'primary ' : '') + (small ? 'small ' : '') + cls}
      {...a}
    >
      {i && <I n={i} s={small ? 16 : 18} />}
      {children}
    </button>
  )
}
export function Tool({ i, label, cls = '', ...a }) {
  const { t } = useApp()
  return (
    <button type="button" class={'tool ' + cls} title={t(label)} aria-label={t(label)} {...a}>
      <I n={i} s={19} />
    </button>
  )
}
export function Menu({ button, label, children, cls = '', left = false }) {
  const { t } = useApp()
  const ref = useRef(),
    [show, set] = useState(false)
  useEffect(() => {
    if (!show) return
    const outside = (e) => {
      if (!ref.current?.contains(e.target)) set(false)
    }
    const key = (e) => {
      if (e.key === 'Escape') set(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', key)
    }
  }, [show])
  return (
    <div ref={ref} class="menu">
      <button
        type="button"
        aria-label={t(label)}
        aria-expanded={show}
        class={'btn ' + cls}
        onClick={() => set(!show)}
      >
        {button}
      </button>
      {show && (
        <div class={'options ' + (left ? 'left' : '')} onClick={() => set(false)}>
          {children}
        </div>
      )}
    </div>
  )
}
export function Action({ i, children, fn, selected }) {
  return (
    <button type="button" onClick={fn} class={selected ? 'on' : ''}>
      {i && <I n={i} s={17} />}
      {children}
      {selected && <I n="Check" s={16} />}
    </button>
  )
}
export function Modal({ title, children, wide = false, close: custom }) {
  const ref = useRef(),
    { close: stop, t } = useApp(),
    close = custom || stop
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      class={wide ? 'wide' : ''}
      aria-label={t(title)}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div class="modalHead">
        <h2>{t(title)}</h2>
        <Tool i="X" label="Close|Schließen" onClick={close} />
      </div>
      <div class="modalBody">{children}</div>
    </dialog>
  )
}
export function Field({
  label,
  value,
  onChange,
  options,
  type = 'text',
  cls = '',
  suffix,
  optional = false,
  ...props
}) {
  const { t } = useApp()
  const a = {
    required: !optional,
    value: value ?? '',
    onInput: (e) => onChange(e.currentTarget.value),
    ...props,
  }
  return (
    <label class={'field ' + cls}>
      {label && <span>{t(label)}</span>}
      <div class={'control ' + (suffix ? 'suffix' : '')}>
        {options ? (
          <>
            <select {...a}>
              {options.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
            <I n="ChevronDown" s={16} />
          </>
        ) : (
          <input type={type} {...a} />
        )}
        {suffix && <b>{suffix}</b>}
      </div>
    </label>
  )
}
export const bind = (o, set, k) => ({ value: o[k], onChange: (v) => set({ ...o, [k]: v }) })
export const labels = {
  cost: 'Product cost|Einkaufspreis',
  price: 'Selling price|Verkaufspreis',
  shipping: 'Shipping|Versand',
  ads: 'Ad spend|Werbung',
  flat: 'Fixed fee|Grundgebühr',
  rate: 'Fee rate|Gebührensatz',
  other: 'Other costs|Weitere Kosten',
  discount: 'Discount|Rabatt',
  target: 'Target margin|Zielmarge',
  fixed: 'Total fixed costs|Fixkosten gesamt',
  qty: 'Units|Stückzahl',
  refund: 'Total refund|Erstattung gesamt',
  amount: 'Amount|Betrag',
}
export function Num({ k, o, set }) {
  const { currency } = useApp()
  return (
    <Field
      label={labels[k]}
      suffix={k === 'qty' ? null : ['target', 'discount', 'rate'].includes(k) ? '%' : currency}
      inputMode={k === 'qty' ? 'numeric' : 'decimal'}
      maxLength={14}
      {...bind(o, set, k)}
      onFocus={(e) => {
        if (e.currentTarget.value === '0') e.currentTarget.select()
      }}
    />
  )
}
export function Prices({ o, set }) {
  return (
    <div class="grid2">
      {fields.map((k) => (
        <Num key={k} k={k} o={o} set={set} />
      ))}
    </div>
  )
}
export function Product({ p, sub = true }) {
  const { t } = useApp()
  const image = p?.photo
  return (
    <span class="product">
      <span class={'thumb ' + (image != null ? 'p' + image : '')}>
        {image == null && <I n={p ? 'Package' : 'Store'} />}
      </span>
      <span>
        {p?.name || t('Store expense|Ladenausgabe')}
        {p && sub && <small>{p.sku}</small>}
      </span>
    </span>
  )
}
export const safe = (fn) => {
  try {
    return fn()
  } catch (e) {
    return { error: e.message }
  }
}
export function ErrorBox({ msg }) {
  const { t } = useApp()
  return (
    msg && (
      <p role="alert" class="error">
        {t(msg)}
      </p>
    )
  )
}
export function useTask() {
  const [err, set] = useState(''),
    [busy, lock] = useState(false)
  async function run(fn) {
    if (busy) return
    set('')
    lock(true)
    try {
      await fn()
    } catch (e) {
      set(e.message || 'Error|Fehler')
    } finally {
      lock(false)
    }
  }
  return { err, busy, run }
}
export function Faces({ val }) {
  const { pct } = useApp()
  return (
    <span class={'pill ' + (val == null ? 'neutral' : val < 0 ? 'minus' : val < 15 ? 'warn' : '')}>
      {pct(val)}
    </span>
  )
}
export function saveFile(name, body, type = 'text/csv;charset=utf-8') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([body], { type }))
  link.download = 'ProfitLens-' + name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 40000)
}
export function Pair({ children, value, cls = '' }) {
  return (
    <div class={'pair ' + cls}>
      <span>{children}</span>
      <b>{value}</b>
    </div>
  )
}
export function Blank({ children }) {
  return (
    <div class="blank">
      <I n="ChartNoAxesCombined" s={28} />
      {children}
    </div>
  )
}
