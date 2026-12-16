import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)

const WIN_DEV_LAYOUT_VERSION = 'win-resedit-v2'
const MARKER_FILENAME = '.win-dev-electron-ready.json'

function sanitizeExecutableName(productName) {
  const sanitized = String(productName || 'Artoria')
    .replace(/[^A-Za-z0-9._ -]/g, '')
    .trim()
  return sanitized || 'Artoria'
}

function linkOrCopySiblingEntries(sourceDistDir, distDir) {
  for (const entry of readdirSync(sourceDistDir, { withFileTypes: true })) {
    if (entry.name.toLowerCase() === 'electron.exe') {
      continue
    }
    const src = path.join(sourceDistDir, entry.name)
    const dst = path.join(distDir, entry.name)
    if (existsSync(dst)) {
      continue
    }
    if (entry.isDirectory()) {
      try {
        symlinkSync(src, dst, 'junction')
      } catch {
        // Fallback if junction creation is restricted.
        copyDirectoryRecursive(src, dst)
      }
    } else {
      try {
        linkSync(src, dst)
      } catch {
        copyFileSync(src, dst)
      }
    }
  }
}

function copyDirectoryRecursive(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true })
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name)
    const dst = path.join(dstDir, entry.name)
    if (entry.isDirectory()) {
      copyDirectoryRecursive(src, dst)
    } else if (!existsSync(dst)) {
      copyFileSync(src, dst)
    }
  }
}

function patchExecutableResources(exeBytes, icoBytes, safeName) {
  const { Data, NtExecutable, NtExecutableResource, Resource } = require('resedit')
  const exe = NtExecutable.from(exeBytes, { ignoreCert: true })
  const res = NtExecutableResource.from(exe)
  const iconFile = Data.IconFile.from(icoBytes)
  const iconData = iconFile.icons.map((icon) => icon.data)
  const groups = Resource.IconGroupEntry.fromEntries(res.entries)
  const targets = groups.length > 0 ? groups : [{ id: 1, lang: 1033 }]
  for (const group of targets) {
    Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, iconData)
  }
  const versionInfos = Resource.VersionInfo.fromEntries(res.entries)
  for (const vi of versionInfos) {
    const languages = vi.getAllLanguagesForStringValues()
    for (const lang of languages) {
      vi.setStringValues(lang, {
        ProductName: safeName,
        FileDescription: safeName,
        InternalName: safeName,
        OriginalFilename: 'electron.exe'
      })
    }
    vi.outputToResourceEntries(res.entries)
  }
  res.outputResource(exe)
  return Buffer.from(exe.generate())
}

function pruneStaleWinDevDirs(winRoot, currentHash) {
  if (!existsSync(winRoot)) {
    return
  }
  for (const entry of readdirSync(winRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === currentHash) {
      continue
    }
    try {
      rmSync(path.join(winRoot, entry.name), { recursive: true, force: true })
    } catch {
      // Best-effort cleanup; ignore dirs in use by another dev instance.
    }
  }
}

/**
 * Prepares a Windows dev Electron executable copy with the brand `.ico` and VersionInfo embedded
 * so Windows Explorer / taskbar grouping (`app.setAppUserModelId(process.execPath)`) displays
 * the Artoria icon instead of the default Electron atom.
 * The executable keeps the `electron.exe` basename so Electron treats the launch as unpackaged dev.
 */
export function prepareWinDevElectronApp({ repoRoot, productName = 'Artoria' }) {
  if (process.platform !== 'win32') {
    return null
  }
  const sourceDistDir = path.join(repoRoot, 'node_modules', 'electron', 'dist')
  const sourceExe = path.join(sourceDistDir, 'electron.exe')
  const electronPkgPath = path.join(repoRoot, 'node_modules', 'electron', 'package.json')
  const primaryIcoPath = path.join(repoRoot, 'resources', 'build', 'icon.ico')
  const fallbackIcoPath = path.join(repoRoot, 'resources', 'icon.ico')
  const iconIcoPath = existsSync(primaryIcoPath) ? primaryIcoPath : fallbackIcoPath

  if (!existsSync(sourceExe) || !existsSync(iconIcoPath)) {
    return null
  }

  try {
    let electronVersion = null
    try {
      electronVersion = JSON.parse(readFileSync(electronPkgPath, 'utf8')).version ?? null
    } catch {}

    const safeName = sanitizeExecutableName(productName)
    const exeBytes = readFileSync(sourceExe)
    const icoBytes = readFileSync(iconIcoPath)

    const hasher = createHash('sha1')
    hasher.update(sourceExe)
    hasher.update('\0')
    hasher.update(electronVersion ?? '')
    hasher.update('\0')
    hasher.update(safeName)
    hasher.update('\0')
    hasher.update(WIN_DEV_LAYOUT_VERSION)
    hasher.update('\0')
    hasher.update(exeBytes)
    hasher.update('\0')
    hasher.update(icoBytes)
    const hash = hasher.digest('hex').slice(0, 12)

    const winRoot = path.join(repoRoot, 'out', 'electron-dev', 'win32')
    const distDir = path.join(winRoot, hash)
    const exePath = path.join(distDir, 'electron.exe')
    const markerPath = path.join(distDir, MARKER_FILENAME)
    const expectedMarker = JSON.stringify(
      {
        safeName,
        electronVersion,
        layoutVersion: WIN_DEV_LAYOUT_VERSION,
        sourceExe,
        iconIcoPath
      },
      null,
      2
    )

    const isReady = () => {
      if (
        !existsSync(exePath) ||
        !existsSync(markerPath) ||
        !existsSync(path.join(distDir, 'resources.pak'))
      ) {
        return false
      }
      try {
        return readFileSync(markerPath, 'utf8') === expectedMarker
      } catch {
        return false
      }
    }

    if (isReady()) {
      pruneStaleWinDevDirs(winRoot, hash)
      process.env.ELECTRON_EXEC_PATH = exePath
      return exePath
    }

    mkdirSync(distDir, { recursive: true })
    linkOrCopySiblingEntries(sourceDistDir, distDir)

    const patchedBytes = patchExecutableResources(exeBytes, icoBytes, safeName)
    const tmpExePath = `${exePath}.${process.pid}.tmp`
    writeFileSync(tmpExePath, patchedBytes)
    try {
      renameSync(tmpExePath, exePath)
    } catch (error) {
      rmSync(tmpExePath, { force: true })
      const code = error && typeof error === 'object' ? error.code : undefined
      if (!((code === 'EBUSY' || code === 'EPERM') && existsSync(exePath))) {
        throw error
      }
    }
    writeFileSync(markerPath, expectedMarker, 'utf8')
    pruneStaleWinDevDirs(winRoot, hash)
    process.env.ELECTRON_EXEC_PATH = exePath
    return exePath
  } catch (error) {
    console.warn(
      '[orca-dev] Windows dev icon patching skipped:',
      error instanceof Error ? error.message : String(error)
    )
    return null
  }
}
