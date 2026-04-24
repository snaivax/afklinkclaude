import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, Account } from '../lib/api'

export default function AddAccountPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<number | null>(null)
  const navigate = useNavigate()

  const fetchAccounts = async () => {
    const r = await api.get('/accounts')
    setAccounts(r.data)
    setLoading(false)
  }

  useEffect(() => { fetchAccounts() }, [])

  const handleAddAccount = () => {
    // Triggers Microsoft OAuth for Minecraft account linking
    window.location.href = '/auth/minecraft/start'
  }

  const handleDelete = async (id: number) => {
    setDeleting(id)
    try {
      await api.delete(`/accounts/${id}`)
      await fetchAccounts()
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="fade-in">
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontFamily: 'var(--mono)', fontSize: 20, fontWeight: 700, color: 'var(--text-0)', marginBottom: 4 }}>
          minecraft_accounts
        </h1>
        <p style={{ color: 'var(--text-2)', fontSize: 13 }}>
          Link Microsoft accounts with Minecraft access to use for bots.
        </p>
      </div>

      {/* Add new account card */}
      <div style={{
        background: 'var(--bg-1)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)', padding: 24, marginBottom: 24
      }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-2)', marginBottom: 12, letterSpacing: 1 }}>
          // link_new_account
        </div>
        <p style={{ color: 'var(--text-1)', fontSize: 13, lineHeight: 1.7, marginBottom: 20 }}>
          Click below to authenticate a Microsoft account. The OAuth flow will retrieve your Minecraft username and store the token securely on your VPS — no credentials leave your server.
        </p>

        <div style={{
          background: 'var(--bg-2)', borderRadius: 'var(--radius)',
          padding: '14px 18px', marginBottom: 20, border: '1px solid var(--border)'
        }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-2)', lineHeight: 2 }}>
            <div><span style={{ color: 'var(--green)' }}>1.</span> Microsoft OAuth login</div>
            <div><span style={{ color: 'var(--green)' }}>2.</span> Xbox Live token exchange</div>
            <div><span style={{ color: 'var(--green)' }}>3.</span> Minecraft auth via XSTS</div>
            <div><span style={{ color: 'var(--green)' }}>4.</span> Token stored encrypted in SQLite</div>
          </div>
        </div>

        <button
          onClick={handleAddAccount}
          style={{
            padding: '11px 24px', background: 'var(--green)', color: '#000',
            border: 'none', borderRadius: 'var(--radius)',
            fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
            letterSpacing: 1, transition: 'filter 0.15s'
          }}
          onMouseOver={e => (e.currentTarget.style.filter = 'brightness(0.85)')}
          onMouseOut={e => (e.currentTarget.style.filter = 'none')}
        >
          + LINK_MICROSOFT_ACCOUNT
        </button>
      </div>

      {/* Existing accounts */}
      <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-2)', marginBottom: 12, letterSpacing: 1 }}>
        // linked_accounts ({accounts.length})
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-2)', fontFamily: 'var(--mono)', fontSize: 13 }}>loading...</div>
      ) : accounts.length === 0 ? (
        <div style={{
          border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)',
          padding: '40px', textAlign: 'center'
        }}>
          <p style={{ color: 'var(--text-2)', fontSize: 13, fontFamily: 'var(--mono)' }}>no_accounts_linked</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {accounts.map(acc => (
            <div key={acc.id} style={{
              background: 'var(--bg-1)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)', padding: '16px 20px',
              display: 'flex', alignItems: 'center', gap: 16
            }}>
              <div style={{
                width: 38, height: 38, borderRadius: 'var(--radius)',
                background: 'var(--bg-3)', border: '1px solid var(--border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--mono)', fontSize: 16, color: 'var(--green)'
              }}>
                {acc.username[0]?.toUpperCase()}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 14, color: 'var(--text-0)', fontWeight: 700 }}>
                  {acc.username}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                  {acc.email} · linked {new Date(acc.created_at).toLocaleDateString()}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => navigate('/')}
                  style={{
                    padding: '6px 14px', background: 'transparent',
                    border: '1px solid var(--blue)33', color: 'var(--blue)',
                    borderRadius: 'var(--radius)', fontFamily: 'var(--mono)',
                    fontSize: 11, cursor: 'pointer', letterSpacing: 0.5
                  }}
                >
                  use
                </button>
                <button
                  onClick={() => handleDelete(acc.id)}
                  disabled={deleting === acc.id}
                  style={{
                    padding: '6px 14px', background: 'transparent',
                    border: '1px solid var(--red)33', color: 'var(--red)',
                    borderRadius: 'var(--radius)', fontFamily: 'var(--mono)',
                    fontSize: 11, cursor: 'pointer', letterSpacing: 0.5,
                    opacity: deleting === acc.id ? 0.5 : 1
                  }}
                >
                  {deleting === acc.id ? '...' : 'unlink'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
