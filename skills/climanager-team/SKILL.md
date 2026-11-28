---
name: climanager-team
description: >-
  Set up a home folder for a "chief" agent session that runs a small team inside CLI Manager — a
  chief you talk to, project leads the chief opens, and work sessions the leads open. Creates an
  empty skeleton (a reading order, role cards with a "may do alone / ask the chief / ask the
  person" table, a projects address table, memory, decisions and a daily log), fills it with what
  the user tells you, and opens the chief session. Use when the user says "set up my team",
  "chief folder", "orchestrator home", "team lead", "one agent that manages the others", or
  "run several projects with agents". Needs the climanager-session skill, which opens and drives
  the sessions; this skill only lays out the folder and the rules.
---

# climanager-team

A team is three layers, each a visible session in CLI Manager:

```text
you ──▶ Chief (one session, works in the team folder)
          ├─▶ Lead: project A (works in project A's folder) ──▶ work sessions
          └─▶ Lead: project B                                ──▶ work sessions
```

You talk only to the chief. The chief keeps what must survive a new session — who you are, which
projects exist, what was decided — in **one folder**, because a session's screen history is gone once
it closes. This skill creates that folder as an empty skeleton and opens the chief. Opening, typing,
waiting and reading are done by `climanager-session` (`$CLI` below is its `scripts/clim.mjs`).

```bash
CLI=~/.claude/skills/climanager-session/scripts/clim.mjs     # other agents: their own skills folder
TEAM=~/.claude/skills/climanager-team
```

## 0. Before you start

- `node "$CLI" doctor` must print `OK`. If it doesn't, run the onboarding first (the
  `climanager-onboarding` skill; without it, "First-time setup" in `climanager-session`).
- Ask the user, **once**, and wait for the answers — do not guess any of them:
  1. Where should the team folder live? Default `~/.climanager/chief` (CLI Manager does not manage
     this subfolder; it is the user's).
  2. Which projects to start with — one to three, each a name and a folder path.
  3. What may an agent do without asking? If they have no answer yet, start conservative: branches,
     commits, pull requests and tests alone; merges, deploys and anything outside the machine go to them.

## 1. Create the folder

```bash
node "$TEAM/scripts/init-team.mjs" --dir "<folder>" --dry-run   # shows what it would create
node "$TEAM/scripts/init-team.mjs" --dir "<folder>"
```

It copies `template/` and **never overwrites** — files that already exist are kept and listed as
`kept`. Exit 0 ok · 1 the target is a file or a symlink · 2 usage error.

## 2. Fill the tables with the user's answers

The role cards are frames: the part above the `---` line says how the layer works, everything below it
is empty until the user fills it.

| File | What goes in |
| --- | --- |
| `projects/README.md` | one row per project: name · folder · lead session name |
| `roles/team-lead.md` → "Who decides" | the answer to question 3, as three columns |
| `roles/team-lead.md` → "Work sessions" | how many at once, per lead and in total |
| `roles/chief.md` → "Who answers what" | what the chief may answer and what goes to the user |
| `ME.md` | only what the user said about how they want to be reported to |

Write only what the user said. Leave the rest empty — an invented rule is followed as if it were the
user's. The practices in section 4 are suggestions to offer, not lines to write in.

Offer `git init` in the folder (history of what changed and why). Do it only if they say yes.

## 3. Open the chief — ask first

A chief is a model session that keeps running, so ask before opening it. Say also that
`--agent claude` starts Claude Code with permission prompts skipped (`--dangerously-skip-permissions`),
and that the leads it opens the same way will too — if the user wants prompts kept, open with
`--command claude` instead and put the same choice in the role cards.

```bash
node "$CLI" open "<folder>" --agent claude --name "Chief" \
  --prompt "Read README.md in this folder and follow its reading order. Then tell me in five lines what you know and what you still need from me."
```

Then hand the user the session (`node "$CLI" release last`) — from here on they talk to the chief.

## 4. Practices to suggest

Offer these to the user while filling the cards. Write one into a role card only if the user agrees.

- **Work that won't finish in one reply goes to its own session.** The chief and the leads direct,
  check and report; they do not do long work by hand.
- **Briefs are files**: `<folder>/batches/<batch>/briefs/<task>.md`, sent with `send --file`.
- **Names carry the layer**: `Lead: <project>`, `Work: <project> <task>`. Put a project's sessions in
  one session folder (`--session-folder "Team: <project>"`). Wait with
  `node "$CLI" watch --prefix "Lead: "` in the background.
- **Decisions are written down when they are made** (`decisions/YYYY-MM.md`), with who decided.
- **Stopping points are a short list** — the "Who decides" table. Everything else proceeds; a
  person's decision goes through the chief, with a recommendation, and also to the app inbox
  (`clim inbox question "…"`).
- **The end is one page**: one row per session — status, a one-line result, a link to its report.
- **Few sessions at once, checked against the machine**: for example 2 work sessions per lead and 6 in
  total, after a look at the load average and free disk — heavy test suites, not agents, are what
  overload a machine. Give parallel sessions separate dev-server/test ports and log file names.
- **"Passed" comes from a command the reader can rerun**, with its output file — not from a session's
  own summary.

## What this skill does not do

- Schedule anything, merge, deploy, or run in the background on its own.
- Copy your notes, chats or other folders into the team folder.
- Change CLI Manager settings, or open more than the one chief session.

## Make it yours

After each real run, add one line to the role card at the place it went wrong. Two corrections of the
same kind mean a missing step. For repeated kinds of work (a nightly bug sweep, a release), write a
process skill of your own from `climanager-session`'s `references/process-template.md` and point the
role cards at it.
