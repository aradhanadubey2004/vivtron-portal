# Vivtron EVCS - Hostinger Deployment & Configuration Guide

Guide for deploying, updating, and configuring the Vivtron EV and EVCS platform on Hostinger Cloud / VPS / Web Hosting with Node.js support.

---

## 1. Nodemailer Email Configuration (Member Login & Registration Alerts)

The system automatically sends an email to members upon **successful login** and **registration**, containing:
- **Member / Sponsor ID** (e.g. `VT000001`, `VT100002`)
- **Registered Email**
- **Password**
- **Login Timestamp & Security Verification Alert**

### How to Configure Gmail SMTP:
1. Log in to the Gmail account: **`navodayahrs@gmail.com`**.
2. Go to Google Account Security: [https://myaccount.google.com/security](https://myaccount.google.com/security).
3. Ensure **2-Step Verification (2FA)** is turned **ON**.
4. Open the App Passwords page: [https://myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
5. Enter App name: **`Vivtron EVCS`** and click **Create**.
6. Google will display a **16-character App Password** (e.g., `abcd efgh ijkl mnop`). Copy it.

### Add Environment Variables in Hostinger:
In Hostinger hPanel -> **Websites** -> **vivtronevcs.com** -> **Environment variables**:

| Variable Name | Recommended Value | Description |
|---|---|---|
| `EMAIL_SERVICE` | `gmail` | Email provider service |
| `EMAIL_HOST` | `smtp.gmail.com` | SMTP Server |
| `EMAIL_PORT` | `587` | TLS Port (or 465 for SSL) |
| `EMAIL_SECURE` | `false` | False for 587, true for 465 |
| `EMAIL_USER` | `navodayahrs@gmail.com` | Your sender email |
| `EMAIL_PASS` | `your16characterapppassword` | 16-digit Google App Password |
| `EMAIL_FROM` | `"Vivtron EVCS" <navodayahrs@gmail.com>` | Sender display name |
| `JWT_SECRET` | `vivtron_super_secure_jwt_secret_key_2026_ev_evcs_platform` | JWT authentication key |
| `NODE_ENV` | `production` | Environment mode |
| `DB_PATH` | `/home/u961810858/domains/vivtronevcs.com/hbuilds/persistent_data/vivtron.db` | (Optional) Explicit persistent SQLite database path |

*(Note: If using Hostinger Webmail instead of Gmail, set `EMAIL_HOST=smtp.hostinger.com`, `EMAIL_PORT=465`, `EMAIL_SECURE=true`, and `EMAIL_PASS` as your webmail mailbox password).*

---

## 2. Production Database & Persistent Storage (Zero Data-Loss Architecture)

The system automatically stores the SQLite database in persistent storage outside temporary build directories:

* **Persistent DB Directory:** `vivtronevcs.com/hbuilds/persistent_data/`
* **Active Database File:** `vivtron.db` (with `vivtron.db-wal` and `vivtron.db-shm`)
* **Automated Daily Backups:** `vivtronevcs.com/hbuilds/persistent_data/backups/`

### ⚠️ Critical Production Rules:
1. **Never upload an empty or local `vivtron.db` over production:** Doing so would overwrite live users, KYC, and commissions.
2. **Deployments are Safe:** Redeploying or pushing new commits from GitHub updates application code **only**. The persistent database in `hbuilds/persistent_data/` is never modified or erased by redeployments.
3. **Manual Backup Before Upgrades:**
   - In Hostinger File Manager, go to `vivtronevcs.com/hbuilds/persistent_data/`.
   - Download a copy of `vivtron.db` and `vivtron.db-wal` to your local computer.
4. **Seed scripts (`npm run seed`) are blocked in production:** Prevents accidental wiping of live tables.

---

## 3. How to Restart / Redeploy Node.js on Hostinger

1. Open Hostinger hPanel -> **Websites** -> **vivtronevcs.com** -> **Dashboard**.
2. Next to the **Auto-deployment** badge, click the **`Redeploy`** button.
3. Hostinger will pull the latest commit and restart your Node.js application.
4. You can monitor live logs under **Runtime logs** in the left sidebar.

---

## 4. Master Admin Credentials

- **Member / Sponsor Code:** `VT000001`
- **Name:** `Navodaya Growth Private limited`
- **Email:** `navodayahrs@gmail.com`
- **Phone:** `9511450719`
- **Password:** `Khushi@rimjhim9935#`
- **Login URL:** `https://login.vivtronevcs.com` (or your domain `/login`)
