import { useId } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useAgentModeModelCatalog } from '@/components/settings/agent-modes/use-agent-mode-model-catalog'
import { MAX_ROUTES_PER_MODE } from '../../../../../shared/agent-modes/agent-mode-settings-sanitizer'
import type { AgentModeArchitectAdvisorAgent } from '../../../../../shared/agent-modes/agent-mode-architect-types'
import type {
  AgentModeProfile,
  AgentModeRouteRule
} from '../../../../../shared/agent-modes/agent-mode-types'
import { useRouteCompletion } from './use-route-completion'
import { WorkshopEndpointEditor } from './WorkshopEndpointEditor'
import { WorkshopGuardrailsEditor } from './WorkshopGuardrailsEditor'
import { WorkshopRouteEditor } from './WorkshopRouteEditor'
import {
  WORKSHOP_CHECK_IN_OPTIONS,
  createWorkshopRoute,
  workshopDraftAgents
} from './workshop-draft'
import { workshopCheckInLabel } from './workshop-labels'

type WorkshopManualFormProps = {
  draft: AgentModeProfile
  editDraft: (update: (draft: AgentModeProfile) => AgentModeProfile) => void
  advisor: AgentModeArchitectAdvisorAgent
  availableAgents: readonly string[]
  locale: string
}

/** 🛠️ 手动编排: every field of the working draft, edited in place. */
export function WorkshopManualForm({
  draft,
  editDraft,
  advisor,
  availableAgents,
  locale
}: WorkshopManualFormProps): React.JSX.Element {
  const t = useTranslate()
  const fieldId = useId()
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const modelsByAgent = useAgentModeModelCatalog(workshopDraftAgents(draft), activeWorktreeId)
  const updateRoute = (
    routeId: string,
    update: (route: AgentModeRouteRule) => AgentModeRouteRule
  ) =>
    editDraft((current) => ({
      ...current,
      routes: current.routes.map((route) => (route.id === routeId ? update(route) : route))
    }))
  const completion = useRouteCompletion({
    draft,
    availableAgents,
    advisor,
    locale,
    emptyResultMessage: t('customBayWorkshop.manual.completeEmpty', 'the advisor returned nothing'),
    onCompleted: (routeId, patch) =>
      updateRoute(routeId, (route) => ({
        ...route,
        when: patch.when,
        instructions: patch.instructions
      }))
  })
  const checkIn = draft.supervisorCheckInMinutes ?? 5
  const checkInOptions: number[] = WORKSHOP_CHECK_IN_OPTIONS.some((value) => value === checkIn)
    ? [...WORKSHOP_CHECK_IN_OPTIONS]
    : [...WORKSHOP_CHECK_IN_OPTIONS, checkIn].sort((a, b) => a - b)

  const addRoute = (): void =>
    editDraft((current) => ({
      ...current,
      routes: [
        ...current.routes,
        createWorkshopRoute(
          current.routes,
          t('customBayWorkshop.manual.newRoute', 'New role {{n}}', {
            n: current.routes.length + 1
          })
        )
      ]
    }))

  return (
    <div className="cbw-manual">
      <section className="cbw-manual-meta">
        <div className="cbw-field" data-span="name">
          <label htmlFor={`${fieldId}-name`} className="cbw-field-label">
            {t('customBayWorkshop.manual.name', 'Team name')}
          </label>
          <Input
            id={`${fieldId}-name`}
            data-cbw-autofocus=""
            value={draft.name}
            placeholder={t('customBayWorkshop.manual.namePlaceholder', 'e.g. Protein design lab')}
            onChange={(event) => editDraft((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div className="cbw-field" data-span="check-in">
          <label htmlFor={`${fieldId}-check-in`} className="cbw-field-label">
            {t('customBayWorkshop.checkIn.label', 'Supervisor check-in')}
          </label>
          <Select
            value={String(checkIn)}
            onValueChange={(value) =>
              editDraft((current) => ({ ...current, supervisorCheckInMinutes: Number(value) }))
            }
          >
            <SelectTrigger id={`${fieldId}-check-in`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {checkInOptions.map((minutes) => (
                <SelectItem key={minutes} value={String(minutes)}>
                  {workshopCheckInLabel(minutes, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="cbw-field" data-span="description">
          <label htmlFor={`${fieldId}-description`} className="cbw-field-label">
            {t('customBayWorkshop.manual.description', 'Description')}
          </label>
          <Textarea
            id={`${fieldId}-description`}
            value={draft.description}
            rows={2}
            placeholder={t(
              'customBayWorkshop.manual.descriptionPlaceholder',
              'What this team is for and how it splits the work'
            )}
            onChange={(event) =>
              editDraft((current) => ({ ...current, description: event.target.value }))
            }
          />
        </div>
      </section>
      <section className="cbw-manual-section">
        <h3 className="cbw-section-title">
          {t('customBayWorkshop.blueprint.frontDesk', 'Front-Desk lead')}
        </h3>
        <div className="cbw-card" data-lead="">
          <WorkshopEndpointEditor
            endpoint={draft.frontDesk}
            models={modelsByAgent[draft.frontDesk.agent] ?? []}
            onChange={(frontDesk) => editDraft((current) => ({ ...current, frontDesk }))}
          />
        </div>
      </section>
      <section className="cbw-manual-section">
        <div className="cbw-section-head">
          <h3 className="cbw-section-title">
            {t('customBayWorkshop.blueprint.routes', 'Roles · {{n}}', { n: draft.routes.length })}
          </h3>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={draft.routes.length >= MAX_ROUTES_PER_MODE}
            onClick={addRoute}
          >
            <Plus />
            {t('customBayWorkshop.manual.addRoute', 'Add role')}
          </Button>
        </div>
        {draft.routes.length === 0 ? (
          <p className="cbw-bp-muted">
            {t(
              'customBayWorkshop.blueprint.noRoutes',
              'No roles yet: the Front-Desk handles everything.'
            )}
          </p>
        ) : null}
        <div className="cbw-route-list">
          {draft.routes.map((route) => (
            <WorkshopRouteEditor
              key={route.id}
              route={route}
              models={modelsByAgent[route.endpoint.agent] ?? []}
              completion={completion.statusOf(route.id)}
              onChange={(next) => updateRoute(route.id, () => next)}
              onDelete={() => {
                completion.cancel(route.id)
                editDraft((current) => ({
                  ...current,
                  routes: current.routes.filter((item) => item.id !== route.id)
                }))
              }}
              onComplete={() => completion.start(route)}
              onCancelComplete={() => completion.cancel(route.id)}
            />
          ))}
        </div>
      </section>
      <section className="cbw-manual-section">
        <h3 className="cbw-section-title">
          {t('customBayWorkshop.blueprint.guardrails', 'Guardrails')}
        </h3>
        <WorkshopGuardrailsEditor
          guardrails={draft.guardrails}
          onChange={(guardrails) => editDraft((current) => ({ ...current, guardrails }))}
        />
      </section>
    </div>
  )
}
