// CLI Manager plugin server: one JSON object per line on stdin, one answer per line on stdout.
// Anything else you print (stdout that is not an answer, and all of stderr) is the plugin's log in Settings › Plugins.
// The process ends when stdin closes — the app closes it when the plugin is turned off or the app quits.
import { createInterface } from 'node:readline'

const items = [
    { id: 'a1', label: 'First item', detail: 'from the template' },
    { id: 'a2', label: 'Second item', detail: null }
]

const methods = {
    // The Chat @ menu: at most 8 rows are used, answer within 1.5 s or the group is left out for that keystroke
    'mentions.search': ({ query }) =>
        items
            .filter((item) => item.label.toLowerCase().includes(String(query ?? '').toLowerCase()))
            .map((item) => ({ id: item.id, label: item.label, detail: item.detail ?? undefined, text: `[item ${item.id}] ${item.label}` })),
    // Called by the panel through window.climanager.call('items.list') — 15 s limit
    'items.list': () => items
}

console.error(`${process.env.CLIMANAGER_PLUGIN_ID ?? 'plugin'} server started`)

const lines = createInterface({ input: process.stdin })
lines.on('line', async (line) => {
    let request
    try {
        request = JSON.parse(line)
    } catch {
        return
    }
    const method = methods[request.method]
    try {
        if (!method) throw new Error(`unknown method ${request.method}`)
        const result = await method(request.params ?? {})
        process.stdout.write(`${JSON.stringify({ id: request.id, result })}\n`)
    } catch (error) {
        process.stdout.write(`${JSON.stringify({ id: request.id, error: { message: String(error?.message ?? error) } })}\n`)
    }
})
lines.on('close', () => process.exit(0))
