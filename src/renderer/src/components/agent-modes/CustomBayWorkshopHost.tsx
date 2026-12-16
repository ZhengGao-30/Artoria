import { lazy, Suspense } from 'react'
import { useCustomBayWorkshopStore } from './custom-bay-workshop-store'

const CustomBayWorkshopDialog = lazy(() =>
  import('./CustomBayWorkshopDialog').then((module) => ({
    default: module.CustomBayWorkshopDialog
  }))
)

/** Mounts the workshop only while open; each open is a new session with a fresh draft. */
export function CustomBayWorkshopHost(): React.JSX.Element | null {
  const open = useCustomBayWorkshopStore((s) => s.open)
  const session = useCustomBayWorkshopStore((s) => s.session)
  if (!open) {
    return null
  }
  return (
    <Suspense fallback={null}>
      <CustomBayWorkshopDialog key={session} />
    </Suspense>
  )
}
