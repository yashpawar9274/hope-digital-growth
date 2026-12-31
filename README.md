# HOPE Digital Growth — Full-stack website

Next.js App Router + TypeScript + Supabase + OpenAI chatbot.

## Features
- Premium, rounded, responsive agency website using a restrained three-color palette (ink, ivory, brass).
- Dynamic Work portfolio loaded from Supabase PostgreSQL.
- Admin login through Supabase Auth; access is restricted using `public.admin_users`.
- Admin media upload for real-estate videos, BTS clips, creative posts and campaign examples.
- Admin-managed real estate developer and builder partners, with public partner names, work details, maps and portfolio links.
- Gemini-powered admin assistant for confirmed partner and portfolio content changes.
- Separate admin sections at `/admin`, `/admin/enquiries`, `/admin/partners`, `/admin/portfolio`, and `/admin/assistant`.
- Supabase Storage bucket for public portfolio media.
- Publish/unpublish and delete portfolio items.
- Enquiry form saved to Supabase.
- Persistent bottom-right AI chatbot with a timed welcome nudge and agency-grounded answers.

## Requirements
- Node.js 20.9+
- Supabase project
- OpenAI API key for the chatbot

## Setup
1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
   For an existing database, run `supabase/migrations/20261230_chatbot_settings.sql`, `supabase/migrations/20261231_clarify_campaign_captions.sql`, and `supabase/migrations/20261231_public_api_rate_limits.sql`; if it also has partner listings, run `supabase/migrations/20261228_partner_work_details.sql`.
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (server only; never expose this in browser code)
   - `OPENAI_API_KEY` (optional if an API key is saved through the admin dashboard)
   - `CHAT_SETTINGS_ENCRYPTION_KEY` (required to save an API key in the admin dashboard; generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `OPENAI_MODEL` (default: `gpt-4.1-mini`)
   - `GEMINI_MODEL` (default: `gemini-helium`)
4. Create an admin user in Supabase Dashboard → Authentication → Users (invite/create user with email and password).
5. Copy that user's UUID and run:
   `insert into public.admin_users(user_id) values ('668ba6f8-94be-45db-a095-9da05dd7f02e');`
6. Install and run:
   `npm install`
   `npm run dev`
7. Open `http://localhost:3000` and `/admin/login`.

## Supabase Storage
The SQL creates a public `portfolio` bucket with 250 MB per-object limit and image/video MIME restrictions. The site stores the public media URL and storage path in `portfolio_items`. Upload and delete are performed only after server-side admin authorization.

## Security notes
- The service-role key is used only in server modules/actions. Never add `NEXT_PUBLIC_` to it.
- Do not enable public write policies on portfolio tables or storage.
- The admin allowlist is separate from Supabase Auth: being able to sign in does not automatically grant dashboard access.
- Website submissions are stored in `public.enquiries`; authorized admins can review contact details and update each enquiry's status at `/admin/enquiries`.
- Chat and enquiry requests use a database-backed per-IP rate limiter. Apply `supabase/migrations/20261231_public_api_rate_limits.sql` before deploying this version; API keys and raw IP addresses are not stored in the limiter table. CAPTCHA may provide additional protection for high-traffic deployments.
- Set sensible OpenAI usage limits and monitor API costs.
- Configure the public chatbot's instructions and encrypted OpenAI key at `/admin/assistant`. The encryption key must be configured on the server before saving an API key; never rotate it without first replacing any encrypted key saved in the dashboard.
- The public chatbot retrieves matching published portfolio and partner records from Supabase as context for its OpenAI responses. Keep those records accurate; unpublished entries are not included.
- Enter the Gemini API key in the admin assistant panel. It is kept in that browser tab's session storage and sent to the authenticated server endpoint for Gemini requests. It is not saved in the project or database. The optional `GEMINI_API_KEY` server environment variable can be used instead.
- The admin Gemini assistant can manage portfolio and partner records only. It never reads enquiries, auth data or credentials, and requires confirmation before changes. Local media files still need to be uploaded through the existing media upload form.
- Configure Supabase Auth site URL and redirect URLs for localhost and production domain.
- Add a privacy policy and consent notice appropriate to your business before collecting visitor information.

## Deployment
Deploy to Vercel or another Node-compatible host. Add the same environment variables in the hosting dashboard. Apply the SQL schema to the production Supabase project. Test login, media uploads, public portfolio visibility, enquiry creation and chatbot responses on the production domain.
