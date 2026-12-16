#!/usr/bin/env node
// Re-imports the anime art into src/renderer/src/assets/anime. Idempotent: run it again after new art lands.
//
//   node config/scripts/assets/anime/import-anime-assets.mjs [sourceDir] [--rembg] [--force]
//
// sourceDir defaults to $ORCA_ANIME_ASSETS_SRC, then ~/Downloads/orca-assets/anime. A source file matches an id
// when its name starts with the id (mascot-claude.png, mascot-claude_v2.png). Converts to webp with sharp when
// installed, else Python Pillow, else copies the png. --rembg strips white backgrounds with rembg when available.
// Ids without art get an original chibi placeholder SVG; a converted file replaces its placeholder.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { placeholderSvg } from './anime-placeholder-svg.mjs'

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..')
const DEST = path.join(REPO_ROOT, 'src/renderer/src/assets/anime')

// Keep in sync with ANIME_ASSET_IDS in src/renderer/src/assets/anime/anime-assets.ts.
// Max edge in px: about 2x the largest CSS size each asset renders at, so HiDPI stays crisp.
const ASSET_SIZES = {
  'mascot-claude': 640,
  'mascot-gpt': 640,
  'mascot-gemini': 640,
  'mascot-grok': 640,
  'mascot-deepseek': 640,
  'mascot-kimi': 640,
  'mascot-app': 640,
  'mode-research': 640,
  'mode-engineering': 640,
  'mode-research-icon': 96,
  'mode-engineering-icon': 96,
  'avatar-claude': 160,
  'avatar-gpt': 160,
  'avatar-gemini': 160,
  'avatar-grok': 160,
  'avatar-deepseek': 160,
  'avatar-kimi': 160,
  'avatar-default': 160,
  // Artoria's face, cut from brand/artoria-portrait.webp (500x720); avatar-default resolves to it.
  'avatar-artoria': 160,
  'empty-state': 768,
  // Head-to-waist greeting art for an empty chat, shown about 240px tall.
  'bust-app': 560,
  // Artoria's opaque head-and-shoulders cut from brand/artoria-portrait.webp, in the busts' 560x470 frame.
  'bust-artoria': 560,
  'bust-claude': 560,
  'bust-gpt': 560,
  'bust-gemini': 560,
  'bust-grok': 560,
  'bust-deepseek': 560,
  'bust-kimi': 560,
  'bust-mode-research': 560,
  'bust-mode-engineering': 560
}
// Small sidebar icons cut from a portrait's head and shoulders; boxes are tuned to the 1024x1536 mode art.
const DERIVED = {
  'mode-research-icon': { from: 'mode-research', box: [340, 200, 740, 600] },
  'mode-engineering-icon': { from: 'mode-engineering', box: [300, 170, 700, 570] },
  'avatar-artoria': { from: 'artoria-portrait', box: [180, 140, 480, 440] },
  'bust-artoria': { from: 'artoria-portrait', box: [0, 110, 500, 530] }
}
// Avatars are cropped to a centered square only when the source isn't square; others keep their aspect ratio.
const SQUARE = (id) => id.startsWith('avatar-') || (id in DERIVED && !id.startsWith('bust-'))
const WEBP_QUALITY = 88

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
// Resolved up front: the Python converter runs from the temp dir.
const sourceDir = path.resolve(
  args.find((a) => !a.startsWith('--')) ??
    process.env.ORCA_ANIME_ASSETS_SRC ??
    path.join(os.homedir(), 'Downloads', 'orca-assets', 'anime')
)

function findSource(id) {
  if (!fs.existsSync(sourceDir)) {
    return null
  }
  const stem = DERIVED[id]?.from ?? id
  const names = fs
    .readdirSync(sourceDir)
    .filter((n) => /\.(png|jpe?g|webp)$/i.test(n) && n.toLowerCase().startsWith(stem))
    // A portrait never picks up a hand-made icon file that shares its prefix.
    .filter((n) => !n.toLowerCase().startsWith(`${stem}-icon`))
    .sort()
  return names.length > 0 ? path.join(sourceDir, names[0]) : null
}

async function loadSharp() {
  try {
    return (await import('sharp')).default
  } catch {
    return null
  }
}

