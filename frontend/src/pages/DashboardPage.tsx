import { useEffect, useState, useCallback } from 'react'
import { api, Bot, Account } from '../lib/api'

type ModalState = { type: 'add'; account: Account } | { type: 'confirm-delete'; bot: Bot } | null

export default function DashboardPage() {
  const [bots, setBots] = useState<Bot[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<ModalState>(null)
  const [newBot, setNewBot] = useState({ host: '', port: '25565' })
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const fetchAll = useCallback(async () => {
    const [b, a] = await Promise.all([api.get('/bots'), api.get('/accounts')])
    setBots(b.data)
    setAccounts(a.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchAll()
    const interval = setInterval(fetchAll, 5000)
    return () => clearInterval(interval)
  }, [fetchAll])

  const startBot = async (botId: number) => {
    setActionLoading(botId)
    try { await api.post(`/bots/${botId}/start`) } finally { setActionLoading(null); fetchAll() }
  }
  const stopBot = async (botId: number) => {
    setActionLoading(botId)
    try { await api.post(`/bots/${botId}/stop`) } finally { setActionLoading(null); fetchAll() }
  }
  const deleteBot = async (botId: number) => {
    await api.delete(`/bots/${botId}`)
    setModal(null)
    fetchAll()
  }

  const handleAddBot = async (account: Account) => {
    if (!newBot.host.trim()) return
    await api.post('/bots', {
      account_id: account.id,
      server_host: newBot.host.trim(),
      server_port: parseInt(newBot.port) || 25565
    })
    setModal(null)
    setNewBot({ host: '', port: '25565' })
    fetchAll()
  }

  const statusColor = (s: Bot['status']) =>
    s === 'online' ? 'var(--green)' :
    s === 'connecting' ? 'var(--yellow)' :
    s === 'error' ? 'var(--red)' : 'var(--text-2)'

  const statusBg = (s: Bot['status']) =>
    s === 'online' ? 'var(--green-dim)' :
    s === 'connecting' ? 'var(--yellow-dim)' :
    s === 'error' ? 'var(--red-dim)' : 'var(--bg-3)'

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div style={{ fontFamily: 'var(--mono)', color: 'var(--text-2)', fontSize: 13 }}>
        <span style={{ color: 'var(--green)' }}>$</span> fetching bot data...
        <span style={{ animation: 'blink 1s step-end infinite' }}>█</span>
      </div>
    </div>
  )

  return (
    <div className="fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--mono)', fontSize: 20, fontWeight: 700, color: 'var(--text-0)', marginBottom: 4 }}>
            bot_dashboard
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: 13 }}>
            {bots.filter(b => b.status === 'online').length} online · {bots.length} total
          </p>
        </div>
        {accounts.length > 0 && (
          <div style={{ display: 'flex', gap: 8 }}>
            {accounts.map(a => (
              <button
                key={a.id}
                onClick={() => setModal({ type: 'add', account: a })}
                style={{
                  padding: '8px 16px', background: 'var(--green)', color: '#000',
                  border: 'none', borderRadius: 'var(--radius)',
                  fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  letterSpacing: 0.5, transition: 'filter 0.15s'
                }}
                onMouseOver={e => (e.currentTarget.style.filter = 'brightness(0.85)')}
                onMouseOut={e => (e.currentTarget.style.filter = 'none')}
              >
                + spawn_bot ({a.username})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28 }}>
        {[
          { label: 'TOTAL_BOTS', value: bots.length, color: 'var(--blue)' },
          { label: 'ONLINE', value: bots.filter(b => b.status === 'online').length, color: 'var(--green)' },
          { label: 'OFFLINE', value: bots.filter(b => b.status === 'offline').length, color: 'var(--text-2)' },
          { label: 'ERRORS', value: bots.filter(b => b.status === 'error').length, color: 'var(--red)' },
        ].map(s => (
          <div key={s.label} style={{
            background: 'var(--bg-1)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius)', padding: '16px 20px'
          }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-2)', marginBottom: 6, letterSpacing: 1 }}>{s.label}</div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 28, fontWeight: 700, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Bot list */}
      {bots.length === 0 ? (
        <EmptyState accounts={accounts} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {bots.map(bot => (
            <div key={bot.id} style={{
              background: 'var(--bg-1)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)', padding: '16px 20px',
              display: 'flex', alignItems: 'center', gap: 16,
              transition: 'border-color 0.15s'
            }}
              onMouseOver={e => (e.currentTarget.style.borderColor = 'var(--border-bright)')}
              onMouseOut={e => (e.currentTarget.style.borderColor = 'var(--border)')}
            >
              {/* Status dot */}
              <div style={{
                width: 10, height: 10, borderRadius: '50%',
                background: statusColor(bot.status), flexShrink: 0,
                animation: bot.status === 'online' ? 'pulse-green 2s infinite' : 'none'
              }} />

              {/* Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 2 }}>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 14, color: 'var(--text-0)', fontWeight: 700 }}>
                    {bot.username}
                  </span>
                  <span style={{
                    fontSize: 11, fontFamily: 'var(--mono)', padding: '2px 8px',
                    background: statusBg(bot.status), color: statusColor(bot.status),
                    borderRadius: 100, letterSpacing: 0.5
                  }}>
                    {bot.status}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-2)', fontFamily: 'var(--mono)' }}>
                  {bot.server_host}:{bot.server_port}
                  {bot.last_seen && (
                    <span style={{ marginLeft: 12 }}>
                      last_seen: {new Date(bot.last_seen).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                {bot.error_message && (
                  <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 4, fontFamily: 'var(--mono)' }}>
                    ⚠ {bot.error_message}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                {bot.status === 'offline' || bot.status === 'error' ? (
                  <ActionBtn
                    label="start" color="var(--green)" loading={actionLoading === bot.id}
                    onClick={() => startBot(bot.id)}
                  />
                ) : (
                  <ActionBtn
                    label="stop" color="var(--yellow)" loading={actionLoading === bot.id}
                    onClick={() => stopBot(bot.id)}
                  />
                )}
                <ActionBtn
                  label="delete" color="var(--red)"
                  onClick={() => setModal({ type: 'confirm-delete', bot })}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {modal?.type === 'add' && (
        <Modal onClose={() => setModal(null)}>
          <h2 style={{ fontFamily: 'var(--mono)', fontSize: 16, marginBottom: 20, color: 'var(--text-0)' }}>
            spawn_bot // {modal.account.username}
          </h2>
          <Label>SERVER_HOST</Label>
          <Input value={newBot.host} onChange={v => setNewBot(p => ({ ...p, host: v }))} placeholder="play.example.com" />
          <Label style={{ marginTop: 14 }}>SERVER_PORT</Label>
          <Input value={newBot.port} onChange={v => setNewBot(p => ({ ...p, port: v }))} placeholder="25565" />
          <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
            <button onClick={() => handleAddBot(modal.account)} style={primaryBtn}>SPAWN</button>
            <button onClick={() => setModal(null)} style={secondaryBtn}>CANCEL</button>
          </div>
        </Modal>
      )}

      {modal?.type === 'confirm-delete' && (
        <Modal onClose={() => setModal(null)}>
          <h2 style={{ fontFamily: 'var(--mono)', fontSize: 16, marginBottom: 12, color: 'var(--red)' }}>
            confirm_delete
          </h2>
          <p style={{ color: 'var(--text-1)', fontSize: 13, marginBottom: 24 }}>
            Delete bot <strong style={{ color: 'var(--text-0)' }}>{modal.bot.username}</strong> on {modal.bot.server_host}? This will stop the bot and remove it permanently.
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => deleteBot(modal.bot.id)} style={{ ...primaryBtn, background: 'var(--red)' }}>DELETE</button>
            <button onClick={() => setModal(null)} style={secondaryBtn}>CANCEL</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function EmptyState({ accounts }: { accounts: Account[] }) {
  return (
    <div style={{
      border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)',
      padding: '60px 40px', textAlign: 'center'
    }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 32, marginBottom: 16, opacity: 0.3 }}>⬡</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 14, color: 'var(--text-2)', marginBottom: 8 }}>no_bots_found</div>
      <p style={{ color: 'var(--text-2)', fontSize: 13 }}>
        {accounts.length === 0
          ? 'Add a Minecraft account first to spawn bots.'
          : 'Click "+ spawn_bot" to add your first bot.'}
      </p>
    </div>
  )
}

function ActionBtn({ label, color, onClick, loading }: {
  label: string; color: string; onClick: () => void; loading?: boolean
}) {
  return (
    <button onClick={onClick} disabled={loading} style={{
      padding: '6px 14px', background: 'transparent',
      border: `1px solid ${color}33`, color, borderRadius: 'var(--radius)',
      fontFamily: 'var(--mono)', fontSize: 11, cursor: loading ? 'wait' : 'pointer',
      letterSpacing: 0.5, transition: 'all 0.15s', opacity: loading ? 0.5 : 1
    }}
      onMouseOver={e => { if (!loading) (e.currentTarget.style.background = `${color}22`) }}
      onMouseOut={e => { (e.currentTarget.style.background = 'transparent') }}
    >
      {loading ? '...' : label}
    </button>
  )
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#00000088', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="fade-in" style={{
        background: 'var(--bg-1)', border: '1px solid var(--border-bright)',
        borderRadius: 'var(--radius-lg)', padding: 28, width: '100%', maxWidth: 420
      }}>
        {children}
      </div>
    </div>
  )
}

function Label({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <label style={{ display: 'block', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-2)', marginBottom: 6, letterSpacing: 1, ...style }}>
      {children}
    </label>
  )
}

function Input({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{
        width: '100%', padding: '10px 14px', background: 'var(--bg-2)',
        border: '1px solid var(--border)', borderRadius: 'var(--radius)',
        color: 'var(--text-0)', fontSize: 13, fontFamily: 'var(--mono)',
        outline: 'none', transition: 'border-color 0.15s'
      }}
      onFocus={e => (e.target.style.borderColor = 'var(--green)')}
      onBlur={e => (e.target.style.borderColor = 'var(--border)')}
    />
  )
}

const primaryBtn: React.CSSProperties = {
  padding: '10px 20px', background: 'var(--green)', color: '#000',
  border: 'none', borderRadius: 'var(--radius)',
  fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, cursor: 'pointer', letterSpacing: 1
}
const secondaryBtn: React.CSSProperties = {
  padding: '10px 20px', background: 'transparent', color: 'var(--text-1)',
  border: '1px solid var(--border)', borderRadius: 'var(--radius)',
  fontFamily: 'var(--mono)', fontSize: 12, cursor: 'pointer'
}
