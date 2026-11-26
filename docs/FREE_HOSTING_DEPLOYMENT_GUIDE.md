# Free Hosting Deployment Guide: Render (Backend) + Vercel (Frontend)

This guide provides step-by-step instructions to deploy **ForensiX AI** completely free using:
- **Backend (FastAPI + Volatility + ML Engines):** Hosted on **Render** (Free Web Service)
- **Frontend (React + Vite + Tailwind):** Hosted on **Vercel** (Free Web App)
- **Database (Auth, Users, Audit Logs):** Hosted on **MongoDB Atlas** (Free M0 Cluster)

---

## Architecture Flow

```
┌─────────────────────────────────┐        API Calls (Bearer JWT)       ┌─────────────────────────────────┐
│         Vercel Frontend         │ ──────────────────────────────────> │         Render Backend          │
│  https://<app-name>.vercel.app  │ <────────────────────────────────── │ https://<app-name>.onrender.com │
└─────────────────────────────────┘        CORS Authorized              └─────────────────────────────────┘
                                                                                         │
                                                                                         │ MONGODB_URL
                                                                                         ▼
                                                                        ┌─────────────────────────────────┐
                                                                        │       MongoDB Atlas M0          │
                                                                        │  cluster0.e35hesh.mongodb.net   │
                                                                        └─────────────────────────────────┘
```

---

## Step 1: Deploy Backend on Render (Free Tier)

### Method A: Automatic Deployment using Render Blueprint (Easiest)
1. Log in to [Render.com](https://render.com/) (Sign in with your GitHub account).
2. Click **New +** at the top right and select **Blueprint**.
3. Connect your repository: `abhiramallada09/ForensiXAI`.
4. Render will automatically detect [`render.yaml`](../render.yaml).
5. In the environment variables configuration, fill in:
   - `MONGODB_URL`: Your MongoDB Atlas connection URI (`mongodb+srv://alladaabhiram_db_user:...@cluster0.e35hesh.mongodb.net/forensix_ai?retryWrites=true&w=majority`)
6. Click **Apply**. Render will build and deploy your backend service.

---

### Method B: Manual Web Service Setup (Alternative)
If you prefer configuring the Web Service manually:
1. On [Render Dashboard](https://dashboard.render.com/), click **New +** > **Web Service**.
2. Choose **Build and deploy from a Git repository**, click **Next**, and select `abhiramallada09/ForensiXAI`.
3. Configure the following fields:
   - **Name:** `forensix-ai-backend` (or any name you like)
   - **Region:** `Oregon (US West)` or closest to your location
   - **Branch:** `main`
   - **Root Directory:** Leave empty (default)
   - **Runtime:** `Python 3`
   - **Build Command:**
     ```bash
     pip install --upgrade pip && pip install -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
     ```
     *(Or simply `./build.sh`)*
   - **Start Command:**
     ```bash
     uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT
     ```
   - **Instance Type:** Select **Free** (0.5 CPU, 512 MB RAM)

4. Scroll down to **Environment Variables** and add:
   | Key | Value | Description |
   | :--- | :--- | :--- |
   | `PYTHON_VERSION` | `3.11.9` | Ensures compatible Python runtime |
   | `APP_ENV` | `production` | Enables production security checks |
   | `DATABASE_URL` | `sqlite:///./data/forensix.db` | Local forensic docket |
   | `MONGODB_URL` | `mongodb+srv://alladaabhiram_db_user:...@cluster0.e35hesh.mongodb.net/forensix_ai?retryWrites=true&w=majority` | Cloud credentials & audit trail |
   | `SECRET_KEY` | `your-random-32-character-secret-key-goes-here-xyz123` | Cryptographic JWT signing key (min 32 chars) |
   | `CORS_ORIGINS` | `https://*.vercel.app,http://localhost:5173,http://localhost:3000` | Allowed origins |

5. Click **Create Web Service**.
6. Wait 3–4 minutes for the build to finish. Once live, Render will give you a public URL, for example:
   `https://forensix-ai-backend.onrender.com`
7. **Verify Backend Health:**
   Open in your browser:
   `https://forensix-ai-backend.onrender.com/api/v1/health`
   You should see:
   ```json
   {"status":"healthy","app":"ForensiX AI","version":"0.1.0"}
   ```

---

## Step 2: Deploy Frontend on Vercel (Free Tier)

1. Log in to [Vercel.com](https://vercel.com/) (Sign in with your GitHub account).
2. Click **Add New...** > **Project**.
3. Import your GitHub repository: `abhiramallada09/ForensiXAI`.
4. In the **Configure Project** screen:
   - **Framework Preset:** `Vite` (automatically detected)
   - **Root Directory:** Click **Edit**, select `frontend`, and click **Continue**.
   - **Build Command:** `npm run build` (default)
   - **Output Directory:** `dist` (default)
5. Expand **Environment Variables** and add:
   | Key | Value | Description |
   | :--- | :--- | :--- |
   | `VITE_API_URL` | `https://forensix-ai-backend.onrender.com` | Your Render Backend URL from Step 1 |
   *(Important: Do NOT add a trailing slash `/` at the end of the URL)*

6. Click **Deploy**.
7. Vercel will install dependencies, build the TypeScript bundle, and deploy in ~45 seconds.
8. You will receive your live Vercel URL, for example:
   `https://forensix-ai.vercel.app`

---

## Step 3: Verify the Live Application

1. Open your Vercel URL: `https://forensix-ai.vercel.app`.
2. Navigate to `/login`.
3. Sign in using the default investigator credentials:
   - **Username:** `abhiram` (or `investigator@forensix.ai`)
   - **Password:** `Password123!`
4. Verify core features:
   - **Cases:** Create a case (e.g. `CAS-2026-CLOUD`).
   - **Evidence:** Upload and verify forensic artifacts.
   - **Suspicious Review Queue:** Review and triage anomalies.
   - **Timeline Reconstruction:** Chronologically order artifacts.
   - **Chain of Custody:** Audit immutable HMAC-SHA256 seals.
   - **Reports:** Generate evidentiary PDF reports.

---

## Important Free Tier Notes & Best Practices

1. **Render Free Tier Spin-Down (Cold Starts):**
   - Free services on Render automatically spin down (sleep) after 15 minutes of inactivity to save resources.
   - When a user visits your app after it has been asleep, the first request may take ~30–50 seconds while Render spins the container back up. Subsequent requests are instant.
   - *Tip:* You can use a free ping monitor (such as UptimeRobot or Cron-Job.org) to ping `https://<your-backend>.onrender.com/api/v1/health` every 14 minutes if you want zero cold starts.

2. **Database Persistence on Free Tier:**
   - Render's free tier has an ephemeral disk (local files reset when the instance restarts).
   - Because our application synchronizes investigator credentials and audit logs directly to **MongoDB Atlas**, your registered user accounts and security audit logs are **100% permanent and safe** in your cloud cluster across all Render restarts.

3. **Single Page Application Routing:**
   - The included [`vercel.json`](../frontend/vercel.json) rewrites all frontend routes (`/cases`, `/timeline`, `/evidence`, etc.) to `/index.html`. Refreshing any subpage on Vercel will always work seamlessly without returning 404 errors.
