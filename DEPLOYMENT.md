# Rangers School – Production Deployment Guide

**Developed By:** RAPIDTECHPRO  
**Client:** Rangers School  

---

## 1. Prerequisites
- **Node.js** 20+ LTS (verified on Node.js v22)
- **MySQL** 8.0+ / 9.1+ with UTF8MB4 database (`rangers_school`)
- **Process Manager:** PM2 or systemd / Docker
- **Reverse Proxy:** Nginx / IIS / Cloudflare with HTTPS TLS

## 2. Environment Configuration
Copy `.env.example` to `.env` and populate all production secrets:
- `DATABASE_URL`: Production MySQL connection string
- `JWT_SECRET`: Strong 64-byte random hex key (`node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`)
- `PAYMENT_MODE`: Set to `production` once client gateway credentials (`JAZZCASH_*`, `EASYPAISA_*`, `PAYMENT_WEBHOOK_SECRET`) are supplied
- `FCM_SERVER_KEY`: Firebase Cloud Messaging server key for Android push notifications
- Never commit `.env` to Git.

## 3. Database Migration & Initial Seed
```bash
npm ci --legacy-peer-deps
npx prisma generate
npx prisma migrate deploy
# Run initial seed ONCE (requires SEED_ADMIN_PASSWORD, SEED_TEACHER_PASSWORD, SEED_PARENT_PASSWORD in env)
npm run db:seed
```
Immediately remove `SEED_*_PASSWORD` variables from `.env` and rotate passwords after first login.

## 4. Production Build & Start
```bash
npm run build
npm run start
```
Or with PM2:
```bash
pm2 start npm --name "rangers-school" -- start
pm2 save
```

## 5. Parent Android Application (`mobile/`)
1. Place Firebase `google-services.json` into `mobile/google-services.json`.
2. Update `mobile/app.json` → `expo.extra.apiBaseUrl` to your HTTPS production domain (e.g. `https://portal.rangersschool.edu.pk`).
3. Install dependencies and build Android APK / AAB with EAS:
```bash
cd mobile
npm install
npx eas build --platform android
```

## 6. Database Backup & Recovery
Schedule automated daily MySQL dumps:
```bash
mysqldump -u USER -p --single-transaction --routines --triggers rangers_school > backups/rangers_school_$(date +%F).sql
```
Restore:
```bash
mysql -u USER -p rangers_school < backups/rangers_school_YYYY-MM-DD.sql
```
