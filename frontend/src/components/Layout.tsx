import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const NAV = [
  { path: '/', label: 'Dashboard', icon: '⬡' },
  { path: '/accounts/add', label: 'Add Account', icon: '+' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const loc = useLocation()

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-0)' }}>
      <aside style={{
        width: 220, background: 'var(--bg-1)', borderRight: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', flexShrink: 0,
        position: 'sticky', top: 0, height: '100vh'
      }}>
        <div style={{ padding: '24px 20px 20px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--green)', letterSpacing: 2, textTransform: 'uppercase' }}>MC_AFK</div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>Bot Control Panel</div>
        </div>

        <nav style={{ padding: '12px 10px', flex: 1 }}>
          {NAV.map(n => {
            const active = loc.pathname === n.path
            return (
              <Link key={n.path} to={n.path} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 12px', marginBottom: 2, borderRadius: 'var(--radius)',
                textDecoration: 'none',
                background: active ? 'var(--green-dim)' : 'transparent',
                color: active ? 'var(--green)' : 'var(--text-1)',
                fontFamily: 'var(--mono)', fontSize: 12,
                border: active ? '1px solid #00e67633' : '1px solid transparent',
                transition: 'all 0.15s'
              }}>
                <span style={{ fontSize: 16 }}>{n.icon}</span>
                {n.label}
              </Link>
            )
          })}
        </nav>

        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 12, color: 'var(--text-1)', marginBottom: 2, fontWeight: 500 }}>{user?.display_name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 10, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</div>
          <button onClick={logout} style={{
            width: '100%', padding: '7px 0', background: 'transparent',
            border: '1px solid var(--border)', borderRadius: 'var(--radius)',
            color: 'var(--text-2)', cursor: 'pointer', fontSize: 11,
            fontFamily: 'var(--mono)', letterSpacing: 1, transition: 'all 0.15s'
          }}>LOGOUT</button>
        </div>
      </aside>

      <main style={{ flex: 1, padding: '32px', overflowY: 'auto', minWidth: 0 }}>
        {children}
      </main>
    </div>
  )
}
