#!/usr/bin/env node
// Check a plugin folder the way CLI Manager will read it, and (with --run) talk to its server like the app does.
//   node check-plugin.mjs <folder> [--run] [--call <method>[=<json params>]]… [--app-version 1.40.0]
// Exit: 0 all pass (warnings allowed) · 1 something the app would refuse or trip on · 2 usage
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { parsePluginManifest, versionSatisfies } from './manifest.mjs'

export const MENTIONS_TIMEOUT_MS = 1500 // the app leaves the @ group out after this
export const CALL_TIMEOUT_MS = 15000 // a panel call
export const STDIN_EXIT_MS = 2000 // the app sends SIGKILL 2 s after SIGTERM; a server must end on its own when stdin closes
export const MAX_FILES = 5000 // install refuses more (node_modules is not counted)
const MAX_MENTION_ROWS = 8

export async function checkPlugin(folder, { run = false, calls = [], appVersion = null } = {}) {
    const results = []
    const pass = (what) => results.push({ level: 'pass', what })
    const warn = (what) => results.push({ level: 'warn', what })
    const fail = (what) => results.push({ level: 'fail', what })
    const root = resolve(folder)
    const file = join(root, 'climanager-plugin.json')
    if (!existsSync(file)) {
        fail('no climanager-plugin.json in the folder')
        return results
    }
    const parsed = parsePluginManifest(readFileSync(file, 'utf8'))
    if ('error' in parsed) {
        fail(`manifest: ${parsed.error}`)
        return results
    }
    const m = parsed.manifest
    pass(`manifest: ${m.id} ${m.version} — server ${m.server ?? 'none'} · panel ${m.panel?.entry ?? 'none'} · @ ${m.mentions ? m.mentions.title : 'none'} · network ${m.network.length ? m.network.join(' ') : 'none'}`)
    if (!m.requiresApp) warn('no "requires.climanager" — older apps without plugins ignore it anyway; ">=1.40.0" says what you tested')
    else if (appVersion && !versionSatisfies(appVersion, m.requiresApp)) fail(`requires ${m.requiresApp}, app is ${appVersion} — the plugin stays off`)

    const realRoot = realpathSync(root)
    for (const [label, rel] of [['server', m.server], ['panel.entry', m.panel?.entry]]) {
        if (!rel) continue
        const target = join(root, rel)
        if (!existsSync(target)) {
            fail(`${label} ${rel} does not exist`)
            continue
        }
        const real = realpathSync(target)
        if (real !== realRoot && !real.startsWith(realRoot + sep)) fail(`${label} ${rel} is a link that leaves the folder`)
        else if (!statSync(real).isFile()) fail(`${label} ${rel} is not a file`)
        else pass(`${label} ${rel} is a file inside the folder`)
    }

    let count = 0
    const walk = (dir) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            if (entry.name === 'node_modules' || entry.name === '.git') continue
            if (entry.isDirectory()) walk(join(dir, entry.name))
            else count++
        }
    }
    walk(root)
    if (count > MAX_FILES) fail(`${count} files (node_modules not counted) — install refuses more than ${MAX_FILES}`)
    else pass(`${count} files`)
    if (m.server && /\.(ts|mts|cts)$/.test(m.server)) warn('a TypeScript server runs with Node type stripping — imports of packages need a bundle or a shipped node_modules')
    if (m.network.some((o) => o.startsWith('http:'))) warn('an http origin on this machine — fine for a local service, shown to the person before install')

    if (run) {
        if (!m.server) warn('--run: no server to run')
        else await runServer(root, m, calls, { pass, warn, fail })
    }
    return results
}

