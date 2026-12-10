// Pure financial calculations. No UI, no storage.

export const EMPTY_DATA = {
  // Dated income log: [{ id, source, amount, date: 'YYYY-MM-DD' }]
  incomeEntries: [],
  emergencyFund: 0,
  fixedExpenses: [],
  wealthItems: [],
  loans: [],
  gear: {
    goalName: 'Savings Goal',
    totalCost: 0,
    monthlyContribution: 0,
    alreadySaved: 0,
    phases: [],
  },
  foreclosurePool: {
    targetLoanId: null,
    targetDate: null, // 'YYYY-MM'
    // actuals['YYYY-MM'] = { amount, transferDate, skipped }
    actuals: {},
  },
  transactions: [],
}

// Optional demo preset so new users can test-drive the app without manual entry
export const SAMPLE_DATA = {
  salary: 85000,
  emergencyFund: 50000,
  fixedExpenses: [
    { id: 'rent', label: 'Rent / Housing', amount: 18000, debitDay: 5, endsOn: null },
    { id: 'internet', label: 'Internet & Utilities', amount: 1500, debitDay: 10, endsOn: null },
    { id: 'subs', label: 'Subscriptions', amount: 900, debitDay: 25, endsOn: null },
  ],
  variableBudget: [
    { id: 'groceries', label: 'Groceries', amount: 5000 },
    { id: 'fuel', label: 'Fuel / Transport', amount: 3000 },
    { id: 'eatingout', label: 'Eating out', amount: 3500 },
    { id: 'misc', label: 'Miscellaneous', amount: 3000 },
  ],
  loans: [
    {
      id: 'loan-1',
      name: 'Vehicle Loan',
      principal: 300000,
      emi: 9800,
      ratePct: 11.0,
      tenureMonths: 36,
      startDate: new Date().toISOString().slice(0, 10),
      autoDebitDay: 5,
      foreclosureChargePct: 3,
      forecloseFirst: true,
      outstandingOverride: null,
      outstandingAsOf: null,
    },
  ],
  gear: {
    goalName: 'Big Purchase / Gear',
    totalCost: 45000,
    monthlyContribution: 15000,
    alreadySaved: 5000,
    phases: [
      { id: 'p1', phase: 'Phase 1', title: 'Essentials', cost: 20000, items: 'Core items first' },
      { id: 'p2', phase: 'Phase 2', title: 'Upgrades', cost: 25000, items: 'Secondary items' },
    ],
  },
  foreclosurePool: {
    targetLoanId: 'loan-1',
    targetDate: null,
    actuals: {},
  },
  transactions: [],
}

// Keep DEFAULT_DATA alias pointing to EMPTY_DATA for backward compatibility
export const DEFAULT_DATA = EMPTY_DATA

// ---- Date helpers ----
export function localDateKey(date = new Date()) {
  return new Date(date).toLocaleDateString('en-CA') // 'YYYY-MM-DD' in local timezone
}

export function localMonthKey(date = new Date()) {
  return localDateKey(date).slice(0, 7) // 'YYYY-MM'
}

export function monthsBetween(start, end) {
  const a = new Date(start)
  const b = new Date(end)
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
}

export function addMonths(date, n) {
  const d = new Date(date)
  d.setMonth(d.getMonth() + n)
  return d
}

