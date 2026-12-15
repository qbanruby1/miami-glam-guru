import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'

const fontDir = 'node_modules/@fontsource/playfair-display/files'
const fontFile = readdirSync(fontDir).find((file) => file === 'playfair-display-latin-600-normal.woff')
if (!fontFile) throw new Error('Playfair font file was not found.')
const fontUrl = pathToFileURL(join(process.cwd(), fontDir, fontFile)).href

function tile(maskable) {
  const inset = maskable ? 86 : 46
  const crest = maskable ? 250 : 300
  return `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Playfair; src: url('${fontUrl}') format('woff'); font-weight: 600; }
    html, body { margin: 0; width: 512px; height: 512px; overflow: hidden; }
    .tile {
      width: 512px; height: 512px; position: relative;
      background:
        radial-gradient(420px 280px at 20% 0%, rgba(62,200,196,.45), transparent 60%),
        radial-gradient(360px 240px at 100% 10%, rgba(224,122,106,.28), transparent 55%),
        linear-gradient(180deg, #f7f4ef, #e7f4f3 70%, #f6f3ee);
      color: #161616;
    }
    .frame { position: absolute; inset: ${inset}px; border: 1px solid rgba(22,22,22,.45); }
    .frame:before { content: ""; position: absolute; inset: 7px; border: 1px solid #c5ccd3; }
    .crest { position: absolute; left: 50%; top: 50%; width: ${crest}px; height: ${crest}px; transform: translate(-50%, -50%); }
    svg { width: 100%; height: 100%; }
  </style>
  <div class="tile">
    <div class="frame"></div>
    <div class="crest">
      <svg viewBox="0 0 80 80">
        <path d="M10 62 V34 A30 30 0 0 1 70 34 V62" fill="none" stroke="#161616" stroke-width="1.1"/>
        <path d="M16 62 V36 A24 24 0 0 1 64 36 V62" fill="none" stroke="#e07a6a" stroke-width=".8"/>
        <text x="40" y="50" text-anchor="middle" font-family="Playfair, serif" font-size="18" letter-spacing="1.6" fill="#161616">MGG</text>
      </svg>
    </div>
  </div>`
}

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
await page.setViewport({ width: 512, height: 512, deviceScaleFactor: 1 })

async function shoot(maskable) {
  await page.setContent(tile(maskable), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  return page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 512, height: 512 } })
}

mkdirSync('public/icons', { recursive: true })
const regular = await shoot(false)
const maskable = await shoot(true)
writeFileSync('public/icons/icon-512.png', regular)
writeFileSync('public/icons/icon-maskable-512.png', maskable)
await sharp(regular).resize(192, 192).png().toFile('public/icons/icon-192.png')
await sharp(regular).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png')
await browser.close()
console.log('Wrote PWA icons.')
