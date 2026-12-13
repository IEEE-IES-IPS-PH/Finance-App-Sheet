# Content flags

Issues found in the source material: the requests PDF, the wireframes, the brand mockups, the PDF templates and the bookkeeping sheets. Each one is handled conservatively in the build. Items marked **Decide** need an answer from Finance.

| # | Issue | How the app handles it |
| --- | --- | --- |
| 1 | **Expense types differ.** The requests PDF lists 10 classifications (Honorarium/Token, Speaker Fee, Student reimbursement, Venue/Facilities, External Catering, Allowances, Logistics/Transportation, Participant materials, Others, No Expense). The LoVE/LOE templates and wireframe use 8 different ones (Honorarium, Logistics/Equipment, Venue, Food Expense, Bank Fees, Marketing, Others, No expense). | Uses the PDF's 10, as decided in intake. **Decide:** update the Sheets templates to match. Note that the 10 have no "Bank Fees" or "Marketing". |
| 2 | **Deposit Report rate types.** The wireframe has an Early Bird / Regular dropdown. The brand mockup uses Member / Non-member / Student rate. | Free text, with all five offered as suggestions. |
| 3 | **Single vs multi-entry.** The PDF calls Fund Raising and Reimbursement "single entry", but their wireframes have item tables. | Follows the wireframes (intake). |
| 4 | **Template fields missing from the wireframes:** Bank Transfer *Amount*, Reimbursement *ID Number*, DRF *Location*. | Added (intake). |
| 5 | **DRF signatory.** The DRF template is signed by the Head of Events, but the PDF's steps say Head of Finance. The template also hard-codes "Chico" as the President. | Head of Events (intake). The PDF prints whoever actually signed. |
| 6 | Typo **"IEES-IES-IPS"** in the LoE, LoVE and EPF template headers. | PDFs print "IEEE IES-IPS". |
| 7 | Typo **"Logistics/Equipement"** in the bookkeeping sheets. | Spelled "Logistics / Equipment". |
| 8 | **Fundraising deals.** The wireframe types "Amount of Deals Given" and its total as *String*, but the Profit section needs them as numbers. | Stored as a peso amount. |
| 9 | **Fundraising profit.** The wireframe subtracts the same Total Expenses from both cash income and deals income. | Kept exactly as drawn. **Decide:** should deal profit subtract expenses at all? |
| 10 | **Ledger "Capital" column.** The bookkeeping sheet has *Capital* and *Net Worth* columns, but only net worth is filled in the samples, and Capital isn't defined. | Net worth = budget total + debits to Asset/Liability − credits from Asset/Liability. This reproduces the September 2026 sheet exactly (8,226 → 56,976 → 21,053 → 30,161 → 22,861). There's no separate Capital column. **Decide** whether one is needed. |
| 11 | **Unbalanced line in the September 2026 sheet:** "Expenses (TinyTapeOut Cohort 3)" debits 35,923.00 but credits 35,932.00. | The ledger totals count "Lines where debit ≠ credit", so cases like this are easy to spot. |
| 12 | **Chart of accounts.** The "AccountSheets" tab (COA Philippines, about 148 rows) wasn't imported. | A starter list from the sub-accounts used in the sheets. **Decide:** paste the full list in Settings → Chart of accounts. |
| 13 | **Bookkeeping approvals.** No sign-off chain is stated for the Monthly/Event Financial Transaction or Fund Raising forms. | Uses the Finance chain (Co-Head → Head of Finance → President). **Decide.** |
| 14 | **No PDF template** for Fund Raising, AoA, LOV, or the Monthly/Event transaction forms. | Built in the same style as the existing templates. Send templates if they need to match something specific. |
| 15 | **Status definitions** aren't given in the PDF. | *To be Filled* = created, nothing entered. *Ongoing* = has content. *For Approval* / *For Revision* / *Approved* follow the sign-off pipeline. |
| 16 | **LoVE in USD.** | Amounts and totals show in the chosen currency. Nothing is converted. |
| 17 | **Name spelling.** The FINANCE MASTERSHEET has "Cath Guinta", while the PDF says "Catherine Gunita". | No names are built in. People come from Accounts. |
| 18 | The **login mockup** reads "IEEE IES-IPH". | Shown as "IEEE IES-IPS PH". |
| 19 | The **revised flowchart** (`Revised_Finance_Flowchart.drawio`) couldn't be read here. | The flow follows the PDF's written steps. Worth a check against the chart. |
| 20 | **Org chart.** The mockup popup is empty. | Built live from active accounts (President → committee Heads, Co-Heads, Members). No invented names. |
| 21 | **Repository hygiene.** `node_modules/` was committed to git. | `.gitignore` added. See README → Git housekeeping. |
