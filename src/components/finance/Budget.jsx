import { useEffect, useMemo, useRef, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { formatINR, formatMonthYear, localDateKey, localMonthKey } from '../../lib/finance-data'

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const SOURCE_COLORS = ['#15803d', '#1e40af', '#b45309', '#c2410c', '#0f766e', '#6d28d9', '#be123c', '#374151']

export default function Budget({ data, update }) {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonthIdx = now.getMonth()
  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(currentMonthIdx)
  const [incomeModal, setIncomeModal] = useState(null)

  const entries = data.incomeEntries || []
  const currentMonth = localMonthKey()

  const availableYears = useMemo(() => {
    const years = new Set([currentYear, currentYear - 1, currentYear - 2])
    entries.forEach(entry => {
      const monthKey = normalizeMonth(entry.date)
      if (monthKey) years.add(Number(monthKey.split('-')[0]))
    })
    return Array.from(years).sort((a, b) => b - a)
  }, [entries, currentYear])

  const yearOptions = availableYears.map(year => ({ value: year, label: String(year) }))
  const monthOptions = FULL_MONTH_NAMES.map((name, index) => ({ value: index, label: name }))

  const thisMonthEntries = useMemo(
    () => entries.filter(entry => normalizeMonth(entry.date) === currentMonth),
    [entries, currentMonth]
  )
  const thisMonthTotal = thisMonthEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0)

  const sourceCatalog = useMemo(() => {
    const map = new Map()
    entries
      .slice()
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      .forEach(entry => {
        const label = (entry.source || 'Income').trim() || 'Income'
        const key = label.toLowerCase()
        if (!map.has(key)) {
          map.set(key, {
            key,
            label,
            color: SOURCE_COLORS[map.size % SOURCE_COLORS.length],
          })
        }
      })
    return map
  }, [entries])

  const yearSources = useMemo(() => {
    const keys = new Set()
    entries.forEach(entry => {
      const monthKey = normalizeMonth(entry.date)
      if (monthKey && Number(monthKey.split('-')[0]) === selectedYear) {
        keys.add((entry.source || 'Income').trim().toLowerCase())
      }
    })
    return Array.from(keys).map(key => sourceCatalog.get(key)).filter(Boolean)
  }, [entries, selectedYear, sourceCatalog])

  const yearlyChartData = useMemo(() => {
    const rows = MONTH_NAMES.map(month => ({ month }))
    entries.forEach(entry => {
      const monthKey = normalizeMonth(entry.date)
      if (!monthKey) return
      const [year, month] = monthKey.split('-')
      const monthIndex = Number(month) - 1
      if (Number(year) === selectedYear && monthIndex >= 0 && monthIndex < 12) {
        const sourceKey = (entry.source || 'Income').trim().toLowerCase()
        rows[monthIndex][sourceKey] = (rows[monthIndex][sourceKey] || 0) + Math.round(Number(entry.amount || 0))
      }
    })
    return rows
  }, [entries, selectedYear])

  const selectedYearTotal = entries.reduce((sum, entry) => {
    const monthKey = normalizeMonth(entry.date)
    return monthKey && Number(monthKey.split('-')[0]) === selectedYear
      ? sum + Number(entry.amount || 0)
      : sum
  }, 0)

  const selectedMonthKey = `${selectedYear}-${String(selectedMonthIdx + 1).padStart(2, '0')}`
  const selectedMonthEntries = entries
    .filter(entry => normalizeMonth(entry.date) === selectedMonthKey)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const selectedMonthTotal = selectedMonthEntries.reduce(
    (sum, entry) => sum + Number(entry.amount || 0),
    0
  )

  function handleSaveIncome(payload) {
    if (payload.id) {
      update(draft => ({
        ...draft,
        incomeEntries: (draft.incomeEntries || []).map(entry =>
          entry.id === payload.id ? { ...entry, ...payload } : entry
        ),
      }))
    } else {
      update(draft => ({
        ...draft,
        incomeEntries: [{ ...payload, id: `inc-${Date.now()}` }, ...(draft.incomeEntries || [])],
      }))
    }
    const monthKey = normalizeMonth(payload.date)
    if (monthKey) {
      const [year, month] = monthKey.split('-')
      setSelectedYear(Number(year))
      setSelectedMonthIdx(Number(month) - 1)
    }
    setIncomeModal(null)
  }

  function handleDeleteIncome(id) {
    if (!confirm('Delete this income entry?')) return
    update(draft => ({
      ...draft,
      incomeEntries: (draft.incomeEntries || []).filter(entry => entry.id !== id),
    }))
    setIncomeModal(null)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="px-1 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-ink-900">Income</h2>
          <p className="text-sm text-ink-500 mt-1">Track payouts across the month and year.</p>
        </div>
        <button type="button" onClick={() => setIncomeModal({ item: null })} className="btn-primary shrink-0">
          + Add income
        </button>
      </div>

      <div className="card p-4">
        <div className="label-tiny">Received · {formatMonthYear(currentMonth)}</div>
        <div className="font-display font-semibold text-3xl tabular text-ink-900 mt-1">
          {formatINR(thisMonthTotal)}
        </div>
        <div className="text-xs text-ink-500 mt-0.5">
          {thisMonthEntries.length === 0
            ? 'No payouts logged this month yet'
            : `${thisMonthEntries.length} ${thisMonthEntries.length === 1 ? 'source' : 'sources'} logged this month`}
        </div>
      </div>

      {/* Annual Overview Bar Chart (no legend below) */}
      <div className="card p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="label-tiny">Annual overview · {selectedYear}</div>
            <div className="font-display font-semibold text-lg tabular text-ink-900 mt-0.5">
              {formatINR(selectedYearTotal)}
            </div>
          </div>
          <PillSelect value={selectedYear} options={yearOptions} onChange={setSelectedYear} mono ariaLabel="Chart year" />
        </div>
        <div className="h-48 -mx-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={yearlyChartData} margin={{ top: 10, right: 8, left: 4, bottom: 0 }}>
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#737373' }} axisLine={{ stroke: '#e8e6df' }} tickLine={false} interval={0} />
              <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} tickFormatter={value => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value} width={38} />
              <Tooltip
                cursor={{ fill: '#f5f4ef' }}
                formatter={(value, name) => [formatINR(value), name]}
                contentStyle={{ backgroundColor: '#1a1a1a', border: 'none', borderRadius: 12, color: '#fafaf7', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                labelStyle={{ color: '#bcbcbc', marginBottom: 4 }}
              />
              {yearSources.length === 0 ? (
                <Bar dataKey="empty" fill="#15803d" radius={[6, 6, 0, 0]} maxBarSize={24} />
              ) : (
                yearSources.map((source, index) => (
                  <Bar
                    key={source.key}
                    dataKey={source.key}
                    name={source.label}
                    stackId="income"
                    fill={source.color}
                    radius={index === yearSources.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={24}
                  />
                ))
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Payouts Card */}
      <div className="card">
        <div className="p-4 flex items-center justify-between gap-2">
          <div>
            <div className="label-tiny">{FULL_MONTH_NAMES[selectedMonthIdx]} {selectedYear} payouts</div>
            <div className="font-display font-semibold text-lg tabular text-ink-900 mt-0.5">
              {formatINR(selectedMonthTotal)}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <PillSelect value={selectedMonthIdx} options={monthOptions} onChange={setSelectedMonthIdx} ariaLabel="Select month" />
            <PillSelect value={selectedYear} options={yearOptions} onChange={setSelectedYear} mono ariaLabel="Select year" />
          </div>
        </div>
        <div className="border-t border-paper-200 divide-y divide-paper-200 rounded-b-2xl overflow-hidden">
          {selectedMonthEntries.length === 0 ? (
            <div className="p-6 text-center text-sm text-ink-500">
              No income entries logged for {FULL_MONTH_NAMES[selectedMonthIdx]} {selectedYear}.
            </div>
          ) : (
            selectedMonthEntries.map(entry => {
              const source = sourceCatalog.get((entry.source || 'Income').trim().toLowerCase())
              const color = source?.color || '#15803d'
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setIncomeModal({ item: entry })}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left active:bg-paper-50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-900 truncate">{entry.source}</div>
                      <div className="text-[11px] text-ink-500 tabular mt-0.5">{formatShortDate(entry.date)}</div>
                    </div>
                  </div>
                  <span className="font-mono tabular text-sm font-medium shrink-0" style={{ color }}>
                    +{formatINR(entry.amount)}
                  </span>
                </button>
              )
            })
          )}
        </div>
      </div>

      {incomeModal && (
        <IncomeModal
          item={incomeModal.item}
          onClose={() => setIncomeModal(null)}
          onSave={handleSaveIncome}
          onDelete={incomeModal.item ? () => handleDeleteIncome(incomeModal.item.id) : null}
        />
      )}
    </div>
  )
}

function PillSelect({ value, options, onChange, mono = false, ariaLabel }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const selected = options.find(option => option.value === value) || options[0]

  useEffect(() => {
    if (!open) return
    function outside(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    document.addEventListener('touchstart', outside)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('touchstart', outside)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all active:scale-95 ${
          open ? 'bg-ink-900 text-paper-50 shadow-sm' : 'bg-paper-100 text-ink-900 hover:bg-paper-200/80'
        } ${mono ? 'font-mono tabular' : ''}`}
      >
        <span>{selected?.label}</span>
        <ChevronDown size={13} strokeWidth={2.2} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="listbox" className="absolute right-0 mt-1.5 min-w-[136px] max-h-60 overflow-y-auto bg-white border border-paper-200 rounded-2xl shadow-lg py-1.5 z-30">
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => { onChange(option.value); setOpen(false) }}
              className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-3 transition-colors ${
                option.value === value ? 'bg-paper-100 text-ink-900 font-semibold' : 'text-ink-700 hover:bg-paper-50'
              } ${mono ? 'font-mono tabular' : ''}`}
            >
              <span>{option.label}</span>
              {option.value === value && <span className="text-accent-green text-sm">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- Modern Editorial Date Picker ----
function DatePickerField({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const initialDate = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(`${value}T00:00:00`)
    }
    return new Date()
  }, [value])

  const [viewYear, setViewYear] = useState(initialDate.getFullYear())
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth())

  function handleOpenToggle() {
    if (!open) {
      setViewYear(initialDate.getFullYear())
      setViewMonth(initialDate.getMonth())
    }
    setOpen(o => !o)
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear(y => y - 1)
    } else {
      setViewMonth(m => m - 1)
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear(y => y + 1)
    } else {
      setViewMonth(m => m + 1)
    }
  }

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells = []
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(d)
    return cells
  }, [viewYear, viewMonth])

  const todayStr = localDateKey()
  const formattedDisplay = initialDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleOpenToggle}
        className={`w-full bg-paper-100 rounded-xl px-4 py-3 flex items-center justify-between text-left transition-all ${
          open ? 'ring-2 ring-ink-900/20 bg-white border border-paper-200' : 'hover:bg-paper-200/60'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <CalendarIcon size={16} className="text-ink-500 shrink-0" />
          <span className="font-mono tabular text-sm text-ink-900">{formattedDisplay}</span>
        </div>
        <ChevronDown
          size={15}
          className={`text-ink-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="bg-paper-50 border border-paper-200 rounded-2xl p-3.5 space-y-3">
          {/* Month / Year header */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded-full bg-white border border-paper-200 text-ink-700 active:scale-95 transition-transform"
              aria-label="Previous month"
            >
              <ChevronLeft size={14} />
            </button>
            <div className="font-display text-sm font-medium text-ink-900">
              {FULL_MONTH_NAMES[viewMonth]} <span className="font-mono text-xs text-ink-500">{viewYear}</span>
            </div>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded-full bg-white border border-paper-200 text-ink-700 active:scale-95 transition-transform"
              aria-label="Next month"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Weekday labels */}
          <div className="grid grid-cols-7 text-center">
            {WEEKDAY_LETTERS.map((letter, idx) => (
              <div key={idx} className="text-[10px] font-medium text-ink-500 py-1">
                {letter}
              </div>
            ))}
          </div>

          {/* Day pills */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} />
              const cellKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
              const isSelected = cellKey === value
              const isToday = cellKey === todayStr

              return (
                <button
                  key={cellKey}
                  type="button"
                  onClick={() => {
                    onChange(cellKey)
                    setOpen(false)
                  }}
                  className={`h-8 rounded-full font-mono text-xs tabular flex items-center justify-center transition-all active:scale-90 ${
                    isSelected
                      ? 'bg-ink-900 text-paper-50 font-semibold shadow-sm'
                      : isToday
                        ? 'bg-accent-green/15 text-accent-green font-semibold'
                        : 'text-ink-800 hover:bg-white'
                  }`}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* Quick Today shortcut */}
          <div className="flex justify-end pt-1 border-t border-paper-200/70">
            <button
              type="button"
              onClick={() => {
                onChange(todayStr)
                setOpen(false)
              }}
              className="text-[11px] font-medium text-ink-700 px-3 py-1 rounded-full bg-white border border-paper-200 active:scale-95"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function IncomeModal({ item, onClose, onSave, onDelete }) {
  const [source, setSource] = useState(item?.source || '')
  const [amount, setAmount] = useState(item?.amount ?? '')
  const [date, setDate] = useState(item?.date || localDateKey())

  function submit(event) {
    event.preventDefault()
    const numericAmount = Number(amount)
    if (!source.trim() || !date || !Number.isFinite(numericAmount) || numericAmount <= 0) return
    onSave({ ...(item ? { id: item.id } : {}), source: source.trim(), amount: numericAmount, date })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 bg-ink-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl border border-paper-200 shadow-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-medium text-ink-900">
            {item ? 'Edit income' : 'Add income'}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full bg-paper-100 text-ink-600" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <label className="block">
          <span className="label-tiny">Source</span>
          <input
            className="input-field mt-1.5 text-sm"
            value={source}
            onChange={event => setSource(event.target.value)}
            placeholder="Salary, freelance, bonus..."
            autoFocus
          />
        </label>

        <label className="block">
          <span className="label-tiny">Amount</span>
          <div className="relative mt-1.5">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500 font-mono">₹</span>
            <input
              className="input-field pl-8"
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              value={amount}
              onChange={event => setAmount(event.target.value)}
              placeholder="0"
            />
          </div>
        </label>

        <div>
          <div className="label-tiny mb-1.5">Date received</div>
          <DatePickerField value={date} onChange={setDate} />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="px-4 py-2.5 rounded-full border border-accent-red/30 text-sm text-accent-red font-medium active:scale-95 transition-transform"
            >
              Delete
            </button>
          ) : <span />}
          <button type="submit" className="btn-primary flex-1 py-2.5">Save income</button>
        </div>
      </form>
    </div>
  )
}

function normalizeMonth(date) {
  if (!date) return ''
  if (/^\d{4}-\d{2}/.test(date)) return date.slice(0, 7)
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

function formatShortDate(date) {
  const monthKey = normalizeMonth(date)
  if (!monthKey) return date || ''
  const [, month] = monthKey.split('-')
  const day = String(date).match(/-(\d{2})(?:$|T)/)?.[1]
  return `${FULL_MONTH_NAMES[Number(month) - 1].slice(0, 3)} ${day ? Number(day) : ''}`
}