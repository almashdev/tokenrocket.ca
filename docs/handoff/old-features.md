# Old features: kept, dropped or planned (REQ-053)

Source: `docs/handoff/EXISTING.md`, the earlier build read file by file (commit `d096eb11`). Every page, route, form and integration it lists is below. Kept rows name the file that holds the feature today; Dropped rows give the reason from BUILD_PLAN.md or EXISTING.md "Keep, upgrade, replace"; Planned rows name the BUILD_PLAN release that ports them. `npm run check:old-features` fails when a Kept path does not exist.

## Pages and routes

| Old item | Kind | Status | Current path (Kept) or reason |
|---|---|---|---|
| Home `/` with scroll-snap sections | page | Kept | `src/app/(site)/page.tsx`, `src/features/site/home-scene.tsx` |
| Hero, anchor hero | section | Kept | `src/features/site/sections/hero-section.tsx` |
| Services (six), anchor services | section | Kept | `src/features/site/sections/services-section.tsx` |
| Process (Discovery, Strategy, Execution, Scale), anchor process | section | Kept | `src/features/site/sections/process-section.tsx` |
| Results stats, anchor results (shown only with a source on file) | section | Kept | `src/features/site/sections/results-section.tsx`, `db/migrations/0007_site.sql` |
| About, anchor about | section | Kept | `src/features/site/sections/about-section.tsx` |
| Contact, anchor contact | section | Kept | `src/features/site/sections/contact-section.tsx` |
| Footer | section | Kept | `src/features/site/footer.tsx` |
| Star field | page part | Kept | `src/features/site/star-field.tsx` |
| GSAP rocket that comes apart on scroll | page part | Kept | `src/features/site/rocket-svg.tsx`, `src/features/site/rocket-controller.tsx` |
| Each service as a page of its own | page | Kept | `src/app/(site)/services/page.tsx`, `src/app/(site)/services/[slug]/page.tsx` |
| `POST /api/contact` (Resend mail to a personal mailbox, nothing stored) | route | Kept | `src/app/api/capture`, `src/features/site/enquiry-form.tsx` |
| Favicons (red rocket with TR) | brand | Kept | `src/app/icon.svg`, `public/icon.svg`, `public/apple-icon.png` |
| Broken share image path `/images/og-image.png` | SEO | Dropped | The file never existed (EXISTING.md quality note 5); share images come from `/og` |
| Unused shadcn parts, `theme-provider`, `hooks/*`, `styles/globals.css`, placeholder images | files | Dropped | Unused (EXISTING.md "Keep, upgrade, replace") |

## Forms

| Old item | Kind | Status | Current path (Kept) or reason |
|---|---|---|---|
| Start a Project form (name, email, project, stage, budget, timeline, message) | form | Kept | `src/features/site/enquiry-form.tsx` |
| Hard-coded personal recipient mailbox | config | Dropped | Moved to settings (EXISTING.md quality note 1) |

## Data, content and integrations

| Old item | Kind | Status | Current path (Kept) or reason |
|---|---|---|---|
| Six services with description and outcome | data | Kept | `db/migrations/0007_site.sql` |
| Hero, process and about copy | content | Kept | `src/features/site/sections/hero-section.tsx`, `src/features/site/sections/about-section.tsx` |
| SEO title, description, Organization, WebSite and ItemList JSON-LD | SEO | Kept | `src/app/(site)/page.tsx`, `src/lib/site-seo.ts` |
| Logo | brand | Kept | `public/images/logo-tr-205.png` |
| Fonts Space Grotesk and Space Mono | brand | Kept | `src/fonts/space-grotesk-latin-wght-normal.woff2`, `src/fonts/space-mono-latin-400-normal.woff2` |
| Dark background and red glow | brand | Kept | `src/app/globals.css` |
| Telegram link (handle from settings) | integration | Kept | `src/features/site/footer.tsx` |
| Resend direct send | integration | Dropped | Replaced by the outbox, SES with the Resend fallback (EXISTING.md "Keep, upgrade, replace") |
| Vercel Analytics and Speed Insights | integration | Dropped | Hosting rule: first-party beacon only |
| `typescript.ignoreBuildErrors`, unpinned `@emotion/is-prop-valid` | config | Dropped | Build hygiene (EXISTING.md quality note 7) |
