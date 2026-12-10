import { useState } from 'react'
import { X } from 'lucide-react'
import { formatINR } from '../../lib/finance-data'

const ASSET_TYPES = [
  { id: 'investment', label: 'Investment', emoji: '📈' },
  { id: 'insurance',  label: 'Insurance',  emoji: '🛡️' },
  { id: 'goal',       label: 'Goal',       emoji: '🎯' },
]

export default function WealthAssets({ data, update }) {
  const [modal, setModal] = useState(null) // null | { item: null | existingItem }
  const items = data.wealthItems || []

  const totalInvested = items
    .filter(i => i.type === 'investment')
    .reduce((s, i) => s + Number(i.currentValue || 0), 0)

  const totalCoverage = items
    .filter(i => i.type === 'insurance')
    .reduce((s, i) => s + Number(i.targetValue || i.currentValue || 0), 0)

  function handleSaveItem(payload) {
    if (payload.id) {
      update(d => ({
        ...d,
        wealthItems: (d.wealthItems || []).map(i => (i.id === payload.id ? { ...i, ...payload } : i)),
      }))
    } else {
      const newItem = {
        ...payload,
        id: `wealth-${Date.now()}`,
      }
      update(d => ({
        ...d,
        wealthItems: [...(d.wealthItems || []), newItem],
      }))
    }
    setModal(null)
  }

  function handleDeleteItem(id) {
    if (!confirm('Delete this item?')) return
    update(d => ({
      ...d,
      wealthItems: (d.wealthItems || []).filter(i => i.id !== id),
    }))
    setModal(null)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="px-1 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-ink-900">Assets & Goals</h2>
          <p className="text-sm text-ink-500 mt-1">Track investments, insurance, emergency buffer, and goals.</p>
        </div>
        <button
          type="button"
          onClick={() => setModal({ item: null })}
          className="btn-primary shrink-0"
        >
          + Add
        </button>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="label-tiny mb-1">Investments</div>
          <div className="font-display font-semibold text-xl tabular text-accent-green">
            {formatINR(totalInvested)}
          </div>
        </div>
        <div className="card p-4">
          <div className="label-tiny mb-1">Insurance Cover</div>
          <div className="font-display font-semibold text-xl tabular text-accent-blue">
            {formatINR(totalCoverage)}
          </div>
        </div>
      </div>

      {/* Emergency fund */}
      <div className="card p-4">
        <div className="label-tiny mb-2">Emergency fund (current balance)</div>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500 font-mono">₹</span>
          <input
            type="number"
            inputMode="decimal"
            placeholder="0"
            value={!data.emergencyFund ? '' : data.emergencyFund}
            onChange={e =>
              update(d => ({
                ...d,
                emergencyFund: e.target.value === '' ? 0 : Number(e.target.value),
              }))
            }
            className="input-field pl-8"
          />
        </div>
      </div>

      {/* Items list */}
      <div className="card overflow-hidden">
        <div className="p-4">
          <div className="label-tiny">Portfolio & Policies</div>
        </div>
        <div className="border-t border-paper-200 divide-y divide-paper-200">
          {items.length === 0 && (
            <div className="p-6 text-center text-sm text-ink-500">
              No investments, insurance policies, or financial goals added yet.
            </div>
          )}
          {items.map(item => {
            const meta = ASSET_TYPES.find(t => t.id === item.type) || ASSET_TYPES[0]
            const hasTarget = Number(item.targetValue || 0) > 0
            const pct = hasTarget
              ? Math.min(100, (Number(item.currentValue || 0) / Number(item.targetValue)) * 100)
              : null

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setModal({ item })}
                className="w-full p-4 text-left active:bg-paper-50 transition-colors space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg">{meta.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-900 truncate">{item.name}</div>
                      <div className="text-[11px] text-ink-500">
                        {meta.label}
                        {item.monthlySip > 0 ? ` · ${formatINR(item.monthlySip)}/mo` : ''}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular text-sm font-medium text-ink-900">
                      {formatINR(item.type === 'insurance' ? item.targetValue || item.currentValue : item.currentValue)}
                    </div>
                    {item.type === 'insurance' && (
                      <div className="text-[10px] text-ink-500 uppercase">cover</div>
                    )}
                  </div>
                </div>

                {item.type === 'goal' && pct !== null && (
                  <div>
                    <div className="h-1.5 bg-paper-200 rounded-full overflow-hidden">
                      <div className="h-full bg-accent-green" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-ink-500 mt-1 tabular">
                      <span>{pct.toFixed(0)}% funded</span>
                      <span>Target {formatINR(item.targetValue)}</span>
                    </div>
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {modal && (
        <WealthItemModal
          item={modal.item}
          onClose={() => setModal(null)}
          onSave={handleSaveItem}
          onDelete={modal.item ? () => handleDeleteItem(modal.item.id) : null}
        />
      )}
    </div>
  )
}

function WealthItemModal({ item, onClose, onSave, onDelete }) {
  const [type, setType] = useState(item?.type || 'investment')
  const [name, setName] = useState(item?.name || '')
  const [currentValue, setCurrentValue] = useState(item?.currentValue ? String(item.currentValue) : '')
  const [targetValue, setTargetValue] = useState(item?.targetValue ? String(item.targetValue) : '')
  const [monthlySip, setMonthlySip] = useState(item?.monthlySip ? String(item.monthlySip) : '')
  const [note, setNote] = useState(item?.note || '')

  function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return

    onSave({
      ...(item?.id ? { id: item.id } : {}),
      type,
      name: name.trim(),
      currentValue: currentValue === '' ? 0 : Number(currentValue),
      targetValue: targetValue === '' ? 0 : Number(targetValue),
      monthlySip: monthlySip === '' ? 0 : Number(monthlySip),
      note: note.trim(),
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
            {item ? 'Edit item' : 'Add asset, policy, or goal'}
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
          {/* Type selector */}
          <div className="grid grid-cols-3 gap-2">
            {ASSET_TYPES.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                className={`py-2 px-2 rounded-xl border text-xs font-medium transition-colors ${
                  type === t.id
                    ? 'bg-ink-900 text-paper-50 border-ink-900'
                    : 'bg-paper-50 border-paper-200 text-ink-700'
                }`}
              >
                {t.emoji} {t.label}
              </button>
            ))}
          </div>

          <div>
            <div className="label-tiny mb-1.5">Name</div>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={
                type === 'investment'
                  ? 'e.g. Nifty 50 Index Fund, PPF, Stocks'
                  : type === 'insurance'
                    ? 'e.g. Health Insurance, Term Life'
                    : 'e.g. House Downpayment, Travel Fund'
              }
              className="input-field text-sm"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="label-tiny mb-1.5">
                {type === 'insurance' ? 'Annual premium' : 'Current value'}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500 font-mono text-sm">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={currentValue}
                  onChange={e => setCurrentValue(e.target.value)}
                  placeholder="0"
                  className="input-field pl-7 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="label-tiny mb-1.5">
                {type === 'insurance' ? 'Sum insured / cover' : type === 'goal' ? 'Target amount' : 'Monthly SIP'}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500 font-mono text-sm">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={type === 'investment' ? monthlySip : targetValue}
                  onChange={e =>
                    type === 'investment' ? setMonthlySip(e.target.value) : setTargetValue(e.target.value)
                  }
                  placeholder="0"
                  className="input-field pl-7 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="label-tiny mb-1.5">Note (optional)</div>
            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="e.g. Policy #1234, Zerodha, Renews in Oct"
              className="input-field text-sm"
            />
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