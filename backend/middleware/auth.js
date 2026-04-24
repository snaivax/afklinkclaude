'use strict'

const jwt = require('jsonwebtoken')
const db = require('../db/database')

module.exports = function requireAuth(req, res, next) {
  const token = req.cookies?.token || req.headers.authorization?.split(' ')[1]

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = db.prepare('SELECT id, microsoft_id, display_name, email FROM users WHERE id = ?').get(payload.userId)
    if (!user) return res.status(401).json({ error: 'User not found' })
    req.user = user
    next()
  } catch {
    res.clearCookie('token')
    return res.status(401).json({ error: 'Invalid token' })
  }
}
