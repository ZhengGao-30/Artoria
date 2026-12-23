import type { AgentSessionModelOption } from '../../shared/agent-session/options/model-catalog/agent-session-model-option'
import { stripAnsiEscapeSequences } from '../../shared/terminal/protocol/escape/ansi-escape-sequences'

// Lists models without opening a session; earlier releases read the flag as a prompt.
export const GEMINI_MODEL_LISTING_ARGS = ['--list-models'] as const
export const GEMINI_MODEL_LISTING_MIN_VERSION = '0.72.0'

const MODEL_LINE = /^([a-z0-9][a-z0-9._/-]*)(?:\s+\(([^()]+)\))?$/i
const GEMINI_SLUG = /^gemini-/i
// No model choice already keeps Gemini's own Auto routing.
const AUTO_MODEL = 'auto'

/** `gemini-3.1-pro-preview` → `Gemini 3.1 Pro Preview`. */
export function geminiModelLabel(id: string): string {
  if (!GEMINI_SLUG.test(id)) {
    return id
  }
  return id
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function parseModelLine(rawLine: string): { id: string; label: string } | null {
  const line = stripAnsiEscapeSequences(rawLine).replace(/\s+$/, '')
  // Indented lines are a model's description and context limits.
  if (!line || /^\s/.test(line)) {
    return null
  }
  const match = MODEL_LINE.exec(line)
  if (!match) {
    return null
  }
  const listed = match[1]
  const alias = match[2]?.trim()
  // A bare word is CLI chatter, not a model slug.
  if (alias === undefined && !/[\d-]/.test(listed)) {
    return null
  }
  // `<variant> (<model>)`: the parenthesized model is what `-m` takes.
  const id = alias && GEMINI_SLUG.test(alias) ? alias : listed
  if (id.toLowerCase() === AUTO_MODEL) {
    return null
  }
  const label = alias && !GEMINI_SLUG.test(alias) ? alias : geminiModelLabel(id)
  return { id, label }
}

/** Parses `gemini --list-models` rows (`<model> (<alias or label>)`), skipping Auto. */
export function parseGeminiModelListing(stdout: string): AgentSessionModelOption[] {
  const models = new Map<string, AgentSessionModelOption>()
  for (const rawLine of stdout.split(/\r?\n/)) {
    const parsed = parseModelLine(rawLine)
    if (!parsed || models.has(parsed.id)) {
      continue
    }
    models.set(parsed.id, {
      id: parsed.id,
      label: parsed.label,
      isDefault: false,
      efforts: [],
      // `--list-models` names no reasoning efforts; live chats establish them.
      effortsKnown: false
    })
  }
  return [...models.values()]
}
