// The rules CLI Manager applies to climanager-plugin.json (app 1.40.0, src/main/plugins/pluginManifest.ts).
// A copy, not an import — people writing plugins do not have the app's source. manifest.test.mjs compares this copy
// with the app's file when a checkout is on this machine, so the two cannot drift silently.

const ID = /^[a-z0-9][a-z0-9-]{1,39}$/
const MAX_NAME = 60
const MAX_DESCRIPTION = 300
const MAX_TITLE = 40
const MAX_NETWORK = 16
const SERVER_EXTENSIONS = /\.(js|mjs|cjs|ts|mts|cts)$/
const PANEL_EXTENSIONS = /\.html?$/

const oneLine = (value) => value.replace(/\s+/g, ' ').trim()

/** A relative path inside the plugin's folder: plain segments, no dot folders. */
export function pluginRelativePath(value) {
    if (typeof value !== 'string' || value.length === 0 || value.length > 300) return null
    const clean = value.replace(/^\.\//, '')
    if (clean.includes('\\') || clean.includes('\0') || clean.startsWith('/')) return null
    const segments = clean.split('/')
    return segments.every((segment) => segment !== '' && !segment.startsWith('.')) ? segments.join('/') : null
}

/** `https://host[:port]` (a bare host means https), or `http://` on localhost / 127.0.0.1. No path, wildcard or query. */
export function pluginNetworkOrigin(value) {
    if (typeof value !== 'string' || value.length > 200) return null
    const raw = value.trim()
    const withScheme = /^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`
    let url
    try {
        url = new URL(withScheme)
    } catch {
        return null
    }
    if (url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) return null
    if (!/^[a-z0-9.-]+$/i.test(url.hostname) || url.hostname.startsWith('.')) return null
    if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return null
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.origin
}

const text = (value, max) => (typeof value === 'string' && oneLine(value).length > 0 ? oneLine(value).slice(0, max) : null)

/** → { manifest } or { error } — the same message the app shows in Settings › Plugins. */
export function parsePluginManifest(raw) {
    let data
    try {
        data = JSON.parse(raw)
    } catch (error) {
        return { error: `climanager-plugin.json is not valid JSON (${error.message.slice(0, 80)})` }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: 'climanager-plugin.json is not a JSON object' }
    const obj = data
    if (typeof obj.id !== 'string' || !ID.test(obj.id)) return { error: '"id" must be 2–40 lowercase letters, digits or dashes' }
    const name = text(obj.name, MAX_NAME)
    if (!name) return { error: '"name" is missing' }
    const version = text(obj.version, 40)
    if (!version) return { error: '"version" is missing' }

    let requiresApp = null
    if (obj.requires !== undefined) {
        const requires = obj.requires
        const range = requires && typeof requires === 'object' ? requires.climanager : undefined
        if (range !== undefined) {
            if (typeof range !== 'string' || parseRange(range) === null) return { error: '"requires.climanager" must look like ">=1.40.0", "^1.40.0" or "1.40.0"' }
            requiresApp = range.trim()
        }
    }

    let server = null
    if (obj.server !== undefined && obj.server !== null) {
        server = pluginRelativePath(obj.server)
        if (!server || !SERVER_EXTENSIONS.test(server)) return { error: '"server" must be a .js, .mjs, .cjs or .ts file inside the plugin folder' }
    }

    let panel = null
    if (obj.panel !== undefined && obj.panel !== null) {
        const p = obj.panel
        const entry = p && typeof p === 'object' ? pluginRelativePath(p.entry) : null
        if (!entry || !PANEL_EXTENSIONS.test(entry)) return { error: '"panel.entry" must be an .html file inside the plugin folder' }
        panel = { title: text(p.title, MAX_TITLE) ?? name, entry }
    }

    let mentions = null
    if (obj.mentions !== undefined && obj.mentions !== null) {
        const m = obj.mentions
        if (!server) return { error: '"mentions" needs a "server" to answer them' }
        mentions = { title: (m && typeof m === 'object' ? text(m.title, MAX_TITLE) : null) ?? name }
    }

    const network = []
    if (obj.network !== undefined) {
        if (!Array.isArray(obj.network) || obj.network.length > MAX_NETWORK) return { error: `"network" must be a list of at most ${MAX_NETWORK} origins` }
        for (const entry of obj.network) {
            const origin = pluginNetworkOrigin(entry)
            if (!origin) return { error: `"network" entry ${JSON.stringify(entry).slice(0, 60)} is not an https origin (or http on localhost)` }
            if (!network.includes(origin)) network.push(origin)
        }
    }

    let feedback = null
    if (obj.feedback !== undefined && obj.feedback !== null) {
        if (typeof obj.feedback !== 'boolean') return { error: '"feedback" must be true or false' }
        feedback = obj.feedback
    }

    return {
        manifest: { id: obj.id, name, version, description: text(obj.description, MAX_DESCRIPTION) ?? '', requiresApp, server, panel, mentions, network, feedback }
    }
}

const parseVersion = (value) => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(value.trim())
    return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null
}
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

function parseRange(value) {
    const match = /^\s*(>=|\^|=)?\s*(v?\d+\.\d+\.\d+)\s*$/.exec(value)
    if (!match) return null
    const version = parseVersion(match[2])
    if (!version) return null
    return { op: match[1] ?? '=', version }
}

/** Whether an app version meets the plugin's range (the three forms the manifest accepts). */
export function versionSatisfies(appVersion, range) {
    const app = parseVersion(appVersion)
    const wanted = parseRange(range)
    if (!app || !wanted) return false
    const { op, version } = wanted
    if (op === '=') return compare(app, version) === 0
    if (op === '>=') return compare(app, version) >= 0
    if (compare(app, version) < 0) return false
    return version[0] > 0 ? app[0] === version[0] : app[0] === 0 && app[1] === version[1]
}
