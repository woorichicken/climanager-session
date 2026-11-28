#!/usr/bin/env node
/**
 * init-team — copy the empty team-folder skeleton (../template) into a folder.
 *
 *   node init-team.mjs --dir ~/.climanager/chief [--dry-run] [--json]
 *
 * Never overwrites: a file that already exists is kept and listed as "kept", so running it again
 * on a folder the chief has been writing in is safe. No dependencies, no network.
 *
 * Exit codes: 0 ok · 1 the target (or a path inside it) is a file where a folder is needed, or a
 * symlink · 2 usage error.
 */
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const EXIT = { OK: 0, TARGET: 1, USAGE: 2 }
const TEMPLATE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'template')
const USAGE = 'usage: node init-team.mjs --dir <folder> [--dry-run] [--json]'

function parseArgs(argv) {
  const args = { dir: null, dryRun: false, json: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dir') args.dir = argv[++i] ?? null
    else if (arg === '--dry-run') args.dryRun = true
    else if (arg === '--json') args.json = true
    else if (arg === '--help' || arg === '-h') return { help: true }
    else throw new UsageError(`unknown option: ${arg}`)
  }
  if (!args.dir) throw new UsageError('--dir is required')
  return args
}

class UsageError extends Error {}
class TargetError extends Error {}

/** `~` is not expanded when the path is quoted in the shell, so expand it here. */
function expandHome(path) {
  if (path === '~') return homedir()
  if (path.startsWith('~/')) return join(homedir(), path.slice(2))
  return path
}

/** Every file under the template, as paths relative to it. */
function listTemplateFiles(dir, base = dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...listTemplateFiles(full, base))
    else if (entry.isFile()) files.push(relative(base, full))
  }
  return files.sort()
}

/** Refuse symlinks and files where we need a folder — following one could write outside the target. */
function checkFolder(path) {
  if (!existsSync(path)) return
  const stat = lstatSync(path)
  if (stat.isSymbolicLink()) throw new TargetError(`is a symlink: ${path}`)
  if (!stat.isDirectory()) throw new TargetError(`is a file, not a folder: ${path}`)
}

export function planTeamFolder(targetDir, templateDir = TEMPLATE_DIR) {
  const target = resolve(expandHome(targetDir))
  checkFolder(target)
  const plan = []
  for (const file of listTemplateFiles(templateDir)) {
    const dest = join(target, file)
    // Check every folder between the target and the file, not only the target itself.
    let folder = dirname(dest)
    const folders = []
    while (folder.length > target.length) { folders.push(folder); folder = dirname(folder) }
    folders.forEach(checkFolder)
    if (existsSync(dest)) {
      if (lstatSync(dest).isSymbolicLink()) throw new TargetError(`is a symlink: ${dest}`)
      plan.push({ file, action: 'kept' })
    } else {
      plan.push({ file, action: 'create' })
    }
  }
  return { target, plan }
}

export function applyTeamFolder({ target, plan }, templateDir = TEMPLATE_DIR) {
  for (const { file, action } of plan) {
    if (action !== 'create') continue
    const dest = join(target, file)
    mkdirSync(dirname(dest), { recursive: true })
    // COPYFILE_EXCL: fail instead of overwriting if something appeared since the plan was made.
    copyFileSync(join(templateDir, file), dest, 1)
  }
}

function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(`${error.message}\n${USAGE}`)
    return EXIT.USAGE
  }
  if (args.help) { console.log(USAGE); return EXIT.OK }

  let result
  try {
    result = planTeamFolder(args.dir)
    if (!args.dryRun) applyTeamFolder(result)
  } catch (error) {
    if (error instanceof TargetError) { console.error(`refused: ${error.message}`); return EXIT.TARGET }
    throw error
  }

  const created = result.plan.filter((p) => p.action === 'create').length
  const kept = result.plan.length - created
  if (args.json) {
    console.log(JSON.stringify({ target: result.target, dryRun: args.dryRun, created, kept, files: result.plan }))
  } else {
    for (const { file, action } of result.plan) {
      console.log(`${action === 'create' ? (args.dryRun ? 'would create' : 'created') : 'kept'}  ${file}`)
    }
    console.log(`${args.dryRun ? 'dry run — nothing written. ' : ''}${result.target}: ${created} ${args.dryRun ? 'to create' : 'created'}, ${kept} kept`)
  }
  return EXIT.OK
}

// Run only as a command, not when the tests import it.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main()
}
