// node --test scripts/init-team.test.mjs   (run from skills/climanager-team)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'init-team.mjs')
const TEMPLATE = join(dirname(SCRIPT), '..', 'template')

function templateFiles(dir = TEMPLATE) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? templateFiles(join(dir, e.name)) : [relative(TEMPLATE, join(dir, e.name))]).sort()
}

function run(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'init-team-'))
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) }
}

test('creates every template file in a new folder, with the same content', () => {
  const s = scratch()
  try {
    const target = join(s.dir, 'chief')
    const r = run(['--dir', target, '--json'])
    assert.equal(r.code, 0, r.err)
    const report = JSON.parse(r.out)
    const expected = templateFiles()
    assert.equal(report.created, expected.length)
    assert.equal(report.kept, 0)
    for (const file of expected) {
      assert.equal(readFileSync(join(target, file), 'utf8'), readFileSync(join(TEMPLATE, file), 'utf8'), file)
    }
  } finally { s.done() }
})

test('a second run keeps files the chief has edited', () => {
  const s = scratch()
  try {
    const target = join(s.dir, 'chief')
    assert.equal(run(['--dir', target]).code, 0)
    writeFileSync(join(target, 'ME.md'), 'edited by the chief\n')
    const r = run(['--dir', target, '--json'])
    assert.equal(r.code, 0, r.err)
    const report = JSON.parse(r.out)
    assert.equal(report.created, 0)
    assert.equal(report.kept, templateFiles().length)
    assert.equal(readFileSync(join(target, 'ME.md'), 'utf8'), 'edited by the chief\n')
  } finally { s.done() }
})

test('only missing files are added to a folder that already has some', () => {
  const s = scratch()
  try {
    const target = join(s.dir, 'chief')
    mkdirSync(join(target, 'roles'), { recursive: true })
    writeFileSync(join(target, 'roles', 'chief.md'), 'mine\n')
    const report = JSON.parse(run(['--dir', target, '--json']).out)
    assert.equal(report.kept, 1)
    assert.equal(report.created, templateFiles().length - 1)
    assert.equal(readFileSync(join(target, 'roles', 'chief.md'), 'utf8'), 'mine\n')
  } finally { s.done() }
})

test('--dry-run writes nothing', () => {
  const s = scratch()
  try {
    const target = join(s.dir, 'chief')
    const r = run(['--dir', target, '--dry-run'])
    assert.equal(r.code, 0, r.err)
    assert.match(r.out, /would create {2}README\.md/)
    assert.equal(existsSync(target), false)
  } finally { s.done() }
})

test('refuses a target that is a file', () => {
  const s = scratch()
  try {
    const target = join(s.dir, 'chief')
    writeFileSync(target, 'not a folder')
    const r = run(['--dir', target])
    assert.equal(r.code, 1)
    assert.match(r.err, /is a file/)
  } finally { s.done() }
})

test('refuses a symlinked target and a symlinked folder inside it, writing nothing through them', () => {
  const s = scratch()
  try {
    const elsewhere = join(s.dir, 'elsewhere')
    mkdirSync(elsewhere)
    const linked = join(s.dir, 'linked')
    symlinkSync(elsewhere, linked)
    assert.equal(run(['--dir', linked]).code, 1)

    const target = join(s.dir, 'chief')
    mkdirSync(target)
    symlinkSync(elsewhere, join(target, 'roles'))
    const r = run(['--dir', target])
    assert.equal(r.code, 1)
    assert.match(r.err, /symlink/)
    assert.deepEqual(readdirSync(elsewhere), [])
  } finally { s.done() }
})

test('usage errors exit 2', () => {
  assert.equal(run([]).code, 2)
  assert.equal(run(['--dir']).code, 2)
  assert.equal(run(['--dir', 'x', '--force']).code, 2)
})

test('the template holds no personal paths or secrets', () => {
  const text = templateFiles().map((f) => readFileSync(join(TEMPLATE, f), 'utf8')).join('\n')
  assert.doesNotMatch(text, /\/(?:Users|home)\/[A-Za-z0-9._-]+\//)
  assert.doesNotMatch(text, /(?:sk-|ghp_|xox[bp]-)[A-Za-z0-9]/)
  execFileSync(process.execPath, ['--check', SCRIPT])
})
