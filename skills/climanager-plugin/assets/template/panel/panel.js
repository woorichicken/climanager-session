// The panel runs in a sandboxed frame (opaque origin, no window.api). It reaches its own server only:
// window.climanager.call(method, params) → the server's answer. Network is limited to the manifest's "network".
const list = document.getElementById('list')
const error = document.getElementById('error')

async function refresh() {
    try {
        const items = await window.climanager.call('items.list')
        list.replaceChildren(...items.map((item) => {
            const row = document.createElement('li')
            row.textContent = item.detail ? `${item.label} — ${item.detail}` : item.label
            return row
        }))
        error.hidden = true
    } catch (problem) {
        error.textContent = problem.message
        error.hidden = false
    }
}

refresh()
setInterval(refresh, 5000)
