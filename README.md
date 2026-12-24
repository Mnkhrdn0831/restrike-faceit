# RE:STRIKE

Responsive frontend for the RE:STRIKE community competitive platform.

## Included in this update
- Responsive mobile navigation and visible mobile Log In action
- Supabase email/password registration and login
- Discord OAuth sign-in via Supabase Auth
- Forgot-password email flow and password recovery update screen
- English, Russian and Turkish language selector (selection saved in the browser)
- Existing dashboard, friends and party UI retained

## Required Supabase / Discord setup
1. In Supabase Authentication → Sign In / Providers → Discord, enable Discord and enter the Discord OAuth Client ID and Client Secret.
2. In Discord Developer Portal → OAuth2 → Redirects, add exactly:
   `https://ovltyxxpmheapiuxmqcn.supabase.co/auth/v1/callback`
3. In Supabase Authentication → URL Configuration, keep the site URL as:
   `https://restrike-faceit.mnkhrdn0831.workers.dev`
   and ensure the deployed site URL is in the allowed redirect URLs. Use the exact production URL shown in your Cloudflare dashboard.
4. Do not put the Discord Client Secret in frontend code or commit it to GitHub.

## Important status
The website starts Discord OAuth through Supabase, but successful sign-in still depends on the provider credentials and redirect settings being correct in Supabase. This update has been syntax-checked; it has not been live-tested against the user's Supabase/Discord accounts.

The existing matchmaking, match verification, ELO, tournaments and leaderboard data workflows remain incomplete/backend-dependent. The current leaderboard contains demo rows.

This is an unofficial community project and is not affiliated with FACEIT or the RE:Strike game publisher.
