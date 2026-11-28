---
name: climanager-onboarding
description: >-
  Walk a user through their first connection to the CLI Manager desktop app (macOS), step by step
  and with them: check the AI Control API is on, pick the project folder, open and close one test
  session, then offer templates, the Chat view and the phone connection one at a time. Use when the
  user says "onboarding", "set it up", "get started with CLI Manager", "first-time setup",
  "register a project", "connect my phone", "use it from my phone", "what is the Chat view" or
  "make a template". Needs the climanager-session skill, which talks to the app; this skill is only
  the order and the questions.
---

# CLI Manager onboarding

Go one step at a time **with the user**, and try each step instead of only describing it. Steps 1–3
match the app's Getting started card (fourth step, "Connect an AI agent"). Step 4 is optional: offer
each part, and do it only if the user wants it.

```bash
CLI=~/.claude/skills/climanager-session/scripts/clim.mjs     # other agents: their own skills folder
```

## 0. Before you start

- This skill drives the app through `climanager-session`. If `$CLI` does not exist, install it first —
  `npx skills add woorichicken/climanager-session@climanager-session -g` (the same command the
  Getting started card shows). Ask before installing.
- Anything the user has to decide (which folder, whether to turn something on) is a question: ask and
  wait. Never guess a folder and register it.
- `doctor` prints the app version. Each part of step 4 names the version it needs; if the app is older,
  say so and point to <https://github.com/woorichicken/CLI_manager/releases/latest>.

## 1. Is the API on? — `doctor`

```bash
node "$CLI" doctor
```

| Result | What to do |
| --- | --- |
| `OK …` | go to step 2 |
| exit 5 | **Stop and ask the user to turn it on**: "In CLI Manager, press **Turn on AI Control API** on the Getting started card, or switch on Settings › Agents › AI Control API." The user does this — it is off by default. It opens a server on this Mac only (`127.0.0.1`, token-protected), and an agent can then open sessions and type into them. Run `doctor` again when they say it is on |
| app not running | ask them to open it. If there is no card and no Settings entry, the app is too old — point them to the latest release |

## 2. Which project? — ask the user

```bash
node "$CLI" workspaces        # folders already registered
```

- If the folder they want is listed, use it. Otherwise ask "Which folder should the agent work in?" and take the path.
- **Prefer having the user register it in the app**: sidebar header `+` (Add Workspace), or the card's "Add folder…". If the API
  opens a session in an unregistered folder it registers the folder as **AI-registered** (it goes under the sidebar's "AI Work"
  folder) and the API may later unregister only the folders it registered itself; a folder the user added is theirs (403). There is
  no API that registers a folder without opening a session.
- If the user says "just open it", registering through the API is fine — **say first that the folder will carry the AI mark and
  sit under AI Work** (`unregister` takes it off the sidebar; files are never touched). For a throwaway folder use
  `--ephemeral`, so the registration disappears with its last session.

## 3. Open and close one test session

Check the connection without an agent (no model cost), in the folder the user picked:

```bash
ID=$(node "$CLI" open "<picked folder>" --command 'echo "CLI Manager connected"' --name "Onboarding test" --no-policy --json \
     | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).session.id')
node "$CLI" read "$ID"        # the line on screen means it worked
node "$CLI" close "$ID"
```

- Ask: "Did a session appear in the sidebar with a green edge (the AI mark)?" — a terminal the user can watch is the point.
- If it fails, go to Troubleshooting in `climanager-session`'s `SKILL.md` (a question on screen → 409, a trust prompt, exit codes).

## 4. Optional — offer these one at a time

None of these can be switched on through the API. Explain, let the user do it in the app, and ask them to say when it is done.

### 4a. Templates — what a session starts with

```bash
node "$CLI" templates         # empty → nothing saved yet; the + menu still has Claude Code, Codex and Antigravity
```

- The folder's `+` menu always lists Claude Code, Codex and Antigravity. A template is the user's own line in that menu:
  Settings › Templates › add one, with **Name**, **Command** (for example `claude --model sonnet`, or `npm run dev`) and **Icon**
  (a logo image from app 1.34).
- **Open in** (app 1.38): Terminal or Chat — which view a new session from that template opens in. It only matters when the
  command starts Claude Code or Codex.
- The first templates also get number shortcuts (⌘T then a number). Run `templates` again afterwards: the new name is what
  `open --template "<name>"` takes.
- Do not write the template for them — the command is theirs (aliases, models, flags).

### 4b. Chat view — read a session like a chat (app 1.26)

- A Claude Code or Codex session has **Terminal | Chat** in its header (default key ⌘⇧M; Settings › Keyboard can change it).
  Chat reads the agent's own conversation file: messages as bubbles, work folded, a question on screen as a card with buttons,
  and a message box that types into the same terminal.
- The step 3 test session runs a shell, so it has no Chat. To show it, the user can open Claude Code from the `+` menu and press
  the toggle. If you open one for them instead, **ask first** — an agent session uses their model quota.
- Settings › Chat has the options (quick replies, Enter to send, dictation).

### 4c. Phone — see and answer sessions away from the Mac (app 1.26)

The Mac runs a small second server for it, so this is the user's decision. Say what it does, then let them do each step:

1. **Tailscale on the Mac and the phone**, signed in to the same account (MagicDNS and HTTPS on in the Tailscale admin console).
2. **Settings › Phone → Phone connection on.** It listens on `127.0.0.1` only, apart from the AI Control API, and turns off when
   the app quits.
3. **Run the `tailscale serve …` command Settings shows**, in a terminal, once. Copy it from Settings — do not type your own.
   The app never runs it, and neither do you. Never use `tailscale funnel` (the public internet; the app refuses it). Settings
   also shows the command that undoes it.
4. **Scan the QR code** with the phone. A phone signed in to the same Tailscale account gets in without a code; any other device
   pairs with the six-digit code from "Pair another device", as *can type* or *view only*. On iPhone, Share → Add to Home Screen
   for alerts (iOS 16.4+).

What the phone can do: the session list, a session's Chat and terminal, answering question cards, alerts when an agent waits.
It cannot create sessions, and the terminal keeps the Mac's size. Settings › Phone lists connected devices with a disconnect
button each.

## 5. Wrap up

- API docs: <https://climanager.solhun.com/docs/ai-control-api> (the card's "API docs" button opens the same address).
- Point at what to try next: "Basic flow" in `climanager-session` to open a session and give it work; `inbox` when you need
  the user's hands. If they want one agent to run the others (a chief, a lead per project), mention the optional
  `climanager-team` skill — install it only if they ask.
- Say what you did **not** do: start an agent, send a prompt, turn on the phone connection, run `tailscale serve`, delete a
  folder — only what the user asked for.
