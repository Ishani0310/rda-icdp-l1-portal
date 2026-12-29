# RDA ICDP — L1 Responsiveness Check & Contractor Evaluation Portal

Web application built to streamline **Responsiveness Check (L1)** tender evaluations for civil infrastructure contracts. Replaces manual multi-sheet Excel checks with contract-isolated evaluation forms, automated financial and arithmetic verification, side-by-side bidder comparison, expiry alerts, and offline document OCR cross-checking.

## Key Capabilities

- **Multi-Contract L1 Evaluation:** Separate L1 requirement benchmarks, Engineer's Estimate, and bidder records per Contract Number across 7 evaluation sections (L1 Rows 4–85: Bidder Information, Bid Security & Bid Form, Experience & Key Activities, Financial Capabilities, Documents & ITB 34.2 Compliance, Bid Price & Financial Evaluation, and Evaluator Notes).
- **Automated Calculations & Ranking:** Real-time calculation of computational error checks, discounted bid prices, Sub-total 1, `%` variance against the Engineer's Estimate, pass/fail status flags, and responsive bidder ranking.
- **Side-by-Side Bidder Comparison:** Matrix view comparing multiple bidders under the same contract across key financial figures, pass/fail counts, and ranks, with print/PDF export.
- **Document Attachments & Offline OCR Comparison:** Attach Bid Security, CIDA Certificate, BOQ, and Audited Financial Report PDFs/images per contractor and compare extracted text/OCR fields against entered L1 form values using `pdf-parse` and `tesseract.js`.
- **Validity & Expiry Alerts:** Dashboard alerts for missing, under-requirement, expired, or soon-to-expire Bid Security and Bid Validity dates.
- **Team Workflow & Audit Trail:** Role-based accounts with Admin approval, recovery-key password resets, full change history logging (`old -> new`), internal team messaging (text, voice notes, file attachments, WebRTC audio calls), and Web Push notifications.
- **Responsive PWA Support:** Works across desktop and mobile browsers with installable web app manifest support.

## Tech Stack

- **Backend:** Node.js (`>=20`), Express
- **Database:** MongoDB (`mongoose`) with automatic local JSON fallback (`data/`) for offline/local development
- **Frontend:** Vanilla HTML, CSS, JavaScript (PWA)
- **Document / OCR & Notifications:** `pdf-parse`, `tesseract.js`, `web-push`

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Optionally configure environment variables in `.env` (see `.env.example` for `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, etc.). Without a MongoDB URI, data is persisted locally under `data/`.

3. Run syntax checks and tests:

   ```bash
   npm run check
   npm test
   ```

4. Start the server:

   ```bash
   npm start
   ```

   Open `http://localhost:3000`.

## Deployment

Configured for **Railway** (`railway.json`) with a linked MongoDB database service (`MONGO_URL` / `MONGODB_URI`) and GitHub Actions CI (`.github/workflows/ci.yml`) running `npm run check` and `npm test` on pushes and pull requests to `main`.
