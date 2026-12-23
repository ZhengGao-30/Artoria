import { Table, KNIGHTS, ORDER, COLOR, CH, backwards } from './scene.js'
import { plan, WHO } from './plan.js'
import { SAY, LANG } from './text.js'
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)]
const NARROW = matchMedia('(max-width: 760px), (max-aspect-ratio: 19/20)')
const root = document.documentElement,
  live = root.classList.contains('live')
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const NAME = {
  artoria: SAY.names.artoria,
  claude: 'Claude',
  gpt: 'GPT',
  gemini: 'Gemini',
  grok: 'Grok',
  deepseek: 'DeepSeek',
  kimi: 'Kimi'
}
const BASE = new URL('..', import.meta.url).href // both pages share one set of files

/* ---------- which chapter is on screen, so that the other language opens at the same one ---------- */
const chapters = $$('main > section')
const here = () => {
  const m = innerHeight / 2,
    hit = (e) => {
      const b = e.getBoundingClientRect()
      return b.top <= m && b.bottom > m
    },
    s = chapters.find(hit)
  if (!s) {
    return scrollY > 200 ? 'get' : ''
  }
  if (s.id === 'knights') {
    if (!root.classList.contains('live')) {
      return $$('.page').find(hit)?.id ?? s.id
    }
    const b = s.getBoundingClientRect()
    return ORDER[Math.min(5, Math.floor(clamp(-b.top / (b.height - innerHeight)) * 6))]
  }
  return s.id === 'top' ? '' : s.id
}
$$('[data-lang]').forEach((a) => {
  const to = a.getAttribute('href'),
    aim = () => {
      const h = here()
      a.href = to + location.search + (h && `#${h}`)
    }
  for (const e of ['pointerdown', 'focus', 'click']) {
    a.addEventListener(e, aim)
  }
})
/** In the live page the six knights share one place on the glass, so their addresses are positions in the scroll. */
const knightAt = (id) => {
  const i = ORDER.indexOf(id),
    s = $('#knights')
  if (i !== -1 && root.classList.contains('live')) {
    scrollTo({
      top: s.offsetTop + ((s.offsetHeight - innerHeight) * (i + 0.5)) / 6,
      behavior: 'instant'
    })
  }
}
addEventListener('hashchange', () => knightAt(location.hash.slice(1)))
if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
  knightAt(location.hash.slice(1))
}

/* ---------- the order form ---------- */
const form = $('#order'),
  task = $('#task'),
  slips = $('#slips'),
  again = $('#again'),
  her = $('#herline')
const tear = (seed) => {
  const r = (i) => {
    const x = Math.sin(seed * 91.7 + i * 12.9898) * 43758.5453
    return x - Math.floor(x)
  }
  return Array.from({ length: 46 }, (_, i) => [
    (i / 45) * 100,
    clamp((r(i) * 0.5 + 0.5 * r(Math.floor(i / 4) + 90)) * 7, 0, 7)
  ])
}
/** A strip's outline: the lower lip of one strip and the upper lip of the next are the same torn line. */
const cut = (up, dn) =>
  `polygon(${[...(up ? up.map(([x, d]) => `${x.toFixed(1)}% ${(7 - d).toFixed(1)}px`) : ['0 0', '100% 0']), ...(dn ? backwards(dn).map(([x, d]) => `${x.toFixed(1)}% calc(100% - ${d.toFixed(1)}px)`) : ['100% 100%', '0 100%'])].join(',')})`
/** CSS matrix that lays a w×h box onto four screen points. */
const lay = (w, h, [p0, p1, p2, p3]) => {
  const ax = p1[0] - p2[0],
    bx = p3[0] - p2[0],
    cx = p0[0] - p1[0] + p2[0] - p3[0],
    ay = p1[1] - p2[1],
    by = p3[1] - p2[1],
    cy = p0[1] - p1[1] + p2[1] - p3[1],
    d = ax * by - bx * ay || 1e-6,
    g = (cx * by - bx * cy) / d,
    k = (ax * cy - cx * ay) / d
  return `matrix3d(${[(p1[0] - p0[0] + g * p1[0]) / w, (p1[1] - p0[1] + g * p1[1]) / w, 0, g / w, (p3[0] - p0[0] + k * p3[0]) / h, (p3[1] - p0[1] + k * p3[1]) / h, 0, k / h, 0, 0, 1, 0, p0[0], p0[1], 0, 1].map((q) => (Math.abs(q) < 1e-9 ? 0 : +q.toPrecision(8))).join(',')})`
}
const mix4 = (a, b, t, up = 0) =>
  a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t) - up])
const rect = (cx, cy, w, h, r) => {
  const c = Math.cos(r),
    n = Math.sin(r)
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h]
  ].map(([x, y]) => [cx + (x * c - y * n) / 2, cy + (x * n + y * c) / 2])
}
$$('[data-task]').forEach((b) =>
  b.addEventListener('click', () => {
    task.value = b.dataset.task
    $$('[data-task]').forEach((x) => x.setAttribute('aria-pressed', x === b))
    task.focus({ preventScroll: true })
  })
)
$('[data-task]').setAttribute('aria-pressed', 'true')
task.addEventListener('input', () =>
  $$('[data-task]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.task === task.value))
)
task.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    form.requestSubmit()
  }
})

/* the order is lifted off the table, torn into strips, each strip turned over and dealt to its knight */
let sheets = [],
  busy = 0,
  stage = null,
  job = null
