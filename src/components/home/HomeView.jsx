import React from 'react'
import { Check, X } from 'lucide-react'
import FourRings, { RING_COLORS } from './FourRings'
import { getTimeOfDay } from '../../lib/time-of-day'
import { computeUpcomingDebits } from '../../lib/upcoming-debits'
import { computeLastWeekSummary } from '../../lib/week-summary'
import { WORKOUTS, getLongRunTarget } from '../../lib/life-data'

// Default daily targets — can be overridden via life.state.targets
const DEFAULT_TARGETS = {
  caloriesTarget: 2200,
  mealsTarget: 5,
  studyMinutesTarget: 100,
  readingMinutesTarget: 30,
}

export default function HomeView({ life, finance, navigate, showToast }) {
  const tod = getTimeOfDay()
  const today = new Date()

  // Today's data from life space
  const todayEntry = life?.derived?.todayEntry || {}
  const targets = { ...DEFAULT_TARGETS, ...(life?.state?.targets || {}) }
  const dayOfWeek = today.getDay()
  const workout = todayEntry.workout || {}
  const runLog = todayEntry.runLog || {}

  // Compute ring values
  const rings = computeRingValues({ life, todayEntry, dayOfWeek, targets })

  // Streaks
  const studyStreak = life?.derived?.studyStreak ?? 0
  const workoutStreak = life?.derived?.workoutStreak ?? 0
  const readingStreak = life?.derived?.readingStreak ?? 0

  // Upcoming debits (next 30 days)
  const upcoming = computeUpcomingDebits(finance?.data, { lookaheadDays: 30 })

  // Last week summary
  const week = computeLastWeekSummary(life?.state?.dailyLog || {})

  // Today's session info
  const sessionInfo = getTodaysSession({ life, dayOfWeek })

  // Merge distance/minutes from either workout or runLog
  const loggedDistance = runLog.distance || workout.distance
  const loggedMinutes = runLog.minutes || workout.minutes

  return (
    <>
      {/* TOD Hero */}
      <div className={`rounded-xl px-4 py-3 ${tod.bgClass} text-paper-50`}>
        <div className="text-[9px] uppercase tracking-[0.14em] opacity-60 font-medium">{tod.label}</div>
        <div className="font-display text-[15px] mt-1.5 leading-snug">
          {tod.line} <span className="italic opacity-75">{tod.em}</span>
        </div>
      </div>

      {/* 4-RING HERO */}
      <button
        onClick={() => navigate('body-mind', 'today')}
        className="w-full text-left bg-white border border-paper-200 rounded-xl p-4 active:bg-paper-50 transition-colors"
      >
        <div className="flex items-baseline justify-between mb-3">
          <div className="font-display text-[17px] font-medium">Today</div>
          <div className="text-[11px] text-ink-500">{getDayName(dayOfWeek)} · {sessionInfo.name.toLowerCase()}</div>
        </div>
        <div className="flex items-center gap-3.5">
          <FourRings values={rings} />
          <div className="flex-1 grid gap-2.5">
            <RingStat color={RING_COLORS.move} name="Move" value={rings.moveLabel} />
            <RingStat color={RING_COLORS.fuel} name="Fuel" value={rings.fuelLabel} />
            <RingStat color={RING_COLORS.build} name="Build" value={rings.buildLabel} />
            <RingStat color={RING_COLORS.read} name="Read" value={rings.readLabel} />
          </div>
        </div>
      </button>

      {/* STREAKS */}
      <div className="grid grid-cols-3 gap-1.5">
        <StreakTile color="amber" num={studyStreak} label="Study days" onClick={() => navigate('body-mind', 'progress')} />
        <StreakTile color="red" num={workoutStreak} label="Workout days" onClick={() => navigate('body-mind', 'progress')} />
        <StreakTile color="indigo" num={readingStreak} label="Reading days" onClick={() => navigate('body-mind', 'progress')} />
      </div>

      {/* TODAY'S SESSION */}
      <h2 className="font-display text-[16px] font-medium mt-1 ml-1">Today's session</h2>
      <SessionCard
        sessionInfo={sessionInfo}
        workout={{ ...workout, distance: loggedDistance, minutes: loggedMinutes }}
        onLog={() => handleLogWorkout({ life, sessionInfo, showToast })}
        onSkip={() => handleSkipWorkout({ life })}
        onTap={() => navigate('body-mind', 'body')}
      />

      {/* UPCOMING */}
      <h2 className="font-display text-[16px] font-medium mt-1 ml-1">Upcoming debits</h2>
      <div className="bg-white border border-paper-200 rounded-xl px-3.5 py-1">
        {upcoming.length === 0 ? (
          <div className="text-[11px] text-ink-500 text-center py-6">Nothing scheduled in the next 30 days.</div>
        ) : (
          upcoming.slice(0, 6).map(item => (
            <UpcomingRow
              key={item.id}
              item={item}
              onTap={() => navigate('finance', item.kind === 'emi' ? 'wealth' : 'expenses')}
            />
          ))
        )}
      </div>

      {/* LAST WEEK */}
      <h2 className="font-display text-[16px] font-medium mt-1 ml-1">Last week</h2>
      <button
        onClick={() => navigate('body-mind', 'progress')}
        className="w-full text-left bg-white border border-paper-200 rounded-xl p-3.5 active:bg-paper-50 transition-colors"
      >
        <div className="flex items-baseline justify-between mb-3">
          <div className="font-display text-[15px] font-medium">{week.rangeLabel}</div>
          <div className="text-[10px] uppercase tracking-[0.1em] text-ink-500">7 days</div>
        </div>

        <div className="grid grid-cols-7 gap-0.5 mb-3">
          {week.dots.map((d, i) => (
            <div key={i} className="text-center py-1">
              <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500 font-medium">{d.letter}</div>
              <div className="flex justify-center gap-0.5 mt-1 flex-wrap max-w-[18px] mx-auto">
                {[0, 1, 2, 3].map(slot => (
                  <span key={slot} className={`w-1 h-1 rounded-full ${dotBg(d.dots[slot])}`} />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-paper-100">
          <WeekStat label="Workouts" value={week.totals.workouts} delta={week.deltas.workouts} />
          <WeekStat label="Study days" value={week.totals.studyDays} delta={week.deltas.studyDays} />
          <WeekStat label="Total km run" value={week.totals.totalKm} unit="km" delta={week.deltas.totalKm} />
          <WeekStat label="Reading days" value={week.totals.readingDays} delta={week.deltas.readingDays} />
        </div>

        <div className="mt-2.5 px-3 py-2 bg-paper-50 rounded-lg">
          <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500 font-medium">{week.best.label}</div>
          <div className="font-display italic text-[12px] mt-0.5 text-ink-900">{week.best.text}</div>
        </div>
      </button>
    </>
  )
}

// ---- Sub-components ----

function RingStat({ color, name, value }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
      <div className="flex-1 min-w-0">
        <div className="text-[12px] font-medium leading-tight">{name}</div>
        <div className="text-[11px] text-ink-500 tabular leading-tight mt-0.5">{value}</div>
      </div>
    </div>
  )
}

function StreakTile({ color, num, label, onClick }) {
  const colors = {
    amber: 'text-accent-amber',
    red: 'text-accent-red',
    indigo: 'text-accent-blue',
  }
  return (
    <button
      onClick={onClick}
      className="bg-white border border-paper-200 rounded-xl px-2 py-2.5 text-center active:bg-paper-50 transition-colors"
    >
      <div className={`font-display text-[22px] font-medium leading-none tabular ${colors[color]}`}>
        {num}<span className="text-[11px] ml-0.5 opacity-80">🔥</span>
      </div>
      <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500 font-medium mt-1">{label}</div>
    </button>
  )
}

function SessionCard({ sessionInfo, workout, onLog, onSkip, onTap }) {
  if (workout?.done) {
    return (
      <div
        onClick={onTap}
        className="bg-white border border-paper-200 rounded-xl p-3.5 cursor-pointer active:bg-paper-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-accent-green text-white flex items-center justify-center flex-shrink-0">
            <Check size={14} strokeWidth={3} />
          </div>
          <div>
            <div className="text-[12px] font-medium text-accent-green">Done · {sessionInfo.name}</div>
            <div className="text-[11px] text-ink-700 mt-0.5 tabular">
              {workout.distance ? `${workout.distance} km` : ''} {workout.minutes ? `${workout.distance ? ' · ' : ''}${workout.minutes} min` : ''} {workout.distance && workout.minutes ? ` · ${formatPace(workout.distance, workout.minutes)} pace` : ''}
              {!workout.distance && !workout.minutes ? 'Tap to add run/workout details' : ''}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (workout?.skipped) {
    return (
      <div
        onClick={onTap}
        className="bg-white border border-paper-200 rounded-xl p-3.5 cursor-pointer active:bg-paper-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-paper-100 text-ink-400 flex items-center justify-center flex-shrink-0">
            <X size={14} strokeWidth={3} />
          </div>
          <div>
            <div className="text-[12px] font-medium text-ink-500">Skipped · {sessionInfo.name}</div>
            <div className="text-[11px] text-ink-500 mt-0.5">Tap to open Body &amp; Mind</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      onClick={onTap}
      className="bg-white border border-paper-200 rounded-xl p-3.5 cursor-pointer active:bg-paper-50 transition-colors"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full bg-accent-blue/10 text-accent-blue flex items-center justify-center flex-shrink-0">
            <span className="text-[12px] font-medium">◆</span>
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-ink-900 truncate">{sessionInfo.name}</div>
            <div className="text-[11px] text-ink-500 mt-0.5 truncate">
              {sessionInfo.description || sessionInfo.note || "Today's planned session"}
            </div>
          </div>
        </div>
        {!sessionInfo.isRest && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onLog()
              }}
              className="text-[10px] font-medium text-accent-blue px-2.5 py-1.5 rounded-lg bg-accent-blue/10 active:scale-95 transition-transform"
            >
              Log
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onSkip()
              }}
              className="text-[10px] font-medium text-ink-500 px-2.5 py-1.5 rounded-lg bg-paper-100 active:scale-95 transition-transform"
            >
              Skip
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function UpcomingRow({ item, onTap }) {
  return (
    <div
      onClick={onTap}
      className="flex items-center gap-2.5 py-2.5 border-b border-paper-100 last:border-b-0 cursor-pointer active:bg-paper-50 -mx-1 px-1 rounded transition-colors"
    >
      <div className={`w-9 h-9 flex-shrink-0 rounded-lg border flex flex-col items-center justify-center ${
        item.isImminent
          ? 'bg-accent-amber/10 border-accent-amber'
          : 'bg-paper-50 border-paper-200'
      }`}>
        <div className={`font-display text-[14px] font-semibold leading-none ${
          item.isImminent ? 'text-accent-amber' : 'text-ink-900'
        }`}>{item.dayNum}</div>
        <div className={`text-[8px] uppercase tracking-[0.1em] ${
          item.isImminent ? 'text-accent-amber' : 'text-ink-500'
        }`}>{item.monthShort}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[12px] font-medium text-ink-900 truncate">{item.label}</div>
        <div className="text-[10px] text-ink-500 mt-0.5">{item.detail}</div>
      </div>
      {item.amount != null && (
        <div className="text-[12px] font-mono tabular text-ink-900">{formatInr(item.amount)}</div>
      )}
    </div>
  )
}

function WeekStat({ label, value, unit = '', delta }) {
  return (
    <div>
      <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500 font-medium">{label}</div>
      <div className="font-display text-[16px] mt-0.5">
        {value}{unit ? ` ${unit}` : ''}
        {delta != null && (
          <span className={`text-[9px] ml-1 ${delta >= 0 ? 'text-accent-green' : 'text-accent-red'}`}>
            {delta >= 0 ? '+' : ''}{delta}
          </span>
        )}
      </div>
    </div>
  )
}

function dotBg(color) {
  if (color === 'green') return 'bg-accent-green'
  if (color === 'amber') return 'bg-accent-amber'
  if (color === 'red') return 'bg-accent-red'
  if (color === 'blue') return 'bg-accent-blue'
  return 'bg-paper-200'
}

function computeRingValues({ life, todayEntry, dayOfWeek, targets }) {
  const workoutDone = !!todayEntry.workout?.done
  const workoutMinutes = todayEntry.workout?.minutes || todayEntry.runLog?.minutes || 0
  const calories = todayEntry.meals?.calories || todayEntry.calories || 0
  const meals = todayEntry.meals?.completed || todayEntry.meals?.count || 0
  const studyMinutes = todayEntry.study?.minutes || 0
  const readingMinutes = todayEntry.reading?.minutes || 0

  const move = Math.min(1, workoutMinutes / 60)
  const fuel = Math.min(1, calories / targets.caloriesTarget)
  const build = Math.min(1, studyMinutes / targets.studyMinutesTarget)
  const read = Math.min(1, readingMinutes / targets.readingMinutesTarget)

  return {
    move,
    fuel,
    build,
    read,
    moveLabel: workoutDone ? 'Complete' : workoutMinutes ? `${workoutMinutes} min` : 'Rest or move',
    fuelLabel: calories ? `${calories} kcal · ${meals}/${targets.mealsTarget} meals` : `${meals}/${targets.mealsTarget} meals`,
    buildLabel: studyMinutes ? `${studyMinutes} min` : 'Not logged',
    readLabel: readingMinutes ? `${readingMinutes} min` : 'Not logged',
  }
}

function getTodaysSession({ life, dayOfWeek }) {
  const planned = WORKOUTS[dayOfWeek] || { name: 'Rest day', type: 'rest', note: 'Recovery and mobility.' }
  return {
    ...planned,
    isRest: planned.type === 'rest' || planned.type === 'cross',
  }
}

function handleLogWorkout({ life, sessionInfo, showToast }) {
  if (showToast) showToast('Open Body & Mind to log this session')
}

function handleSkipWorkout({ life }) {
  return
}

function formatPace(distance, minutes) {
  if (!distance || !minutes) return ''
  const pace = minutes / distance
  const paceMinutes = Math.floor(pace)
  const paceSeconds = Math.round((pace - paceMinutes) * 60)
  return `${paceMinutes}:${String(paceSeconds).padStart(2, '0')} /km`
}

function getDayName(dayOfWeek) {
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek]
}

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`
}