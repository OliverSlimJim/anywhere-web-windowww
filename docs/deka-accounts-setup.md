# DEKA OS username-only accounts setup

DEKA OS account code uses Supabase Auth and a per-user profile table. The app does not store readable passwords. Supabase Auth handles password hashing and session tokens; row-level security restricts profile access to its owner.

## 1. Create a Supabase project
Create a project at https://supabase.com/dashboard. You need a project URL and its publishable/anon key.

## 2. Configure username-only sign-up
In Supabase Dashboard → Authentication → Providers / Sign In settings:
- Enable Email provider (the app maps each username to an internal address ending in `@accounts.deka.invalid`; users do not enter or need a real email address).
- Turn OFF email confirmation, because these internal addresses cannot receive email.
- Do not enable public profile reads or disable row-level security.

This means password reset by email is not available. Users must remember their password; a recovery flow needs to be planned separately before real users depend on these accounts.

## 3. Create the profile table
Open SQL Editor and run `supabase/migrations/202612080001_deka_accounts.sql`.

## 4. Add public app configuration
Set these build-time environment variables in the deployment/Lovable settings:
- `VITE_SUPABASE_URL` = the project's URL
- `VITE_SUPABASE_ANON_KEY` = the project's publishable/anon key

These are public client configuration values, not service-role secrets. Never put a Supabase service-role key in the browser or commit it to GitHub.

## 5. Test before sharing
Register two test accounts with different usernames. Confirm that a duplicate username is rejected, each account sees only its own profile/saves, and signing in from another browser/device restores that account's cloud-saved DEKA preferences and achievements.

## Important limitations
- Usernames are case-insensitive; allowed characters are letters, numbers, dot, underscore, and hyphen (3–24 characters).
- This design uses an internal synthetic email solely because Supabase Auth's password provider requires an email or phone identifier. Users never need to provide a real email.
- No email-based password recovery is possible. Do not reuse a password from another service.
- Existing Notes/Files content is stored by those apps locally and is not automatically cloud-synced by this initial account layer. DEKA preferences and achievements are the initial cloud-synced data.
- Do not use this setup for sensitive data. Test RLS and account isolation before inviting other users.