const SW = 540,
  SH = 156,
  LIP = 7,
  paper = { x: 0, z: -0.3, yaw: 0.05, k: 0.0058 }
const own = new Set(
  $('main').textContent +
    $$('[data-task]')
      .map((b) => b.dataset.task)
      .join('') +
    Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') +
    (LANG === 'en' ? '‘’“”…–—' : '')
)
const mixed = (t) => [...t].some((c) => c.trim() && !own.has(c)) // a character the page's own font does not carry: set the whole line in the system face
const face = () => task.classList.toggle('sys', mixed(task.value))
task.addEventListener('input', face)
/** Chinese breaks between any two characters; a headline should break between words. English breaks at its spaces, which stay as they are. */
const words = (t) => {
  const out = []
  for (const { segment: w } of window.Intl?.Segmenter
    ? new Intl.Segmenter(LANG, { granularity: 'word' }).segment(t)
    : t.split(/(\s+)/).map((segment) => ({ segment }))) {
    if (!w) {
      continue
    }
    if (!w.trim()) {
      out.push(' ')
    } else if (
      out.length &&
      out.at(-1) !== ' ' &&
      (/^[，。、？！：；,.?!’”)」]/.test(w) ||
        (/^[\x21-\x7e]/.test(w) && /[\x21-\x7e]$/.test(out.at(-1).textContent)))
    ) {
      out.at(-1).textContent += w
    } else {
      const western = /^[\x21-\x7e’]+$/.test(w),
        s = document.createElement(w.length < (western ? 17 : 6) ? 'span' : 'bdi')
      /* only a very long word may break */ if (western) {
        s.style.whiteSpace = 'nowrap'
      }
      s.textContent = w
      out.push(s)
    }
  }
  return out
}
const inner = (f) =>
  f.lastElementChild.offsetTop + f.lastElementChild.offsetHeight - f.firstElementChild.offsetTop
const fall = (i, n) => 2.5 + n * 0.1 + i * 0.26
form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const text = task.value.trim()
  if (!text) {
    task.focus()
    return
  }
  const run = ++busy,
    p = plan(text),
    n = p.k.length,
    full = n * (SH - LIP) + LIP
  slips.textContent = ''
  const edges = Array.from({ length: n - 1 }, (_, i) => tear(i + 1))
  her.textContent = SAY.take
  const seen = {}
  let size = 0,
    lead = 0
  sheets = p.k.map((k, i) => {
    const [role, model, may] = SAY.role[k],
      who = WHO[k]
    const li = document.createElement('li')
    li.style.setProperty('--c', COLOR[who])
    li.style.setProperty('--tear', cut(edges[i - 1], edges[i]))
    li.innerHTML =
      '<div class="bk"><b></b><span></span><span><em></em></span><i></i></div><div class="fr" aria-hidden="true"><p></p></div>'
    const c = li.firstChild.children,
      f = li.lastChild.firstChild
    c[0].textContent = role
    c[1].textContent = model
    c[2].firstChild.textContent = SAY.may[may]
    c[3].textContent = SAY.done
    slips.append(li)
    f.append(...words(text))
    f.className = mixed(text) ? 'sys' : ''
    f.style.top = `${-i * (SH - LIP)}px`
    f.style.height = `${full}px`
    if (live) {
      if (!size) {
        for (size = 190; size > 22; size -= 4) {
          f.style.fontSize = `${size}px`
          if (
            f.scrollHeight <= full + 1 &&
            f.scrollWidth <= SW &&
            [...f.children].every((c) => c.offsetLeft + c.offsetWidth <= SW - 26)
          ) {
            break
          }
        }
      }
      f.style.fontSize = `${size}px`
      f.style.lineHeight = lead ||= Math.min(
        1.42,
        (full - 52) /
          Math.max(1, Math.round((f.firstChild ? inner(f) : full) / (size * 1.08))) /
          size
      )
    }
    const nth = (seen[who] = (seen[who] ?? -1) + 1)
    return { li, who, i, n, nth, down: false }
  })
  $('.say-text').classList.add('sent')
  if (!live) {
    form.classList.add('gone')
    sheets.forEach((s) => s.li.classList.add('set'))
    again.hidden = false
    await wait(900)
    sheets.forEach((s) => s.li.classList.add('done'))
    her.textContent = SAY.back(n)
    again.focus({ preventScroll: true })
    return
  }
  const r = form.getBoundingClientRect()
  job = {
    t: 0,
    n,
    full,
    from: [
      [r.left, r.top],
      [r.right, r.top],
      [r.right, r.bottom],
      [r.left, r.bottom]
    ]
  }
  form.inert = true
  stage.wake()
  const until = async (t) => {
    while (run === busy && job && job.t < t) {
      await wait(60)
    }
    return run === busy && !!job
  }
  for (const s of sheets) {
    if (!(await until(fall(s.i, n) + 0.74))) {
      return
    }
    const st = stage.t3.stand[s.who]
    st.bowTo = 0.17
    stage.light(s.who, 1)
    st.run = 0.001
    st.AU.uRunAt.value = 0.5
    stage.wake()
    setTimeout(() => {
      st.bowTo = 0
      stage.wake()
    }, 620)
  }
  if (!(await until(fall(n - 1, n) + 1))) {
    return
  }
  her.textContent = SAY.off(SAY.team[p.team], n, new Set(sheets.map((s) => s.who)).size)
  again.hidden = false
  for (const s of sheets) {
    await wait(900 + s.i * 160)
    if (run !== busy) {
      return
    }
    s.li.classList.add('done')
    if (sheets.filter((q) => q.who === s.who).every((q) => q.li.classList.contains('done'))) {
      stage.light(s.who, 0.35)
    }
  }
  await wait(500)
  if (run !== busy) {
    return
  }
  her.textContent = SAY.tell(n)
})
again.addEventListener('click', () => {
  busy++
  job = null
  slips.textContent = ''
  sheets = []
  form.classList.remove('gone')
  form.inert = false
  form.style.opacity = ''
  $('.say-text').classList.remove('sent')
  again.hidden = true
  her.textContent = SAY.set
  KNIGHTS.forEach((k) => stage?.light(k, 0))
  stage?.wake()
  task.focus({ preventScroll: true })
  task.select()
})

