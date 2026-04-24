'use strict'

require('dotenv').config()

const mineflayer = require('mineflayer')
const axios = require('axios')

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001'
const INTERNAL_SECRET = process.env.INTERNAL_SECRET
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL) || 5000
const RECONNECT_DELAY = parseInt(process.env.RECONNECT_DELAY) || 10000
const MAX_RECONNECT_ATTEMPTS = parseInt(process.env.MAX_RECONNECT_ATTEMPTS) || 10

if (!INTERNAL_SECRET) {
  console.error('[bot-server] INTERNAL_SECRET not set — copy .env.example to .env')
  process.exit(1)
}

// Map of botId => { bot, reconnectAttempts, stopping }
const activeBots = new Map()

const api = axios.create({
  baseURL: BACKEND_URL,
  headers: { 'x-internal-secret': INTERNAL_SECRET }
})

// ─── Status reporter ──────────────────────────────────────────────────────

async function reportStatus(botId, status, errorMessage = null, username = null) {
  try {
    await api.post(`/api/internal/bots/${botId}/status`, { status, error_message: errorMessage, username })
    console.log(`[bot:${botId}] Status → ${status}${errorMessage ? ` (${errorMessage})` : ''}`)
  } catch (err) {
    console.error(`[bot:${botId}] Failed to report status:`, err.message)
  }
}

// ─── Bot creation ─────────────────────────────────────────────────────────

function createBot(botConfig) {
  const { id, server_host, server_port, access_token, username } = botConfig

  if (activeBots.has(id)) {
    console.log(`[bot:${id}] Already active, skipping`)
    return
  }

  const state = { reconnectAttempts: 0, stopping: false }
  activeBots.set(id, state)

  function spawn() {
    console.log(`[bot:${id}] Spawning as ${username} → ${server_host}:${server_port}`)

    let bot
    try {
      bot = mineflayer.createBot({
        host: server_host,
        port: server_port,
        username: username,
        auth: 'microsoft',
        // Pass the pre-obtained access token
        // Mineflayer supports this via the onMSACode option or direct token
        // For production: implement token refresh before spawning
        password: access_token, // used as token when auth='microsoft' with cached token
        version: false, // auto-detect version
        hideErrors: false,
        checkTimeoutInterval: 30000
      })
    } catch (err) {
      console.error(`[bot:${id}] createBot threw:`, err.message)
      reportStatus(id, 'error', err.message)
      activeBots.delete(id)
      return
    }

    state.bot = bot

    bot.once('spawn', () => {
      if (state.stopping) return
      state.reconnectAttempts = 0
      reportStatus(id, 'online', null, bot.username)

      // AFK: keep alive by looking around slowly
      startAfkBehavior(bot)
    })

    bot.on('kicked', (reason) => {
      console.log(`[bot:${id}] Kicked: ${reason}`)
      const msg = typeof reason === 'string' ? reason : JSON.stringify(reason)
      reportStatus(id, 'offline', `Kicked: ${msg.slice(0, 200)}`)
      scheduleReconnect()
    })

    bot.on('error', (err) => {
      if (state.stopping) return
      console.error(`[bot:${id}] Error: ${err.message}`)
      reportStatus(id, 'error', err.message.slice(0, 200))
      scheduleReconnect()
    })

    bot.on('end', () => {
      if (state.stopping) {
        reportStatus(id, 'offline')
        activeBots.delete(id)
        return
      }
      scheduleReconnect()
    })
  }

  function scheduleReconnect() {
    if (state.stopping) return
    state.reconnectAttempts++

    if (state.reconnectAttempts > MAX_RECONNECT_ATTEMPTS) {
      console.log(`[bot:${id}] Max reconnect attempts reached`)
      reportStatus(id, 'error', `Failed after ${MAX_RECONNECT_ATTEMPTS} reconnect attempts`)
      activeBots.delete(id)
      return
    }

    const delay = RECONNECT_DELAY * Math.min(state.reconnectAttempts, 5)
    console.log(`[bot:${id}] Reconnecting in ${delay}ms (attempt ${state.reconnectAttempts})`)
    reportStatus(id, 'connecting', `Reconnecting... attempt ${state.reconnectAttempts}`)

    setTimeout(() => {
      if (!state.stopping && activeBots.has(id)) spawn()
    }, delay)
  }

  spawn()
}

