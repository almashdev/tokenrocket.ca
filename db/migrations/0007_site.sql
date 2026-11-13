-- TokenRocket site content: settings, services, results stats with proof, legal texts, redirects.
-- New (no CarmaCars row covers the existing-site rows); the settings and legal text pattern follows the platform spec.

-- Settings: anything an Admin may change (limits, wording, lists). Never constants in code.
create table app.setting (
  key        text primary key check (key ~ '^[a-z][a-z0-9_.]{1,60}$'),
  value      jsonb not null,
  grp        text not null,
  label      text not null,
  is_public  boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references app.staff (id) on delete set null
);
create function app.setting(p_key text) returns jsonb language sql stable security definer set search_path = app as $$
  select value from app.setting where key = p_key $$;
create function app.setting_text(p_key text) returns text language sql stable security definer set search_path = app as $$
  select value #>> '{}' from app.setting where key = p_key $$;
create function app.setting_int(p_key text, p_default integer) returns integer language sql stable security definer set search_path = app as $$
  select coalesce((select (value #>> '{}')::integer from app.setting where key = p_key and jsonb_typeof(value) = 'number'), p_default) $$;

insert into app.setting (key, value, grp, label, is_public) values
  ('brand.name', '"TokenRocket"', 'brand', 'Brand name', true),
  ('brand.legal_name', '""', 'brand', 'Legal entity name shown in the footer and emails (empty hides the line)', true),
  ('brand.mailing_address', '""', 'brand', 'Mailing address for email footers (marketing email stays off until this is set)', true),
  ('brand.telegram_handle', '"almashdev"', 'brand', 'Telegram handle for the contact link', true),
  ('brand.timezone', '"America/Toronto"', 'brand', 'Staff time zone', false),
  ('contact.desk_email', '"projects@tokenrocket.ca"', 'contact', 'Desk address shown on the site and used as reply-to', true),
  ('contact.privacy_email', '"privacy@tokenrocket.ca"', 'contact', 'Privacy desk address', true),
  ('contact.reply_promise', '"within 24 hours"', 'contact', 'Reply time shown beside the form', true),
  ('phone.shared_number', '""', 'contact', 'The shared line in E.164 (empty hides Call and Text buttons)', true),
  ('email.from', '"TokenRocket <hello@tokenrocket.ca>"', 'email', 'Sender name and address', false),
  ('email.staff_notify', '["projects@tokenrocket.ca"]', 'email', 'Who is emailed about a new enquiry', false),
  ('email.ses_enabled', 'true', 'email', 'Send through Amazon SES when it is configured', false),
  ('email.ses_daily_cap', '200', 'email', 'Most emails a day through SES', false),
  ('email.fallback_daily_cap', '100', 'email', 'Most emails a day through the fallback sender', false),
  ('email.quiet_from_hour', '21', 'email', 'Marketing quiet hours start (local hour)', false),
  ('email.quiet_until_hour', '8', 'email', 'Marketing quiet hours end (local hour)', false),
  ('leads.unassigned_alert_minutes', '10', 'leads', 'Minutes before an unclaimed lead raises an alert', false),
  ('leads.claim_minutes', '60', 'leads', 'Minutes a claim holds a lead without a first reply', false),
  ('leads.first_reply_target_minutes', '60', 'leads', 'First reply target in minutes', false),
  ('form.stages', '[{"id":"idea","label":"Idea"},{"id":"pre-launch","label":"Pre-launch"},{"id":"live","label":"Live"}]', 'form', 'Project stages on the enquiry form', true),
  ('form.budget_bands', '[{"id":"10k-25k","label":"$10k - $25k","score":10},{"id":"25k-50k","label":"$25k - $50k","score":20},{"id":"50k-100k","label":"$50k - $100k","score":30},{"id":"100k+","label":"$100k+","score":40}]', 'form', 'Budget bands on the enquiry form (USD) and their intent points', true),
  ('form.chains', '["Solana","Base","Ethereum","BNB Chain","Arbitrum","TON","Sui","Polygon","Avalanche","Other or undecided"]', 'form', 'Chains offered on the enquiry form', true),
  ('form.heard_from', '["Search","X","Telegram","Referral","Event","Other"]', 'form', 'Answers to "How did you hear about us?"', true),
  ('compliance.refused_countries', '["CU","IR","KP","SY"]', 'compliance', 'Country codes whose enquiries are refused (sanctions lists; review with counsel)', false),
  ('compliance.refusal_message', '"We are not able to take enquiries from your region."', 'compliance', 'What a refused visitor reads', true),
  ('compliance.footer_note', '"TokenRocket provides marketing, community and launch planning services. Nothing on this site is financial, investment or legal advice. TokenRocket does not sell tokens or make any statement about token prices, listings or returns."', 'compliance', 'Footer compliance note', true),
  ('compliance.form_note', '"We work with project teams only. We do not sell tokens and we do not give investment advice."', 'compliance', 'Note under the enquiry form', true),
  ('intent.launch_soon_days', '60', 'leads', 'A launch date within this many days adds intent points', false),
  ('intent.launch_soon_score', '20', 'leads', 'Intent points for a near launch date', false),
  ('intent.per_service_score', '5', 'leads', 'Intent points per service asked for (up to 4)', false),
  ('intent.return_visit_score', '10', 'leads', 'Intent points when the visitor came back on another day', false),
  ('intent.hot_at', '60', 'leads', 'Score from which a lead or visitor is hot', false),
  ('intent.warm_at', '30', 'leads', 'Score from which a lead or visitor is warm', false),
  ('seo.search_scope', '"core"', 'seo', 'Search scope: core or full', false),
  ('seo.indexnow_key', '""', 'seo', 'IndexNow key (empty turns pings off)', false),
  ('careers.feed_url', '"https://almash.ca/api/careers/roles?business=tokenrocket"', 'careers', 'Central role feed for this business', false),
  ('careers.apply_url', '"https://almash.ca/careers/apply"', 'careers', 'Central application page', true);

-- Services: the six existing services become pages.
create table app.service (
  slug            text primary key check (slug ~ '^[a-z][a-z0-9-]{2,60}$'),
  title           text not null,
  summary         text not null,
  outcome         text not null,
  icon            text not null default 'rocket',
  intro           text not null,
  includes        jsonb not null default '[]'::jsonb,
  steps           jsonb not null default '[]'::jsonb,
  faq             jsonb not null default '[]'::jsonb,
  seo_title       text not null check (length(seo_title) between 6 and 46),
  seo_description text not null check (length(seo_description) between 70 and 160),
  sort            integer not null default 0,
  active          boolean not null default true,
  updated_at      timestamptz not null default now()
);

insert into app.service (slug, title, summary, outcome, icon, sort, seo_title, seo_description, intro, includes, steps, faq) values
('token-launch-strategy', 'Token Launch Strategy', 'End-to-end launch planning from tokenomics to TGE.', 'Successful launches with strong opening momentum', 'rocket', 1,
 'Token Launch Strategy Services', 'Launch planning for Web3 teams: tokenomics review, launch calendar, channel plan and launch-day runbook, built with your team before the token goes live.',
 'A launch has one first day. We plan it with your team: what the token is for, who should hear about it, in what order, and what happens in the weeks after. You get a written plan your team can run, and we run it with you.',
 '["Tokenomics review with written notes on supply, vesting and distribution messaging","Launch calendar from first announcement to the weeks after the token generation event","Channel plan: which communities, partners and formats carry each message","Launch-day runbook with owners, timings and fallback steps","Weekly check-ins and a shared tracker during the launch window"]',
 '[{"title":"Discovery","text":"We learn the project, the team, the token and the launch date."},{"title":"Strategy","text":"You get a written launch plan with a calendar and owners."},{"title":"Execution","text":"We run the plan with your team through launch day."},{"title":"Scale","text":"We review what worked and plan the next phase."}]',
 '[{"q":"When should we start planning a token launch?","a":"Start as early as you can. Most teams contact us while they are still pre-launch, so the plan and the community work have time to run before the token goes live."},{"q":"Do you sell or list tokens?","a":"No. TokenRocket provides planning, marketing and community services. We do not sell tokens, and we make no promise about listings, prices or returns."},{"q":"What does a launch engagement cost?","a":"Every engagement is scoped to the project. The enquiry form asks for a budget range so the proposal fits what you plan to spend."}]'),
('community-growth', 'Community Growth', 'Build engaged Discord & Telegram communities.', 'Organic, loyal holder bases', 'users', 2,
 'Web3 Community Growth Services', 'Discord and Telegram community building for crypto projects: setup, moderation, content rhythm and member programs run with your team every day.',
 'A community is where people decide whether your project is worth their time. We set up the space, give it a daily rhythm and keep it useful: clear answers, real updates and things for members to do.',
 '["Discord and Telegram structure, roles and onboarding flow","Moderation cover and a written playbook for common questions","A weekly content rhythm: updates, calls, threads and member spotlights","Member programs such as ambassadors and contributor roles","A monthly report on members, activity and what we change next"]',
 '[{"title":"Discovery","text":"We review your current channels and how members use them."},{"title":"Strategy","text":"You get a channel plan, a moderation playbook and a content rhythm."},{"title":"Execution","text":"Our team runs the channels with yours, every day."},{"title":"Scale","text":"We add programs that give active members more to do."}]',
 '[{"q":"Do you run the community or train our team?","a":"Either. Some teams hand us daily moderation and content. Others want the structure and playbook and run it themselves. The proposal sets out who does what."},{"q":"Which platforms do you cover?","a":"Discord and Telegram are the core. We also plan how X and your site feed members into them."},{"q":"Do you use bots or paid members to raise numbers?","a":"No. We report real members and real activity, because inflated numbers do not help a project."}]'),
('kol-influencer-distribution', 'KOL & Influencer Distribution', 'Strategic partnerships with crypto influencers.', 'Amplified reach across Web3', 'megaphone', 3,
 'KOL and Influencer Distribution', 'Crypto KOL and influencer campaigns: creator shortlists, briefs, disclosure rules, scheduling and reporting, managed for your project from start to finish.',
 'The right voices put your project in front of people who already care about your category. We shortlist creators that fit, brief them, schedule the posts and report what each one delivered.',
 '["A shortlist of creators matched to your category, chain and audience","Outreach, negotiation and written briefs for each creator","Disclosure rules in every brief, so paid posts are labelled as paid","A posting schedule tied to your launch calendar","A report per creator: what ran, where, and the response it drew"]',
 '[{"title":"Discovery","text":"We define the audience you want to reach and the message."},{"title":"Strategy","text":"You approve a creator shortlist and a budget split."},{"title":"Execution","text":"We brief, schedule and check each post."},{"title":"Scale","text":"We keep the creators that performed and replace the rest."}]',
 '[{"q":"How do you choose creators?","a":"By fit first: category, chain, language and audience quality. We check past posts and engagement before a creator reaches your shortlist."},{"q":"Are paid posts disclosed?","a":"Yes. Every brief requires the creator to label paid content, and no brief asks a creator to make price or return claims."},{"q":"Can we approve the creators and the content?","a":"Yes. You approve the shortlist, the briefs and the schedule before anything is posted."}]'),
('zealy-galxe-campaigns', 'Zealy & Galxe Campaigns', 'Quest-based engagement campaigns that convert.', 'Qualified users and active participants', 'trophy', 4,
 'Zealy and Galxe Quest Campaigns', 'Quest campaigns on Zealy and Galxe for Web3 projects: quest design, anti-bot rules, reward plans and reporting that show who actually took part.',
 'Quests give people a reason to try your product instead of just following an account. We design the quests, set the rules that keep bots out, and report who took part and what they did.',
 '["Quest design tied to real product actions, not only follows and likes","Reward plan with clear rules and eligibility checks","Anti-bot and duplicate-account rules for every campaign","Campaign setup and daily monitoring on Zealy or Galxe","A closing report: participants, completions and what they did next"]',
 '[{"title":"Discovery","text":"We pick the product actions the campaign should drive."},{"title":"Strategy","text":"You approve the quests, rewards and rules."},{"title":"Execution","text":"We launch, monitor and answer participant questions."},{"title":"Scale","text":"We turn the best quests into a standing program."}]',
 '[{"q":"Zealy or Galxe: which should we use?","a":"It depends on your chain, your audience and whether rewards are on-chain. We recommend one in the proposal and explain why."},{"q":"How do you keep bots out?","a":"With eligibility rules, wallet and account checks, and manual review of winners. No setup removes every bot, so we report what was filtered."},{"q":"Who supplies the rewards?","a":"The project does. We design the reward plan and the rules; reward terms are published by your team."}]'),
('crypto-marketing-campaigns', 'Crypto Marketing Campaigns', 'Multi-channel marketing across crypto verticals.', 'Sustained awareness and growth', 'target', 5,
 'Crypto Marketing Campaigns', 'Multi-channel crypto marketing for Web3 projects: messaging, content, partnerships, paid placements and reporting planned as one campaign.',
 'One message, carried through every channel your audience uses. We plan the campaign, produce the content, book the placements and report on each channel so you can see what to keep.',
 '["Positioning and messaging written for your audience","A channel plan across X, Telegram, Discord, newsletters and media","Content production: threads, articles, graphics and short video","Partnerships and co-marketing with projects in your ecosystem","A report per channel with what ran and what it returned in reach and sign-ups"]',
 '[{"title":"Discovery","text":"We review your product, audience and what has run before."},{"title":"Strategy","text":"You get the message, the channel plan and the calendar."},{"title":"Execution","text":"We produce and publish, and adjust week by week."},{"title":"Scale","text":"We put more behind the channels that worked."}]',
 '[{"q":"Which channels do you use?","a":"The ones your audience is on. For most projects that is X, Telegram, Discord, newsletters and crypto media, with paid placements where they fit."},{"q":"How do you report results?","a":"By channel: what ran, the reach, and the actions people took, such as joins and sign-ups. We do not report token price as a marketing result."},{"q":"How long does a campaign run?","a":"Most campaigns are planned in phases around a launch or a product release. The proposal sets the phases and dates."}]'),
('post-launch-retention', 'Post-Launch Retention', 'Keep your community engaged after launch.', 'Long-term holder retention', 'trending-up', 6,
 'Post-Launch Retention Services', 'Post-launch community retention for Web3 projects: update rhythm, member programs, product campaigns and reporting that keep people active.',
 'Attention drops after launch day unless there is a reason to stay. We build that reason: a steady update rhythm, programs for active members and campaigns around what you ship next.',
 '["A post-launch calendar: updates, calls and milestones","Programs that reward contribution, not only holding","Campaigns built around product releases and governance","Re-engagement plans for members who went quiet","A monthly report on active members and what we change next"]',
 '[{"title":"Discovery","text":"We look at where activity dropped and why."},{"title":"Strategy","text":"You get a retention plan with a calendar."},{"title":"Execution","text":"We run the programs and campaigns with your team."},{"title":"Scale","text":"We keep what holds attention and retire what does not."}]',
 '[{"q":"When should retention work start?","a":"Before launch day. The plan for the weeks after launch should be ready when the token goes live."},{"q":"Do you promise holder numbers or price support?","a":"No. We work on community activity and product engagement. We make no promise about holders, prices or returns."},{"q":"Can you take over a community that has gone quiet?","a":"Yes. We start with a review of what members were promised and what was delivered, then rebuild the rhythm from there."}]');

-- Results stats: shown only with a source note on file (OPEN_QUESTIONS 7). All four start hidden.
create table app.site_stat (
  code        text primary key check (code ~ '^[a-z_]{2,40}$'),
  value       bigint not null check (value >= 0),
  suffix      text not null default '',
  label       text not null,
  source_note text,
  sort        integer not null default 0,
  updated_at  timestamptz not null default now()
);
insert into app.site_stat (code, value, suffix, label, sort) values
  ('community_members', 10000000, '+', 'Community Members', 1),
  ('users_acquired', 150000, '+', 'Users Acquired', 2),
  ('launches_executed', 250, '+', 'Launches Executed', 3),
  ('team_members', 20, '+', 'Team Members', 4);

-- Legal texts managed in the database: one published version per code is live.
create table app.legal_text (
  code         text not null check (code in ('privacy', 'terms')),
  version      integer not null,
  title        text not null,
  body         text not null,
  published_at timestamptz,
  primary key (code, version)
);
insert into app.legal_text (code, version, title, published_at, body) values
('privacy', 1, 'Privacy Policy', now(),
'## What this covers
This policy explains what TokenRocket collects through this website, why, and what you can ask us to do with it.

## What we collect
- **Enquiry details you give us:** your name, email address, project name, project stage, budget range, timeline, chain, the services you are interested in, links you share and your message.
- **Consent records:** whether you agreed to receive marketing email, and when.
- **Visit data:** pages viewed, the referring site, campaign tags and device type, tied to a random identifier stored in your browser. We do not use third-party analytics or advertising pixels.

## Why we collect it
- To answer your enquiry and prepare a proposal.
- To keep a record of our dealings with you.
- To understand which pages are useful and improve the site.
- To send marketing email only where the law allows it and you have not unsubscribed.

## Who sees it
Our staff and the service providers that run our systems for us (hosting, email delivery, bot protection). They may only use your information to provide their service to us. We do not sell personal information.

## Where it is kept and for how long
Information is stored on servers operated for us and may be processed outside your country. Enquiries that do not become projects are deleted or anonymised after 24 months. Visit data is kept for 13 months.

## Your choices
You can ask us for a copy of your information, ask us to correct or delete it, or withdraw consent to marketing at any time. Every marketing email has a one-click unsubscribe link. Write to the privacy address shown on the contact page.

## Cookies
We use a small number of first-party cookies and browser storage entries: one to remember your cookie choice, and, if you accept analytics, a random visitor identifier. Staff sign-in uses a session cookie.

## Changes
We will post any change to this policy on this page with a new date.'),
('terms', 1, 'Terms of Use', now(),
'## About these terms
These terms apply to your use of this website. Services we provide to clients are covered by a separate written agreement.

## No financial advice
TokenRocket provides marketing, community and launch planning services to project teams. Nothing on this website is financial, investment, legal or tax advice. We do not sell tokens, and we make no statement or promise about token prices, exchange listings or returns.

## Enquiries
Sending an enquiry does not create a client relationship. A project begins only when both sides sign a written agreement. We may decline any enquiry, including enquiries from regions we do not serve.

## Content
The content of this site is ours or our licensors''. You may share links to it. You may not copy it for commercial use without written permission.

## Liability
This site is provided as is. To the extent the law allows, we are not liable for loss arising from the use of this site or reliance on its content.

## Governing law
These terms are governed by the laws of Ontario, Canada.

## Contact
Questions about these terms can be sent to the desk address shown on the contact page.');

-- Redirects an Admin may add (old URLs keep working).
create table app.redirect (
  from_path text primary key check (from_path ~ '^/[a-z0-9/_-]*$'),
  to_path   text not null check (to_path ~ '^/[a-z0-9/_#-]*$'),
  code      integer not null default 301 check (code in (301, 302)),
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['setting', 'service', 'site_stat', 'legal_text', 'redirect'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- One read for every public page: public settings, services, proven stats, legal list, redirects.
create function app.site_public() returns jsonb language sql stable security definer set search_path = app as $$
  select jsonb_build_object(
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}') from app.setting where is_public),
    'services', (select coalesce(jsonb_agg(to_jsonb(s) order by s.sort), '[]') from app.service s where s.active),
    'stats', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'value', value, 'suffix', suffix, 'label', label) order by sort), '[]')
              from app.site_stat where source_note is not null and length(btrim(source_note)) >= 10),
    'legal', (select coalesce(jsonb_agg(jsonb_build_object('code', l.code, 'title', l.title, 'published_at', l.published_at, 'body', l.body)), '[]')
              from app.legal_text l where l.published_at is not null
                and l.version = (select max(version) from app.legal_text x where x.code = l.code and x.published_at is not null)),
    'redirects', (select coalesce(jsonb_agg(jsonb_build_object('from', from_path, 'to', to_path, 'code', code)), '[]') from app.redirect),
    'content_at', greatest((select max(updated_at) from app.service), (select max(updated_at) from app.setting), (select max(published_at) from app.legal_text))
  ) $$;
revoke all on function app.setting(text), app.setting_text(text), app.setting_int(text, integer), app.site_public() from public, anon, authenticated;

update app.schema_marker set version = 7, applied_at = now();
