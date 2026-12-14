// Peek site. Live data from the Peek API; on any failure the page says "Couldn't load", never a number.
const API = 'https://peek-cyan.vercel.app'
// Where the download buttons point. Set this to the public release once one exists.
const APK_URL = 'https://github.com/ahmardchain/peek/releases/latest'
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
const SOL = 'So11111111111111111111111111111111111111112'
const FAIL = "Couldn't load"

document.querySelectorAll('[data-apk]').forEach((a) => (a.href = APK_URL))

// Nav border once scrolled.
const nav = document.querySelector('.nav')
const onNav = () => nav.classList.toggle('scrolled', scrollY > 8)
addEventListener('scroll', onNav, { passive: true })
onNav()

// Reveal on scroll.
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))),
  { rootMargin: '0px 0px -12% 0px' },
)
document.querySelectorAll('.reveal').forEach((el, i) => {
  el.style.transitionDelay = `${(i % 3) * 80}ms`
  io.observe(el)
})

// ---- Verdict: same rules as app/src/verdict (thresholds.ts, verdict.ts) ----
const T = { realMinLiquidityUsd: 100_000, copycatLiquidityMultiple: 10, riskLowLiquidityUsd: 10_000, riskYoungPoolHours: 24, riskLowTx24h: 50 }
const shortMint = (m) => (m.length > 10 ? `${m.slice(0, 4)}…${m.slice(-4)}` : m)
const usd = (n) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}k` : `$${n.toFixed(0)}`
const ageText = (h) => (h < 1 ? 'less than an hour' : h < 48 ? `${Math.floor(h)} hours` : `${Math.floor(h / 24)} days`)

function liquidityOf(c) {
  if (c.liquidityUsd !== null) return c.liquidityUsd
  const known = (c.pools || []).map((p) => p.reserveUsd).filter((r) => r !== null)
  return known.length ? known.reduce((a, b) => a + b, 0) : null
}
function poolAgeHours(c) {
  const t = Date.parse(c.pools?.[0]?.createdAt ?? '')
  return Number.isFinite(t) ? Math.max(0, (Date.now() - t) / 3_600_000) : null
}

function verdict(c) {
  const sym = c.symbol ? `$${c.symbol.toUpperCase()}` : 'this token'
  const listed = !!c.coingeckoCoinId
  const liq = liquidityOf(c)
  const age = poolAgeHours(c)
  const base = { liq, age, listed }

  if (!listed && c.sameName) {
    const listedTwin = c.sameName.filter((t) => t.coingeckoCoinId).sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0]
    const bigger = c.sameName.find((t) => t.liquidityUsd > T.copycatLiquidityMultiple * Math.max(liq ?? 0, 1))
    const twin = listedTwin ?? bigger
    if (twin) {
      const reasons = listedTwin
        ? [`The ${sym} listed on CoinGecko is ${shortMint(listedTwin.mint)}. This one is not listed.`]
        : [`Another ${sym} (${shortMint(bigger.mint)}) has ${usd(bigger.liquidityUsd)} liquidity, more than ${T.copycatLiquidityMultiple}× this one.`]
      const unlisted = c.sameName.filter((t) => !t.coingeckoCoinId).length + 1
      reasons.push(`${c.sameName.length + 1} tokens on Solana use the name ${sym}; ${unlisted} are not listed on CoinGecko.`)
      return { ...base, label: 'Copycat', reasons }
    }
  }

  const risks = []
  if (liq !== null && liq < T.riskLowLiquidityUsd) risks.push(`Only ${usd(liq)} of liquidity.`)
  if (age !== null && age < T.riskYoungPoolHours) risks.push(`Its top pool is ${ageText(age)} old.`)
  if (c.info?.mintAuthority === 'set') risks.push('Mint authority is not renounced: more tokens can be minted.')
  if (c.info?.freezeAuthority === 'set') risks.push('Freeze authority is set: tokens in your wallet can be frozen.')
  const tx = c.pools?.[0]?.tx24h
  if (tx !== null && tx !== undefined && tx < T.riskLowTx24h) risks.push(`Only ${tx} trades in its top pool in 24h.`)

  if (listed && liq !== null && liq >= T.realMinLiquidityUsd) {
    const reasons = [`Listed on CoinGecko with ${usd(liq)} of liquidity.`]
    if (age !== null) reasons.push(`Top pool is ${ageText(age)} old.`)
    for (const r of risks) if (r.startsWith('Mint') || r.startsWith('Freeze')) reasons.push(r)
    return { ...base, label: 'Real', reasons }
  }
  if (risks.length >= 2) return { ...base, label: 'Risky', reasons: risks }

  const reasons = []
  if (liq === null) reasons.push('CoinGecko has no liquidity data for this token.')
  if (!listed) reasons.push('Not listed on CoinGecko.')
  else if (liq !== null && liq < T.realMinLiquidityUsd)
    reasons.push(`Listed on CoinGecko, but only ${usd(liq)} of liquidity (Real needs ${usd(T.realMinLiquidityUsd)}).`)
  if (c.sameName === null) reasons.push('Could not search for same-name tokens.')
  reasons.push(...risks)
  for (const m of c.missing || []) reasons.push(`Missing: ${m}.`)
  return { ...base, label: 'Unknown', reasons }
}

// ---- Live data ----
const $ = (id) => document.getElementById(id)
async function get(path) {
  const res = await fetch(API + path)
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

get(`/check/${SKR}`)
  .then((c) => {
    // Prefer the verdict the server computed; fall back to the same rules here.
    const sv = c.verdict
    const v = sv ? { label: sv.label, reasons: sv.reasons, liq: sv.liquidityUsd, age: sv.ageDays === null ? null : sv.ageDays * 24, listed: sv.listed } : verdict(c)
    $('vcSym').textContent = c.symbol ? c.symbol.toUpperCase() : shortMint(SKR)
    const badge = $('vcBadge')
    badge.textContent = v.label
    badge.className = `badge ${v.label}`
    $('vcLiq').textContent = v.liq === null ? FAIL : usd(v.liq)
    $('vcAge').textContent = v.age === null ? FAIL : ageText(v.age)
    $('vcListed').textContent = v.listed ? 'Listed' : 'Not listed'
    $('vcReasons').replaceChildren(
      ...v.reasons.slice(0, 3).map((r) => Object.assign(document.createElement('li'), { textContent: r })),
    )
    if (c.sameName) {
      $('sameCount').textContent = String(c.sameName.length + 1)
      const listedCount = c.sameName.filter((t) => t.coingeckoCoinId).length + (c.coingeckoCoinId ? 1 : 0)
      const sym = (c.symbol || 'SKR').toUpperCase()
      $('sameLabel').textContent = `token${c.sameName.length ? 's' : ''} on Solana use the symbol ${sym} right now. ${listedCount} listed on CoinGecko.`
    } else {
      $('sameCount').textContent = '–'
      $('sameLabel').textContent = FAIL
    }
  })
  .catch(() => {
    $('vcSym').textContent = 'SKR'
    $('vcBadge').textContent = FAIL
    for (const id of ['vcLiq', 'vcAge', 'vcListed']) $(id).textContent = '–'
    $('vcReasons').replaceChildren(Object.assign(document.createElement('li'), { textContent: FAIL }))
    $('sameCount').textContent = '–'
    $('sameLabel').textContent = FAIL
  })

get(`/watch?mints=${SOL},${SKR}`)
  .then((rows) => {
    for (const [mint, id] of [[SOL, 'mvSOL'], [SKR, 'mvSKR']]) {
      const el = $(id).querySelector('.mv')
      const r = rows.find((x) => x.mint === mint)
      if (!r || r.change24hPct === null) { el.textContent = FAIL; el.className = 'mv err'; continue }
      const p = r.change24hPct
      el.textContent = `${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(2)}% 24h`
      el.className = `mv ${p >= 0 ? 'up' : 'down'}`
    }
  })
  .catch(() => document.querySelectorAll('.mover .mv').forEach((el) => ((el.textContent = FAIL), (el.className = 'mv err'))))

// ---- Pinned scroll demo ----
const demo = document.querySelector('.demo')
const phone = $('demoPhone')
const steps = [...document.querySelectorAll('.steps li')]
const typed = $('typed')
const STEPS = steps.length
let last = -1

function fit() {
  // Keep the phone inside the viewport on short desktop screens.
  if (innerWidth > 900) phone.style.setProperty('--s', Math.min(1, (innerHeight - 80) / 640).toFixed(3))
  else phone.style.removeProperty('--s')
}

function onDemo() {
  const r = demo.getBoundingClientRect()
  const total = demo.offsetHeight - innerHeight
  const p = Math.min(1, Math.max(0, -r.top / total))
  const f = p * STEPS
  const step = Math.min(STEPS - 1, Math.floor(f))
  if (step !== last) {
    phone.dataset.step = String(step)
    steps.forEach((li, i) => li.classList.toggle('on', i === step))
    last = step
  }
  // Paste step: the address types in as you scroll.
  const t = step < 2 ? 0 : step > 2 ? 1 : Math.min(1, (f - 2) * 1.6)
  typed.textContent = SKR.slice(0, Math.round(SKR.length * t))
}

let ticking = false
addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(() => { onDemo(); ticking = false }) }
}, { passive: true })
addEventListener('resize', () => { fit(); onDemo() })
fit()
onDemo()
