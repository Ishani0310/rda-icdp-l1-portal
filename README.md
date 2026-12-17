# L1 Responsiveness Check — Contractor Evaluation Portal

A clean, form-based web application for **Responsiveness Check (L1)** contractor data entry, evaluation, and reporting across phones, tablets, laptops, and desktop PCs.

- Supports **multiple Contract Numbers** (each with its own project info, L1 requirement benchmarks, and Engineer's Estimate).
- Supports **Contractor Numbers (`1, 2, 3...`)** separately inside each Contract Number.
- Uses **MongoDB** when `MONGODB_URI` or `MONGO_URL` is configured, and falls back to local JSON storage (`data/`) for local testing.

---

## Run & Test Locally

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Run syntax checks and automated tests:
   ```powershell
   npm run check
   npm test
   ```
3. Start the web app:
   ```powershell
   npm start
   ```
4. Open: **http://localhost:3000**

---

## Push to GitHub (Project Name: `rda-icdp-l1-portal`)

1. Sign in at [github.com](https://github.com) and click **New repository**.
2. Repository name: **`rda-icdp-l1-portal`** (Private recommended).
3. Leave **"Add a README file"** and **".gitignore"** unchecked.
4. Click **Create repository**, then run in this folder (`<YOUR_USERNAME>` = your GitHub username):
   ```powershell
   git remote add origin https://github.com/<YOUR_USERNAME>/rda-icdp-l1-portal.git
   git push -u origin main
   ```

---

## Issues, CI, and CD

- **GitHub Issues:** Open your repo's **Issues** tab → **New issue** (Issue templates are included in `.github/ISSUE_TEMPLATE/`).
- **CI (Continuous Integration):** `.github/workflows/ci.yml` automatically runs `npm ci`, `npm run check`, and `npm test` on every push and Pull Request to `main`.
- **CD (Continuous Deployment on Railway + MongoDB):**
  1. In [railway.app](https://railway.app), click **New Project → Deploy from GitHub repo** and select **`rda-icdp-l1-portal`**.
  2. Click **+ Create → Database → Add MongoDB** inside the same Railway project.
  3. In your Web App service → **Variables** tab, add:
     - `MONGODB_URI` = `${{MongoDB.MONGO_URL}}`
     - `APP_PASSWORD` = *(your staff password, recommended for live deployment)*
  4. In your Web App service → **Settings → Deploy**, enable **Wait for CI** so Railway automatically deploys every update after GitHub Actions CI passes.
  5. Under **Settings → Networking**, click **Generate Domain** to get your live team link.
