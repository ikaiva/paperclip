# Paperclip Waitlist

## Deployment

Local implementation only. The landing module runs independently from the mock recruiter workspace and the .NET evaluation API. It needs the existing Vercel project to serve `landing/` as its root, including its `api/` directory. A static file server alone cannot process requests.

1. In the account that owns the landing domain, verify the Vercel project and Root Directory. Do not substitute the studio website. Confirm that the existing hosting plan permits this use at no additional charge.
2. In Supabase, check the studio's projects first. Reuse an appropriate project. Only if none exists, create one on the Free plan with the owner's chosen region. Confirm the Data API exposes the public schema. Check for existing tables and functions with these names before running [the migration](supabase/migrations/202612220001_waitlist.sql) once in SQL Editor. It is transactional and does not drop existing objects.
3. Configure these **server-only** variables on the existing Vercel project, scoped to production. Never paste their contents in chat, commit them or expose them to browser builds.

| Variable | Value |
|---|---|
| SUPABASE_URL | Project URL, https://PROJECTREF.supabase.co without trailing slash |
| SUPABASE_SECRET_KEY | Dedicated Supabase secret key from API Keys, using the current sb_secret format. This is privileged across the project. |
| WAITLIST_ORIGIN | Exact HTTPS origin serving the form, e.g. https://paperclipbyikaiva.vercel.app without trailing slash |
| WAITLIST_ADMIN_PASSWORD | Unique password-manager-generated 48-character random ASCII alphanumeric password, never the Gmail password |
| WAITLIST_RATE_SECRET | Independent random 48-character value for hashing rate-limit buckets |

4. Deploy the landing module through its existing Vercel workflow. Use separate nonproduction settings for previews. Do not log request bodies, Authorization headers, database payloads or email addresses. Review provider logging and retention settings before collecting addresses. Confirm the notice, retention policy and launch permissions with the owner.
5. Test on HTTPS with an owner-controlled test address. Check the unchecked box, submit, reload the private dashboard and verify the row in Supabase. Submit a case variant, confirm a single record, unsubscribe and check both CSVs. Confirm anonymous admin requests return 401. Check the deployment forwards Vercel's client IP header. Failure to configure storage, origin or throttling must never be interpreted as success.

## Operations

Open `/api/waitlist-admin` on the deployed origin in a private browser window. HTTP Basic authentication uses username **ikaiva** and the dedicated admin password. Use HTTPS only. Close all private windows after use to clear cached credentials. Rotate the password and redeploy to revoke access. This is a single operator credential without individual user audit trails or MFA.

Use the email search, status filter and date order. Totals cover all records. Pages show 25 at a time. Expand an email for source and consent time. To honour a request, locate the email, choose **Unsubscribe**, then **Confirm unsubscribe**. Consent is the historical opt-in. Current status controls mailing eligibility. A subsequent signup does not undo an unsubscribe.

Choose **Export subscribed emails** immediately before a mailing. Open the UTF-8 CSV in Excel or Sheets. Use only the Email column in Gmail Bcc from ikaiva.studio@gmail.com. Monitor replies and honour opt-outs before sending again. Keep downloads private and discard outdated copies. The separate archive includes the Status column and unsubscribed records. Never mail from it. Exports use all pages regardless of search filters. Responses above 4 MB are rejected as a whole. No email is sent by the website.

## Data and safeguards

- `POST /api/waitlist` accepts JSON email, boolean consent and an empty website honeypot. Normalized lowercase addresses use a conservative ASCII work-email format. Internationalized local parts and some uncommon valid addresses are unsupported. Validation excludes spreadsheet formula prefixes and CSV delimiters.
- Database-generated UUID, creation and consent timestamps, source landing, normalized unique email, affirmative consent and subscription status live in waitlist_signups. RLS is enabled without public policies. Only the server uses the privileged API key. The browser never queries Supabase.
- A single PostgreSQL transaction counts attempts and performs conflict-safe insertion. Ten valid attempts per client IP per ten-minute window. The secondary waitlist_limits table stores only keyed hashes, counters and expiry. Expired entries are pruned on subsequent submissions. This limits abuse but cannot verify mailbox ownership. The requested duplicate message reveals whether an address was registered, without returning status or subscriber data.
- Dashboard mutations, search and CSV actions use same-origin POST. Responses are private and non-cacheable. A new mailing list must be downloaded after any unsubscribe.

## Local verification

Use Node with jsdom and @electric-sql/pglite available via a temporary NODE_PATH. Run `node landing/tests/validate.js` and `node supabase/waitlist.test.cjs`. The latter runs the migration on isolated PostgreSQL with simulated Supabase roles and replaces PostgREST transport. It never contacts a hosted project. These checks do not replace the deployment verification above.
