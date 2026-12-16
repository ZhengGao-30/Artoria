/** Strip decorations (the active pill) carry this so their own mounts and resizes never re-measure the strip. */
export const TAB_STRIP_RESIZE_IGNORE_ATTRIBUTE = 'data-tab-strip-resize-ignore'

const isIgnored = (node: Node): boolean =>
  node instanceof HTMLElement && node.hasAttribute(TAB_STRIP_RESIZE_IGNORE_ATTRIBUTE)

export function bindTabStripContentResizeObservers(
  strip: HTMLElement,
  onResize: () => void
): () => void {
  const resizeObserver = new ResizeObserver(onResize)

  const observeTargets = (): void => {
    resizeObserver.disconnect()
    resizeObserver.observe(strip)
    for (const child of strip.children) {
      if (child instanceof HTMLElement && !isIgnored(child)) {
        resizeObserver.observe(child)
      }
    }
  }

  observeTargets()

  const mutationObserver = new MutationObserver((records) => {
    const onlyIgnored = records.every(
      (record) =>
        Array.prototype.every.call(record.addedNodes, isIgnored) &&
        Array.prototype.every.call(record.removedNodes, isIgnored)
    )
    if (onlyIgnored) {
      return
    }
    observeTargets()
    onResize()
  })
  mutationObserver.observe(strip, { childList: true })

  return () => {
    resizeObserver.disconnect()
    mutationObserver.disconnect()
  }
}
