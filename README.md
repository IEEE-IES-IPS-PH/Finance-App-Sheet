# IEEE IES-IPS PH · Finance App

A web app for the Finance committee. You fill in forms, send them for signatures, track where each one is, and print PDFs that follow the chapter's templates. Events, Logistics, HR and Partnership send their inputs through it too.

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

## Run it locally

You need Node 20 or newer.

```bash
npm install
npm run db:migrate:local   # creates a local database in .wrangler/
npm run build
npm run dev:api            # http://127.0.0.1:8787
```

The first visit asks you to create the admin account. For hot reload while editing the UI, also run `npm run dev` and use http://localhost:5173.

## Deploy to Cloudflare

```bash
npx wrangler login
npx wrangler d1 create iesips-finance   # paste the printed database_id into wrangler.jsonc
npm run db:migrate:remote
npm run deploy
```

Open the printed address and create the admin account straight away. Until someone does, anyone who opens the site can.

- **Updates:** run `npm run deploy` again. Your data stays.
- **Database changes:** add a file to `migrations/`, then run `npm run db:migrate:remote`.
- **Backups:** `npx wrangler d1 export iesips-finance --remote --output=backup.sql`

## End-to-end tests

Each file in `e2e/` checks one part of the requests PDF, from committee access to PDFs and the balance. The tests use their own database, so your data is never touched.

First time: `npx playwright install chromium`.

| Command | What it does |
| --- | --- |
| `npm run test:e2e:watch` | Plays every test slowly in Chrome. Use `SLOWMO=300` to go faster. |
| `npm run test:e2e:ui` | Lets you click through each step of a test afterwards. |
| `npm run test:e2e` | Runs everything without a window (about a minute). |

To run one file, add it after `--`, e.g. `npm run test:e2e:watch -- e2e/03-approvals.spec.ts`. Test accounts are listed in `e2e/people.ts`. To refresh the manual's pictures after changing the UI, run `npm run docs:screenshots`.

## Changing the app

| To change… | Edit |
| --- | --- |
| A form's fields, columns, options, approval order or checklist | `shared/forms.ts` |
| What committees can send to Finance | `shared/submissions.ts` |
| Who can see, edit or sign | `shared/permissions.ts` |
| PDF layout | `src/pdf/generate.ts` |
| Colors and fonts | `src/index.css` |
| Logo | Replace `public/brand/logo.png` and `public/favicon.png` |

Links and the chart of accounts are changed in **Settings**, not in code. Open questions about the source material are in `CONTENT_FLAGS.md`.
