---
name: climanager-plugin
description: >-
  Build, check and install a CLI Manager plugin (app 1.40.0+): scaffold a plugin folder from a template, check its
  climanager-plugin.json with the same rules the app uses, run its server the way the app does (the @ answer time, an
  error for unknown methods, ending when stdin closes), then install it from Settings › Plugins and share it from GitHub.
  Use when the user asks for "a CLI Manager plugin", "an extension for CLI Manager", "a header button / tab page in CLI
  Manager", "a group in the Chat @ menu", "check my plugin", or edits climanager-plugin.json. Driving sessions in the app
  is the climanager-session skill, not this one.
---

# CLI Manager plugin

A plugin is a folder with `climanager-plugin.json`. It adds up to three things to the app, each optional:

| Part | What it does | Runs where |
| --- | --- | --- |
| `server` | answers method calls (the `@` menu, the panel) | a process beside the app — the app's own executable as Node 22, **with your account's rights** |
| `panel` | a page as a tab in the main tab row or a split pane; each plugin with a page gets its own header button | a sandboxed frame on `climanager-plugin://` — opaque origin, no app API |
| `mentions` | a group in the Chat `@` menu; picking a row puts its `text` in the message box (nothing is sent) | answered by the server's `mentions.search` |

The contract lives in the app: [docs/architecture/plugins.md](https://github.com/woorichicken/CLI_manager/blob/main/docs/architecture/plugins.md)
(manifest, server lines, panel bridge, install and update) and the reasons in
[decision 0016](https://github.com/woorichicken/CLI_manager/blob/main/docs/decisions/0016-plugins-run-trusted-beside-the-app.md).
A working example: [`tests/fixtures/plugins/hello-todos`](https://github.com/woorichicken/CLI_manager/tree/main/tests/fixtures/plugins/hello-todos).
If this file and those disagree, they are right.

## Steps

```bash
P=<this skill>/scripts
node $P/new-plugin.mjs <folder> --id <id> --name "<Name>" [--title "<Tab title>"] [--no-panel] [--no-mentions] [--network api.example.com]
node $P/check-plugin.mjs <folder> --run --call <method>[='{"json":1}']   # 0 pass · 1 the app would refuse or trip · 2 usage
```

1. **Scaffold** — an empty folder only. You get `server.mjs` (a dependency-free readline loop that ends when stdin closes)
   and `panel/` (calls the server every 5 s).
2. **Edit** — add server methods; call them from the panel with `window.climanager.call('<method>', params)`.
3. **Check** — `check-plugin.mjs --run`: the manifest rules (a copy of the app's parser; `manifest.test.mjs` compares the two
   when `CLIMANAGER_REPO` points at an app checkout), that `server` and `panel.entry` are real files inside the folder (no link
   out), the 5,000-file cap, then it starts the server: `mentions.search` within 1.5 s, `--call` within 15 s, an `error` for an
   unknown method, and **ending within 2 s of stdin closing**.
4. **In the app** — CLI Manager 1.40.0 or later. Settings › Plugins: turn the global switch on (off by default) → From a
   folder… → read the warnings and file list → Install. The plugin's header button opens its tab. After editing, press
   **Restart** on its row (a folder plugin runs where it is). Its log — the server's stderr and any non-JSON stdout, last 200
   lines — is on that row.
5. **Share** — push the folder to GitHub; others install `owner/repo` (pinned to a commit) and use Check for update to see the
   diff before moving. That path copies the plugin folder only and runs no `npm install` or build — bundle anything you import
   from outside the folder.

## Panel feedback — reading it and answering (app 1.48+)

The person picks a spot in your panel with the speech-bubble button in the plugin's tab header (or your panel's own
`window.climanager.feedback.open()`) and writes one line. One item = the spot (CSS selector and its text, plus a picture
when the app could take one) + the person's words + the plugin's last 20 log lines at that moment + the time + the plugin
version (folder or pinned commit). It is kept on this Mac only (`userData/plugin-feedback/<id>/`); the plugin folder and the
panel cannot read it. A folder install has it on by default; a GitHub pin only when the manifest says `"feedback": true`
(`false` turns it off). An agent reaches it through the Control API, so the API must be on (Settings > Agents). An app older
than 1.48 answers 404 on these routes — `GET /v1/plugins` shows a `feedback` field when it is there.

1. **List** — MCP `plugin_feedback_list({ plugin_id, open_only: true })`, or `GET /v1/plugins/<id>/feedback?open=1`. Find the
   element in the panel code with `target.selector`, open the PNG at `capturePath` when there is one, read `log` for the error.
2. **Say you took it** — `plugin_feedback_working({ plugin_id, feedback_id })` (REST `POST …/feedback/<fid>/working`). The
   person's list shows "Agent working" with your session's name — it comes from the `X-Caller-Session` header, which `clim`
   and the app's terminals send.
3. **Fix it** — the panel or server code.
4. **Restart** — a folder plugin runs where it is, so the Restart button on its row (or the tab header) starts the new code.
   There is no API for Restart: ask the person, or run `check-plugin.mjs --run` first. Then read the log
   (`plugin_log`, `GET /v1/plugins/<id>/log`) to see there is no new error.
5. **Done** — `plugin_feedback_done({ plugin_id, feedback_id, note })` (REST `POST …/done` with `{ note }`). The note is one or
   two lines on what you changed; it shows under the item in the person's list. If it is not right the person reopens it. A done
   item cannot go back to working or done by itself — `409 feedback_done`.

## Rules

- **The server has your rights.** Keep secrets in the server, never in the panel. List where data goes in `network` — the
  person reads it before installing; the panel's `connect-src` is exactly that list (the server is not limited, so the list is
  a disclosure, not a wall).
- **End when stdin closes.** A timer or a watcher (`setInterval`, `fs.watch`) keeps Node alive — call `process.exit(0)` on
  `close`. A fourth exit inside a minute turns the plugin off and Settings shows why.
- **Start as a view.** Buttons that change state should call an existing command when the person presses them; do not write
  files other tools share.
- **Never solve or fill CAPTCHAs** in a plugin — show that it is the person's turn.
- Links inside the panel do not navigate the frame; open things through a server method.
- Plugins are Mac-only for now; the phone page does not show them.
- The timing checks can wobble on a very busy machine — if one fails, run it once more before you change code.
