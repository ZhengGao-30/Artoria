const DOCUMENT_LANGUAGE_CACHE_KEY = 'orca.documentLanguage.lastApplied'

/** html lang for a UI locale: CJK only, whose Han and kana faces main.css picks by lang. Others stay
 *  unset because lightningcss compiles rtl: variants to :lang() matches this LTR-only layout must not hit. */
export function documentLanguageFor(locale: string): string | null {
  return /^(?:zh|ja|ko)(?:-|$)/i.test(locale) ? locale : null
}

function setDocumentLanguage(tag: string | null): void {
  if (tag) {
    document.documentElement.lang = tag
  } else {
    document.documentElement.removeAttribute('lang')
  }
}

export function applyDocumentLanguage(locale: string): void {
  const tag = documentLanguageFor(locale)
  setDocumentLanguage(tag)
  try {
    if (tag) {
      localStorage.setItem(DOCUMENT_LANGUAGE_CACHE_KEY, tag)
    } else {
      localStorage.removeItem(DOCUMENT_LANGUAGE_CACHE_KEY)
    }
  } catch {
    // Storage can be full or unavailable; the cache only avoids a startup font swap.
  }
}

/** Restores the last applied lang before the saved UI language loads, so CJK text paints in its final faces. */
export function seedDocumentLanguage(): void {
  try {
    const cached = localStorage.getItem(DOCUMENT_LANGUAGE_CACHE_KEY)
    if (cached && documentLanguageFor(cached)) {
      setDocumentLanguage(cached)
    }
  } catch {
    // No DOM or storage: the provider sets lang once the language applies.
  }
}
