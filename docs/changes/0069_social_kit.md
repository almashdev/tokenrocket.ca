# 0069: The social calendar runs on the kit (almash REQ-008, REQ-078)

**Why.** Owner rule (Dec 6): "Don't rebuild a feature everywhere it has to be used." The monthly social plan was built separately in each brand. It now lives once in `@almash/kit` (kit 0.43.1, `sql/social-plan.sql.tmpl` and `@almash/kit/social`), and TokenRocket only configures it.

**What.** The kit template is copied unchanged into 0069. TokenRocket sets its five hooks: `app.social_config` (`social.channels`; `social.posts_per_week` as a monthly count per channel, 2 a week is 9 a month; the 20th; no hashtags or video channels; Sales, `/staff/social`), `app.social_compose` (the `social.topics` of 0033 in turn, with the same draft words), `app.social_actor`, `app.social_who` and `app.social_after` (Sales' To do of 0033, now closed once no draft is left). Every row of `app.social_post` is copied to `app.social_plan_post` with its id and state: `planned_on` is the day, `title` the pillar (a title over 80 characters also opens the caption), `body` the caption, `skipped` is now `rejected` ("not used"). The migration stops if a row is missing.

**Door.** 0033's `app.social_decide(jsonb)` has the kit's name, so it is replaced; the door routes `staff_do social_decide` to `app.social_act`, which takes the kit's actions (`do`) and 0033's (`action`: save with title and body, approve, skip, posted). `staff_read social` answers the kit's shape plus 0033's row fields.

**Hub.** `app.internal_approvals` reads `app.social_approvals()`. Decisions go through `staff_do social_decide` as before.

**Staff.** `/staff/social` uses the kit's page and words (with the dark portal colours), and the app's Social calendar page (server-driven) the kit's words and actions: save, write again, approve, approve all, set aside, mark as posted with its link.

**Backward compatible.** The door names `social` and `social_decide`, `app.social_plan_month` and the tick's `app.social_plan_sweep()` keep their names and shape, so the 0068 image works against this schema. **Drop in the next release:** table `app.social_post`.

Tests: `db/tests/16_every_brand.sql` (social plan, with the kit actions) and `db/tests/19_hub_bridge.sql`. Schema marker 0069.
