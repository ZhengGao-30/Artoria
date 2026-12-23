const READ_OUT_ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'alt']

/** Everything `root` shows or reads out, attributes included. */
export function shownText(root: Element): string {
  const attributes = [root, ...root.querySelectorAll('*')].flatMap((element) =>
    READ_OUT_ATTRIBUTES.map((name) => element.getAttribute(name) ?? '')
  )
  return [root.textContent ?? '', ...attributes].join('\n')
}

export function chineseIn(text: string): string[] {
  return text.match(/[\u3400-\u9fff]+/g) ?? []
}