const PYTHON_CONVERT = `
import sys
from PIL import Image
src, dst, size, square, rembg = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4] == '1', sys.argv[5] == '1'
box, quality = sys.argv[6], int(sys.argv[7])
img = Image.open(src).convert('RGBA')
if box:
    img = img.crop(tuple(int(v) for v in box.split(',')))
if rembg:
    try:
        from rembg import remove
        img = remove(img)
    except Exception as e:
        print('rembg unavailable, keeping background:', e, file=sys.stderr)
bbox = img.getchannel('A').getbbox()
if bbox and rembg:
    img = img.crop(bbox)
w, h = img.size
if square and w != h:
    side = min(w, h)
    img = img.crop(((w - side) // 2, 0, (w - side) // 2 + side, side))
img.thumbnail((size, size), Image.LANCZOS)
img.save(dst, 'WEBP', quality=quality, method=6)
`

function pythonCommand() {
  for (const cmd of [process.env.ORCA_PYTHON, 'python', 'python3', 'py'].filter(Boolean)) {
    const probe = spawnSync(cmd, ['-c', 'import PIL'], { cwd: os.tmpdir(), stdio: 'ignore' })
    if (probe.status === 0) {
      return cmd
    }
  }
  return null
}

async function convert(id, src, sharp, python) {
  const size = ASSET_SIZES[id]
  const webp = path.join(DEST, `${id}.webp`)
  if (python) {
    const r = spawnSync(
      python,
      [
        '-c',
        PYTHON_CONVERT,
        src,
        webp,
        String(size),
        SQUARE(id) ? '1' : '0',
        flags.has('--rembg') ? '1' : '0',
        DERIVED[id]?.box.join(',') ?? '',
        String(WEBP_QUALITY)
      ],
      // Run from the temp dir so no module in the repo or source folder shadows Pillow/rembg imports.
      { cwd: os.tmpdir(), stdio: ['ignore', 'inherit', 'inherit'] }
    )
    if (r.status === 0) {
      return webp
    }
  }
  if (sharp && !flags.has('--rembg')) {
    let pipeline = sharp(src)
    const box = DERIVED[id]?.box
    if (box) {
      pipeline = pipeline.extract({
        left: box[0],
        top: box[1],
        width: box[2] - box[0],
        height: box[3] - box[1]
      })
    }
    pipeline = SQUARE(id)
      ? pipeline.resize(size, size, { fit: 'cover', position: 'top' })
      : pipeline.resize(size, size, { fit: 'inside' })
    await pipeline.webp({ quality: WEBP_QUALITY }).toFile(webp)
    return webp
  }
  // Unconverted, the copy keeps its own format: a .webp source must not land as a .png.
  const ext = path.extname(src).toLowerCase() === '.webp' ? 'webp' : 'png'
  const copy = path.join(DEST, `${id}.${ext}`)
  fs.copyFileSync(src, copy)
  return copy
}

function removeOthers(id, keep) {
  for (const ext of ['svg', 'webp', 'png']) {
    const file = path.join(DEST, `${id}.${ext}`)
    if (file !== keep && fs.existsSync(file)) {
      fs.rmSync(file)
    }
  }
}

async function main() {
  fs.mkdirSync(DEST, { recursive: true })
  const sharp = await loadSharp()
  // Prefer Pillow when rembg is requested since rembg is a Python package.
  const python = flags.has('--rembg') || !sharp ? pythonCommand() : null
  const report = []
  for (const id of Object.keys(ASSET_SIZES)) {
    const src = findSource(id)
    const existing = ['webp', 'png'].map((e) => path.join(DEST, `${id}.${e}`)).find(fs.existsSync)
    if (src) {
      const srcTime = fs.statSync(src).mtimeMs
      if (existing && !flags.has('--force') && fs.statSync(existing).mtimeMs >= srcTime) {
        report.push(`${id}: up to date`)
        continue
      }
      const out = await convert(id, src, sharp, python)
      removeOthers(id, out)
      report.push(`${id}: imported ${path.basename(src)} -> ${path.basename(out)}`)
    } else if (existing) {
      report.push(`${id}: kept ${path.basename(existing)}`)
    } else {
      const svg = path.join(DEST, `${id}.svg`)
      fs.writeFileSync(svg, placeholderSvg(id))
      report.push(`${id}: placeholder`)
    }
  }
  console.log(`[anime-assets] source: ${sourceDir}`)
  console.log(report.map((l) => `  ${l}`).join('\n'))
}

await main()
