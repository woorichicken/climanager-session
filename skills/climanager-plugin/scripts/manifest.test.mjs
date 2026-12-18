// node --test scripts/*.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { parsePluginManifest, pluginNetworkOrigin, versionSatisfies } from './manifest.mjs'
import { checkPlugin } from './check-plugin.mjs'

const here = new URL('.', import.meta.url).pathname
const base = { id: 'demo-plug', name: 'Demo', version: '0.1.0' }
const cases = [
    base,
    { ...base, id: 'A' },
    { ...base, id: '-x' },
    { ...base, id: 'x'.repeat(41) },
    { ...base, name: '  ' },
    { ...base, version: undefined },
    { ...base, requires: { climanager: '>=1.40.0' } },
    { ...base, requires: { climanager: '~1.40' } },
    { ...base, server: 'dist/server.js' },
    { ...base, server: '../server.js' },
    { ...base, server: '.hidden/server.js' },
    { ...base, server: 'server.py' },
    { ...base, server: 'server.ts' },
    { ...base, panel: { entry: 'panel/index.html' } },
    { ...base, panel: { entry: '/abs/index.html' } },
    { ...base, panel: { title: 'T', entry: 'panel/page.txt' } },
    { ...base, mentions: { title: 'M' } },
    { ...base, server: 's.mjs', mentions: { title: 'M' } },
    { ...base, network: ['api.example.com', 'https://api.example.com:8443', 'http://localhost:3000'] },
    { ...base, network: ['http://example.com'] },
    { ...base, network: ['https://example.com/path'] },
    { ...base, network: ['*.example.com'] },
    { ...base, network: Array.from({ length: 17 }, (_, i) => `h${i}.example.com`) },
    { ...base, description: ` multi\n line \t text ${'x'.repeat(400)}` },
    { ...base, feedback: true },
    { ...base, feedback: false },
    { ...base, feedback: null },
    { ...base, feedback: 'yes' }
]

test('the rules match what the app documents', () => {
    assert.ok('manifest' in parsePluginManifest(JSON.stringify(base)))
    assert.match(parsePluginManifest(JSON.stringify(cases[1])).error, /"id"/)
    assert.match(parsePluginManifest(JSON.stringify(cases[9])).error, /"server"/)
    assert.match(parsePluginManifest(JSON.stringify(cases[16])).error, /needs a "server"/)
    assert.equal(pluginNetworkOrigin('api.example.com'), 'https://api.example.com')
    assert.equal(pluginNetworkOrigin('http://example.com'), null)
    assert.equal(versionSatisfies('1.40.0', '>=1.40.0'), true)
    assert.equal(versionSatisfies('1.39.1', '>=1.40.0'), false)
    assert.equal(versionSatisfies('2.0.0', '^1.40.0'), false)
    assert.match(parsePluginManifest('{').error, /not valid JSON/)
})

test('"feedback" is true, false or absent — the copy keeps it as null when absent', () => {
    assert.equal(parsePluginManifest(JSON.stringify(base)).manifest.feedback, null)
    assert.equal(parsePluginManifest(JSON.stringify(cases[24])).manifest.feedback, true)
    assert.equal(parsePluginManifest(JSON.stringify(cases[25])).manifest.feedback, false)
    assert.equal(parsePluginManifest(JSON.stringify(cases[26])).manifest.feedback, null)
    assert.match(parsePluginManifest(JSON.stringify(cases[27])).error, /"feedback" must be true or false/)
})

// The copy must say what the app says. Runs only with CLIMANAGER_REPO=<a checkout of the app>.
const repo = process.env.CLIMANAGER_REPO ?? ''
const appFile = join(repo, 'src/main/plugins/pluginManifest.ts')
test('the copy answers like the app for every case', { skip: (!repo || !existsSync(appFile)) && 'set CLIMANAGER_REPO to an app checkout' }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pm-'))
    const copy = join(dir, 'pm.mts')
    copyFileSync(appFile, copy)
    const script = `import { parsePluginManifest, versionSatisfies } from ${JSON.stringify(copy)}
const cases = JSON.parse(process.argv[1]); const versions = JSON.parse(process.argv[2])
console.log(JSON.stringify({ m: cases.map((c) => parsePluginManifest(c)), v: versions.map(([a, r]) => versionSatisfies(a, r)) }))`
    const raws = cases.map((c) => JSON.stringify(c)).concat(['{', '[]', 'null'])
    const versions = [['1.40.0', '>=1.40.0'], ['1.40.0', '^1.39.0'], ['0.3.1', '^0.3.0'], ['0.4.0', '^0.3.0'], ['1.40.0', '1.40.0'], ['1.40.1', '=1.40.0']]
    const out = execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', script, JSON.stringify(raws), JSON.stringify(versions)], { encoding: 'utf8' })
    const app = JSON.parse(out)
    assert.deepEqual(raws.map((r) => parsePluginManifest(r)), app.m)
    assert.deepEqual(versions.map(([a, r]) => versionSatisfies(a, r)), app.v)
})

