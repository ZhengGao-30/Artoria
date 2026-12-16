#!/usr/bin/env node
// Re-imports the shell's anime icon set into src/renderer/src/assets/anime/icons. Idempotent.
//
//   node config/scripts/assets/anime/import-anime-icons.mjs [sourceDir] [--force]
//
// sourceDir defaults to $ORCA_ANIME_ICONS_SRC, then ~/Downloads/orca-assets/anime/icons. Each source file is named
// icon-<name>.(webp|png); it is resized to 64px (about 3x the 18px it renders at) and saved as webp with Pillow,
// or copied as-is when Pillow is missing.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..')
const DEST = path.join(REPO_ROOT, 'src/renderer/src/assets/anime/icons')
const SIZE = 64

// Keep in sync with ANIME_ICON_NAMES in src/renderer/src/assets/anime/icons/anime-icons.ts.
const NAMES = [
  'new-conversation',
  'automations',
  'tasks',
  'notifications',
  'plugins',
  'bots',
  'settings',
  'search',
  'skills',
  'artifacts',
  'mobile',
  'projects',
  'workspaces',
  'board',
  'help',
  'more',
  'terminal',
  'git',
  'home',
  'mode-research',
  'mode-engineering'
]

const PYTHON_RESIZE = `
import sys
from PIL import Image
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
img = Image.open(src).convert('RGBA')
img.thumbnail((size, size), Image.LANCZOS)
img.save(dst, 'WEBP', quality=90, method=6)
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

const args = process.argv.slice(2)
const force = args.includes('--force')
const sourceDir = path.resolve(
  args.find((a) => !a.startsWith('--')) ??
    process.env.ORCA_ANIME_ICONS_SRC ??
    path.join(os.homedir(), 'Downloads', 'orca-assets', 'anime', 'icons')
)

fs.mkdirSync(DEST, { recursive: true })
const python = pythonCommand()
const report = []
for (const name of NAMES) {
  const src = ['webp', 'png']
    .map((ext) => path.join(sourceDir, `icon-${name}.${ext}`))
    .find((file) => fs.existsSync(file))
  const dst = path.join(DEST, `icon-${name}.webp`)
  if (!src) {
    report.push(`${name}: ${fs.existsSync(dst) ? 'kept' : 'MISSING'}`)
    continue
  }
  if (!force && fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= fs.statSync(src).mtimeMs) {
    report.push(`${name}: up to date`)
    continue
  }
  // Run from the temp dir so no module in the repo or source folder shadows Pillow.
  const resized =
    python &&
    spawnSync(python, ['-c', PYTHON_RESIZE, src, dst, String(SIZE)], {
      cwd: os.tmpdir(),
      stdio: ['ignore', 'inherit', 'inherit']
    }).status === 0
  if (!resized) {
    if (!src.endsWith('.webp')) {
      report.push(`${name}: SKIPPED (needs Pillow to convert ${path.basename(src)})`)
      continue
    }
    fs.copyFileSync(src, dst)
  }
  report.push(`${name}: imported ${path.basename(src)}`)
}
console.log(`[anime-icons] source: ${sourceDir}`)
console.log(report.map((line) => `  ${line}`).join('\n'))
