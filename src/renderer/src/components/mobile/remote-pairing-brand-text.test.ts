import { afterEach, describe, expect, it, vi } from 'vitest'
import { i18n, setRendererUiLanguage, translate } from '@/i18n/i18n'
import en from '@/i18n/locales/en.json'
import { createWebRuntimeUnauthorizedError } from '@/web/runtime/client/web-runtime-client-error'
import { SUPPORTED_UI_LOCALES } from '../../../../shared/i18n/ui-locale'

// Unit tests run with the upstream name (vitest-upstream-brand-copy.ts); this one checks the real one.
vi.mock('../../../../shared/brand/brand-config', (importOriginal) => importOriginal())

const REMOTE_AND_PAIRING_TEXT = [
  'artoria.remote.',
  'auto.components.mobile.',
  'auto.web.',
  'components.mobile.',
  'web.runtime.'
]

function flatten(value: unknown, path = ''): [string, string][] {
  return typeof value === 'string'
    ? [[path, value]]
    : Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
        flatten(child, path ? `${path}.${key}` : key)
      )
}

const shownText = flatten(en).filter(([key]) =>
  REMOTE_AND_PAIRING_TEXT.some((prefix) => key.startsWith(prefix))
)

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('the product name in remote access and pairing text', () => {
  it.each(SUPPORTED_UI_LOCALES)('is Artoria in %s', async (language) => {
    await setRendererUiLanguage(language)
    expect(shownText.length).toBeGreaterThan(100)

    const old = shownText
      .map(([key, fallback]) => [key, translate(key, fallback)])
      .filter(([, text]) => /\bOrca\b/.test(text!))
    expect(old).toEqual([])

    const refused = createWebRuntimeUnauthorizedError('insecure-origin').message
    expect(refused).toContain('Artoria')
    expect(refused).toContain('ORCA_ALLOW_INSECURE_WEB_PAIRING=1')
  })
})
