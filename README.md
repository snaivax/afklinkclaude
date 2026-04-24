# MC AFK Dashboard

A self-hosted Minecraft AFK bot management system. Run multiple Mineflayer bots from a clean web dashboard — fully deployed on your own Ubuntu VPS with nginx + PM2.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        VPS                              │
│                                                         │
│  ┌──────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │  nginx   │───▶│   backend    │───▶│   SQLite DB  │  │
│  │ :80/:443 │    │  Express.js  │    │  (data/)     │  │
│  └──────────┘    │  :3001       │    └──────────────┘  │
│       │          └──────────────┘           │           │
│       │                 ▲                   │           │
│       │                 │ poll              │           │
│       ▼          ┌──────────────┐           │           │
│  ┌──────────┐    │  bot-server  │◀──────────┘           │
│  │ frontend │    │  Mineflayer  │                       │
│  │ React SPA│    │  (PM2)       │                       │
│  └──────────┘    └──────────────┘                       │
└─────────────────────────────────────────────────────────┘
```

**Frontend** — Vite + React SPA (TypeScript)  
**Backend** — Express.js REST API, Microsoft OAuth, JWT sessions  
**Bot Server** — Mineflayer bots, polls backend DB for start/stop commands  
**Database** — SQLite (via better-sqlite3), stored in `backend/data/`

---

## Prerequisites

- Ubuntu 20.04+ VPS (1GB RAM minimum, 2GB+ recommended for multiple bots)
- Domain name pointing to your VPS IP
- Node.js 18+ installed
- PM2 installed globally: `npm install -g pm2`
- nginx installed: `sudo apt install nginx`
- Microsoft Azure App Registration (see below)

---

## Step 1: Microsoft Azure App Registration

1. Go to [portal.azure.com](https://portal.azure.com)
2. Navigate to **Azure Active Directory** → **App registrations** → **New registration**
3. Set:
   - Name: `MC AFK Dashboard`
   - Supported account types: **Personal Microsoft accounts only** (consumers)
   - Redirect URI: `https://yourdomain.com/auth/microsoft/callback` (type: Web)
4. Click **Register**
5. Copy the **Application (client) ID** → this is `MICROSOFT_CLIENT_ID`
6. Go to **Certificates & secrets** → **New client secret**
7. Copy the secret value → this is `MICROSOFT_CLIENT_SECRET`
8. Go to **API permissions** → **Add a permission** → **Microsoft Graph** → **Delegated**:
   - `openid`, `email`, `profile`, `offline_access`
   - Also add: `XboxLive.signin` (under "APIs my organization uses" or type it in)
9. Click **Grant admin consent**

---

## Step 2: Upload Code to VPS

```bash
# On your local machine
scp -r mcafk-dashboard/ user@your-vps-ip:/var/www/mcafk

# Or clone from git
ssh user@your-vps-ip
git clone https://github.com/youruser/mcafk-dashboard.git /var/www/mcafk
cd /var/www/mcafk
```

---

## Step 3: Configure Environment

```bash
cd /var/www/mcafk

# Backend config
cp backend/.env.example backend/.env
nano backend/.env
```

Fill in your `backend/.env`:

```env
PORT=3001
NODE_ENV=production
JWT_SECRET=<generate: openssl rand -hex 64>
SESSION_SECRET=<generate: openssl rand -hex 32>
INTERNAL_SECRET=<generate: openssl rand -hex 32>
MICROSOFT_CLIENT_ID=your_azure_client_id
MICROSOFT_CLIENT_SECRET=your_azure_client_secret
BASE_URL=https://yourdomain.com
DB_PATH=./data/mcafk.db
```

```bash
# Bot server config
cp bot-server/.env.example bot-server/.env
nano bot-server/.env
```

Fill in your `bot-server/.env` — **INTERNAL_SECRET must match backend**:

```env
INTERNAL_SECRET=<same as backend INTERNAL_SECRET>
BACKEND_URL=http://localhost:3001
POLL_INTERVAL=5000
RECONNECT_DELAY=10000
MAX_RECONNECT_ATTEMPTS=10
```

---

## Step 4: Install Dependencies

```bash
cd /var/www/mcafk

# Backend
cd backend && npm install && cd ..

# Bot server
cd bot-server && npm install && cd ..

# Frontend
cd frontend && npm install && cd ..
```

---

## Step 5: Build Frontend

```bash
cd /var/www/mcafk/frontend
npm run build
# Output goes to frontend/dist/
```

---

## Step 6: Configure nginx

```bash
# Copy nginx config
sudo cp /var/www/mcafk/nginx.conf /etc/nginx/sites-available/mcafk

# Edit and replace 'yourdomain.com' with your actual domain
sudo nano /etc/nginx/sites-available/mcafk

# Enable site
sudo ln -s /etc/nginx/sites-available/mcafk /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Test config
sudo nginx -t

# Get SSL certificate (Let's Encrypt)
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Reload nginx
sudo systemctl reload nginx
```

---

## Step 7: Start with PM2

