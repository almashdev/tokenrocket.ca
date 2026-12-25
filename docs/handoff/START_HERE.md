# Start here

1. `CLAUDE.md`: the rules of this repository.
2. `docs/KNOWLEDGE_BASE.md`: what the system is and where things are.
3. `docs/owner/requirements.md`: every owner request, its status and proof. New requests go there first.
4. `NEXT.md`, then `docs/handoff/GO_LIVE.md` and `docs/handoff/OWNER_STEPS.md`: what is left.

Work on a branch, open a pull request to `main`, merge when the checks pass. The database changes only through a new numbered file in `db/migrations`. Standing facts: hosting is the Almash server behind Cloudflare (`docs/hosting/README.md`), email is Amazon SES only, payments are crypto only, there is no phone line and no texts.

Older briefs in this folder (`SESSION_BRIEF.md`, `FIRST_SESSION.md`, `BUILD_PLAN.md`, `EXISTING.md`) are the history of the first build, not instructions for today.
