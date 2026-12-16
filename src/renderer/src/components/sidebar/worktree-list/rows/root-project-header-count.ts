import type { GroupHeaderRow } from '../../../../../../shared/sidebar-list/row-types'
import { getRootProjectHeaderOccurrenceKey } from '../drag/root-project-header-drop'
import type { SectionHeaderRowContext } from './section-header-row-context'

/** How many root headers share this project key, preferring the host-qualified occurrence. */
export function getRootProjectHeaderCount(
  headerDrag: SectionHeaderRowContext['headerDrag'],
  row: GroupHeaderRow,
  rootProjectHeaderKey: string | undefined
): number | undefined {
  if (!rootProjectHeaderKey) {
    return undefined
  }
  const counts = headerDrag.rootProjectHeaderCountByOccurrenceKey
  return (
    counts.get(getRootProjectHeaderOccurrenceKey(rootProjectHeaderKey, row.hostId)) ??
    counts.get(getRootProjectHeaderOccurrenceKey(rootProjectHeaderKey))
  )
}
