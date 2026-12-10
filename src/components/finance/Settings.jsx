import { useEffect, useState } from 'react'
import { onAuthChange, signOut } from '../../lib/storage'

export default function Settings({ data, life, cloud, reset, saving, firebaseEnabled, onClose }) {
  const [authUser, setAuthUser] = useState(null)

  useEffect(() => {
    const unsub = onAuthChange((user) => setAuthUser(user))
    return () => { if (unsub) unsub() }
  }, [])

  function handleSignInPrompt() {
    localStorage.removeItem('long-game-skip-signin')
    window.location.reload()
  }

  async function handleSignOut() {
    if (!confirm('Sign out? You can sign back in any time. Local data will remain on this device.')) return
    try {
      await signOut()
      localStorage.removeItem('long-game-skip-signin')
      window.location.reload()
    } catch (e) {
      alert('Sign out failed: ' + (e?.message || 'unknown error'))
    }
  }

  function exportFinanceData() {
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `long-game-finance-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="px-1 flex items-center justify-between">
        <div>
          <p className="text-sm text-ink-500">Account, cloud sync, and backups.</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full bg-paper-100 text-xs font-medium text-ink-800 active:scale-95 transition-transform"
          >
            Done
          </button>
        )}
      </div>

      {/* Cloud sync status */}
      <div className="card p-4">
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${cloud ? 'bg-accent-green' : 'bg-ink-300'}`} />
          <div className="flex-1">
            <div className="text-sm font-medium text-ink-900">
              {cloud ? 'Cloud sync active' : 'Local storage only'}
            </div>
            <div className="text-xs text-ink-500 mt-0.5">
              {cloud
                ? 'Finance & Body & Mind data sync across your devices'
                : 'Data stays on this device only.'}
            </div>
          </div>
        </div>
        {saving && (
          <div className="text-xs text-ink-500 mt-2 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-blue animate-pulse" />
            Saving…
          </div>
        )}
      </div>

      {/* Account section */}
      {authUser ? (
        <div className="card p-4">
          <div className="label-tiny mb-3">Account</div>
          <div className="flex items-center gap-3">
            {authUser.photoURL ? (
              <img src={authUser.photoURL} alt="" className="w-9 h-9 rounded-full flex-shrink-0" referrerPolicy="no-referrer" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-paper-200 flex items-center justify-center flex-shrink-0 text-ink-700 font-medium text-sm">
                {(authUser.displayName || authUser.email || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-ink-900 truncate">{authUser.displayName || 'Signed in'}</div>
              <div className="text-xs text-ink-500 truncate">{authUser.email}</div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="mt-4 w-full py-2 rounded-full border border-paper-200 text-sm text-ink-700 hover:bg-paper-100 transition-colors"
          >
            Sign out
          </button>
        </div>
      ) : (
        firebaseEnabled && (
          <div className="card p-4">
            <div className="label-tiny mb-1">Cloud Sync</div>
            <div className="text-xs text-ink-500 mb-3">
              Sign in with Google to sync your data across devices.
            </div>
            <button
              onClick={handleSignInPrompt}
              className="w-full py-2.5 rounded-full bg-ink-900 text-paper-50 text-xs font-medium active:scale-[0.98] transition-transform"
            >
              Sign in with Google
            </button>
          </div>
        )
      )}

      {/* Overview stats */}
      <div className="card p-4">
        <div className="label-tiny mb-3">Your data</div>
        <div className="space-y-2 text-sm">
          <Stat label="Income entries" value={`${(data.incomeEntries || []).length}`} />
          <Stat label="Fixed expenses" value={`${(data.fixedExpenses || []).length} items`} />
          <Stat label="Variable limits" value={`${(data.variableBudget || []).length} items`} />
          <Stat label="Loans tracked" value={`${(data.loans || []).length}`} />
          <Stat label="Transactions logged" value={`${(data.transactions || []).length}`} />
        </div>
      </div>

      {/* Actions */}
      <div className="card divide-y divide-paper-200">
        <button
          onClick={exportFinanceData}
          className="w-full p-4 text-left active:bg-paper-100 transition-colors"
        >
          <div className="text-sm font-medium text-ink-900">Export Finance backup</div>
          <div className="text-xs text-ink-500 mt-0.5">Download your finance data as JSON</div>
        </button>
        {life?.actions?.exportData && (
          <button
            onClick={life.actions.exportData}
            className="w-full p-4 text-left active:bg-paper-100 transition-colors"
          >
            <div className="text-sm font-medium text-ink-900">Export Body & Mind backup</div>
            <div className="text-xs text-ink-500 mt-0.5">Download your habits, workouts & plan as JSON</div>
          </button>
        )}
        <button
          onClick={reset}
          className="w-full p-4 text-left active:bg-paper-100 transition-colors"
        >
          <div className="text-sm font-medium text-accent-red">Reset Finance to defaults</div>
          <div className="text-xs text-ink-500 mt-0.5">Erase all finance data and start fresh</div>
        </button>
      </div>

      {/* Info */}
      <div className="text-xs text-ink-500 text-center px-4 leading-relaxed">
        <p>The Long Game · Personal finance & life tracker.</p>
        <p className="mt-1 font-mono">v2.0</p>
      </div>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-ink-500">{label}</span>
      <span className="font-mono tabular text-ink-900">{value}</span>
    </div>
  )
}