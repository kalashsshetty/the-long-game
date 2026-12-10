import { useState, useMemo } from 'react'
import { X } from 'lucide-react'
import { formatINR, localDateKey } from '../../lib/finance-data'

const DEFAULT_CATEGORIES = [
  { id: 'groceries', label: 'Groceries', emoji: '🛒' },
  { id: 'fuel',      label: 'Fuel',      emoji: '⛽' },
  { id: 'dining',    label: 'Dining',    emoji: '🍽️' },
  { id: 'bills',     label: 'Bills',     emoji: '📱' },
  { id: 'shopping',  label: 'Shopping',  emoji: '🛍️' },
  { id: 'health',    label: 'Health',    emoji: '🩺' },
  { id: 'travel',    label: 'Travel',    emoji: '✈️' },
  { id: 'other',     label: 'Other',     emoji: '✏️' },
]

export default function Log({ data, update }) {
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('groceries')
  const [note, setNote] = useState('')

  // Pop-up modal state for Fixed Expenses: null | { item: null | existingExpense }
  const [fixedModal, setFixedModal] = useState(null)

  function addTransaction(e) {
    e.preventDefault()
    if (!amount || Number(amount) <= 0) return
    const tx = {
      id: `tx-${Date.now()}`,
      date: new Date().toISOString(),
      category,
      amount: Number(amount),
      note: note.trim(),
    }
    update(d => ({
      ...d,
      transactions: [tx, ...(d.transactions || [])],
    }))
    setAmount('')
    setNote('')
  }

  function deleteTransaction(id) {
    update(d => ({
      ...d,
      transactions: (d.transactions || []).filter(t => t.id !== id),
    }))
  }

  function handleSaveFixedExpense(payload) {
    if (payload.id) {
      update(d => ({
        ...d,
        fixedExpenses: (d.fixedExpenses || []).map(e => (e.id === payload.id ? { ...e, ...payload } : e)),
      }))
    } else {
      const newItem = {
        ...payload,
        id: `exp-${Date.now()}`,
      }
      update(d => ({
        ...d,
        fixedExpenses: [...(d.fixedExpenses || []), newItem],
      }))
    }
    setFixedModal(null)
  }

  function handleDeleteFixedExpense(id) {
    if (!confirm('Delete this fixed expense?')) return
    update(d => ({
      ...d,
      fixedExpenses: (d.fixedExpenses || []).filter(e => e.id !== id),
    }))
    setFixedModal(null)
  }

  const transactions = data.transactions || []
  const fixedExpenses = data.fixedExpenses || []
  const fixedTotal = fixedExpenses.reduce((s, e) => s + Number(e.amount || 0), 0)

  // Group daily transactions by month
  const groupedByMonth = useMemo(() => {
    const groups = {}
    transactions.forEach(t => {
      const key = new Date(t.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      if (!groups[key]) groups[key] = []
      groups[key].push(t)
    })
    return groups
  }, [transactions])

  const now = new Date()
  const thisMonthKey = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const thisMonthTotal = (groupedByMonth[thisMonthKey] || []).reduce((s, t) => s + t.amount, 0)

  const categoryTotals = useMemo(() => {
    const totals = {}
    ;(groupedByMonth[thisMonthKey] || []).forEach(t => {
      totals[t.category] = (totals[t.category] || 0) + t.amount
    })
    return totals
  }, [groupedByMonth, thisMonthKey])

  return (
    <div className="space-y-5 pb-8">
      <div className="px-1">
        <h2 className="font-display text-2xl text-ink-900">Expenses</h2>
        <p className="text-sm text-ink-500 mt-1">Manage recurring fixed bills and log daily spending.</p>
      </div>

      {/* Recurring Fixed Expenses Section */}
      <div className="card overflow-hidden">
        <div className="p-4 flex items-baseline justify-between">
          <div>
            <div className="label-tiny">Fixed expenses · {formatINR(fixedTotal)}/mo</div>
            <div className="text-xs text-ink-500 mt-0.5">Bills, subscriptions, recurring commitments</div>
          </div>
          <button
            type="button"
            onClick={() => setFixedModal({ item: null })}
            className="text-xs font-medium text-ink-700 px-3 py-1.5 rounded-full bg-paper-100 active:scale-95 transition-transform"
          >
            + Add
          </button>
        </div>
        <div className="border-t border-paper-200 divide-y divide-paper-200">
          {fixedExpenses.length === 0 && (
            <div className="p-4 text-center text-sm text-ink-500">No fixed expenses yet</div>
          )}
          {fixedExpenses.map(expense => (
            <button
              key={expense.id}
              type="button"
              onClick={() => setFixedModal({ item: expense })}
              className="w-full p-4 flex items-center justify-between gap-3 text-left active:bg-paper-50 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-ink-900 truncate">{expense.label}</div>
                {expense.debitDay && (
                  <div className="text-[11px] text-ink-500 mt-0.5 tabular">
                    Auto-debits on the {ordinal(expense.debitDay)}
                  </div>
                )}
              </div>
              <span className="font-mono tabular text-sm text-ink-900 shrink-0">
                {formatINR(expense.amount)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Quick add daily expense form */}
      <form onSubmit={addTransaction} className="card p-4 space-y-3">
        <div className="label-tiny">Quick log · daily expense</div>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500 font-mono text-2xl">₹</span>
          <input
            type="number"
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0"
            className="input-field pl-10 text-3xl font-display tabular"
          />
        </div>

        <div className="grid grid-cols-4 gap-2">
          {DEFAULT_CATEGORIES.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`p-2.5 rounded-xl border transition-all text-center ${
                category === cat.id
                  ? 'bg-ink-900 text-paper-50 border-ink-900'
                  : 'bg-paper-50 border-paper-200 text-ink-700 active:bg-paper-100'
              }`}
            >
              <div className="text-lg">{cat.emoji}</div>
              <div className="text-[10px] mt-0.5 font-medium tracking-wide">{cat.label}</div>
            </button>
          ))}
        </div>

        <input
          type="text"
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Note (optional)"
          className="input-field text-sm"
        />

        <button type="submit" className="btn-primary w-full py-3 text-base">
          Log expense
        </button>
      </form>

      {/* This month variable spending summary */}
      <div className="card p-4">
        <div className="flex items-baseline justify-between mb-3">
          <div className="label-tiny">{thisMonthKey} daily spending</div>
          <div className="font-display font-semibold text-xl tabular text-ink-900">
            {formatINR(thisMonthTotal)}
          </div>
        </div>
        {Object.keys(categoryTotals).length > 0 && (
          <div className="space-y-1.5 pt-3 border-t border-paper-200">
            {Object.entries(categoryTotals)
              .sort(([, a], [, b]) => b - a)
              .map(([cat, total]) => {
                const meta = DEFAULT_CATEGORIES.find(c => c.id === cat) || { emoji: '·', label: cat }
                return (
                  <div key={cat} className="flex items-center justify-between text-sm py-1">
                    <span className="flex items-center gap-2">
                      <span>{meta.emoji}</span>
                      <span className="text-ink-700">{meta.label}</span>
                    </span>
                    <span className="font-mono tabular text-ink-900">{formatINR(total)}</span>
                  </div>
                )
              })}
          </div>
        )}
      </div>

      {/* Transaction history */}
      <div>
        <h3 className="label-tiny mb-3 px-1">History</h3>
        {transactions.length === 0 ? (
          <div className="card p-8 text-center">
            <div className="text-3xl mb-2">📝</div>
            <p className="text-sm text-ink-500">No daily expenses logged yet. Add one above.</p>
          </div>
        ) : (
          Object.entries(groupedByMonth).map(([month, txns]) => (
            <div key={month} className="card mb-3 overflow-hidden">
              <div className="px-4 py-2.5 bg-paper-100 flex items-baseline justify-between">
                <span className="label-tiny">{month}</span>
                <span className="font-mono tabular text-xs text-ink-700">
                  {formatINR(txns.reduce((s, t) => s + t.amount, 0))}
                </span>
              </div>
              {txns.map((t, i) => {
                const meta = DEFAULT_CATEGORIES.find(c => c.id === t.category) || { emoji: '·', label: t.category }
                return (
                  <div
                    key={t.id}
                    className={`px-4 py-3 flex items-center gap-3 ${i < txns.length - 1 ? 'border-b border-paper-200' : ''}`}
                  >
                    <div className="text-xl">{meta.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-ink-900 truncate">{t.note || meta.label}</div>
                      <div className="text-[10px] text-ink-500 tabular">
                        {new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <span className="font-mono tabular text-sm text-ink-900">{formatINR(t.amount)}</span>
                    <button
                      onClick={() => deleteTransaction(t.id)}
                      className="text-ink-300 active:text-accent-red px-1"
                      aria-label="Delete"
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </div>
          ))
        )}
      </div>

      {/* Pop-up modal for Fixed Expenses */}
      {fixedModal && (
        <FixedExpenseModal
          item={fixedModal.item}
          onClose={() => setFixedModal(null)}
          onSave={handleSaveFixedExpense}
          onDelete={fixedModal.item ? () => handleDeleteFixedExpense(fixedModal.item.id) : null}
        />
      )}
    </div>
  )
}

function FixedExpenseModal({ item, onClose, onSave, onDelete }) {
  const [label, setLabel] = useState(item?.label || '')
  const [amount, setAmount] = useState(item?.amount ? String(item.amount) : '')

  const initialDate = useMemo(() => {
    if (item?.debitDate) return item.debitDate
    if (item?.debitDay) {
      const now = new Date()
      const maxDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
      const safeDay = Math.min(Number(item.debitDay), maxDay)
      const d = new Date(now.getFullYear(), now.getMonth(), safeDay)
      return localDateKey(d)
    }
    return ''
  }, [item])

  const [debitDate, setDebitDate] = useState(initialDate)

  function handleSubmit(e) {
    e.preventDefault()
    if (!label.trim()) return

    const parsedAmount = amount === '' ? 0 : Number(amount)
    let debitDay = null
    if (debitDate) {
      const d = new Date(`${debitDate}T00:00:00`)
      if (!isNaN(d.getTime())) debitDay = d.getDate()
    }

    onSave({
      ...(item?.id ? { id: item.id } : {}),
      label: label.trim(),
      amount: parsedAmount,
      debitDate: debitDate || null,
      debitDay,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl p-5 shadow-xl border border-paper-200 space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-medium text-ink-900">
            {item ? 'Edit fixed expense' : 'Add fixed expense'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-ink-500 hover:bg-paper-100"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <div className="label-tiny mb-1.5">Expense name</div>
            <input
              type="text"
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="e.g. Netflix, Rent, WiFi"
              className="input-field text-sm"
              autoFocus
            />
          </div>

          <div>
            <div className="label-tiny mb-1.5">Amount</div>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500 font-mono">₹</span>
              <input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                className="input-field pl-8 text-base"
              />
            </div>
          </div>

          <div>
            <div className="label-tiny mb-1.5">Auto-debit date</div>
            <input
              type="date"
              value={debitDate}
              onChange={e => setDebitDate(e.target.value)}
              className="input-field text-sm"
            />
            {debitDate && (
              <p className="text-[11px] text-ink-500 mt-1">
                Repeats monthly on the {ordinal(new Date(`${debitDate}T00:00:00`).getDate())}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="px-4 py-2.5 rounded-full border border-accent-red/30 text-accent-red text-xs font-medium active:scale-95 transition-transform"
              >
                Delete
              </button>
            )}
            <button type="submit" className="btn-primary flex-1 py-2.5 text-center">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}