async function runServer(root, m, calls, { pass, warn, fail }) {
    const data = mkdtempSync(join(tmpdir(), 'plugin-data-'))
    const child = spawn(process.execPath, [m.server], {
        cwd: root,
        env: { ...process.env, CLIMANAGER_PLUGIN_ID: m.id, CLIMANAGER_PLUGIN_DIR: root, CLIMANAGER_PLUGIN_DATA: data, CLIMANAGER_APP_VERSION: '1.40.0' },
        stdio: ['pipe', 'pipe', 'pipe']
    })
    const pending = new Map()
    const log = []
    let exited = null
    child.on('exit', (code, signal) => { exited = { code, signal, at: Date.now() } })
    child.stderr.on('data', (b) => log.push(String(b)))
    createInterface({ input: child.stdout }).on('line', (line) => {
        let msg
        try { msg = JSON.parse(line) } catch { log.push(line); return }
        const waiter = msg && typeof msg === 'object' ? pending.get(msg.id) : undefined
        if (waiter) { pending.delete(msg.id); waiter(msg) } else log.push(line)
    })
    let nextId = 1
    const call = (method, params, timeout) => new Promise((done) => {
        const id = nextId++
        const started = Date.now()
        const timer = setTimeout(() => { pending.delete(id); done({ timeout: true, ms: Date.now() - started }) }, timeout)
        pending.set(id, (msg) => { clearTimeout(timer); done({ msg, ms: Date.now() - started }) })
        child.stdin.write(`${JSON.stringify({ id, method, params })}\n`)
    })
    try {
        await new Promise((r) => setTimeout(r, 300))
        if (exited) { fail(`server exited at start (code ${exited.code}) — log: ${log.join('').trim().slice(-300)}`); return }
        if (m.mentions) {
            const r = await call('mentions.search', { query: '', session: null }, MENTIONS_TIMEOUT_MS)
            if (r.timeout) fail(`mentions.search did not answer in ${MENTIONS_TIMEOUT_MS} ms — the @ group would be left out`)
            else if (r.msg.error) fail(`mentions.search answered an error: ${r.msg.error.message}`)
            else if (!Array.isArray(r.msg.result)) fail('mentions.search must answer a list of { id?, label, detail?, text? }')
            else {
                const bad = r.msg.result.filter((row) => !row || typeof row.label !== 'string' || !row.label.trim())
                if (bad.length) fail(`mentions.search: ${bad.length} row(s) without a "label"`)
                else pass(`mentions.search answered ${r.msg.result.length} row(s) in ${r.ms} ms`)
                if (r.msg.result.length > MAX_MENTION_ROWS) warn(`${r.msg.result.length} rows — the app uses the first ${MAX_MENTION_ROWS}`)
            }
        }
        for (const spec of calls) {
            const eq = spec.indexOf('=')
            const method = eq >= 0 ? spec.slice(0, eq) : spec
            let params = {}
            if (eq >= 0) { try { params = JSON.parse(spec.slice(eq + 1)) } catch { fail(`--call ${method}: params are not JSON`); continue } }
            const r = await call(method, params, CALL_TIMEOUT_MS)
            if (r.timeout) fail(`${method} did not answer in ${CALL_TIMEOUT_MS / 1000} s — a panel call would fail`)
            else if (r.msg.error) warn(`${method} answered an error: ${r.msg.error.message}`)
            else pass(`${method} answered in ${r.ms} ms: ${JSON.stringify(r.msg.result).slice(0, 120)}`)
        }
        const unknown = await call('__climanager_check_unknown__', {}, 3000)
        if (unknown.timeout) warn('an unknown method got no answer — answer { id, error: { message } } so the panel is not left waiting 15 s')
        else if (!unknown.msg.error) warn('an unknown method did not answer with "error"')
        else pass('an unknown method answers with "error"')
        const closedAt = Date.now()
        child.stdin.end()
        while (!exited && Date.now() - closedAt < STDIN_EXIT_MS) await new Promise((r) => setTimeout(r, 50))
        if (!exited) fail(`server kept running ${STDIN_EXIT_MS} ms after stdin closed — end when stdin closes (a timer keeps Node alive)`)
        else pass(`server ended ${exited.at - closedAt} ms after stdin closed`)
    } finally {
        if (!exited) child.kill('SIGKILL')
        rmSync(data, { recursive: true, force: true })
    }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)
if (isMain) {
    const args = process.argv.slice(2)
    const folder = args[0] && !args[0].startsWith('--') ? args[0] : null
    if (!folder) {
        console.error('usage: check-plugin.mjs <folder> [--run] [--call <method>[=<json>]]… [--app-version x.y.z]')
        process.exit(2)
    }
    const calls = []
    args.forEach((a, i) => { if (a === '--call' && args[i + 1]) calls.push(args[i + 1]) })
    const v = args.indexOf('--app-version')
    const results = await checkPlugin(folder, { run: args.includes('--run'), calls, appVersion: v >= 0 ? args[v + 1] : null })
    const mark = { pass: 'PASS', warn: 'WARN', fail: 'FAIL' }
    for (const r of results) console.log(`  ${mark[r.level]}  ${r.what}`)
    const failed = results.filter((r) => r.level === 'fail').length
    console.log(failed ? `\n${failed} problem(s) — the app would refuse or trip on these.` : `\nOK — install with Settings › Plugins › From a folder… (${relative(process.cwd(), resolve(folder)) || '.'})`)
    process.exit(failed ? 1 : 0)
}
