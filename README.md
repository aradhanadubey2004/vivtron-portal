# Vivtron EVCS Portal (`vivtronportal.com`)

Dedicated Portal & Backend repository for **Vivtron EVCS** (`vivtronportal.com`):
- **Frontend (`client/`):** Direct Login/Register portal (`/`), Admin Dashboard, Associate Dashboard, MLM Team Tree, Profile, KYC, Bank Approvals, Withdrawals, Income & Stations.
- **Backend & Data (`server/`):** Express API + persistent SQLite storage (`hbuilds/persistent_data/vivtron.db` on Hostinger or `server/src/db/vivtron.db` locally, with automated daily rolling backups) + optional MongoDB Atlas sync.

## Local Development
```bash
npm run install:all
npm run dev
```

## Hostinger Deployment (`vivtronportal.com`)
1. Connect this repository to your **`vivtronportal.com`** Node.js application in Hostinger hPanel.
2. Add environment variables from `.env.example` (`JWT_SECRET`, `PORTAL_URL=https://vivtronportal.com`, `CLIENT_URL=https://vivtronportal.com,https://vivtronevcs.com`, `EMAIL_*`).
3. If migrating existing live data from `vivtronevcs.com`, copy `vivtron.db`, `vivtron.db-wal`, and `vivtron.db-shm` from `vivtronevcs.com/hbuilds/persistent_data/` into `vivtronportal.com/hbuilds/persistent_data/` before first traffic.
4. Build & start commands:
   - Build: `npm run deploy`
   - Start: `npm start`
