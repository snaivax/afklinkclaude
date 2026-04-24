import React, { createContext, useContext, useEffect, useState } from 'react'
import { api, User } from '../lib/api'

interface AuthCtx {
  user: User | null
  loading: boolean
  logout: () => void
}

const Ctx = createContext<AuthCtx>({ user: null, loading: true, logout: () => {} })

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/me')
      .then(r => setUser(r.data))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const logout = async () => {
    await api.post('/logout')
    setUser(null)
    window.location.href = '/login'
  }

  return <Ctx.Provider value={{ user, loading, logout }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
