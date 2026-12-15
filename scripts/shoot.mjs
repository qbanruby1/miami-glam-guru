import { mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const out = '/opt/cursor/artifacts'
mkdirSync(out, { recursive: true })
const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })

async function shot(name) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
  if (overflow) console.error('OVERFLOW', name)
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log('saved', name, 'overflow', overflow)
}

await page.goto(`${base}/`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.includes('Private Client Access'))
const leaked = await page.evaluate(() => /IDENTITY & MISSION|8-Point Procedure/.test(document.body.innerText))
if (leaked) console.error('SIGN-IN LEAKED GUIDE TEXT')
await shot('signin')

await page.goto(`${base}/?preview=1`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.includes('Emi'))
await page.waitForFunction(() => document.body.innerText.includes('Grade A'), { timeout: 8000 })
await shot('home')

await page.goto(`${base}/?preview=1&view=edit`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.includes('1. IDENTITY & MISSION'))
await page.evaluate(() => window.scrollTo(0, 0))
const section = await page.$('.guide-section button')
if (section) await section.click()
const opened = await page.evaluate(() => document.body.innerText.includes('You are Miami Glam Guru'))
if (!opened) console.error('GUIDE SECTION DID NOT OPEN')
await page.evaluate(() => window.scrollTo(0, 0))
await shot('guide')

await page.goto(`${base}/?preview=1&view=atelier`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.includes('Procedure dossier'))
await shot('tools')

await page.goto(`${base}/?preview=1&view=atelier&tool=budget`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.toLowerCase().includes('new budget'))
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('New budget'))
  button?.click()
})
await page.waitForSelector('input[name="procedure_cost"]')
await page.$eval('input[name="procedure_cost"]', (el) => {
  const field = el
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(field, '1000')
  field.dispatchEvent(new Event('input', { bubbles: true }))
})
const budget = await page.evaluate(() => ({
  value: document.querySelector('input[name="procedure_cost"]')?.value ?? '',
  total: document.querySelector('[data-total]')?.getAttribute('data-total') ?? '',
}))
if (budget.total !== '1200') {
  console.error('BUDGET', JSON.stringify(budget))
  process.exitCode = 1
} else {
  console.log('budget total ok')
}

await page.goto(`${base}/?preview=1&view=academy`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.includes('Maison Biscayne Beauty Academy'))
await page.waitForFunction(() => document.body.innerText.includes('101C.01 Healthy Body and Mind'))
await page.waitForFunction(() => document.body.innerText.includes("Wood's Lamp"))
await shot('academy')

await page.goto(`${base}/?preview=1`, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.body.innerText.includes('Emi'))
const dark = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((button) => button.textContent === 'Dark'))
await dark.asElement()?.click()
await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark')
await shot('home-dark')

await browser.close()