```bash
cd /var/www/mcafk

# Create logs directory
mkdir -p logs

# Start all services
pm2 start ecosystem.config.js --env production

# Save PM2 config (auto-restart on reboot)
pm2 save
pm2 startup  # follow the printed command to enable systemd service
```

---

## Step 8: Verify Everything is Running

```bash
# Check PM2 status
pm2 status

# View backend logs
pm2 logs mcafk-backend

# View bot-server logs
pm2 logs mcafk-bot-server

# Check nginx
sudo systemctl status nginx

# Test API
curl https://yourdomain.com/api/me
# Should return: {"error":"Unauthorized"} (this is correct — means backend is up)
```

---

## Usage

1. Visit `https://yourdomain.com`
2. Click **Sign in with Microsoft** — log in with your Microsoft account (this creates your dashboard account)
3. Go to **Add Account** → Click **Link Microsoft Account** — log in with the Microsoft account that owns your Minecraft Java license
4. Return to **Dashboard** → Click **+ spawn_bot** next to your account
5. Enter the Minecraft server IP and port → Click **SPAWN**
6. The bot will appear in the dashboard with status `connecting` → then `online`

---

## Managing with PM2

```bash
# Restart a service
pm2 restart mcafk-backend
pm2 restart mcafk-bot-server

# Stop all
pm2 stop all

# View live logs
pm2 logs --lines 100

# Monitor CPU/memory
pm2 monit

# Reload after code changes (zero-downtime)
pm2 reload mcafk-backend
```

---

## Updating the Frontend

```bash
cd /var/www/mcafk/frontend
git pull
npm install
npm run build
# nginx/node will serve the new dist/ immediately
```

---

## File Structure

```
/
├── frontend/               # Vite + React SPA
│   ├── src/
│   │   ├── components/     # Layout
│   │   ├── hooks/          # useAuth context
│   │   ├── lib/            # Axios API client
│   │   └── pages/          # LoginPage, DashboardPage, AddAccountPage
│   └── dist/               # Built output (after npm run build)
│
├── backend/                # Express.js API server
│   ├── db/
│   │   └── database.js     # SQLite init + schema
│   ├── middleware/
│   │   └── auth.js         # JWT auth middleware
│   ├── routes/
│   │   ├── auth.js         # Microsoft OAuth routes
│   │   └── api.js          # REST API + internal bot API
│   ├── data/               # SQLite DB file (auto-created)
│   ├── server.js           # Entry point
│   └── .env                # Your config (never commit this)
│
├── bot-server/             # Mineflayer bot process
│   ├── index.js            # Bot manager + polling loop
│   └── .env                # Bot server config
│
├── ecosystem.config.js     # PM2 process config
├── nginx.conf              # nginx reverse proxy config
└── README.md               # This file
```

---

## Database Schema

```sql
-- Dashboard users (Microsoft accounts)
users (id, microsoft_id, display_name, email, created_at, updated_at)

-- Minecraft accounts linked by users
minecraft_accounts (id, user_id, username, email, access_token, 
                    refresh_token, token_expires_at, created_at, updated_at)

-- Bot instances
bot_sessions (id, account_id, user_id, server_host, server_port,
              status, username, last_seen, error_message, created_at, updated_at)
```

---

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/auth/microsoft/start` | Start dashboard login |
| GET | `/auth/minecraft/start` | Start MC account linking |
| GET | `/auth/microsoft/callback` | OAuth callback |
| GET | `/api/me` | Current user |
| POST | `/api/logout` | Clear session |
| GET | `/api/accounts` | List MC accounts |
| DELETE | `/api/accounts/:id` | Unlink account |
| GET | `/api/bots` | List bots |
| POST | `/api/bots` | Create bot |
| POST | `/api/bots/:id/start` | Start bot |
| POST | `/api/bots/:id/stop` | Stop bot |
| DELETE | `/api/bots/:id` | Delete bot |

---

## Security Notes

- All auth tokens stored in SQLite with HTTP-only cookies
- Internal API (`/api/internal/`) is blocked by nginx from public access
- JWT expires in 7 days; Minecraft tokens refresh on re-link
- Run `openssl rand -hex 64` to generate secure secrets
- Consider encrypting `access_token` column at rest with a KMS for production

---

## Troubleshooting

**Bot stays "connecting" forever**
- Check bot-server logs: `pm2 logs mcafk-bot-server`
- Verify INTERNAL_SECRET matches in both `.env` files
- Ensure backend is reachable at `http://localhost:3001`

**OAuth fails with "auth_failed"**
- Check Azure redirect URI exactly matches `BASE_URL/auth/microsoft/callback`
- Verify client secret hasn't expired in Azure portal
- Check backend logs: `pm2 logs mcafk-backend`

**Minecraft account linking fails**
- The Microsoft account must own Minecraft Java Edition
- Game Pass subscribers should work; ensure XboxLive.signin permission is granted

**nginx 502 Bad Gateway**
- Backend not running: `pm2 status`, `pm2 restart mcafk-backend`
- Wrong port in nginx config — should be 3001

**Permission errors on SQLite**
- `chown -R $USER:$USER /var/www/mcafk/backend/data`