/* ---------- the app itself: one board, two prints ---------- */
const appSec = $('#app'),
  turnBtn = $('#turn'),
  full = $('#full'),
  big = document.createElement('dialog')
let turned = false
const shotOf = (side) => `${BASE}assets/screen/${side ? 'team' : 'desk'}-${LANG}.webp`
function turnBoard() {
  turned = !turned
  appSec.classList.toggle('turned', turned)
  $('.side-a', appSec).hidden = turned
  $('.side-b', appSec).hidden = !turned
  turnBtn.textContent = SAY.turn[+turned]
  full.href = shotOf(turned)
  stage?.t3.turnBoard(turned)
}
turnBtn.addEventListener('click', turnBoard)
big.className = 'big'
big.innerHTML = '<div tabindex="0"><img alt=""></div><button type="button"></button>'
big.lastChild.textContent = SAY.close
document.body.append(big)
big.addEventListener('click', (e) => {
  if (e.target !== big.firstChild.firstChild) {
    big.close()
  }
})
full.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || !big.showModal) {
    return
  }
  e.preventDefault()
  const im = big.firstChild.firstChild
  im.src = full.href
  im.alt = $(`.shot${turned ? '.b' : ''} img`, appSec).alt
  big.setAttribute('aria-label', SAY.big[+turned])
  big.showModal()
  big.firstChild.scrollLeft = 1e4
})

/* ---------- accounts and phone: small working pieces of the app ---------- */
$('#refresh').addEventListener('click', (e) => {
  const b = e.currentTarget
  if (b.disabled) {
    return
  }
  b.disabled = true
  b.textContent = SAY.reading
  $$('#acc .tag').forEach((t, i) => {
    const u = $('u', t),
      q = $('q', t)
    if (t.classList.contains('off')) {
      return
    }
    const v = Math.min(96, +q.textContent + [3, 2, 1][i])
    setTimeout(
      () => {
        u.style.setProperty('--p', v / 100)
        q.textContent = v
        stage?.tapClone(i)
      },
      180 + i * 170
    )
  })
  setTimeout(() => {
    b.disabled = false
    b.textContent = SAY.refresh
  }, 1100)
})
let toDuty = 0
const setTab = (k) => {
  clearTimeout(toDuty)
  $('#pchat').hidden = k !== 'chat'
  $('#pduty').hidden = k !== 'duty'
  $$('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === k))
}
$$('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)))
$('#approve').addEventListener('click', (e) => {
  const b = e.currentTarget,
    a = b.closest('.ask')
  if (a.classList.contains('ok')) {
    return
  }
  a.classList.add('ok')
  b.textContent = SAY.approved
  $('b', a).textContent = SAY.running
  toDuty = setTimeout(() => setTab('duty'), 1100) /* unless another tab is chosen first */
})
const pet = $('.pet video')
new IntersectionObserver(([e]) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }
  if (e.isIntersecting) {
    pet.play().catch(() => {})
  } else {
    pet.pause()
  }
}).observe(pet)

