# Onboarding — connecting CLI Manager for the first time

Use this when the user says "onboarding", "set it up", "get started with CLI Manager" or "register a project".
Go one step at a time **with the user**, and try each step instead of only describing it. The order matches the
app's Getting started card (fourth step, "Connect an AI agent").

## 0. Before you start

- Having this skill installed is the second condition of that card step. Public install command:
  `npx skills add woorichicken/climanager-session@climanager-session -g` — skip it if you are already reading this skill.
- Anything the user has to decide (which folder to use) is a question: ask and wait. Never guess a folder and register it.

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

## 3. Templates, roles and tags — introduce, do not create

```bash
node "$CLI" templates         # what can be launched; empty → add one in Settings › Templates, or open with --agent claude|codex
```

- The folder's `+` menu always lists Claude Code, Codex and Antigravity; templates the user made live in Settings › Templates.
- Roles (`--role lead|work|talk|watch`) and tags (`--tag`) classify sessions without renaming them (sidebar icon, *All sessions* filter).
  Tell the user they can wait on those.

## 4. Open and close one test session

Check the connection without an agent (no model cost), in the folder the user picked:

```bash
ID=$(node "$CLI" open "<picked folder>" --command 'echo "CLI Manager connected"' --name "Onboarding test" --no-policy --json \
     | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).session.id')
node "$CLI" read "$ID"        # the line on screen means it worked
node "$CLI" close "$ID"
```

- Ask: "Did a session appear in the sidebar with a green edge (the AI mark)?" — a terminal the user can watch is the point of this skill.
- If it fails, go to Troubleshooting in `SKILL.md` (a question on screen → 409, a trust prompt, exit codes).

## 5. Wrap up

- API docs: <https://climanager.solhun.com/docs/ai-control-api> (the card's "API docs" button opens the same address).
- Point at what to try next: "Basic flow" in `SKILL.md` to open a session and give it work; `inbox` when you need the user's hands.
  If they want one agent to run the others (a chief, a lead per project), mention the optional `climanager-team` skill — install
  it only if they ask.
- Say what you did **not** do: start an agent, send a prompt, delete a folder — only what the user asked for.
