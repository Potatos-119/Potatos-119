// Builds assets/languages.svg: a "Most Used Languages" card from the
// language byte counts of the user's public, non-fork repositories.
// Run: node scripts/languages.mjs   (GITHUB_TOKEN is optional, raises the rate limit)
import { writeFile, mkdir } from 'node:fs/promises'

const USER = process.env.PROFILE_USER || 'Potatos-119'
const TOP = 8
const SKIP = new Set([USER]) // the profile repo itself

const COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', CSS: '#663399',
  Python: '#3572A5', Go: '#00ADD8', Shell: '#89e051', PowerShell: '#012456',
  Swift: '#F05138', Java: '#b07219', 'C#': '#178600', C: '#555555', 'C++': '#f34b7d',
  Rust: '#dea584', PHP: '#4F5D95', Ruby: '#701516', Dart: '#00B4AB', Kotlin: '#A97BFF',
  SCSS: '#c6538c', Vue: '#41b883', Svelte: '#ff3e00', GLSL: '#5686a5', Lua: '#000080',
  Dockerfile: '#384d54', Makefile: '#427819', SQL: '#e38c00', PLpgSQL: '#336790',
}

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-languages-card' }
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`

async function get(url) {
  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
  return res.json()
}

const repos = await get(`https://api.github.com/users/${USER}/repos?type=owner&per_page=100`)
const totals = {}
for (const repo of repos) {
  if (repo.fork || repo.private || SKIP.has(repo.name)) continue
  const langs = await get(repo.languages_url)
  for (const [lang, bytes] of Object.entries(langs)) totals[lang] = (totals[lang] || 0) + bytes
}

const sum = Object.values(totals).reduce((a, b) => a + b, 0)
if (sum === 0) throw new Error('No language data found')
const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, TOP)
const topSum = top.reduce((a, [, b]) => a + b, 0)
const items = top.map(([name, bytes]) => ({
  name,
  pct: (bytes / topSum) * 100,
  color: COLORS[name] || '#8b949e',
}))

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const W = 340, PAD = 25, BAR_W = W - PAD * 2
const rows = Math.ceil(items.length / 2)
const H = 95 + rows * 26

let x = PAD
const bar = items.map(it => {
  const w = (it.pct / 100) * BAR_W
  const seg = `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="8" fill="${it.color}"/>`
  x += w
  return seg
}).join('')

const list = items.map((it, i) => {
  const col = i % 2, row = Math.floor(i / 2)
  const lx = PAD + col * 150, ly = 92 + row * 26
  return `<g transform="translate(${lx} ${ly})" class="row" style="animation-delay:${150 + i * 120}ms">
    <circle cx="5" cy="-4" r="5" fill="${it.color}"/>
    <text x="16" y="0" class="lang">${esc(it.name)} ${it.pct.toFixed(2)}%</text>
  </g>`
}).join('\n  ')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Most used languages">
  <style>
    .title { font: 600 18px 'Segoe UI', Ubuntu, Helvetica, Arial, sans-serif; fill: #70a5fd; }
    .lang { font: 400 12px 'Segoe UI', Ubuntu, Helvetica, Arial, sans-serif; fill: #38bdae; }
    .row { opacity: 0; animation: fade .4s ease-in-out forwards; }
    @keyframes fade { to { opacity: 1 } }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="#1a1b27" stroke="#e4e2e2" stroke-opacity="0.9"/>
  <text x="${PAD}" y="35" class="title">Most Used Languages</text>
  <defs><clipPath id="bar"><rect x="${PAD}" y="0" width="${BAR_W}" height="8" rx="4"/></clipPath></defs>
  <g transform="translate(0 55)" clip-path="url(#bar)">${bar}</g>
  ${list}
</svg>
`

await mkdir('assets', { recursive: true })
await writeFile('assets/languages.svg', svg)
console.log(items.map(i => `${i.name} ${i.pct.toFixed(2)}%`).join(', '))
