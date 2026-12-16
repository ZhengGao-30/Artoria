import { execFileSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

const packagingDir = join(import.meta.dirname, '../../../../resources/linux/packaging')
const scriptSource = readFileSync(join(packagingDir, 'after-install.sh'), 'utf8')
const roots = []
// electron-builder's FpmTarget fills these macros in when it packages the scripts.
const UPSTREAM = { executable: 'orca-ide', sanitizedProductName: 'Orca' }
const FORK = { executable: 'artoria', sanitizedProductName: 'Artoria' }

function scratchRoot() {
  const root = mkdtempSync(join(tmpdir(), 'orca-after-install-'))
  roots.push(root)
  mkdirSync(join(root, 'opt'), { recursive: true })
  mkdirSync(join(root, 'usr/bin'), { recursive: true })
  return root
}

// The scripts hardcode /opt and /usr/bin; relocating them into a temp root lets the
// real scripts run unprivileged while keeping every guard and chmod under test.
function runScript(root, name, macros, args = []) {
  const relocated = readFileSync(join(packagingDir, name), 'utf8')
    .replace(/\$\{([a-zA-Z]+)\}/g, (_, macro) => {
      if (!(macro in macros)) {
        throw new Error(`${name} uses unknown packaging macro ${macro}`)
      }
      return macros[macro]
    })
    .replaceAll('/opt', `${root}/opt`)
    .replaceAll('/usr/bin', `${root}/usr/bin`)
  const relocatedPath = join(root, name)
  writeFileSync(relocatedPath, relocated)
  execFileSync('bash', [relocatedPath, ...args])
}

function runRelocated(setup) {
  const root = scratchRoot()
  setup(root)
  runScript(root, 'after-install.sh', UPSTREAM)
  return root
}

function installTree(root, install) {
  const shim = join(root, 'opt', install, 'resources/bin/orca-ide')
  mkdirSync(dirname(shim), { recursive: true })
  writeFileSync(shim, '#!/bin/sh\n')
  execFileSync('chmod', ['755', shim])
  return shim
}

const mode = (path) => lstatSync(path).mode & 0o7777

afterAll(() => {
  for (const root of roots) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe.skipIf(process.platform === 'win32')('after-install.sh permission hardening', () => {
  it('never chmods through a symlinked install root', () => {
    const root = runRelocated((r) => {
      mkdirSync(join(r, 'victim'))
      // chmod via execFileSync after mkdir: umask would otherwise clear the write bits under test.
      execFileSync('chmod', ['777', join(r, 'victim')])
      symlinkSync(join(r, 'victim'), join(r, 'opt/Orca'))
    })
    expect(mode(join(root, 'victim'))).toBe(0o777)
  })

  it('never sets setuid through a planted chrome-sandbox symlink', () => {
    const root = runRelocated((r) => {
      mkdirSync(join(r, 'opt/orca-ide'))
      writeFileSync(join(r, 'victim-bin'), '#!/bin/sh\n')
      symlinkSync(join(r, 'victim-bin'), join(r, 'opt/orca-ide/chrome-sandbox'))
    })
    expect(mode(join(root, 'victim-bin')) & 0o4000).toBe(0)
  })

  it('still strips group/world write bits and registers the CLI shim on a real tree', () => {
    const root = runRelocated((r) => {
      mkdirSync(join(r, 'opt/orca/resources/bin'), { recursive: true })
      writeFileSync(join(r, 'opt/orca/resources/bin/orca-ide'), '#!/bin/sh\n')
      execFileSync('chmod', ['755', join(r, 'opt/orca/resources/bin/orca-ide')])
      writeFileSync(join(r, 'opt/orca/resources/loose-file'), 'x')
      execFileSync('chmod', ['777', join(r, 'opt/orca/resources')])
      execFileSync('chmod', ['666', join(r, 'opt/orca/resources/loose-file')])
    })
    expect(mode(join(root, 'opt/orca/resources')) & 0o022).toBe(0)
    expect(mode(join(root, 'opt/orca/resources/loose-file')) & 0o022).toBe(0)
    // Case-insensitive: on macOS dev machines the /opt/Orca candidate matches this opt/orca tree first.
    expect(readlinkSync(join(root, 'usr/bin/orca-ide')).toLowerCase()).toBe(
      join(root, 'opt/orca/resources/bin/orca-ide').toLowerCase()
    )
  })

  it("a rebranded package never touches the real Orca's install or CLI link", () => {
    const root = scratchRoot()
    const orcaShim = installTree(root, 'Orca')
    const forkShim = installTree(root, 'Artoria')
    execFileSync('chmod', ['777', join(root, 'opt/Orca/resources')])
    symlinkSync(orcaShim, join(root, 'usr/bin/orca-ide'))

    runScript(root, 'after-install.sh', FORK)
    expect(readlinkSync(join(root, 'usr/bin/artoria'))).toBe(forkShim)
    expect(readlinkSync(join(root, 'usr/bin/orca-ide'))).toBe(orcaShim)
    expect(mode(join(root, 'opt/Orca/resources'))).toBe(0o777)

    runScript(root, 'after-remove.sh', FORK, ['remove'])
    expect(existsSync(join(root, 'usr/bin/artoria'))).toBe(false)
    expect(readlinkSync(join(root, 'usr/bin/orca-ide'))).toBe(orcaShim)
  })

  it('chmods each find match per-path so a hardened parent precedes every child lstat', () => {
    // "{} +" batches paths and runs chmod after the whole walk, reopening the window where a
    // local user swaps an lstat-ed path for a symlink before root chmods it. The race itself
    // cannot be exercised deterministically, so pin the shape of the walk instead.
    expect(scriptSource).not.toContain('{} +')
    expect(scriptSource).toContain('-exec chmod go-w {} \\;')
  })
})