/* ---------- the shot list: one camera, seven positions ---------- */
const WIDE = [
  { az: 0, el: 13.5, dist: 11.8, x: 0, y: 0.4, z: 0, fov: 24, sx: 0, sy: 0.038, blur: 0, fo: 0 },
  { az: 0, el: 56, dist: 14.7, x: 0, y: 0, z: 0, fov: 25, sx: 0.15, sy: -0.066, blur: 0, fo: 0 },
  {
    az: 0,
    el: 6.5,
    dist: 10.5,
    x: -2,
    y: 0.84,
    z: 1.06,
    fov: 13.4,
    sx: 0.085,
    sy: 0,
    blur: 95,
    fo: 0
  },
  {
    az: 0,
    el: 22,
    dist: 13,
    x: 0,
    y: 1.05,
    z: 0.5,
    fov: 15.2,
    sx: -0.15,
    sy: -0.035,
    blur: 44,
    fo: 0
  },
  { az: 0, el: 10, dist: 13, x: 0, y: 0.3, z: 0.9, fov: 19.5, sx: 0, sy: 0.042, blur: 62, fo: 0 },
  { az: -14, el: 58, dist: 11, x: 0, y: 0, z: 0.75, fov: 22, sx: -0.235, sy: 0, blur: 0, fo: 0 },
  { az: 0, el: 59, dist: 42, x: 0, y: 0.26, z: 0, fov: 9.5, sx: 0, sy: -0.018, blur: 0, fo: 0 }
]
const TALL = [
  { az: 0, el: 20, dist: 15, x: 0, y: 0.1, z: -0.1, fov: 27, sx: 0, sy: 0.055, blur: 0, fo: 0 },
  { az: 0, el: 50, dist: 26.4, x: 0, y: 0, z: 0, fov: 27, sx: 0, sy: 0.105, blur: 0, fo: 0 },
  { az: 0, el: 7, dist: 11, x: -2, y: 0.8, z: 1.06, fov: 22, sx: 0.02, sy: 0.15, blur: 80, fo: 0 },
  { az: 0, el: 10, dist: 14, x: 0, y: 1.5, z: 0.7, fov: 19.6, sx: 0, sy: -0.015, blur: 60, fo: 0 },
  { az: 0, el: 21, dist: 15, x: 0, y: 0.3, z: 0.7, fov: 24.6, sx: 0, sy: -0.022, blur: 17, fo: 0 },
  { az: 0, el: 62, dist: 12, x: 0, y: 0, z: 1.42, fov: 22.4, sx: 0, sy: 0, blur: 0, fo: 0 },
  { az: 0, el: 59, dist: 40, x: 0, y: 0.26, z: 0, fov: 16.8, sx: 0, sy: 0.05, blur: 0, fo: 0 }
]
const HERO_W = {
  artoria: [0, -1.45, 0],
  grok: [-1.18, -1.05, 0.1],
  gemini: [1.16, -1, -0.1],
  deepseek: [-2.12, -0.42, 0.2],
  claude: [2.1, -0.42, -0.2],
  kimi: [-2.62, 0.98, 0.3],
  gpt: [2.62, 0.98, -0.3]
}
const HERO_T = {
  artoria: [0, 0.15, 0],
  grok: [-0.82, -0.35, 0.05],
  gemini: [0.86, -0.35, -0.05],
  deepseek: [-1.12, 0.95, 0.16],
  claude: [1.12, 0.95, -0.16],
  kimi: [-0.66, -2.15, 0.05],
  gpt: [0.7, -2.15, -0.05]
}
const BACK = {
  gemini: [2, -1.55, -0.2],
  claude: [2.75, -0.65, -0.4],
  gpt: [1.1, -2.1, 0],
  artoria: [0, -2.35, 0],
  kimi: [-1.1, -2.1, 0],
  deepseek: [-2.75, -0.65, 0.4],
  grok: [-2, -1.55, 0.2]
}
/* behind the board, looking over its top edge: the fourth number lifts them, their feet are out of sight */
const PEEK_W = {
  kimi: [-1.72, -1.5, 0.1, 0.44],
  deepseek: [-1.16, -1.75, 0.06, 0.5],
  grok: [-0.6, -1.6, 0.04, 0.42],
  artoria: [0, -2.3, 0, 0],
  gemini: [0.6, -1.6, -0.04, 0.46],
  claude: [1.14, -1.75, -0.06, 0.5],
  gpt: [1.7, -1.5, -0.1, 0.42]
}
const PEEK_T = {
  kimi: [-1.12, -0.5, 0.12],
  deepseek: [-1, -1.7, 0.1],
  grok: [-0.5, -1.9, 0.05],
  artoria: [0, -2.4, 0],
  gemini: [0.5, -1.9, -0.05],
  claude: [1, -1.7, -0.1],
  gpt: [1.12, -0.5, -0.12]
}
const at = (o) =>
  Object.fromEntries(Object.entries(o).map(([k, [x, z, yaw, y = 0]]) => [k, { x, z, yaw, y }]))

if (live) {
  start().catch((e) => {
    console.warn('table: falling back to stills', e)
    root.classList.replace('live', 'still')
  })
}

