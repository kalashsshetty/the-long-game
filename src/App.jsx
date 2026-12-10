import { useState, useCallback, useEffect } from 'react'
import { Home, BookOpen, Target, Activity, TrendingUp, Wallet, Plus, BookMarked, Settings as SettingsIcon, ArrowLeft, Layers } from 'lucide-react'

import { useFinanceData } from './hooks/useFinanceData'
import { useLifeData } from './hooks/useLifeData'
import { getTimeOfDay } from './lib/time-of-day'
import { onAuthChange, isFirebaseConfigured } from './lib/storage'

import HomeView from './components/home/HomeView'
import Toast from './components/home/Toast'
import SignIn from './components/auth/SignIn'

// Finance space components
import Dashboard from './components/finance/Dashboard'
import Budget from './components/finance/Budget'
import Log from './components/finance/Log'
import Loans from './components/finance/WealthAssets'
import Pool from './components/finance/Pool'
import WealthAssets from './components/finance/WealthAssets'
import Settings from './components/finance/Settings'

// Life space components
import Welcome from './components/life/Welcome'
import TodayView from './components/life/TodayView'
import BodyView from './components/life/BodyView'
import PlanView from './components/life/PlanView'
import LogView from './components/life/LogView'
import ProgressView from './components/life/ProgressView'

// ---- Top-level navigation tabs ----
const TOP_TABS = [
  { id: 'home',      label: 'Home',         icon: Home },
  { id: 'body-mind', label: 'Body & Mind',  icon: Target },
  { id: 'finance',   label: 'Finance',      icon: Wallet },
]

// ---- Sub-tabs per space: Home → Income → Expenses → Wealth ----
const FINANCE_SUB_TABS = [
  { id: 'dashboard', label: 'Home',     icon: Home },
  { id: 'income',    label: 'Income',   icon: TrendingUp },
  { id: 'expenses',  label: 'Expenses', icon: Plus, primary: true },
  { id: 'wealth',    label: 'Wealth',   icon: Layers },
]

const LIFE_SUB_TABS = [
  { id: 'today',    label: 'Today',    icon: Target },
  { id: 'body',     label: 'Body',     icon: Activity },
  { id: 'plan',     label: 'Plan',     icon: BookOpen, primary: true },
  { id: 'log',      label: 'Log',      icon: BookMarked },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
]

const WEALTH_SUB_VIEWS = [
  { id: 'loans-list', label: 'Loans' },
  { id: 'pool',       label: 'Pool' },
  { id: 'assets',     label: 'Assets & Goals' },
]

