#!/usr/bin/env node
// Make a plugin folder from the template: climanager-plugin.json + server.mjs + panel/.
//   node new-plugin.mjs <folder> --id <id> --name "<Name>" [--title "<Panel title>"] [--description "…"]
//                       [--no-panel] [--no-mentions] [--no-server] [--network host[,host…]]
// Exit: 0 made · 1 refused (folder not empty, bad manifest) · 2 usage
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePluginManifest } from './manifest.mjs'

const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'template')
const args = process.argv.slice(2)
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined }
const has = (name) => args.includes(`--${name}`)
const folder = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null
const id = opt('id')
const name = opt('name')
if (!folder || !id || !name) {
    console.error('usage: new-plugin.mjs <folder> --id <id> --name "<Name>" [--title …] [--description …] [--no-panel] [--no-mentions] [--no-server] [--network host,…]')
    process.exit(2)
}
if (existsSync(folder) && readdirSync(folder).length > 0) {
    console.error(`refused: ${folder} is not empty — pick a new folder`)
    process.exit(1)
}

const title = opt('title') ?? name
const manifest = JSON.parse(readFileSync(join(TEMPLATE, 'climanager-plugin.json'), 'utf8'))
Object.assign(manifest, { id, name, description: opt('description') ?? `${name} for CLI Manager.` })
manifest.panel.title = title
manifest.mentions.title = title
if (has('no-panel')) manifest.panel = null
if (has('no-mentions') || has('no-server')) manifest.mentions = null
if (has('no-server')) manifest.server = null
manifest.network = (opt('network') ?? '').split(',').map((v) => v.trim()).filter(Boolean)
for (const key of Object.keys(manifest)) if (manifest[key] === null) delete manifest[key]

const json = `${JSON.stringify(manifest, null, 2)}\n`
const parsed = parsePluginManifest(json)
if ('error' in parsed) {
    console.error(`refused: ${parsed.error}`)
    process.exit(1)
}

mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'climanager-plugin.json'), json)
if (manifest.server) cpSync(join(TEMPLATE, 'server.mjs'), join(folder, 'server.mjs'))
if (manifest.panel) {
    cpSync(join(TEMPLATE, 'panel'), join(folder, 'panel'), { recursive: true })
    const html = join(folder, 'panel', 'index.html')
    writeFileSync(html, readFileSync(html, 'utf8').replaceAll('__TITLE__', title.replace(/[<&>"]/g, '')))
    if (!manifest.server) {
        // a panel without a server cannot call anything — keep the page static
        writeFileSync(join(folder, 'panel', 'panel.js'), '// No server in this plugin: window.climanager.call has nothing to answer it.\n')
    }
} else {
    rmSync(join(folder, 'panel'), { recursive: true, force: true })
}
console.log(`made ${folder}`)
console.log(`next: node ${join(dirname(fileURLToPath(import.meta.url)), 'check-plugin.mjs')} ${folder} --run`)
