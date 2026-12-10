import { formatINR, formatMonthYear, SAMPLE_DATA } from '../../lib/finance-data'

function KpiTile({ label, value, accent, sublabel }) {
  const accentClasses = {
    red: 'text-accent-red',
    green: 'text-accent-green',
    amber: 'text-accent-amber',
    blue: 'text-accent-blue',
    ink: 'text-ink-900',
  }
  return (
    <div className="card p-4">
      <div className="label-tiny mb-2">{label}</div>
      <div className={`font-display font-semibold text-2xl tabular ${accentClasses[accent] || 'text-ink-900'}`}>
        {value}
      </div>
      {sublabel && <div className="text-xs text-ink-500 mt-1">{sublabel}</div>}
    </div>
  )
}

export default function Dashboard({ data, derived, update }) {
  const { budget, schedule, summary } = derived

  const isBlank =
    budget.incomeTotal === 0 &&
    (data.loans || []).length === 0 &&
    (data.fixedExpenses || []).length === 0

  const monthsToDebtFree = summary.debtFreeMonth >= 0 ? summary.debtFreeMonth + 1 : null
  const debtFreeDate = summary.debtFreeDate ? formatMonthYear(summary.debtFreeDate) : '—'
  const totalDebt = (data.loans || []).reduce((s, l) => {
    const m = schedule[0]?.loans.find(rl => rl.id === l.id)
    return s + (m?.openBalance || 0)
  }, 0)

  return (
    <div className="space-y-5 pb-8">
      {/* First-time setup card when completely blank */}
      {isBlank && (
        <div className="card p-5 bg-paper-100 border-ink-900/20">
          <div className="label-tiny text-accent-blue mb-1">Welcome</div>
          <div className="font-display text-lg text-ink-900">Your finance tracker is ready</div>
          <p className="text-xs text-ink-600 mt-1 leading-relaxed">
            Start by logging your income and expenses in <strong>Budget</strong>, and add any active loans in <strong>Loans</strong> — or load sample numbers to preview how it works.
          </p>
          {update && (
            <button
              onClick={() => update(SAMPLE_DATA)}
              className="mt-3 px-4 py-2 rounded-full bg-ink-900 text-paper-50 text-xs font-medium active:scale-[0.98] transition-transform"
            >
              Load sample data to preview
            </button>
          )}
        </div>
      )}

      {/* Hero countdown */}
      <div className="bg-ink-900 text-paper-50 rounded-3xl p-6 -mx-1">
        <div className="label-tiny text-paper-200/70 mb-2">
          {data.loans.length === 0 ? 'Debt status' : 'Debt-free in'}
        </div>
        {data.loans.length === 0 ? (
          <div className="font-display font-light text-4xl leading-tight">Zero debt</div>
        ) : (
          <div className="flex items-baseline gap-2">
            <div className="font-display font-light text-7xl tabular leading-none">
              {monthsToDebtFree ?? '—'}
            </div>
            <div className="font-display text-2xl text-paper-200/80">months</div>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-paper-200/60">By</span>
          <span className="font-medium tabular">{data.loans.length === 0 ? 'Now' : debtFreeDate}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-sm">
          <span className="text-paper-200/60">Total debt remaining</span>
          <span className="font-mono tabular text-accent-red font-medium">{formatINR(totalDebt)}</span>
        </div>
      </div>

      {/* Section: This month */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="font-display text-xl text-ink-900">This Month</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <KpiTile label="Income" value={formatINR(budget.incomeTotal)} accent="blue" />
          <KpiTile label="Expenses" value={formatINR(budget.totalExpenses)} accent="amber" />
          <KpiTile
            label="Surplus"
            value={formatINR(budget.surplus)}
            accent={budget.surplus > 0 ? 'green' : 'red'}
            sublabel={data.loans.length > 0 ? 'goes to loan foreclosure' : 'available to save'}
          />
          <KpiTile label="Emergency Fund" value={formatINR(data.emergencyFund)} accent="ink" />
        </div>
      </div>

      {/* Section: Loans */}
      {data.loans.length > 0 && (
        <div>
          <h2 className="font-display text-xl text-ink-900 mb-3 px-1">Loans</h2>
          <div className="space-y-3">
            {data.loans.map(loan => {
              const rowLoan = schedule[0]?.loans.find(rl => rl.id === loan.id)
              const open = rowLoan?.openBalance || 0
              const original = Number(loan.principal || 0)
              const cleared = Math.max(0, original - open)
              const pct = original > 0 ? Math.min(100, (cleared / original) * 100) : 0
              return (
                <div key={loan.id} className="card p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <div className="font-medium text-ink-900">{loan.name}</div>
                    <div className="font-mono tabular text-sm text-ink-700">{formatINR(open)}</div>
                  </div>
                  <div className="h-2 bg-paper-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent-green transition-all duration-500"
                      style={{ width: `${pct.toFixed(1)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs text-ink-500">
                    <span>{pct.toFixed(0)}% paid off</span>
                    <span>{loan.ratePct}% interest</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Section: Loan Foreclosure Goals */}
      {summary.loanMilestones.length > 0 && (
        <div>
          <h2 className="font-display text-xl text-ink-900 mb-3 px-1">Foreclosure Milestones</h2>
          <div className="card divide-y divide-paper-200">
            {summary.loanMilestones.map(m => (
              <GoalRow
                key={m.id}
                icon="🎯"
                title={`Foreclose ${m.name}`}
                target={m.clearedDate ? formatMonthYear(m.clearedDate) : '—'}
                status={m.clearedMonth >= 0 ? 'on-track' : 'pending'}
              />
            ))}
          </div>
        </div>
      )}

      {/* Interest saved badge */}
      {summary.totalInterestSaved > 0 && (
        <div className="card p-4 bg-paper-100 border-paper-200">
          <div className="flex items-center justify-between">
            <div>
              <div className="label-tiny text-accent-green mb-1">By foreclosing</div>
              <div className="font-display text-lg text-ink-900">You'll save approximately</div>
            </div>
            <div className="font-display font-semibold text-2xl tabular text-accent-green">
              {formatINR(summary.totalInterestSaved)}
            </div>
          </div>
          <div className="text-xs text-ink-500 mt-2">in interest payments, after foreclosure charges</div>
        </div>
      )}
    </div>
  )
}

function GoalRow({ icon, title, target, status }) {
  const statusBadge = {
    'on-track': (
      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-accent-green/10 text-accent-green uppercase tracking-wider">
        Active
      </span>
    ),
    pending: (
      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-paper-200 text-ink-500 uppercase tracking-wider">
        —
      </span>
    ),
  }
  return (
    <div className="flex items-center gap-3 p-4">
      <div className="text-xl">{icon}</div>
      <div className="flex-1">
        <div className="font-medium text-ink-900">{title}</div>
        <div className="text-xs text-ink-500 tabular">Target: {target}</div>
      </div>
      {statusBadge[status]}
    </div>
  )
}