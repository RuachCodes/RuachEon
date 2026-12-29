# Ruacheon — dual payment gateway update

## Install (existing Vercel + Supabase site)
1. Back up the Supabase database and existing source files. Extract the ZIP into the **root of the existing Ruacheon project**, allowing replacement of the included files only. Do not replace config.js or any other files.
2. In Vercel > Project > Settings > Environment Variables, confirm SUPABASE_URL and either SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY are configured server-side. The existing username-login endpoint already supports these same variables. If missing, use the project's Supabase URL and server secret from Supabase. Do not use the public/anon key as a secret; never expose the secret in HTML, config.js, Git or NEXT_PUBLIC variables. Redeploy after setting variables.
3. In Supabase > SQL Editor, run **supabase/phase7-dual-payments.sql** once on the database where the existing Phase 4 payment tables are installed. It adds Flutterwave, retains existing links and the existing Paystack enabled state, and removes anonymous access to raw provider data. It can be rerun. Do not rerun the older phase4 payment scripts after this migration.
4. Deploy the updated site to Vercel immediately after the migration. Ideally use a short maintenance window: the old public payment page cannot load links after the new database restrictions take effect. Confirm /api/payment returns JSON with an array (including an empty array if no public links are enabled).
5. Sign in at /MisterHODLake and open Payments. Both gateways have independent toggles. Flutterwave starts disabled.
6. In Flutterwave Dashboard > Payments > Payment links > New payment link, select Single Charge. Set currency and fixed amount or leave amount open. Copy the hosted link (https://flutterwave.com/pay/your-slug). Use a real authorized merchant account and confirm the page is yours.
7. On Ruacheon choose Add payment link, select Flutterwave, enter a neutral title and description, paste the URL, match the amount/currency exactly, verify the provider page, enable the link and choose public visibility or invoice-only. Enable Flutterwave checkout. Keep Paystack enabled if you wish to use both.
8. Test both providers using appropriate test/sandbox payment pages or a small authorized live payment. Confirm receipt in the provider's dashboard before manually recording payment against an invoice.

## Behaviour
- Existing Paystack links and invoices stay in the database; no accounts or unrelated modules are changed.
- Public cards expose only ID, neutral title/description, amount mode, currency and amount. A server-side endpoint resolves the selected ID to an allowlisted hosted URL. Anonymous users cannot read the raw payment tables through Supabase.
- Invoice editor supports either enabled provider. New/re-exported invoices use a neutral Ruacheon URL, not the original gateway URL. Exported invoice PDFs and PNGs remain raster exports as before; a printed URL is included, not a new clickable PDF annotation. Use your live production domain when exporting invoice links.
- Gateway switches control public and invoice Ruacheon links. Disabled/deleted links return a generic unavailable response. Existing directly shared provider URLs (including older exports) remain valid at the provider until disabled there. Invoice-only links are unlisted bearer links: anyone possessing the opaque ID can open them; they are not authenticated.
- To change an existing link's payment destination, amount, currency or type, create a new link and select it on relevant invoices; the admin UI does not silently change checkout terms of existing links. Disabling a gateway or removing a link makes previously shared Ruacheon checkout links unavailable.
- No automatic payment detection, payment API keys, transaction verification, retries, failover, card handling or webhook reconciliation are added. The existing manual confirmation workflow is retained. Do not mark invoices paid based on a redirect.
- Provider names are not displayed on public Ruacheon cards or generated invoice payment sections. Hosted checkout, bank statements, network inspection, provider receipts and static admin code may reveal the providers; this does not promise anonymity or white-label hosted checkout. Do not put provider names/URLs in custom invoice notes or other manually authored public text.
- The server endpoint needs the Vercel runtime; a static file server alone will not serve payments.

## Checks
Run `node --test tests/payment.test.cjs` in the project root. These are mocked server/client tests, not a live provider or Supabase migration test. Syntax checks were run for all modified JS. Confirm the migration, admin settings, live checkout, invoice exports and privacy rules in your own deployment before accepting payments.
