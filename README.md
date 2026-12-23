# Onalar Do‘koni — Telegram Mini App (Super App)

O‘zbekiston ayollari va onalari uchun kundalik raqamli ekotizim: **Online Shop + Ona va bola markazi (Content Commerce) + AI Ona Yordamchisi + Avtomatik AI Yangiliklar + Oilaviy Budjet + Admin Panel & Backup tizimi**.

## Arxitektura
- **Frontend:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Telegram WebApp SDK (`telegram-web-app.js?65`)
- **Backend:** FastAPI + SQLAlchemy + PostgreSQL (lokal dev rejimida avtomatik SQLite)
- **Xavfsizlik:** Server tomonda `Telegram.WebApp.initData` HMAC-SHA-256 + `auth_date` tekshiruvi, backend-only narx/chegirma hisoblash, buyurtmalarda `Idempotency-Key` himoyasi, AI yordamchida qat'iy tibbiy xavfsizlik filtri.
- **Backup tizimi:** `scripts/backup.sh`, `scripts/restore.sh`, `scripts/backup.ps1`, `scripts/restore.ps1`, Docker ichida kunlik avtomatik backup scheduler hamda Admin Panel ichidan 1 bosishda zaxira olish.

## Tezkor ishga tushirish (Lokal)

### 1. Backend (FastAPI)
```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API hujjatlari: `http://localhost:8000/docs`

### 2. Frontend (Next.js)
```powershell
cd frontend
npm install
npm run dev
```
Mini App interfeysi: `http://localhost:3000`

### 3. Docker Compose (PostgreSQL + Redis + Backend + Frontend + Kunlik Backup)
```powershell
docker compose up --build -d
```

## Backup va Restore
- **Windows:**
  - Zaxira olish: `.\scripts\backup.ps1`
  - Tiklash: `.\scripts\restore.ps1 -BackupFile .\backups\onalar_dokoni_sqlite_YYYYMMDD_HHMMSS.db`
- **Linux / Docker:**
  - Zaxira olish: `./scripts/backup.sh`
  - Tiklash: `./scripts/restore.sh /backups/onalar_dokoni_YYYYMMDD_HHMMSS.sql.gz`
- **Admin Panel:** Profil → **Admin Panel & Backup** → **Backup** bo‘limidan 1 tugma bilan zaxira yaratish va tarixni ko‘rish.

## Telegram BotFather sozlash
1. `@BotFather` da `/newbot` orqali bot yarating va tokenni `.env` dagi `TELEGRAM_BOT_TOKEN` ga yozing.
2. `/mybots` → Bot → **Bot Settings** → **Configure Mini App** → **Enable Mini App** → HTTPS domen manzilingizni kiriting (masalan Vercel deploy URL).
3. Test serverida yoki ishlab chiqarishda `ALLOW_DEV_AUTH=false` qilib qo‘ying.