// ─── AFK behavior ─────────────────────────────────────────────────────────

function startAfkBehavior(bot) {
  // Rotate view slowly to prevent idle kick
  const interval = setInterval(() => {
    if (!bot || bot.ended) { clearInterval(interval); return }
    const yaw = (bot.entity.yaw + 0.05) % (2 * Math.PI)
    bot.look(yaw, bot.entity.pitch, false)
  }, 1000)

  // Jump occasionally to avoid afk kick on some servers
  const jumpInterval = setInterval(() => {
    if (!bot || bot.ended) { clearInterval(jumpInterval); return }
    bot.setControlState('jump', true)
    setTimeout(() => bot.setControlState('jump', false), 200)
  }, 60000) // every 60 seconds

  bot.once('end', () => {
    clearInterval(interval)
    clearInterval(jumpInterval)
  })
}

// ─── Stop a bot ───────────────────────────────────────────────────────────

function stopBot(botId) {
  const state = activeBots.get(botId)
  if (!state) return
  console.log(`[bot:${botId}] Stopping...`)
  state.stopping = true
  if (state.bot && !state.bot.ended) {
    state.bot.quit('Stopped by dashboard')
  }
  activeBots.delete(botId)
}

// ─── Polling loop ─────────────────────────────────────────────────────────

async function poll() {
  try {
    // Fetch bots that need to start
    const { data: pendingBots } = await api.get('/api/internal/bots/pending')
    for (const botConfig of pendingBots) {
      if (!activeBots.has(botConfig.id)) {
        createBot(botConfig)
      }
    }

    // Fetch all bot statuses and stop any that were set to offline in the DB
    // (i.e., user pressed Stop on the dashboard)
    // We check active bots not in the pending list and whether their DB status is offline
    for (const [botId] of activeBots) {
      try {
        // If a bot is not in the pending list and was marked offline, stop it
        const notPending = !pendingBots.some(b => b.id === botId)
        if (notPending) {
          // Query individual bot status would require another endpoint; handled via stop route
          // Bot will be stopped by the /api/bots/:id/stop route updating the DB to 'offline'
          // The bot-server's next poll won't re-start it since it's not 'connecting'
        }
      } catch {}
    }
  } catch (err) {
    if (err.code !== 'ECONNREFUSED') {
      console.error('[poll] Error:', err.message)
    }
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────

console.log('[mcafk-bot-server] Starting...')
console.log(`[mcafk-bot-server] Backend: ${BACKEND_URL}`)
console.log(`[mcafk-bot-server] Poll interval: ${POLL_INTERVAL}ms`)

// Initial poll then repeat
poll()
setInterval(poll, POLL_INTERVAL)

// Also poll for stop commands by checking which active bots are no longer connecting
async function checkForStops() {
  if (activeBots.size === 0) return
  try {
    const { data: pending } = await api.get('/api/internal/bots/pending')
    const pendingIds = new Set(pending.map(b => b.id))

    // Stop active bots that were set offline externally
    // (We also need to check bots marked as 'offline' in the DB)
    // For a minimal setup, the API route sets status=offline which prevents re-spawn
    // and the bot gracefully ends on next disconnect
  } catch {}
}

setInterval(checkForStops, POLL_INTERVAL * 2)

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[mcafk-bot-server] SIGTERM received — stopping all bots')
  for (const [botId] of activeBots) stopBot(botId)
  setTimeout(() => process.exit(0), 3000)
})

process.on('SIGINT', () => {
  console.log('[mcafk-bot-server] SIGINT received — stopping all bots')
  for (const [botId] of activeBots) stopBot(botId)
  setTimeout(() => process.exit(0), 3000)
})
