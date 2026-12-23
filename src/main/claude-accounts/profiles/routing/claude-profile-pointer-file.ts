import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { writeFileAtomically } from '../../../filesystem/atomic-file-publication'

/** Names the routed Claude folder for existing terminals; null removes the file. */
export function writeClaudeProfilePointer(pointerPath: string, home: string | null): void {
  if (home === null) {
    rmSync(pointerPath, { force: true })
    return
  }
  // Avoid rewriting the pointer on every launch.
  if (!existsSync(pointerPath) || readFileSync(pointerPath, 'utf8') !== home) {
    mkdirSync(dirname(pointerPath), { recursive: true, mode: 0o700 })
    writeFileAtomically(pointerPath, home, { mode: 0o600 })
  }
}
