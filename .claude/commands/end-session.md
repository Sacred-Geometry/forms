---
description: Close the ledger step - update the handoff and print the ledger-sync block
---
Close the current ledger step.

1. Make sure the work is committed and the PR merged. If it isn't, say why; unfinished work stays on its branch.
2. Rewrite `docs/HANDOFF.md` in under 25 lines: what the page does now, what changed this session, known problems, the next step. Change `AGENTS.md` only if a ground rule or a shared name changed.
3. Reply with a short summary (what shipped, the PR number, any audit notes you dismissed and why), the suggested next step with model and effort, and then exactly one block:

```ledger-sync
{"project": "ps", "session": "S7", "date": "YYYY-MM-DD", "model": "sonnet", "effort": "medium",
 "outcome": "done", "pr": 12, "merged": true,
 "steps": {"S7": "done"},
 "resolved": ["I3"],
 "newIssues": [{"title": "", "detail": "", "severity": "low", "links": ["S8"]}],
 "questions": [{"title": "", "detail": "", "options": [{"label": "", "detail": ""}], "default": 0, "neededBy": "S8"}],
 "next": {"step": "S8", "model": "sonnet", "effort": "medium", "why": ""},
 "handoff": "Two or three sentences on the state of the repo now.",
 "note": ""}
```

Use the page's project key: `ps` Platonic Solids, `to` Torus, `as` Archimedean Solids, `hb` Human Body, `cp` Cosmic Planes. Leave out empty arrays. outcome is done, partial or blocked. For a private step, the summary and the block carry ids and statuses only.