export default function App() {
  // Top-level tab state
  const [topTab, setTopTab] = useState(() => localStorage.getItem('long-game-tab') || 'home')

  // Global settings overlay state (accessible from any screen)
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Sub-tab state per space
  const [financeTab, setFinanceTab] = useState('dashboard')
  const [lifeTab, setLifeTab] = useState('today')
  const [wealthSubView, setWealthSubView] = useState('loans-list')

  // Toast state — for goal-completion feedback
  const [toast, setToast] = useState(null)

  // Auth state
  const [authUser, setAuthUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [firebaseEnabled, setFirebaseEnabled] = useState(false)
  const [skipSignIn, setSkipSignIn] = useState(() => localStorage.getItem('long-game-skip-signin') === '1')

  // Subscribe to auth changes
  useEffect(() => {
    let mounted = true
    let unsubscribe = null
    ;(async () => {
      const fbReady = await isFirebaseConfigured()
      if (!mounted) return
      setFirebaseEnabled(fbReady)
      if (!fbReady) {
        setAuthChecked(true)
        return
      }
      unsubscribe = onAuthChange((user) => {
        if (!mounted) return
        setAuthUser(user)
        setAuthChecked(true)
      })
      setTimeout(() => { if (mounted) setAuthChecked(true) }, 1500)
    })()
    return () => {
      mounted = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const finance = useFinanceData()
  const life = useLifeData()

  const changeTopTab = (next) => {
    setSettingsOpen(false)
    setTopTab(next)
    localStorage.setItem('long-game-tab', next)
  }

  const navigate = useCallback((space, subTab) => {
    setSettingsOpen(false)
    if (space === 'body-mind') {
      changeTopTab('body-mind')
      if (subTab) setLifeTab(subTab)
    } else if (space === 'finance') {
      changeTopTab('finance')
      if (subTab === 'pool' || subTab === 'loans-list' || subTab === 'loans') {
        setFinanceTab('wealth')
        setWealthSubView(subTab === 'pool' ? 'pool' : 'loans-list')
      } else if (subTab === 'assets' || subTab === 'wealth') {
        setFinanceTab('wealth')
        setWealthSubView(subTab === 'assets' ? 'assets' : 'loans-list')
      } else if (subTab === 'budget' || subTab === 'income') {
        setFinanceTab('income')
      } else if (subTab === 'log' || subTab === 'expenses') {
        setFinanceTab('expenses')
      } else if (subTab) {
        setFinanceTab(subTab)
      }
    } else if (space === 'home') {
      changeTopTab('home')
    }
  }, [])

  const showToast = useCallback((msg) => setToast(msg), [])
  const dismissToast = useCallback(() => setToast(null), [])

  if (finance.loading || life.loading || !authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper-50">
        <div className="text-ink-500 font-display italic">Loading…</div>
      </div>
    )
  }

  if (firebaseEnabled && !authUser && !skipSignIn) {
    return (
      <SignIn
        onSignedIn={(user) => setAuthUser(user)}
        onContinueLocal={() => {
          localStorage.setItem('long-game-skip-signin', '1')
          setSkipSignIn(true)
        }}
      />
    )
  }

  const isLifeStarted = !!life.state?.startDate
  const showWelcome = !settingsOpen && topTab === 'body-mind' && !isLifeStarted
  const tod = getTimeOfDay()

  return (
    <div className="min-h-screen bg-paper-50 text-ink-900">
      <Toast toast={toast} onDismiss={dismissToast} />

      <Header
        topTab={topTab}
        finance={finance}
        life={life}
        tod={tod}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen(s => !s)}
      />

      {!settingsOpen && topTab === 'finance' && (
        <SubTabStrip tabs={FINANCE_SUB_TABS} activeTab={financeTab} onChange={setFinanceTab} />
      )}
      {!settingsOpen && topTab === 'body-mind' && isLifeStarted && (
        <SubTabStrip tabs={LIFE_SUB_TABS} activeTab={lifeTab} onChange={setLifeTab} />
      )}

      <main className="max-w-md mx-auto px-4 pt-3 pb-32">
        {settingsOpen ? (
          <Settings
            data={finance.data}
            life={life}
            cloud={finance.cloud}
            reset={finance.reset}
            saving={finance.saving || life.saving}
            firebaseEnabled={firebaseEnabled}
            onClose={() => setSettingsOpen(false)}
          />
        ) : (
          <>
            {topTab === 'home' && (
              <div className="grid gap-3">
                <HomeView life={life} finance={finance} navigate={navigate} showToast={showToast} />
              </div>
            )}

            {topTab === 'body-mind' && (
              <>
                {showWelcome ? (
                  <Welcome onStart={life.actions.startJourney} />
                ) : (
                  <LifeContent tab={lifeTab} life={life} />
                )}
              </>
            )}

            {topTab === 'finance' && (
              <FinanceContent
                tab={financeTab}
                finance={finance}
                wealthSubView={wealthSubView}
                setWealthSubView={setWealthSubView}
              />
            )}
          </>
        )}
      </main>

      <TopTabBar activeTab={settingsOpen ? null : topTab} onChange={changeTopTab} />
    </div>
  )
}

// ---- Header ----
function Header({ topTab, finance, life, tod, settingsOpen, onToggleSettings }) {
  const dateStr = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const saving = finance.saving || life.saving
  const showGreeting = !settingsOpen && topTab === 'home'

  return (
    <header className="sticky top-0 z-20 bg-paper-50/90 backdrop-blur-md border-b border-paper-200/60">
      <div className="max-w-md mx-auto px-4 pt-3 pb-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-medium">
              {dateStr}
            </div>
            {settingsOpen ? (
              <div className="flex items-center gap-2 mt-0.5">
                <button
                  type="button"
                  onClick={onToggleSettings}
                  className="p-1 -ml-1 rounded-full text-ink-700 active:bg-paper-100"
                  aria-label="Back"
                >
                  <ArrowLeft size={18} />
                </button>
                <h1 className="font-display text-[19px] font-semibold tracking-tight">Settings</h1>
              </div>
            ) : showGreeting ? (
              <h1 className="font-display text-[24px] font-medium tracking-tight leading-[1.05] mt-0.5">
                {tod.greeting} <span className="italic font-normal text-ink-500">{tod.accent}</span>
              </h1>
            ) : (
              <h1 className="font-display text-[19px] font-semibold tracking-tight mt-0.5">
                {topTab === 'body-mind' ? 'Body & Mind' : topTab === 'finance' ? 'Money flow' : 'The Long Game'}
              </h1>
            )}
          </div>

          <div className="flex flex-col items-end flex-shrink-0 mt-0.5 gap-1">
            <div className="text-[10px] tracking-wider">
              {saving && <span className="text-accent-blue">Saving…</span>}
              {!saving && finance.cloud && <span className="text-accent-green">● Synced</span>}
              {!saving && !finance.cloud && <span className="text-ink-500">● Local</span>}
            </div>
            <button
              type="button"
              onClick={onToggleSettings}
              aria-label="Settings"
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium tracking-wide transition-colors ${
                settingsOpen
                  ? 'bg-ink-900 text-paper-50'
                  : 'bg-paper-100 text-ink-700 hover:bg-paper-200 active:scale-95'
              }`}
            >
              <SettingsIcon size={11} />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}

// ---- Top-level 3-tab bar ----
function TopTabBar({ activeTab, onChange }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-paper-50/95 backdrop-blur-md border-t border-paper-200">
      <div className="max-w-md mx-auto px-2 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-around">
          {TOP_TABS.map(t => {
            const Icon = t.icon
            const active = t.id === activeTab
            return (
              <button
                key={t.id}
                onClick={() => onChange(t.id)}
                className={`flex-1 py-3 flex flex-col items-center gap-1 transition-colors ${
                  active ? 'text-ink-900' : 'text-ink-500'
                }`}
                aria-label={t.label}
              >
                <Icon size={22} strokeWidth={active ? 2.2 : 1.6} />
                <span className="text-[10px] font-medium tracking-wide">{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

// ---- Secondary sub-tab strip ----
function SubTabStrip({ tabs, activeTab, onChange }) {
  return (
    <nav className="sticky top-[68px] z-10 bg-paper-50/90 backdrop-blur-md border-b border-paper-200/60">
      <div className="max-w-md mx-auto px-2 overflow-x-auto">
        <div className="flex items-center justify-around min-w-max">
          {tabs.map(t => {
            const Icon = t.icon
            const active = t.id === activeTab
            return (
              <button
                key={t.id}
                onClick={() => onChange(t.id)}
                className={`flex-1 py-2 px-2 flex items-center justify-center gap-1.5 transition-colors min-w-[60px] ${
                  active ? 'text-ink-900 border-b-2 border-ink-900' : 'text-ink-500 border-b-2 border-transparent'
                }`}
                aria-label={t.label}
              >
                <Icon size={14} strokeWidth={active ? 2 : 1.6} />
                <span className="text-[11px] font-medium tracking-wide">{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

// ---- Finance content: Home → Income → Expenses → Wealth ----
function FinanceContent({ tab, finance, wealthSubView, setWealthSubView }) {
  const { data, derived, update } = finance

  if (tab === 'dashboard') return <Dashboard data={data} derived={derived} update={update} />
  if (tab === 'income')    return <Budget data={data} derived={derived} update={update} />
  if (tab === 'expenses')  return <Log data={data} update={update} />

  if (tab === 'wealth') {
    return (
      <div>
        <div className="flex gap-2 mb-3 px-1">
          {WEALTH_SUB_VIEWS.map(sv => (
            <button
              key={sv.id}
              onClick={() => setWealthSubView(sv.id)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                wealthSubView === sv.id ? 'bg-ink-900 text-paper-50' : 'bg-paper-100 text-ink-700'
              }`}
            >
              {sv.label}
            </button>
          ))}
        </div>
        {wealthSubView === 'loans-list' && <Loans data={data} derived={derived} update={update} />}
        {wealthSubView === 'pool' && <Pool data={data} update={update} />}
        {wealthSubView === 'assets' && <WealthAssets data={data} update={update} />}
      </div>
    )
  }

  return null
}

