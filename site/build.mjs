// `bun site/build.mjs` renders the documentation into docs/ (served by GitHub Pages).
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import pages from './pages.mjs'

const out = new URL('../docs/', import.meta.url)
mkdirSync(new URL('assets/', out), { recursive: true })
const order = ['Begin', 'Understand', 'Reference', 'Build']
const sorted = order.flatMap((g) => pages.filter((p) => p.group === g))
const slugify = (s) => s.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const text = (s) => s.replace(/<button[^>]*>.*?<\/button>|<fieldset.*?<\/fieldset>/gs, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const search = []

sorted.forEach((page, i) => {
  const toc = []
  const body = page.body.replace(/<h2(?: id="([^"]+)")?>(.*?)<\/h2>/g, (_, id, label) => {
    id ||= slugify(label); toc.push([id, label]); return `<h2 id="${id}"><a href="#${id}">${label}</a></h2>`
  })
  const href = `${page.slug}.html`
  body.split(/(?=<h2 )/).forEach((part) => {
    const id = part.match(/^<h2 id="([^"]+)"/)?.[1]
    const heading = id ? toc.find((t) => t[0] === id)[1] : page.lead
    search.push({ page: page.nav, heading: text(heading), url: id ? `${href}#${id}` : href, text: text(part) })
  })
  const nav = order.map((g) => `<p>${g}</p><ul>${sorted.filter((p) => p.group === g).map((p) => `<li><a href="${p.slug}.html"${p === page ? ' aria-current="page"' : ''}>${p.nav}</a></li>`).join('')}</ul>`).join('')
  const step = (p, label, cls) => p ? `<a class="${cls}" href="${p.slug}.html"><small>${label}</small>${p.nav}</a>` : '<span></span>'
  writeFileSync(new URL(href, out), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${page.slug === 'index' ? 'nitro-ui-contacts' : `${page.nav} · nitro-ui-contacts`}</title>
<meta name="description" content="${page.lead}">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Schibsted+Grotesk:ital,wght@0,400..900;1,400&display=swap">
<link rel="stylesheet" href="assets/site.css">
<script>try{const t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch{}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
<button type="button" id="menu" aria-expanded="false" aria-controls="nav">Menu</button>
<a class="brand" href="index.html"><img src="assets/icon.svg" alt="" width="24" height="24">nitro-ui-contacts</a>
<button type="button" id="open-search">Search <kbd>/</kbd></button>
<button type="button" id="theme">Theme</button>
<a href="https://www.npmjs.com/package/nitro-ui-contacts">npm</a>
<a href="https://github.com/trentiums/nitro-ui-contacts">GitHub</a>
</header>
<div class="shell">
<nav id="nav" aria-label="Documentation">${nav}<ul class="ext"><li><a href="https://github.com/trentiums/nitro-ui-contacts">GitHub</a></li><li><a href="https://www.npmjs.com/package/nitro-ui-contacts">npm</a></li></ul></nav>
<main id="main">
<div class="opener"><h1>${page.title}</h1><p>${page.lead}</p></div>
<article>
${body}
<div class="steps">${step(sorted[i - 1], 'Previous', 'prev')}${step(sorted[i + 1], 'Next', 'next')}</div>
</article>
<footer>MIT licensed. Portions adapted from <a href="https://github.com/morenoh149/react-native-contacts">react-native-contacts</a>.</footer>
</main>
<aside aria-label="On this page">${toc.length ? `<p>On this page</p><ul>${toc.map(([id, l]) => `<li><a href="#${id}">${l}</a></li>`).join('')}</ul>` : ''}</aside>
</div>
<dialog id="search" aria-label="Search the documentation"><input type="search" id="q" placeholder="Search the docs" aria-label="Search the docs" autocomplete="off"><ul id="hits"></ul></dialog>
<script src="assets/search-index.js"></script>
<script src="assets/site.js"></script>
</body>
</html>
`)
})
writeFileSync(new URL('assets/search-index.js', out), `window.SEARCH=${JSON.stringify(search)}\n`)
for (const f of ['site.css', 'site.js', 'icon.svg']) copyFileSync(new URL(f, import.meta.url), new URL(`assets/${f}`, out))
writeFileSync(new URL('.nojekyll', out), '')
console.log(`built ${sorted.length} pages`)
