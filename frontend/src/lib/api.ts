import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export interface Bot {
  id: number
  account_id: number
  user_id: number
  server_host: string
  server_port: number
  status: 'online' | 'offline' | 'connecting' | 'error'
  username: string
  created_at: string
  last_seen: string | null
  error_message: string | null
}

export interface Account {
  id: number
  user_id: number
  username: string
  email: string
  created_at: string
}

export interface User {
  id: number
  microsoft_id: string
  display_name: string
  email: string
}
