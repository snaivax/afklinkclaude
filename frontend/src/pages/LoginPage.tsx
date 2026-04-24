import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && user) navigate('/')
  }, [user, loading, navigate])

  const handleLogin = () => {
    window.location.href = '/auth/microsoft/start'
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-0)', position: 'relative', overflow: 'hidden'
    }}>
      {/* Grid background */}
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.03,
        backgroundImage: 'linear-gradient(var(--green) 1px, transparent 1px), linear-gradient(90deg, var(--green) 1px, transparent 1px)',
        backgroundSize: '40px 40px'
      }} />

      {/* Glow */}
      <div style={{
        position: 'absolute', width: 400, height: 400, borderRadius: '50%',
        background: 'radial-gradient(circle, #00e67608 0%, transparent 70%)',
        top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        pointerEvents: 'none'
      }} />

      <div className="fade-in" style={{
        width: '100%', maxWidth: 400, padding: '0 24px', position: 'relative', zIndex: 1
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 64, height: 64, borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--border)', background: 'var(--bg-2)',
            marginBottom: 20, fontSize: 28
          }}>
            ⬡
          </div>
          <h1 style={{
            fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700,
            color: 'var(--text-0)', letterSpacing: 1, marginBottom: 8
          }}>
            MC_AFK
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: 13 }}>
            Minecraft AFK Bot Management System
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--bg-1)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)', padding: 32
        }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--text-2)', marginBottom: 8 }}>
              // authentication required
            </div>
            <p style={{ color: 'var(--text-1)', fontSize: 14, lineHeight: 1.7 }}>
              Sign in with your Microsoft account to manage your Minecraft bots.
            </p>
          </div>

          <button
            onClick={handleLogin}
            style={{
              width: '100%', padding: '13px 20px',
              background: 'var(--green)', color: '#000',
              border: 'none', borderRadius: 'var(--radius)',
              fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 700,
              cursor: 'pointer', letterSpacing: 1, transition: 'all 0.15s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10
            }}
            onMouseOver={e => (e.currentTarget.style.filter = 'brightness(0.85)')}
            onMouseOut={e => (e.currentTarget.style.filter = 'none')}
          >
            <MicrosoftIcon />
            SIGN_IN_WITH_MICROSOFT
          </button>

          <div style={{
            marginTop: 20, padding: '12px 16px',
            background: 'var(--bg-2)', borderRadius: 'var(--radius)',
            border: '1px solid var(--border)'
          }}>
            <div style={{ fontSize: 11, color: 'var(--text-2)', fontFamily: 'var(--mono)', lineHeight: 1.8 }}>
              <span style={{ color: 'var(--green)' }}>$</span> OAuth2 → Microsoft Azure AD<br />
              <span style={{ color: 'var(--green)' }}>$</span> Minecraft account linked<br />
              <span style={{ color: 'var(--green)' }}>$</span> Session stored server-side
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: 11, color: 'var(--text-2)' }}>
          Self-hosted • No data leaves your VPS
        </div>
      </div>
    </div>
  )
}

function MicrosoftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 21 21" fill="none">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  )
}