// ---- Life content ----
function LifeContent({ tab, life }) {
  const { state, derived, actions } = life

  if (tab === 'today') {
    return (
      <TodayView
        currentMonth={derived.currentMonth}
        currentMonthData={derived.currentMonthData}
        currentPhase={derived.currentPhase}
        weekOfMonth={derived.weekOfMonth}
        currentWeek={derived.currentWeek}
        currentWeekTask={derived.currentWeekTask}
        todayEntry={derived.todayEntry}
        updateDaily={actions.updateDaily}
        quote={derived.quote}
        dayOfWeek={derived.dayOfWeek}
        customGoals={state.customGoals}
        addCustomGoal={actions.addCustomGoal}
        toggleCustomGoal={actions.toggleCustomGoal}
        removeCustomGoal={actions.removeCustomGoal}
        studyStreak={derived.studyStreak}
        currentBook={state.currentBook}
        updateBook={actions.updateBook}
      />
    )
  }

  if (tab === 'body') {
    return (
      <BodyView
        todayEntry={derived.todayEntry}
        updateDaily={actions.updateDaily}
        dayOfWeek={derived.dayOfWeek}
        currentWeek={derived.currentWeek}
      />
    )
  }

  if (tab === 'plan') {
    return (
      <PlanView
        completedWeeks={state.completedWeeks}
        toggleWeek={actions.toggleWeek}
        checkpoints={state.checkpoints}
        toggleCheckpoint={actions.toggleCheckpoint}
        currentMonth={derived.currentMonth}
        reflections={state.reflections}
        updateReflection={actions.updateReflection}
      />
    )
  }

  if (tab === 'log') return <LogView dailyLog={state.dailyLog} />

  if (tab === 'progress') {
    return (
      <ProgressView
        studyStreak={derived.studyStreak}
        workoutStreak={derived.workoutStreak}
        readingStreak={derived.readingStreak}
        dailyLog={state.dailyLog}
        completedWeeksCount={Object.values(state.completedWeeks).filter(Boolean).length}
        daysSinceStart={derived.daysSinceStart}
        checkpoints={state.checkpoints}
        customGoals={state.customGoals}
        exportData={actions.exportData}
        importData={actions.importData}
      />
    )
  }

  return null
}