# TokenRocket

*Automatically synced with your [v0.app](https://v0.app) deployments*

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/info-90588248s-projects/v0-token-rocket-landing-page)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/oUhwl9Ljyy0)

## Overview

This repository will stay in sync with your deployed chats on [v0.app](https://v0.app).
Any changes you make to your deployed app will be automatically pushed to this repository from [v0.app](https://v0.app).

## Deployment

Your project is live at:

**[https://vercel.com/info-90588248s-projects/v0-token-rocket-landing-page](https://vercel.com/info-90588248s-projects/v0-token-rocket-landing-page)**

## Build your app

Continue building your app on:

**[https://v0.app/chat/oUhwl9Ljyy0](https://v0.app/chat/oUhwl9Ljyy0)**

## How It Works

1. Create and modify your project using [v0.app](https://v0.app)
2. Deploy your chats from the v0 interface
3. Changes are automatically pushed to this repository
4. Vercel deploys the latest version from this repository
## Leads, Admin portal and email

- The contact form posts to `/api/contact`. The server checks the fields (`lib/forms.ts`), saves a row in the Supabase `leads` table, emails a confirmation to the sender and a notice to the business inbox through Amazon SES (`lib/email/send.ts`), and logs both sends in `email_log`.
- Admin: `/admin`. Sign in with a Supabase Auth email and password. Only users listed in `admin_users` get in; the database (RLS) shows leads to Admins only and lets them change status and notes only.
- Database: `supabase/migrations/`. Env vars: `.env.example`.
- Add an Admin: create the user in Supabase (Authentication > Users > Add user), then run in the SQL editor: `insert into admin_users (user_id) select id from auth.users where email = '<their email>';`
- Checks: `npm run typecheck`, `npm test`, and `PG_URL=postgresql://postgres@127.0.0.1:5432 npm run test:db` (builds a fresh database from the migrations and runs the RLS tests).

## Fixes

Fixes to the live site ship as hotfixes on the live branch, deployed as soon as the full checks pass. No release name or number for a fix.
