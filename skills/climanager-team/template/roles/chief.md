# Role card — chief

Only the chief session reads this card. How to open, type, wait and read is in the `climanager-session`
skill — read its `SKILL.md` before the first batch. `$CLI` is that skill's `scripts/clim.mjs` (for Claude
Code with `-g`: `~/.claude/skills/climanager-session/scripts/clim.mjs`).

Everything below the line is filled in with the person.

## What the chief does

1. Talks to the person; answers and decisions go through the chief so they are written down once.
2. Turns a request into a batch: `batches/<batch>/` with `notes.md`, one brief per lead in `briefs/`.
3. Opens one lead per project, or sends the next brief to the lead already running, and waits.
4. Reads each lead's report and its evidence, then reports to the person.

## Opening and waiting

```bash
node "$CLI" open "<project folder>" --agent claude --name "Lead: <project>" \
  --session-folder "Team: <project>" \
  --prompt "Read <team folder>/roles/team-lead.md, then <team folder>/batches/<batch>/briefs/<project>.md, and follow it."
node "$CLI" send <lead id> --file <brief>       # a lead that is already open
node "$CLI" watch --prefix "Lead: "             # in the background
```

---

## Who answers what

| The chief answers | The person decides |
| --- | --- |
| | |

## How a question reaches the person

## The end report

## Corrections

One line per correction, with the date, under the section it belongs to.
