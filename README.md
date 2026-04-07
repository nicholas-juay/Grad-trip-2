# ✈️ Grad Trip — Day Availability Picker

A When2Meet-style app for finding the best dates for your grad trip (Apr 30 – Aug 1, 2026).

## Features
- Enter your name and drag-select the dates you're free
- Heatmap shows group availability at a glance
- Hover any date to see who's free that day
- "Most popular dates" summary card
- Auto-saves to Vercel KV (shared across everyone)

---

## Deploy to Vercel (5 mins)

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "grad trip"
gh repo create grad-trip --public --push
# or push to your own repo manually
```

### Step 2 — Import to Vercel
1. Go to https://vercel.com/new
2. Import your GitHub repo
3. Click **Deploy** (leave all settings as default)

### Step 3 — Add Vercel KV (Redis) storage
1. In your Vercel project dashboard → **Storage** tab
2. Click **Create Database** → choose **KV**
3. Name it anything (e.g. `grad-trip-kv`), click **Create & Continue**
4. Click **Connect** to link it to your project

This automatically adds the required environment variables:
- `KV_URL`
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`
- `KV_REST_API_READ_ONLY_TOKEN`

### Step 4 — Redeploy
After connecting KV, go to **Deployments** → click the `...` on the latest → **Redeploy**.

Your link is now live and shareable! 🎉

---

## Local development

```bash
npm install
vercel env pull .env.local   # pulls KV credentials from Vercel
npm run dev
```

Then open http://localhost:3000
