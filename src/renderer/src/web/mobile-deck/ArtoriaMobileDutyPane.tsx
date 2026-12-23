import { DutyDeskPanel } from '@/components/right-sidebar/duty-desk/DutyDeskPanel'

/** The Duty Desk as a full-width page of the phone layout. */
export function ArtoriaMobileDutyPane() {
  return (
    <section className="art-mdeck-duty-pane" data-testid="artoria-mobile-duty-pane">
      <DutyDeskPanel />
    </section>
  )
}
