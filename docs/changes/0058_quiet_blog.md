# 0058 quiet blog (REQ-085)

Table `app.note_post` and the functions `note_list`, `note_get`, `note_save` (service role only). The site serves them at `/notes` with the kit
blog module (`@almash/kit/blog`, kit 0.13.4), with the dark site's colours set on the page. Five hand-written starting posts
(`src/features/notes/seeds.ts`); the notes job on the tick adds new seeds and, when the server's own model is configured (`LLM_URL`), writes one
post every three days after the kit's lint. No menu item; one small footer link; posts are in `/sitemaps/notes.xml` (listed in `/sitemap.xml`).
No investment advice, no promise of a price or listing; the only link target is Zillions; never PiggyBank.
