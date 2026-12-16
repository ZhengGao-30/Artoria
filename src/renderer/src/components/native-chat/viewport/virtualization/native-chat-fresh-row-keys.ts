/** More new rows than this in one commit is history arriving, never animated. */
export const MAX_FRESH_ROWS = 4

/** Keys new since the previous commit, minus prepended history and rows that took a departed row's slot. */
export function nativeChatFreshRowKeys(
  previous: readonly string[],
  current: readonly string[]
): string[] {
  if (previous.length === 0 || current.length === 0) {
    return []
  }
  const previousIndex = new Map(previous.map((key, index) => [key, index]))
  const currentSet = new Set(current)
  const paired = new Set<number>()
  const fresh: string[] = []
  // The previous slot after the latest surviving row; rows above the first survivor are a prepended page.
  let slot = current.some((key) => previousIndex.has(key)) ? -1 : 0
  for (const key of current) {
    const kept = previousIndex.get(key)
    if (kept !== undefined) {
      slot = kept + 1
      continue
    }
    if (slot === -1) {
      continue
    }
    const departed = previous[slot]
    // A pending prompt or streaming reply becoming its transcript row already had its entrance.
    if (departed !== undefined && !currentSet.has(departed) && !paired.has(slot)) {
      paired.add(slot)
      slot += 1
      continue
    }
    fresh.push(key)
    if (fresh.length > MAX_FRESH_ROWS) {
      return []
    }
  }
  return fresh
}
