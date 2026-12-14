---
description: Start a ledger step - read the handoff, do the step on a branch, ship one PR
argument-hint: S<n> (then paste the ledger brief)
---
You are starting ledger step $ARGUMENTS in this repo. The owner's brief follows this command in the same message: scope, decisions with their defaults, issues to resolve and owner notes.

1. Read `AGENTS.md` and `docs/HANDOFF.md`. From `docs/BUILD-PLAN.md` read only the line for $ARGUMENTS; if the step isn't listed yet, add its line from the brief.
2. If the brief says the step is private, read it from the ledger link with the claude-artifacts tools and follow the private rules in `AGENTS.md`. If you can't reach the ledger, stop and ask.
3. A decision marked "default, provisional" applies unless an owner note says otherwise. Don't reopen decided items. If something is truly blocking, use the default and add a question to the ledger-sync block.
4. Plan in a few lines, then work on a branch named `<key>-s<n>-<short-slug>` (the page's project key). Search large files and read only the ranges you need.
5. Check that the page loads without console errors (use a headless browser if one is available) and that what worked before still works.
6. Open one PR into `main` titled `<Page> S<n>: <step title>` (a page not yet released stays a draft PR), merge it when checks pass, and tick the step in `docs/BUILD-PLAN.md`.
7. If the brief marks a milestone, run the outside audits before `/end-session` (see `AGENTS.md`).
8. Stay inside the step. Anything else you find becomes a new issue in the ledger-sync block, not a fix.
