# IEEE IES-IPS PH · Finance App

A web app for the Finance committee of the IEEE IES-IPS Philippine Joint Chapter. You fill in forms, send them for signatures, track where each one is, and print PDFs that follow the chapter's templates. Events, Logistics, HR and Partnership send their inputs through it too.

- [User manual](#user-manual) for Finance members and heads
- [End-to-end tests](#end-to-end-tests) you can watch step by step
- [Developer notes](#whats-inside): running, deploying and editing the app

## User manual

### 1. Sign in

The Head of Finance makes your account and sends you a temporary password. Sign in with your email and that password, then choose your own. If you forget it, ask the Head of Finance to reset it.

<img src="docs/manual/01-sign-in.png" alt="Sign-in screen" width="640">

### 2. Start on the Summary

This is the first page you see. It has the current balance, the links you'll need, and how many forms each person has at each stage. Click any number to see those forms. If something is waiting for your signature, it's listed here too.

<img src="docs/manual/02-summary.png" alt="Summary page" width="720">

### 3. Fill in a form

Go to **Forms**, pick the form, and press **New**. Fill in the details at the top: the event, who filled it up, and who's in charge. There's no save button. Everything saves as you type.

<img src="docs/manual/03-form-top.png" alt="Top of a form" width="720">

Add one row per item. Amounts and totals work themselves out. If you delete a row by mistake, press **Undo** in the corner.

<img src="docs/manual/04-entries.png" alt="Entry table with totals" width="640">

### 4. Send it for checking

When it's ready, press **Submit for co-head check**. The form locks while it's being signed: first a Co-Head checks it, then the Head of Finance signs, then the President.

<img src="docs/manual/05-submit.png" alt="Submit dialog" width="420">

Add your signature once so it shows on the PDF. Click your name at the bottom left, then upload an SVG or PNG of it (SVG looks sharpest), or draw it with your mouse or finger. White backgrounds are removed for you.

<img src="docs/manual/12-signature.png" alt="Uploading a signature" width="560">

### 5. Check or sign a form (Co-Heads and Heads)

Open it from your Summary page. If it looks right, press **Sign off**. If something's wrong, press **Send back for revision** and say what to fix. The preparer sees your note at the top of the form, fixes it, and sends it again.

<img src="docs/manual/06-sign-off.png" alt="Sign off or send back" width="640">

### 6. Keep track

**Trackers** has one list for each form. It shows who has each form, who signs next, and when it was submitted and approved. Filter by status or event, or search.

<img src="docs/manual/07-tracker.png" alt="A tracker" width="720">

### 7. Print it and file it

Once the President signs, press **Generate PDF**. Put the PDF, receipts and email thread in the event's Drive folder (FINAL FILES / year / event). Then paste that folder's link into **Drive folder** on the form. The checklist at the bottom of each form says what goes in.

<img src="docs/manual/08-approved.png" alt="Approved form with Generate PDF" width="640">

### 8. Inputs from other committees

Events, Logistics, HR and Partnership send you quotations, participant lists and requests here. Open **Committee inputs**. From each one, you can mark it received, ask for changes, or start a form with their items already filled in.

<img src="docs/manual/09-inputs.png" alt="Committee inputs" width="720">

### For the Head of Finance

**Add people** in **Accounts**. Their committee and role decide what they can fill in and sign. You'll get a temporary password to send them privately.

<img src="docs/manual/10-accounts.png" alt="Adding a person" width="720">

**Signed outside the app?** Open the form, press **Set status by hand**, and write why. It's saved in the form's history.

<img src="docs/manual/11-status-by-hand.png" alt="Set status by hand" width="420">

**Books** holds the monthly and event ledgers. The newest month sets the balance on the Summary page. **Settings** is where you add the Drive and handbook links and the chart of accounts.

## End-to-end tests

The tests follow the requests PDF. Each file covers one part of it, and every action is a named step, so you can watch the app being used the way your committees will use it.

| File | What it checks (from the PDF) |
| --- | --- |
| `01-access` | Only the right committee works with its tracker; new people replace their temporary password; President only exists under Executive |
| `02-forms` | Feature 1: details on top, multi-entry rows, edit and delete, history of who edited; the 10 expense types |
| `03-approvals` | Signatures; Co-Head → Head of Finance → President, including a send-back; no checking your own form |
| `04-trackers` | Feature 2: who's in charge, status filter, submission and approval dates, Drive folder link |
| `05-pdf` | Feature 3: PDFs for an approved multi-entry form and a single-entry Bank Transfer; DRAFT before approval |
| `06-committee-inputs` | Events and Logistics send inputs; Finance starts a LoVE and an EPF from them |
| `07-summary-books` | Feature 4: balance from the September 2026 ledger (₱22,861), counts per member and status, links, org chart; Books separate from Forms |
| `08-deposit-report` | Rates and totals; signed by the Head of Events |
| `09-hr-lov-aoa` | HR's List of Volunteers; Finance imports it into the AoA |
| `10-reimbursement-fundraising` | Reimbursement linked to its LoVE; fundraising profit worked out |

**First time:** `npm install`, then `npx playwright install chromium`.

| Command | What you get |
| --- | --- |
| `npm run test:e2e:watch` | Opens Chrome and plays every test slowly so you can follow along. Use `SLOWMO=300 npm run test:e2e:watch` to go faster. |
| `npm run test:e2e:ui` | Playwright's UI: pick a test, run it, then click through each named step and see the page as it was. |
| `npm run test:e2e:debug` | Pauses before the first action. Press **Step over** to move one click at a time. |
| `npm run test:e2e` | Runs everything without a window (about a minute). |
| `npm run test:e2e:report` | Opens the last run's report, with traces for anything that failed. |

To run one file, add it after `--`, e.g. `npm run test:e2e:watch -- e2e/03-approvals.spec.ts`.

The tests start their own server on port 8788 with a brand-new database in `.wrangler/e2e`, so your own data is never touched. Everyone in the test cast signs in with `e2e-password-1`:

| Person | Committee and role |
| --- | --- |
| Carla Mendoza | Head of Finance (admin) |
| Marco Santos | Finance Co-Head |
| Lia Navarro, Tomas Villa | Finance Members |
| Paolo Reyes | President (Executive) |
| Bea Lim | Head of Events |
| Nico Tan | Logistics Member |
| Ivy Ramos | HR Member |

The pictures in the manual come from `npm run docs:screenshots`. Run it again after changing the UI to refresh them.

## What's inside

| Area | What it does |
| --- | --- |
| **Summary** | Current balance (closing net worth of the latest Monthly ledger), links, org chart, and counts per form and assigned member for each status. Also shows the forms waiting on your sign-off. |
| **Books** | The bookkeeping side: monthly and per-event journals and fundraising results, kept separate from pre- and post-acts. |
| **Forms** | 11 forms. Bookkeeping: Monthly / Event Financial Transaction, Fund Raising. Pre-acts: Equipment Procurement, Bank Transfer, LoVE. Post-acts: LOE, Deposit Report, Reimbursement, AoA. HR: LOV. Each form has a details section on top (event, filled up by, assigned member, submission and approval dates, Drive folder), entry tables you can add to, edit and delete from, computed totals, a packet checklist, and process steps. |
| **Approval pipeline** | Preparer → Co-Head check → Head (of Finance / Events / HR) → President. Approvers sign off, which stamps their name, date and drawn signature, or send the form back with a comment. Heads, the President and admins can also set a status by hand, with a logged reason. |
| **Trackers** | One tracker per form, showing who signs at each step, status filters, event filter, search, dates, totals and Drive links. |
| **History** | Every save, submission, sign-off and status change is logged with who did it. Earlier versions can be restored. Autosave merges your edits within 10 minutes into one entry. |
| **Committee inputs** | Events, Logistics, HR and Partnership send participant lists, quotations, equipment requests, receipts and GCash details. Finance marks each as received, asks for changes, or starts a LoVE, EPF or LOE pre-filled with the submitted items. |
| **Accounts / Settings** | Admins add people, set committee and role, and issue temporary passwords. Settings holds the summary links and the chart of accounts. |

### Who can do what

| | Finance | Events | Logistics | HR | Partnership | President |
| --- | --- | --- | --- | --- | --- | --- |
| Fill and edit Finance forms | ✓ | – | – | – | – | view |
| Fill and edit the LOV | view | – | – | ✓ | – | view |
| See the DRF tracker | ✓ | ✓ (Head signs) | – | – | – | ✓ |
| Sign off | Co-Heads check, Head of Finance signs | Head of Events (DRF) | – | Co-Head and Head of HR (LOV) | – | last step on every form |
| Send inputs to Finance | – | ✓ | ✓ | ✓ | ✓ | – |

Roles follow the committee: Finance, Events, Logistics, HR and Partnership have Members, Co-Heads and a Head. The President is an Executive account (Executive can also have Members). Rules are in `shared/org.ts` and `shared/permissions.ts`. The API enforces them, and the UI only mirrors them. A Head can also do the Co-Head check. Nobody can do the Co-Head check on a form they submitted themselves.

## Run it locally

Requires Node 20+.

```bash
npm install
npm run db:migrate:local      # creates the local D1 database in .wrangler/
npm run build                 # builds the app into dist/
npm run dev:api               # Worker + D1 on http://127.0.0.1:8787
```

Open http://127.0.0.1:8787. The first visit shows **Set up the Finance app**, where you create the admin account (usually the Head of Finance).

To get hot reload while working on the UI, keep `npm run dev:api` running, then run `npm run dev` in a second terminal. Vite serves http://localhost:5173 and forwards `/api` to the Worker.

Other scripts: `npm run lint`, `npm run preview` (build, then serve on :8787).

## Deploy to Cloudflare

```bash
npx wrangler login
npx wrangler d1 create iesips-finance
#  → copy the printed database_id into wrangler.jsonc (d1_databases[0].database_id)
npm run db:migrate:remote
npm run deploy                # builds and deploys the Worker with the app
```

Wrangler prints the `*.workers.dev` URL. To use your own domain, add it under Workers & Pages → your Worker → Settings → Domains & Routes. Then open the site and create the admin account.

- **Backups:** `npx wrangler d1 export iesips-finance --remote --output=backup.sql`
- **Schema changes:** add a new file in `migrations/` (e.g. `0002_….sql`), then run `npm run db:migrate:remote`.
- **Security:** passwords are hashed with PBKDF2-SHA256 (100,000 iterations). Sessions are random tokens stored hashed in D1, sent as HttpOnly, SameSite=Lax cookies (Secure over https). After 5 wrong passwords, the account is locked for 15 minutes. State-changing requests must come from the app itself (CSRF guard).

## Editing content (no component changes needed)

| To change… | Edit |
| --- | --- |
| A form's fields, columns, dropdown options, expense types, approval chain, packet checklist or steps | `shared/forms.ts` |
| What committees can send to Finance | `shared/submissions.ts` |
| Default links and the starter chart of accounts | `shared/defaults.ts`. On a running site, change them in **Settings** instead. |
| Who can see, edit or sign | `shared/permissions.ts` |
| PDF layout | `src/pdf/generate.ts` |
| Colors and fonts (brand tokens) | `src/index.css` (`@theme`) |

All money totals, amounts, net worth and profit are computed in code from the base values (`shared/compute.ts`, `shared/forms.ts`). None are typed in.

### Replacing links and assets

- **Links** (Finance shared drive, Financial handbook, General handbook): add the URLs in **Settings**. Until then they show as "Not added yet". No code change is needed.
- **Logo:** replace `public/brand/logo.png` (keep a wide ~1.5:1 transparent PNG) and `public/favicon.png` (64×64). No code change is needed.
- See `ASSET_CHECKLIST.md` for the full list.

## Project layout

```
migrations/0001_init.sql   D1 schema
shared/                    form schemas, permissions, calculations, API types (used by both sides)
worker/                    Cloudflare Worker: auth, forms, approvals, history, submissions, summary
src/                       React app (pages/, components/, lib/, pdf/)
public/brand/              logo extracted from the brand book
e2e/                       end-to-end tests (Playwright) and the manual screenshot script
docs/manual/               pictures used in the user manual
```

## Git housekeeping

The original repository had `node_modules/` committed. This version adds a `.gitignore`. To remove the folder from the repository's history going forward:

```bash
git rm -r --cached node_modules
git add -A && git commit -m "Finance app: forms, approvals, trackers, PDFs on Cloudflare"
```

Other docs: `CONTENT_FLAGS.md` (questions about the source material), `REQUIREMENTS_REVIEW.md` (what each request maps to), `ASSET_CHECKLIST.md`.
