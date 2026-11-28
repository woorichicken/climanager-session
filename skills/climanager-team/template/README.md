# Team folder — the chief's home

This folder outlives every session. **A new chief session reads, in this order:**
`README.md` → `roles/chief.md` → `ME.md` → `MEMORY.md` → `projects/README.md` → `NOW.md` →
the bottom of this month's `decisions/` file → the newest file in `log/`.

## What lives where

| Place | What | Who writes it | When |
| --- | --- | --- | --- |
| `ME.md` | how the person works and wants to be reported to | the chief, from what the person says | when the person says it |
| `MEMORY.md` | facts the team learned or settled — one line each, with date and source | the chief | the moment it is learned |
| `projects/README.md` | address table: project · folder · lead session | the chief | when a project is added |
| `projects/<name>.md` | the person's intent for that project (goal, rules only they know) | the chief, confirmed by the person | when the intent changes |
| `NOW.md` | what is in flight right now | the chief | at every start and end of a batch |
| `decisions/YYYY-MM.md` | what the person decided, with the question it answered | the chief | when the decision is made |
| `log/YYYY-MM-DD.md` | what the chief did and why, and what it was corrected on | the chief | during the day |
| `roles/` | role cards for the chief and the leads | the chief, confirmed by the person | after a run went wrong somewhere |
| `batches/<batch>/` | one folder per batch: `notes.md`, `briefs/`, `reports/` | chief and leads | per batch |

## Rules for every line here

- One fact per line, with a date and where it came from (a decision, a report path, a pull request).
- A line that stops being true is not edited away: add the new line and mark the old one
  `· superseded YYYY-MM-DD`.
- Do not copy a repository's own docs here. How to build, test or deploy a project lives in that
  repository; this folder only points to it.
- No secrets — no tokens, passwords or keys, in any file here.

## Handing over judgment

The default is to ask. What the team may decide without asking is written in the role cards' tables,
with the person — nothing else.
