'use strict'

require('dotenv').config()

const express = require('express')
const cookieParser = require('cookie-parser')
const cors = require('cors')
const path = require('path')

// Validate required env vars
const REQUIRED_ENV = ['JWT_SECRET', 'SESSION_SECRET', 'MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'BASE_URL']
const missing = REQUIRED_ENV.filter(k => !process.env[k])
if (missing.length) {
  console.error(`[startup] Missing required env vars: ${missing.join(', ')}`)
  console.error('[startup] Copy .env.example to .env and fill in the values.')
  process.exit(1)
}

// Set default internal secret if not provided
if (!process.env.INTERNAL_SECRET) {
  process.env.INTERNAL_SECRET = require('crypto').randomBytes(32).toString('hex')
  console.warn('[startup] INTERNAL_SECRET not set — generated a random one (bot-server will not be able to connect across restarts)')
}

// Init DB (runs migrations on startup)
require('./db/database')

const app = express()
const PORT = process.env.PORT || 3001
const IS_PROD = process.env.NODE_ENV === 'production'

// ─── Middleware ────────────────────────────────────────────────────────────

app.set('trust proxy', 1)

app.use(cors({
  origin: IS_PROD ? process.env.BASE_URL : 'http://localhost:5173',
  credentials: true
}))

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

// Request logger (minimal)
app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`)
  }
  next()
})

// ─── Routes ───────────────────────────────────────────────────────────────

app.use('/auth', require('./routes/auth'))
app.use('/api', require('./routes/api'))

// ─── Static frontend (production) ─────────────────────────────────────────

if (IS_PROD) {
  const frontendDist = path.join(__dirname, '../frontend/dist')
  app.use(express.static(frontendDist))

  // SPA fallback — serve index.html for all non-API routes
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/auth')) return
    res.sendFile(path.join(frontendDist, 'index.html'))
  })
}

// ─── Error handler ────────────────────────────────────────────────────────

app.use((err, req, res, _next) => {
  console.error('[error]', err.message)
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' })
})

// ─── Start ────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[mcafk-backend] Listening on port ${PORT}`)
  console.log(`[mcafk-backend] Environment: ${process.env.NODE_ENV || 'development'}`)
  console.log(`[mcafk-backend] Base URL: ${process.env.BASE_URL}`)
})

module.exports = app