export function formatMonthYear(date) {
  if (!date) return '—'
  // Support both 'YYYY-MM' strings and Date objects
  const d = typeof date === 'string' && date.length === 7 ? new Date(`${date}-01T00:00:00`) : new Date(date)
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

export function formatINR(amount) {
  if (!amount || amount === 0) return '₹0'
  if (amount < 0) return `-₹${Math.abs(Math.round(amount)).toLocaleString('en-IN')}`
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}

// ---- Loan math ----
export function projectLoanBalance(startBalance, ratePct, emi, monthsAhead) {
  const r = Number(ratePct || 0) / 100 / 12
  const monthlyEmi = Number(emi || 0)
  let bal = Number(startBalance || 0)

  for (let i = 0; i < monthsAhead; i++) {
    if (bal <= 0) break
    const interest = bal * r
    const principalPaid = monthlyEmi - interest
    // Guard against negative amortization if EMI < monthly interest
    if (principalPaid <= 0) break
    bal = Math.max(0, bal - principalPaid)
  }
  return bal
}

export function computeLoanOutstanding(loan, asOfDate = new Date()) {
  const target = new Date(asOfDate)

  // If user entered a manual outstanding snapshot, roll it forward from `outstandingAsOf`
  if (loan.outstandingOverride != null && loan.outstandingOverride !== '') {
    const base = Number(loan.outstandingOverride)
    if (!loan.outstandingAsOf) return Math.max(0, base)

    const anchor = new Date(loan.outstandingAsOf)
    if (target <= anchor) return Math.max(0, base)

    let elapsed = Math.max(0, monthsBetween(anchor, target))
    // Account for whether this month's autoDebitDay has already passed compared to anchor
    if (loan.autoDebitDay) {
      if (target.getDate() >= loan.autoDebitDay && anchor.getDate() < loan.autoDebitDay) {
        elapsed += 1
      } else if (target.getDate() < loan.autoDebitDay && anchor.getDate() >= loan.autoDebitDay) {
        elapsed = Math.max(0, elapsed - 1)
      }
    }
    return projectLoanBalance(base, loan.ratePct, loan.emi, elapsed)
  }

  // Otherwise amortize from original principal & startDate
  if (!loan.startDate) return Math.max(0, Number(loan.principal || 0))
  const start = new Date(loan.startDate)
  if (target <= start) return Math.max(0, Number(loan.principal || 0))

  let elapsed = Math.max(0, monthsBetween(start, target))
  if (loan.autoDebitDay && target.getDate() >= loan.autoDebitDay && start.getDate() < loan.autoDebitDay) {
    elapsed += 1
  }
  return projectLoanBalance(loan.principal, loan.ratePct, loan.emi, elapsed)
}

export function loanMonthsRemaining(loan, asOfDate = new Date()) {
  if (!loan.startDate) return Number(loan.tenureMonths || 0)
  const elapsed = Math.max(0, monthsBetween(loan.startDate, asOfDate))
  return Math.max(0, Number(loan.tenureMonths || 0) - elapsed)
}

// ---- Budget totals ----
export function computeMonthlyBudget(data, asOfDate = new Date()) {
  const today = new Date(asOfDate)
  const fixedActive = (data.fixedExpenses || []).filter(e => {
    if (!e.endsOn) return true
    return new Date(e.endsOn) >= today
  })
  const fixedTotal = fixedActive.reduce((s, e) => s + Number(e.amount || 0), 0)
  const loanEmiTotal = (data.loans || [])
    .filter(l => computeLoanOutstanding(l, today) > 0)
    .reduce((s, l) => s + Number(l.emi || 0), 0)
  const variableTotal = (data.variableBudget || []).reduce((s, e) => s + Number(e.amount || 0), 0)
  const totalExpenses = fixedTotal + loanEmiTotal + variableTotal
  const surplus = Number(data.salary || 0) - totalExpenses
  return { fixedTotal, loanEmiTotal, variableTotal, totalExpenses, surplus }
}

// ---- Foreclosure schedule (supports N loans with real monthly interest accrual) ----
export function buildForeclosureSchedule(data, maxMonths = 36) {
  if (!data.loans || data.loans.length === 0) return []

  const today = new Date()
  today.setDate(1)
  const schedule = []

  const loans = data.loans.map(l => ({
    ...l,
    balance: computeLoanOutstanding(l, today),
    foreclosedAt: null,
  }))
  let cashPool = 0

  // Priority loan first, then smallest balance first (snowball) or highest rate
  loans.sort((a, b) => {
    if (a.forecloseFirst !== b.forecloseFirst) return (b.forecloseFirst ? 1 : 0) - (a.forecloseFirst ? 1 : 0)
    return a.balance - b.balance
  })

  for (let m = 0; m < maxMonths; m++) {
    const monthDate = addMonths(today, m)
    const budget = computeMonthlyBudget(data, monthDate)
    // Add back EMIs of loans already cleared during this simulation
    const clearedEmis = loans.filter(l => l.balance <= 0).reduce((s, l) => s + Number(l.emi || 0), 0)
    const availableSurplus = Math.max(0, budget.surplus + clearedEmis)

    const row = {
      month: m + 1,
      date: monthDate,
      surplus: availableSurplus,
      loans: loans.map(l => ({
        id: l.id,
        name: l.name,
        openBalance: l.balance,
        action: '',
        closeBalance: l.balance,
      })),
      cashPool,
      totalDebt: loans.reduce((s, l) => s + l.balance, 0),
      milestone: null,
    }

    // Step 1: Accrue monthly interest & pay regular EMIs on active loans
    loans.forEach((l, idx) => {
      const rowEntry = row.loans[idx]
      if (l.balance > 0) {
        const r = Number(l.ratePct || 0) / 100 / 12
        const interest = l.balance * r
        const totalDue = l.balance + interest
        const paid = Math.min(Number(l.emi || 0), totalDue)
        l.balance = Math.max(0, totalDue - paid)
        rowEntry.action = `EMI ${formatINR(paid)}`
        if (l.balance <= 0) {
          l.foreclosedAt = m + 1
          row.milestone = `🎯 ${l.name} CLEARED!`
        }
      } else {
        rowEntry.action = '✓ Cleared'
      }
    })

    // Step 2: Direct surplus toward priority uncleared loan (or lump-sum foreclosure pool)
    let remainingSurplus = availableSurplus
    const priorityIdx = loans.findIndex(l => l.balance > 0)

    if (priorityIdx === -1) {
      row.loans.forEach(r => { if (r.openBalance === 0) r.action = '✓ Done' })
    } else if (remainingSurplus > 0) {
      const priority = loans[priorityIdx]
      const rowEntry = row.loans[priorityIdx]

      if (priority.forecloseFirst) {
        const extra = Math.min(remainingSurplus, priority.balance)
        priority.balance = Math.max(0, priority.balance - extra)
        remainingSurplus -= extra
        rowEntry.action = `EMI + ${formatINR(extra)} extra`
        if (priority.balance <= 0) {
          priority.foreclosedAt = m + 1
          row.milestone = `🎯 ${priority.name} CLEARED!`
        }
      } else {
        cashPool += remainingSurplus
        remainingSurplus = 0
        const charge = priority.balance * (Number(priority.foreclosureChargePct || 0) / 100)
        const targetCash = priority.balance + charge
        if (cashPool >= targetCash) {
          cashPool -= targetCash
          priority.balance = 0
          priority.foreclosedAt = m + 1
          rowEntry.action = `🎯 FORECLOSED!`
          row.milestone = `🎯 ${priority.name} FORECLOSED!`
        } else {
          rowEntry.action = `Saving (${formatINR(cashPool)})`
        }
      }
    }

    row.loans.forEach((r, idx) => { r.closeBalance = loans[idx].balance })
    row.cashPool = cashPool
    row.totalDebt = loans.reduce((s, l) => s + l.balance, 0)
    schedule.push(row)

    if (loans.every(l => l.balance <= 0) && schedule.filter(r => r.totalDebt === 0).length >= 2) {
      break
    }
  }

  return schedule
}

// ---- Summary stats derived from schedule ----
export function summarizeSchedule(schedule, data) {
  const debtFreeMonth = schedule.findIndex(r => r.totalDebt === 0)
  const debtFreeDate = debtFreeMonth >= 0 ? schedule[debtFreeMonth].date : null

  // Per-loan payoff dates mapped by loan ID (works for 1, 2, or 5 loans)
  const loanMilestones = (data.loans || []).map(loan => {
    const clearedIdx = schedule.findIndex(r => {
      const entry = r.loans.find(rl => rl.id === loan.id)
      return entry && entry.closeBalance === 0
    })
    return {
      id: loan.id,
      name: loan.name,
      clearedMonth: clearedIdx,
      clearedDate: clearedIdx >= 0 ? schedule[clearedIdx].date : null,
    }
  })

  const totalInterestSaved = (data.loans || []).reduce((sum, l) => {
    const out = computeLoanOutstanding(l, new Date())
    const monthsLeft = loanMonthsRemaining(l)
    const futureInterest = Math.max(0, Number(l.emi || 0) * monthsLeft - out)
    const charge = out * (Number(l.foreclosureChargePct || 0) / 100)
    return sum + Math.max(0, futureInterest - charge)
  }, 0)

  return {
    debtFreeMonth,
    debtFreeDate,
    loanMilestones,
    totalInterestSaved,
  }
}

// ---- Gear / Savings Goal plan ----
export function gearPlan(data, schedule) {
  const summary = summarizeSchedule(schedule, data)
  const gear = data.gear || { totalCost: 0, alreadySaved: 0, monthlyContribution: 0 }
  const remaining = Math.max(0, Number(gear.totalCost || 0) - Number(gear.alreadySaved || 0))
  const monthsToFund = Number(gear.monthlyContribution || 0) > 0
    ? Math.ceil(remaining / Number(gear.monthlyContribution))
    : null

  // If user has loans, goal activates after debt-free date; if no loans, starts immediately
  const hasLoans = (data.loans || []).length > 0
  const startMonth = hasLoans
    ? (summary.debtFreeMonth >= 0 ? summary.debtFreeMonth + 1 : null)
    : 0

  const readyDate = (startMonth != null && monthsToFund != null)
    ? addMonths(new Date(), startMonth + monthsToFund)
    : null

  return { remaining, monthsToFund, readyDate }
}

// ---- Dynamic Foreclosure Savings Pool (works for any loan & any current date) ----
export function getPoolTargetOptions(monthsCount = 8) {
  const now = new Date()
  now.setDate(1)
  const options = []
  for (let i = 1; i <= monthsCount; i++) {
    const d = addMonths(now, i)
    const key = localMonthKey(d)
    options.push({
      id: key, // 'YYYY-MM'
      label: formatMonthYear(d),
      monthsAhead: i,
    })
  }
  return options
}

export function buildPlannedPoolContributions(data, targetMonthKey) {
  const options = getPoolTargetOptions(12)
  const targetOpt = options.find(o => o.id === targetMonthKey) || options[5] // default 6 months ahead
  const now = new Date()
  now.setDate(1)

  const contributions = []
  for (let i = 0; i < targetOpt.monthsAhead; i++) {
    const d = addMonths(now, i)
    const mKey = localMonthKey(d)
    const budget = computeMonthlyBudget(data, d)
    contributions.push({
      id: mKey,
      month: mKey,
      label: formatMonthYear(d),
      plan: Math.max(0, Math.round(budget.surplus)),
    })
  }
  return contributions
}

export function summarizePool(data) {
  const loans = data.loans || []
  if (loans.length === 0) return null

  // Migrate legacy `triumphPool` key if present
  const pool = data.foreclosurePool || data.triumphPool || { targetLoanId: loans[0].id, targetDate: null, actuals: {} }
  const loan = loans.find(l => l.id === pool.targetLoanId) || loans.find(l => l.forecloseFirst) || loans[0]

  const options = getPoolTargetOptions(12)
  const selected = options.find(o => o.id === pool.targetDate) || options[5] // default 6 months out

  const totalSaved = Object.values(pool.actuals || {}).reduce((s, a) => {
    return s + (a.skipped ? 0 : Number(a.amount || 0))
  }, 0)

  const currentOutstanding = computeLoanOutstanding(loan, new Date())
  const projectedOutstanding = projectLoanBalance(currentOutstanding, loan.ratePct, loan.emi, selected.monthsAhead)
  const charge = projectedOutstanding * (Number(loan.foreclosureChargePct || 0) / 100)
  const target = projectedOutstanding + charge
  const diff = totalSaved - target

  return {
    loan,
    totalSaved,
    target,
    projectedOutstanding,
    charge,
    targetDate: selected.id,
    foreclosureLabel: selected.label,
    diff,
    isCovered: diff >= 0,
    pctSaved: target > 0 ? Math.min(100, (totalSaved / target) * 100) : 100,
    plannedContributions: buildPlannedPoolContributions(data, selected.id),
    actuals: pool.actuals || {},
  }
}

export function currentPoolContribution(data) {
  const summary = summarizePool(data)
  if (!summary) return null
  for (const c of summary.plannedContributions) {
    if (!summary.actuals?.[c.id]) return c
  }
  return null
}