async function start() {
  const cs = getComputedStyle(root),
    q = new URLSearchParams(location.search)
  const canvas = $('#stage')
  const t3 = new Table(canvas, {
    base: BASE,
    ground: q.get('g') ? `#${q.get('g')}` : cs.getPropertyValue('--ground').trim(),
    table: q.get('t') ? `#${q.get('t')}` : cs.getPropertyValue('--table').trim()
  })
  const names = $$('#names b'),
    nameEl = $('#name'),
    pages = $$('.page'),
    secs = chapters,
    pins = secs.map((s) => $('.pin', s)),
    hits = {},
    hitBox = $('#hits')
  const S = { T: 0, vT: 0, ang: 0, vAng: 0, stop: 0, intro: 0 }
  let ready = false,
    W = 0,
    H = 0,
    tall = false,
    K = WIDE,
    raf = 0,
    last = 0,
    awake = 0,
    tgt = { T: 0, ang: 0, stop: -1 },
    box = []
  stage = {
    t3,
    wake,
    light(k, v) {
      t3.litTo[KNIGHTS.indexOf(k)] = v
      wake()
    },
    tapClone(i) {
      const c = t3.clones?.[i]
      if (c) {
        t3.poke(c, 0.5, 2.2, 0.5)
      }
      wake()
    }
  }
  t3.kick = () => wake()
  const D = Math.PI / 180
  /** While a phone browser shows its bars the canvas is taller than the window: frame every shot for the part that can be seen. */
  const fit = (list, k) =>
    k > 0.995
      ? list
      : list.map((v) => ({
          ...v,
          fov: (2 * Math.atan(Math.tan((v.fov * D) / 2) / k)) / D,
          sy: v.sy * k + (1 - k) / 2
        }))
  const board = () =>
    t3
      .board(
        t3.boardKind,
        ['desk', 'team'].map(
          (n) => `assets/screen/${n}-${LANG}${t3.boardKind === 'tall' ? '-m' : ''}.webp`
        )
      )
      .then(wake, (e) => console.warn('table: no board', e))
  function measure() {
    W = root.clientWidth
    const probe = canvas.getBoundingClientRect()
    H = Math.round(probe.height) || innerHeight
    tall = NARROW.matches
    K = tall
      ? fit(TALL, pins[0].offsetHeight / H)
      : WIDE.map((v, i) =>
          i === CH.app
            ? {
                ...v,
                fov: (2 * Math.atan(Math.tan((v.fov * D) / 2) * Math.max(1, (1.6 * H) / W))) / D
              }
            : v
        )
    /* the board leaves the words their column in a squarer window */ t3.hero = at(
      tall ? HERO_T : HERO_W
    )
    t3.backRow = at(BACK)
    t3.peek = at(tall ? PEEK_T : PEEK_W)
    t3.boardKind = tall ? 'tall' : 'wide'
    t3.boardPos = tall ? { x: 0, z: 0.7, yaw: 0 } : { x: 0, z: 0.5, yaw: 0.08 }
    if (ready) {
      board()
    }
    t3.clonePos = tall
      ? [
          [-1.02, 0.28, 0.05],
          [0.14, 0.12, 0],
          [-0.42, 1.62, 0.04],
          [0.88, 1.45, -0.06]
        ].map(([x, z, yaw]) => ({ x, z, yaw }))
      : [
          [-2, 1, 0.1],
          [-0.68, 1.16, 0.04],
          [0.68, 1.16, -0.04],
          [2, 1, -0.1]
        ].map(([x, z, yaw]) => ({ x, z, yaw }))
    t3.resize(W, H)
    names.forEach((n) => {
      n.style.setProperty('--ny', `${tall ? 42 : H * 0.03}px`)
      n.style.fontSize = ''
      const w = n.offsetWidth,
        mx = tall
          ? W > H * 0.5
            ? W * 0.79
            : W - 30 /* on a short phone her neighbour stands closer */
          : Math.min(W - 60, W * 0.74)
      if (w > mx) {
        n.style.fontSize = `${(Number.parseFloat(getComputedStyle(n).fontSize) * mx) / w}px`
      }
    })
    box = secs.map((s) => {
      const r = s.getBoundingClientRect()
      return { top: r.top + scrollY, h: r.height }
    })
    read()
    wake()
  }
  /** Scroll says where she should stand; springs get her there. Between the stops of the knights nothing is half-way. */
  function read() {
    const y = scrollY,
      vh = innerHeight
    let T = 0
    for (let i = 1; i < box.length; i++) {
      const b = box[i].top
      const a = b - vh * (i === CH.say ? 0.95 : 0.9),
        e = b + vh * (i === CH.knights ? 0.02 : -0.02)
      T += clamp((y - a) / (e - a))
    }
    tgt.T = T
    const k = box[CH.knights]
    const p = clamp((y - k.top) / (k.h - vh))
    const st = Math.min(5, Math.floor(p * 6))
    tgt.stop = T > 1.45 && T < 2.55 ? st : -1
    const A = (i) => -63 - (90 + 60 * i)
    tgt.ang = T < 1.35 ? 0 : T < 2.6 ? A(st) : -360
    tgt.y = y
  }
  addEventListener(
    'scroll',
    () => {
      read()
      wake()
    },
    { passive: true }
  )
  addEventListener('resize', () => {
    clearTimeout(measure.t)
    measure.t = setTimeout(measure, 120)
  })
  function wake() {
    awake = 24
    if (!ready) {
      return
    }
    if (!raf && !document.hidden) {
      last = 0
      raf = requestAnimationFrame(tick)
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      wake()
    }
  })

  let slow = 0,
    fast = 0
  function tick(now) {
    raf = 0
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
    if (last) {
      pace(now - last)
    }
    last = now
    let moving = false
    {
      const w = 7.5,
        n = 2
      for (let i = 0; i < n; i++) {
        const h = dt / n
        const a = w * w * (tgt.T - S.T) - 2 * w * S.vT
        S.vT += a * h
        S.T += S.vT * h
      }
      if (Math.abs(tgt.T - S.T) > 2e-4 || Math.abs(S.vT) > 2e-3) {
        moving = true
      } else {
        S.T = tgt.T
        S.vT = 0
      }
    }
    {
      // the table has mass: it leaves late, runs a hair past the stop and comes back to it exactly
      const w = 5.4,
        z = 0.78,
        n = 3
      for (let i = 0; i < n; i++) {
        const h = dt / n
        const a = w * w * (tgt.ang - S.ang) - 2 * z * w * S.vAng
        S.vAng += a * h
        S.ang += S.vAng * h
      }
      if (Math.abs(tgt.ang - S.ang) > 0.02 || Math.abs(S.vAng) > 0.1) {
        moving = true
      } else {
        S.ang = tgt.ang
        S.vAng = 0
      }
    }
    if (S.intro < 1) {
      S.intro = Math.min(1, S.intro + dt / 1.5)
      moving = true
    }
    if (job && job.t < 9) {
      job.t += dt
      if (job.hold && job.t > job.hold) {
        job.t = job.hold
      } else if (job.t < fall(job.n, job.n) + 1) {
        moving = true
      }
    }
    if (t3.step(dt)) {
      moving = true
    }
    draw()
    if (moving) {
      awake = 6
    } else {
      awake--
    }
    if (awake > 0) {
      raf = requestAnimationFrame(tick)
    }
  }
  function pace(ms) {
    if (ms > 100 || q.has('fix')) {
      return
    }
    if (ms > 22) {
      slow++
    } else {
      fast++
    }
    if (slow + fast > 50) {
      if (slow > 16 && t3.dpr > 0.8) {
        t3.dpr = Math.max(0.8, t3.dpr - 0.25)
        t3.resize(W, H)
      }
      slow = fast = 0
    }
  }
  const lean = () =>
    ez(clamp(job.t / 0.6)) *
    (1 - ez(clamp((job.t - fall(0, job.n) + 0.1) / 1))) *
    clamp(1 - Math.abs(S.T - 1) * 4) // the lens goes to the paper, then back to the table
  const ez = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  function draw() {
    const T = clamp(S.T, 0, CH.get),
      i = Math.min(CH.get - 1, Math.floor(T)),
      f = ez(T - i),
      a = K[i],
      b = K[i + 1],
      v = t3.view
    for (const k in a) {
      v[k] = lerp(a[k], b[k], f)
    }
    if (i === 1 && !tall) {
      v.el += Math.sin(f * Math.PI) * -4
    }
    t3.angle = S.ang * D
    t3.place(T)
    intro()
    // focus follows the subject: her at the head, then whoever is at the front
    v.focus = v.dist + v.fo + (T < 0.6 ? -0.4 : 0)
    if (T > CH.accounts - 0.5 && T < CH.accounts + 0.6) {
      v.focus = v.dist - (tall ? 0.3 : 0.1)
    }
    if (job) {
      const u = lean()
      v.blur = lerp(v.blur, tall ? 46 : 74, u)
      v.focus = lerp(v.focus, v.dist * 0.62, u)
      v.dist *= 1 - 0.05 * u
    }
    t3.camera()
    if (T > CH.phone + 0.2) {
      KNIGHTS.forEach((k, n) => {
        t3.litTo[n] = 1
      })
    } else if (T > 1.5) {
      KNIGHTS.forEach((k, n) => {
        t3.litTo[n] = ORDER[tgt.stop] === k ? 1 : 0
      })
    } else if (!sheets.length) {
      t3.litTo.fill(0)
    }
    t3.render()
    dom(T)
  }
  function intro() {
    if (S.intro >= 1) {
      return
    }
    ;['artoria', 'grok', 'gemini', 'deepseek', 'gpt', 'kimi', 'claude'].forEach((id, n) => {
      const s = t3.stand[id]
      const k = clamp((S.intro - n * 0.085) / 0.42)
      const d = (1 - k) ** 2.2
      s.y = (s.y || 0) + d * 1.5 * (id === 'artoria' ? 0 : 1)
      s.group.visible = k > 0 || id === 'artoria'
      if (k >= 1 && !s.set) {
        s.set = true
        if (id !== 'artoria') {
          s.vp += n % 2 ? 1.9 : -1.6
        }
      }
    })
  }
  function dom(T) {
    const y = scrollY
    // big type lives behind the canvas and leaves with the hero
    const nk = clamp(T / 0.8)
    nameEl.style.transform = `translate3d(0,${-nk * H * 0.95}px,0)`
    const on = tgt.stop
    names.forEach((n, i) => {
      const o = on === i && S.T > 1.8 && S.T < 2.2
      if (n.on !== o) {
        n.on = o
        const c = getComputedStyle(n),
          now = { opacity: c.opacity, transform: c.transform },
          from = i > (dom.prev ?? -1) ? 1 : -1
        n.an?.cancel() // one name leaves, then the next arrives
        n.an = n.animate(
          o
            ? [
                { opacity: 0, transform: `translate3d(${from * 9}vw,var(--ny),0)` },
                { opacity: 1, transform: 'translate3d(0,var(--ny),0)' }
              ]
            : [now, { opacity: 0, transform: `translate3d(${-from * 5}vw,var(--ny),0)` }],
          {
            duration: o ? 480 : 130,
            delay: o ? 120 : 0,
            easing: o ? 'cubic-bezier(.2,.9,.25,1)' : 'ease-out',
            fill: 'both'
          }
        )
        if (o) {
          dom.prev = i
        }
      }
    })
    $('#names').style.visibility = T > 1.4 && T < 2.6 ? 'visible' : 'hidden'
    pins.forEach((p, i) => {
      const o = Math.abs(T - i) < (Math.abs(tgt.T - i) < 0.5 ? (i === CH.get ? 0.16 : 0.3) : 0.1)
      if (p.on !== o) {
        p.on = o
        p.classList.toggle('in', o)
      }
    })
    {
      const b = box[CH.get],
        py = clamp(y - b.top, 0, b.h - innerHeight) + b.top - y
      const up = Math.min(0, py)
      if (dom.up !== up) {
        dom.up = up
        canvas.style.transform = up ? `translate3d(0,${up}px,0)` : ''
        $('#behind').style.transform = pins[CH.get].style.transform = canvas.style.transform
      }
    }
    pages.forEach((p, i) => {
      const o = on === i && S.T > 1.7 && S.T < 2.4
      if (p.on !== o) {
        p.on = o
        p.classList.toggle('on', o)
      }
    })
    // paper on the table
    {
      const vis = T > 0.55 && T < 1.4,
        out = clamp((T - 1.02) / 0.2),
        u = clamp((1 - T) / 0.45),
        off = u * u * 5.4,
        show = vis ? 1 - out : 0
      if (!job && !tall) {
        form.style.opacity = show
        if (vis) {
          form.style.transform = t3.sheet(
            form.offsetWidth || 360,
            (dom.fh ??= form.offsetHeight),
            paper.x,
            paper.z + off,
            paper.yaw + u * 0.4,
            paper.k
          )
        }
      }
      if (job) {
        deal(job.t, tall ? clamp(1 - Math.abs(T - 1) * 5) : show)
      }
    }
    // tags under the four clones
    if (!tall) {
      const o = clamp(1 - Math.abs(T - CH.accounts) * 2.6)
      if (o > 0 || dom.tg) {
        dom.tg = o > 0
        $$('#acc .tag').forEach((g, i) => {
          const c = t3.clonePos[i],
            p = t3.screen(c.x, -0, c.z + 0.5)
          g.style.opacity = clamp(o * 2.2 - i * 0.3)
          g.style.transform = `translate3d(${(p[0] - 114).toFixed(1)}px,${(p[1] + 14).toFixed(1)}px,0)`
        })
      }
    }
    {
      const hs = $('#handset'),
        vis = T > CH.phone - 0.65 && T < CH.phone + 0.75
      hs.style.opacity = vis ? 1 : 0
      if (vis) {
        const u = clamp((CH.phone - T) / 0.6),
          o = clamp((T - CH.phone) / 0.7)
        const off = u * u * 5 + o * o * 5
        hs.style.transform = t3.sheet(
          390,
          800,
          tall ? 0 : 0,
          (tall ? 1.72 : 0.62) + off,
          tall ? 0 : 0.2 + u * 0.4,
          tall ? 0.004 : 0.0036,
          0.05
        )
      }
    }
    // the board can be turned with a click on it; the button beside it does the same for everyone else
    {
      const s = t3.boards[t3.boardKind],
        vis = !!s && Math.abs(S.T - CH.app) < 0.12 && s.y < 0.05
      boardHit.style.visibility = vis ? 'visible' : 'hidden'
      if (vis) {
        const c = (Math.cos(s.yaw) * s.w) / 2,
          n = (Math.sin(s.yaw) * s.w) / 2,
          p = [
            [-c, n],
            [c, -n]
          ].flatMap(([x, z]) => [
            t3.screen(s.x + x, 0.1, s.z + z),
            t3.screen(s.x + x, s.o.h, s.z + z)
          ]),
          xs = p.map((q) => q[0]),
          ys = p.map((q) => q[1]),
          l = Math.min(...xs),
          t = Math.min(...ys)
        boardHit.style.transform = `translate3d(${l.toFixed(1)}px,${t.toFixed(1)}px,0)`
        boardHit.style.width = `${Math.round(Math.max(...xs) - l)}px`
        boardHit.style.height = `${Math.round(Math.max(...ys) - t)}px`
      }
    }
    // pushable standees
    for (const id in hits) {
      const s = t3.stand[id],
        vis = T < 1.2 || (T > 1.8 && T < 2.2)
      const b = hits[id]
      if (!vis) {
        b.style.visibility = 'hidden'
        continue
      }
      const w = (s.o.x1 - s.o.x0) * Math.max(0.35, Math.abs(Math.cos(s.yaw))) * 0.74,
        p0 = t3.screen(s.x, 0.02, s.z),
        p1 = t3.screen(s.x, s.o.h, s.z)
      const pw = Math.abs(
          t3.screen(s.x + w / 2, 0.5, s.z)[0] - t3.screen(s.x - w / 2, 0.5, s.z)[0]
        ),
        ph = Math.abs(p0[1] - p1[1])
      b.style.visibility = 'visible'
      b.style.zIndex = 100 + Math.round(s.z * 10)
      b.style.transform = `translate3d(${(p0[0] - pw / 2).toFixed(1)}px,${Math.min(p0[1], p1[1]).toFixed(1)}px,0)`
      const sw = Math.round(pw / 6) * 6,
        sh = Math.round(ph / 6) * 6
      if (b.sw !== sw || b.sh !== sh) {
        b.sw = sw
        b.sh = sh
        b.style.width = `${sw}px`
        b.style.height = `${sh}px`
      }
    }
  }
  /** One sheet of paper from the table to the lens, into strips, over, and back down to the seats. */
  function deal(t, show) {
    const n = job.n,
      sc = tall
        ? Math.min((W - 32) / SW, (innerHeight * 0.74) / job.full)
        : Math.min((H * 0.78) / job.full, (W * 0.47) / SW, 1.3),
      cx = tall ? W / 2 : t3.screen(0, 0, 0)[0],
      cy = tall ? innerHeight * 0.54 : H * 0.5
    const up = ez(clamp(t / 0.62)),
      whole = mix4(job.from, rect(cx, cy, SW * sc, job.full * sc, -0.018), up)
    if (t < 0.62) {
      if (!form.classList.contains('gone')) {
        form.style.transform = lay(
          form.offsetWidth,
          form.offsetHeight,
          tall ? whole.map(([x, y]) => [x - job.from[0][0], y - job.from[0][1]]) : whole
        )
        form.style.opacity = show * clamp(1 - (t - 0.16) / 0.2)
      }
    } else if (!form.classList.contains('gone')) {
      form.classList.add('gone')
      form.style.transform = form.style.opacity = ''
    }
    slips.classList.toggle('whole', t <= 0.98)
    const step = (SH - LIP) / job.full
    for (const s of sheets) {
      const { i, li } = s,
        r = ez(clamp((t - 0.98 - i * 0.12) / 0.42)),
        f = clamp((t - 1.55 - i * 0.13) / 0.4),
        k = ez(clamp((t - fall(i, n)) / 0.82)),
        mid = i - (n - 1) / 2
      let q
      const v0 = i * step,
        v1 = v0 + SH / job.full,
        on = (v) =>
          [0, 1].map((c) => [
            lerp(whole[c][0], whole[3 - c][0], v),
            lerp(whole[c][1], whole[3 - c][1], v)
          ])
      if (t < 0.98) {
        const [a, b] = on(v0),
          [d, c] = on(v1)
        q = [a, b, c, d]
      } else {
        const turn = Math.max(0.03, Math.abs(Math.cos(f * Math.PI))),
          w = SW * sc,
          side = i % 2 ? 1 : -1
        q = rect(
          cx + side * r * w * 0.022,
          cy + mid * ((SH - LIP) * sc + r * 15 * sc),
          w,
          SH * sc * turn,
          lerp(-0.018, side * (0.022 + (i % 3) * 0.009), r)
        )
      }
      if (k > 0) {
        let to
        if (tall) {
          const w = W - 32,
            h = (SH * w) / SW
          to = rect(
            W / 2,
            innerHeight - 66 - h / 2 - (n - 1 - i) * h * 0.74,
            w,
            h,
            (i % 2 ? 1 : -1) * 0.008
          )
        } else {
          const st = t3.stand[s.who],
            mine = sheets.filter((z) => z.who === s.who).length,
            side = Math.abs(st.z) < 0.6
          to = t3.corners(
            SW,
            SH,
            side ? st.x * 0.44 : st.x * 0.98,
            side
              ? 0.1 + (s.nth - (mine - 1) / 2) * 0.74
              : st.z + (st.z > 1 ? 0.62 : 0.78) + s.nth * 0.4,
            (((i * 37) % 7) - 3) * 0.02 - 0.06 * Math.sign(st.x),
            0.004,
            0.008 + s.nth * 0.004 + i * 0.001
          )
        }
        q = mix4(q, to, k, Math.sin(k * Math.PI) * H * 0.05)
      }
      li.classList.toggle('over', f > 0.5)
      li.classList.toggle('fly', t > 0.98 && k < 1)
      li.classList.toggle('down', k === 1)
      li.style.transform = lay(SW, SH, q)
      li.style.opacity = show * clamp((t - 0.06) / 0.2)
      li.style.zIndex = k > 0 && k < 1 ? 20 : 1 + i
    }
  }
  document.addEventListener('focusin', (e) => {
    const i = secs.indexOf(e.target.closest?.('main > section'))
    if (i !== -1 && Math.abs(tgt.T - i) > 0.3) {
      scrollTo({ top: box[i].top + 2 })
    }
  }) // the keyboard brings its own chapter to the table
  const boardHit = document.createElement('button')
  boardHit.type = 'button'
  boardHit.tabIndex = -1
  boardHit.className = 'board'
  boardHit.setAttribute('aria-hidden', 'true')
  boardHit.addEventListener('click', turnBoard)
  hitBox.append(boardHit)
  for (const id of ['artoria', ...KNIGHTS]) {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('aria-label', SAY.push(NAME[id]))
    b.innerHTML = `<span>${NAME[id]}</span>`
    hitBox.append(b)
    hits[id] = b
    let lx = 0,
      ly = 0,
      lt = 0
    b.addEventListener('pointerenter', (e) => {
      lx = e.clientX
      ly = e.clientY
      lt = e.timeStamp
    })
    b.addEventListener('pointermove', (e) => {
      const dt = Math.max(8, e.timeStamp - lt),
        vx = (e.clientX - lx) / dt,
        vy = (e.clientY - ly) / dt
      lx = e.clientX
      ly = e.clientY
      lt = e.timeStamp
      const sp = Math.hypot(vx, vy)
      if (sp > 0.55) {
        const s = t3.stand[id]
        const g = Math.min(1.2, sp * 0.3)
        s.vt += Math.sign(vx) * Math.min(1.1, Math.abs(vx) * 0.32)
        s.vp += (vy < 0 ? -1 : 1) * g * 0.8
        if (!s.run) {
          s.run = 0.001
          s.AU.uRunAt.value = vx > 0 ? 0.25 : 0.75
        }
        wake()
      }
    })
    b.addEventListener('pointerdown', (e) => {
      const r = b.getBoundingClientRect(),
        fx = (e.clientX - r.left) / r.width - 0.5,
        fy = (e.clientY - r.top) / r.height
      t3.poke(t3.stand[id], fx * 2.4, -(3.4 - fy * 1.8), fx > 0 ? 0.25 : 0.75)
    })
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        t3.poke(t3.stand[id], 0.5, -2.8, 0.5)
      }
    })
  }
  measure()
  window.__t = {
    t3,
    S,
    tgt,
    wake,
    draw,
    read,
    get K() {
      return K
    },
    measure,
    get job() {
      return job
    },
    get awake() {
      return awake
    }
  }
  await t3.load()
  await document.fonts.ready
  S.T = tgt.T
  S.ang = tgt.ang
  if (scrollY > 200) {
    S.intro = 1
  }
  measure()
  ready = true
  draw()
  root.classList.add('ready')
  wake()
  dispatchEvent(new Event('table-ready'))
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 600))
  idle(
    async () => {
      await board()
      await t3.loadClones()
      wake()
      await wait(700)
      await t3.sharpen()
      wake()
    },
    { timeout: 2500 }
  )
}
