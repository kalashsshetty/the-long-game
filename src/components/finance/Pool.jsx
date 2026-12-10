import { useState } from 'react'
import {
  formatINR,
  summarizePool,
  currentPoolContribution,
  getPoolTargetOptions,
  localDateKey,
} from '../../lib/finance-data'

export default function Pool({ data, update }) {
  const summary = summarizePool(data)
  const current = currentPoolContribution(data)
  const [actualInput, setActualInput] = useState('')

  if (!summary) {
    return (
      <div className="card p-8 text-center">
        <div className="text-3xl mb-2">🎯</div>
        <div className="font-display text-lg text-ink-900">No loans to foreclose</div>
        <p className="text-xs text-ink-500 mt-1">Add a loan in the Loans tab to track a foreclosure savings pool.</p>
      </div>
    )
  }

  const targetLoan = summary.loan
  const monthOptions = getPoolTargetOptions(8)

  function updatePool(patch) {
    update(d => {
      const existing = d.foreclosurePool || d.triumphPool || { targetLoanId: targetLoan.id, actuals: {} }
      return {
        ...d,
        foreclosurePool: { ...existing, ...patch },
      }
    })
  }

  function confirmContribution() {
    if (!current) return
    const amount = actualInput.trim() === '' ? current.plan : Number(actualInput)
    if (isNaN(amount) || amount < 0) return
    updatePool({
      actuals: {
        ...summary.actuals,
        [current.id]: {
          amount,
          transferDate: localDateKey(),
          skipped: false,
        },
      },
    })
    setActualInput('')
  }

  function skipContribution() {
    if (!current) return
    updatePool({
      actuals: {
        ...summary.actuals,
        [current.id]: {
          amount: 0,
          transferDate: localDateKey(),
          skipped: true,
        },
      },
    })
    setActualInput('')
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="px-1">
        <h2 className="font-display text-2xl text-ink-900">{targetLoan.name} pool</h2>
        <p className="text-sm text-ink-500 mt-1">Move surplus here each month, then foreclose in one shot.</p>
      </div>

      {/* Loan selector if user has multiple loans */}
      {data.loans.length > 1 && (
        <div className="flex gap-2 flex-wrap px-1">
          {data.loans.map(l => (
            <button
              key={l.id}
              onClick={() => updatePool({ targetLoanId: l.id })}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                l.id === targetLoan.id ? 'bg-ink-900 text-paper-50' : 'bg-paper-100 text-ink-700'
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>
      )}

      {/* Hero */}
      <div className="card p-5 bg-accent-green/5 border-accent-green/20">
        <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-accent-green mb-1">Pool balance</div>
        <div className="font-display font-semibold text-3xl tabular text-ink-900">
          {formatINR(summary.totalSaved)}
        </div>
        <div className="text-xs text-accent-green tabular mt-1">
          target {formatINR(summary.target)} by {summary.foreclosureLabel}
        </div>
        <div className="h-2.5 bg-accent-green/15 rounded-full overflow-hidden mt-3">
          <div className="h-full bg-accent-green transition-all duration-500" style={{ width: `${summary.pctSaved}%` }} />
        </div>
        <div className="flex justify-between text-xs text-accent-green mt-2 tabular">
          <span>{summary.pctSaved.toFixed(0)}% saved</span>
          <span>
            {summary.isCovered
              ? `surplus ${formatINR(summary.diff)}`
              : `${formatINR(Math.max(0, summary.target - summary.totalSaved))} to go`}
          </span>
        </div>
      </div>

      {/* Foreclosure month picker */}
      <div className="card p-4 bg-ink-900 text-paper-50">
        <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-paper-200/60 mb-3">
          Foreclosure target month
        </div>
        <div className="flex gap-2 flex-wrap">
          {monthOptions.map(opt => {
            const selected = summary.targetDate === opt.id
            return (
              <button
                key={opt.id}
                onClick={() => updatePool({ targetDate: opt.id })}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  selected
                    ? 'bg-paper-50 text-ink-900'
                    : 'bg-paper-50/10 text-paper-50/80 border border-paper-50/15'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
        <div className="mt-3 pt-3 border-t border-paper-50/15 space-y-1">
          <Row label="Projected balance then" value={formatINR(summary.projectedOutstanding)} />
          <Row label={`Foreclosure fee (${targetLoan.foreclosureChargePct || 0}%)`} value={formatINR(summary.charge)} />
          <Row label="Total needed" value={formatINR(summary.target)} bold />
        </div>
        <div className="mt-3 pt-3 border-t border-paper-50/15">
          <div className="text-[10px] uppercase tracking-wider text-paper-200/60 mb-1">
            {summary.isCovered ? 'Surplus after foreclosure' : 'Remaining gap'}
          </div>
          <div className={`font-mono tabular text-2xl font-medium ${summary.isCovered ? 'text-accent-green' : 'text-accent-red'}`}>
            {summary.isCovered ? formatINR(summary.diff) : formatINR(-summary.diff)}
          </div>
        </div>
      </div>

      {/* Contributions list */}
      <div className="card p-4">
        <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-500 mb-3">
          Monthly contributions
        </div>

        {current && (
          <div className="mb-3 p-4 rounded-2xl bg-accent-amber/10 border border-accent-amber/30">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-xl bg-accent-amber text-white flex items-center justify-center font-bold">+</div>
              <div className="flex-1">
                <div className="text-sm font-medium text-ink-900">{current.label}</div>
                <div className="text-xs text-accent-amber">Pending — log this month's transfer</div>
              </div>
              <div className="font-mono text-xs tabular text-accent-amber">{formatINR(current.plan)} plan</div>
            </div>

            <input
              type="number"
              inputMode="numeric"
              placeholder={String(current.plan)}
              value={actualInput}
              onChange={e => setActualInput(e.target.value)}
              className="w-full bg-white border border-accent-amber/40 rounded-xl px-3 py-2 font-mono tabular text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-accent-amber/30"
            />

            <div className="flex gap-2 mt-2">
              <button
                onClick={skipContribution}
                className="flex-1 py-2 rounded-xl text-xs font-medium border border-accent-amber/40 text-accent-amber active:scale-[0.98] transition-transform"
              >
                Skip month
              </button>
              <button
                onClick={confirmContribution}
                className="flex-1 py-2 rounded-xl text-xs font-medium bg-ink-900 text-paper-50 active:scale-[0.98] transition-transform"
              >
                Confirm transfer
              </button>
            </div>
            <div className="text-[10px] text-accent-amber/80 mt-2">
              Leave blank to log your planned monthly surplus ({formatINR(current.plan)})
            </div>
          </div>
        )}

        <div>
          {summary.plannedContributions.map(c => {
            const actual = summary.actuals?.[c.id]
            if (current?.id === c.id) return null

            if (actual) {
              const diff = actual.amount - c.plan
              return (
                <div key={c.id} className="flex items-center gap-3 py-3 border-b border-paper-200 last:border-0">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                    actual.skipped ? 'bg-paper-200 text-ink-500' : 'bg-accent-green text-white'
                  }`}>
                    {actual.skipped ? '×' : '✓'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-ink-900">{c.label}</div>
                    <div className={`text-xs ${
                      actual.skipped ? 'text-ink-500' : diff >= 0 ? 'text-accent-green' : 'text-accent-red'
                    }`}>
                      {actual.skipped
                        ? 'Skipped'
                        : diff === 0
                          ? 'On plan'
                          : diff > 0
                            ? `+${formatINR(diff)} ahead of plan`
                            : `${formatINR(-diff)} short of plan`}
                    </div>
                  </div>
                  <div className={`font-mono tabular text-sm ${actual.skipped ? 'text-ink-300' : 'text-ink-900 font-medium'}`}>
                    {formatINR(actual.amount)}
                  </div>
                </div>
              )
            }

            return (
              <div key={c.id} className="flex items-center gap-3 py-3 border-b border-paper-200 last:border-0">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-paper-100 text-ink-500 border border-dashed border-paper-200 text-xs">
                  •
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-ink-500">{c.label}</div>
                  <div className="text-xs text-ink-500">Planned surplus</div>
                </div>
                <div className="font-mono tabular text-sm text-ink-500">{formatINR(c.plan)}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, bold }) {
  return (
    <div className="flex justify-between items-baseline py-0.5 text-xs">
      <span className="text-paper-200/70">{label}</span>
      <span className={`font-mono tabular ${bold ? 'font-medium' : ''}`}>{value}</span>
    </div>
  )
}