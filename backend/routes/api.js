'use strict'

const express = require('express')
const db = require('../db/database')
const requireAuth = require('../middleware/auth')

const router = express.Router()
router.use(requireAuth)

// ─── User ──────────────────────────────────────────────────────────────────

router.get('/me', (req, res) => {
  res.json(req.user)
})

router.post('/logout', (req, res) => {
  res.clearCookie('token')
  res.json({ ok: true })
})

// ─── Accounts ─────────────────────────────────────────────────────────────

router.get('/accounts', (req, res) => {
  const accounts = db.prepare(`
    SELECT id, user_id, username, email, created_at
    FROM minecraft_accounts
    WHERE user_id = ?
    ORDER BY created_at DESC
  `).all(req.user.id)
  res.json(accounts)
})

router.delete('/accounts/:id', (req, res) => {
  const acc = db.prepare('SELECT id FROM minecraft_accounts WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id)
  if (!acc) return res.status(404).json({ error: 'Not found' })

  db.prepare('DELETE FROM minecraft_accounts WHERE id = ?').run(acc.id)
  res.json({ ok: true })
})

// ─── Bots ─────────────────────────────────────────────────────────────────

router.get('/bots', (req, res) => {
  const bots = db.prepare(`
    SELECT b.id, b.account_id, b.user_id, b.server_host, b.server_port,
           b.status, b.username, b.created_at, b.last_seen, b.error_message
    FROM bot_sessions b
    WHERE b.user_id = ?
    ORDER BY b.created_at DESC
  `).all(req.user.id)
  res.json(bots)
})

router.post('/bots', (req, res) => {
  const { account_id, server_host, server_port = 25565 } = req.body

  if (!account_id || !server_host) {
    return res.status(400).json({ error: 'account_id and server_host required' })
  }

  // Verify account belongs to user
  const account = db.prepare('SELECT id, username FROM minecraft_accounts WHERE id = ? AND user_id = ?')
    .get(account_id, req.user.id)
  if (!account) return res.status(404).json({ error: 'Account not found' })

  const info = db.prepare(`
    INSERT INTO bot_sessions (account_id, user_id, server_host, server_port, status, username)
    VALUES (?, ?, ?, ?, 'offline', ?)
  `).run(account_id, req.user.id, server_host, server_port, account.username)

  const bot = db.prepare('SELECT * FROM bot_sessions WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json(bot)
})

router.post('/bots/:id/start', (req, res) => {
  const bot = db.prepare('SELECT * FROM bot_sessions WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id)
  if (!bot) return res.status(404).json({ error: 'Bot not found' })

  if (bot.status === 'online' || bot.status === 'connecting') {
    return res.status(409).json({ error: 'Bot already running' })
  }

  db.prepare(`
    UPDATE bot_sessions
    SET status = 'connecting', error_message = NULL, updated_at = datetime('now')
    WHERE id = ?
  `).run(bot.id)

  res.json({ ok: true, message: 'Bot start requested' })
})

router.post('/bots/:id/stop', (req, res) => {
  const bot = db.prepare('SELECT * FROM bot_sessions WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id)
  if (!bot) return res.status(404).json({ error: 'Bot not found' })

  db.prepare(`
    UPDATE bot_sessions
    SET status = 'offline', updated_at = datetime('now')
    WHERE id = ?
  `).run(bot.id)

  res.json({ ok: true, message: 'Bot stop requested' })
})

router.delete('/bots/:id', (req, res) => {
  const bot = db.prepare('SELECT id FROM bot_sessions WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id)
  if (!bot) return res.status(404).json({ error: 'Bot not found' })

  // Signal bot-server to stop it
  db.prepare(`UPDATE bot_sessions SET status = 'offline' WHERE id = ?`).run(bot.id)
  db.prepare('DELETE FROM bot_sessions WHERE id = ?').run(bot.id)

  res.json({ ok: true })
})

// ─── Bot server internal API (no user auth - uses shared secret) ───────────

router.get('/internal/bots/pending', (req, res) => {
  const secret = req.headers['x-internal-secret']
  if (secret !== process.env.INTERNAL_SECRET) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  const bots = db.prepare(`
    SELECT b.id, b.account_id, b.server_host, b.server_port, b.status,
           a.access_token, a.username
    FROM bot_sessions b
    JOIN minecraft_accounts a ON a.id = b.account_id
    WHERE b.status = 'connecting'
  `).all()

  res.json(bots)
})

router.post('/internal/bots/:id/status', express.json(), (req, res) => {
  const secret = req.headers['x-internal-secret']
  if (secret !== process.env.INTERNAL_SECRET) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  const { status, error_message, username } = req.body
  const validStatuses = ['online', 'offline', 'connecting', 'error']
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' })
  }

  db.prepare(`
    UPDATE bot_sessions
    SET status = ?, error_message = ?, username = COALESCE(?, username),
        last_seen = CASE WHEN ? = 'online' THEN datetime('now') ELSE last_seen END,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(status, error_message || null, username || null, status, req.params.id)

  res.json({ ok: true })
})

module.exports = router
