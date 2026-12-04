const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]

$('#menu').onclick = (e) => {
  const open = $('#nav').classList.toggle('open')
  e.currentTarget.setAttribute('aria-expanded', open)
}
$('#theme').onclick = () => {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme = dark ? 'light' : 'dark'
  try { localStorage.setItem('theme', root.dataset.theme) } catch {}
}
$$('.copy').forEach((b) => (b.onclick = async () => {
  try { await navigator.clipboard.writeText($('code', b.closest('figure')).textContent); b.textContent = 'Copied' }
  catch { b.textContent = 'Select and copy' }
  setTimeout(() => (b.textContent = 'Copy'), 1600)
}))

// Search
const dialog = $('#search'), q = $('#q'), hits = $('#hits')
const openSearch = () => { dialog.showModal(); q.select(); run() }
function run() {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean)
  const found = window.SEARCH.map((e) => {
    const head = `${e.page} ${e.heading}`.toLowerCase(), all = `${head} ${e.text.toLowerCase()}`
    return words.every((w) => all.includes(w)) ? { e, score: words.filter((w) => head.includes(w)).length } : null
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8)
  hits.replaceChildren(...found.map(({ e }) => {
    const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small')
    a.href = e.url; a.textContent = e.heading; s.textContent = e.page; a.append(s); li.append(a)
    a.onclick = () => dialog.close()
    return li
  }))
  if (!found.length) hits.innerHTML = '<li class="empty">No match. Try a function name or error code.</li>'
}
$('#open-search').onclick = openSearch
q.oninput = run
dialog.onclick = (e) => e.target === dialog && dialog.close()
dialog.onkeydown = (e) => {
  const links = $$('a', hits), i = links.indexOf(document.activeElement)
  if (e.key === 'ArrowDown') { e.preventDefault(); links[Math.min(i + 1, links.length - 1)]?.focus() }
  if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? links[i - 1] : q).focus() }
  if (e.key === 'Enter' && document.activeElement === q) links[0]?.click()
}
addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName)
  if (!dialog.open && ((e.key === '/' && !typing) || (e.key === 'k' && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); openSearch() }
})

// Error explorer
const tabs = $$('[role=tab]')
const select = (tab) => tabs.forEach((t) => {
  t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1
  document.getElementById(t.getAttribute('aria-controls')).hidden = t !== tab
})
tabs.forEach((t, i) => {
  t.onclick = () => select(t)
  t.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; select(n); n.focus() }
  }
})
if (tabs.length) select(tabs.find((t) => t.getAttribute('aria-selected') === 'true'))

// Setup builder
if ($('#workflows')) {
  const render = () => {
    const picked = new Set($$('#workflows input:checked').map((i) => i.value))
    const store = picked.has('read') || picked.has('write')
    $('#out-plist').textContent = store || picked.has('form')
      ? '<key>NSContactsUsageDescription</key>\n<string>Explain why your app needs this.</string>' : 'Nothing to add.'
    const names = [...(store ? ['READ_CONTACTS'] : []), ...(picked.has('write') ? ['WRITE_CONTACTS'] : [])]
    $('#out-manifest').textContent = names.map((n) => `<uses-permission android:name="android.permission.${n}" />`).join('\n') || 'Nothing to add.'
  }
  $$('#workflows input').forEach((i) => (i.onchange = render))
  render()
}

// Mark the section being read
const toc = $$('aside a')
if (toc.length) {
  const mark = () => {
    let current = toc[0]
    for (const a of toc) if (document.getElementById(a.hash.slice(1)).getBoundingClientRect().top < 120) current = a
    toc.forEach((a) => a.toggleAttribute('aria-current', a === current))
  }
  addEventListener('scroll', mark, { passive: true }); mark()
}
