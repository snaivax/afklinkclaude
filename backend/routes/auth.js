'use strict'

const express = require('express')
const axios = require('axios')
const jwt = require('jsonwebtoken')
const db = require('../db/database')

const router = express.Router()

const TENANT = 'consumers' // use 'common' for org+personal, 'consumers' for personal only
const SCOPES = 'XboxLive.signin offline_access openid email profile'

// Step 1: Redirect to Microsoft login (dashboard login)
router.get('/microsoft/start', (req, res) => {
  const params = new URLSearchParams({
    client_id: process.env.MICROSOFT_CLIENT_ID,
    response_type: 'code',
    redirect_uri: `${process.env.BASE_URL}/auth/microsoft/callback`,
    scope: SCOPES,
    response_mode: 'query',
    state: 'dashboard'
  })
  res.redirect(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/authorize?${params}`)
})

// Step 2: Redirect to Microsoft login (Minecraft account linking)
router.get('/minecraft/start', (req, res) => {
  const params = new URLSearchParams({
    client_id: process.env.MICROSOFT_CLIENT_ID,
    response_type: 'code',
    redirect_uri: `${process.env.BASE_URL}/auth/microsoft/callback`,
    scope: SCOPES,
    response_mode: 'query',
    state: 'link'
  })
  res.redirect(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/authorize?${params}`)
})

// Step 3: Microsoft OAuth callback
router.get('/microsoft/callback', async (req, res) => {
  const { code, state, error } = req.query

  if (error) {
    return res.redirect(`/?error=${encodeURIComponent(error)}`)
  }

  try {
    // Exchange code for tokens
    const tokenRes = await axios.post(
      `https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`,
      new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${process.env.BASE_URL}/auth/microsoft/callback`,
        scope: SCOPES
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    )

    const { access_token, refresh_token, id_token } = tokenRes.data

    // Decode id_token to get user info (not signature-verified for simplicity, verify in prod)
    const idPayload = JSON.parse(Buffer.from(id_token.split('.')[1], 'base64url').toString())
    const microsoftId = idPayload.sub
    const displayName = idPayload.name || idPayload.preferred_username || 'Unknown'
    const email = idPayload.email || idPayload.preferred_username || ''

    // Get Xbox Live token
    const xblRes = await axios.post(
      'https://user.auth.xboxlive.com/user/authenticate',
      {
        Properties: {
          AuthMethod: 'RPS',
          SiteName: 'user.auth.xboxlive.com',
          RpsTicket: `d=${access_token}`
        },
        RelyingParty: 'http://auth.xboxlive.com',
        TokenType: 'JWT'
      },
      { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } }
    )

    const xblToken = xblRes.data.Token
    const userHash = xblRes.data.DisplayClaims.xui[0].uhs

    // Get XSTS token
    const xstsRes = await axios.post(
      'https://xsts.auth.xboxlive.com/xsts/authorize',
      {
        Properties: { SandboxId: 'RETAIL', UserTokens: [xblToken] },
        RelyingParty: 'rp://api.minecraftservices.com/',
        TokenType: 'JWT'
      },
      { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } }
    )

    const xstsToken = xstsRes.data.Token

    // Get Minecraft access token
    const mcRes = await axios.post(
      'https://api.minecraftservices.com/authentication/login_with_xbox',
      { identityToken: `XBL3.0 x=${userHash};${xstsToken}` },
      { headers: { 'Content-Type': 'application/json' } }
    )

    const mcAccessToken = mcRes.data.access_token
    const tokenExpiresAt = new Date(Date.now() + mcRes.data.expires_in * 1000).toISOString()

    // Get Minecraft profile
    const profileRes = await axios.get(
      'https://api.minecraftservices.com/minecraft/profile',
      { headers: { Authorization: `Bearer ${mcAccessToken}` } }
    )

    const mcUsername = profileRes.data.name

    if (state === 'link') {
      // Link flow: need existing session cookie to know which user
      const sessionToken = req.cookies?.token
      if (!sessionToken) return res.redirect('/login?error=session_required')

      const jwtPayload = jwt.verify(sessionToken, process.env.JWT_SECRET)

      // Upsert minecraft account
      const existing = db.prepare(
        'SELECT id FROM minecraft_accounts WHERE user_id = ? AND email = ?'
      ).get(jwtPayload.userId, email)

      if (existing) {
        db.prepare(`
          UPDATE minecraft_accounts
          SET username = ?, access_token = ?, refresh_token = ?, token_expires_at = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(mcUsername, mcAccessToken, refresh_token || '', tokenExpiresAt, existing.id)
      } else {
        db.prepare(`
          INSERT INTO minecraft_accounts (user_id, username, email, access_token, refresh_token, token_expires_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(jwtPayload.userId, mcUsername, email, mcAccessToken, refresh_token || '', tokenExpiresAt)
      }

      return res.redirect('/accounts/add?linked=1')
    }

    // Dashboard login flow: upsert user
    let user = db.prepare('SELECT * FROM users WHERE microsoft_id = ?').get(microsoftId)

    if (!user) {
      const info = db.prepare(`
        INSERT INTO users (microsoft_id, display_name, email) VALUES (?, ?, ?)
      `).run(microsoftId, displayName, email)
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)
    } else {
      db.prepare(`
        UPDATE users SET display_name = ?, email = ?, updated_at = datetime('now') WHERE id = ?
      `).run(displayName, email, user.id)
    }

    // Mint JWT
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.redirect('/')
  } catch (err) {
    console.error('[auth/callback] Error:', err.response?.data || err.message)
    res.redirect(`/login?error=auth_failed`)
  }
})

module.exports = router