const make = (files) => {
    const dir = mkdtempSync(join(tmpdir(), 'plug-'))
    for (const [name, body] of Object.entries(files)) {
        mkdirSync(join(dir, name, '..'), { recursive: true })
        writeFileSync(join(dir, name), body)
    }
    return dir
}
const manifest = (extra) => JSON.stringify({ ...base, server: 'server.mjs', mentions: { title: 'M' }, ...extra })
const levels = (results) => results.map((r) => r.level)

test('the template passes the whole check, server included', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'tpl-')), 'p')
    const made = spawnSync(process.execPath, [join(here, 'new-plugin.mjs'), dir, '--id', 'demo-plug', '--name', 'Demo'], { encoding: 'utf8' })
    assert.equal(made.status, 0, made.stderr)
    const results = await checkPlugin(dir, { run: true, calls: ['items.list'] })
    assert.deepEqual(levels(results).filter((l) => l !== 'pass'), [], JSON.stringify(results))
    // refuses a folder that is not empty
    assert.equal(spawnSync(process.execPath, [join(here, 'new-plugin.mjs'), dir, '--id', 'demo-plug', '--name', 'Demo']).status, 1)
})

test('missing files and links out of the folder fail', async () => {
    const dir = make({ 'climanager-plugin.json': manifest({ panel: { entry: 'panel/index.html' } }) })
    let results = await checkPlugin(dir)
    assert.equal(levels(results).filter((l) => l === 'fail').length, 2)
    const outside = make({ 'evil.mjs': '' })
    symlinkSync(join(outside, 'evil.mjs'), join(dir, 'server.mjs'))
    results = await checkPlugin(dir)
    assert.ok(results.some((r) => r.level === 'fail' && /leaves the folder/.test(r.what)))
})

test('a server that ignores stdin closing, answers slowly or not at all is caught', async () => {
    const timer = make({
        'climanager-plugin.json': manifest(),
        'server.mjs': `import { createInterface } from 'node:readline'
setInterval(() => {}, 1000)
createInterface({ input: process.stdin }).on('line', (l) => { const r = JSON.parse(l); setTimeout(() => process.stdout.write(JSON.stringify({ id: r.id, result: [] }) + '\\n'), r.method === 'mentions.search' ? 1800 : 0) })`
    })
    const results = await checkPlugin(timer, { run: true })
    const fails = results.filter((r) => r.level === 'fail').map((r) => r.what)
    assert.ok(fails.some((w) => /did not answer in 1500/.test(w)), fails.join('\n'))
    assert.ok(fails.some((w) => /kept running/.test(w)), fails.join('\n'))
    const crash = make({ 'climanager-plugin.json': manifest(), 'server.mjs': 'process.exit(3)' })
    assert.ok((await checkPlugin(crash, { run: true })).some((r) => r.level === 'fail' && /exited at start/.test(r.what)))
})

test('the app version gate', async () => {
    const dir = make({ 'climanager-plugin.json': JSON.stringify({ ...base, requires: { climanager: '>=1.40.0' } }) })
    assert.ok((await checkPlugin(dir, { appVersion: '1.39.1' })).some((r) => r.level === 'fail' && /stays off/.test(r.what)))
    assert.ok(!(await checkPlugin(dir, { appVersion: '1.40.0' })).some((r) => r.level === 'fail'))
    assert.equal(JSON.parse(readFileSync(join(dir, 'climanager-plugin.json'), 'utf8')).id, 'demo-plug')
})
