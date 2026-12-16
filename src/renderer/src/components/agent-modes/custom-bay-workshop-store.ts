import { create } from 'zustand'

export type CustomBayWorkshopTab = 'ai' | 'manual'

type CustomBayWorkshopState = {
  open: boolean
  initialTab: CustomBayWorkshopTab
  /** A saved custom team to edit; null starts a new one. */
  editingModeId: string | null
  /** Bumps on every open so the dialog resets its draft even when reopened with the same props. */
  session: number
}

export const useCustomBayWorkshopStore = create<CustomBayWorkshopState>()(() => ({
  open: false,
  initialTab: 'ai',
  editingModeId: null,
  session: 0
}))

/** The one way SkyBar, Settings and the Duty Desk open the custom team workshop. */
export function openCustomBayWorkshop(
  options: { initialTab?: CustomBayWorkshopTab; editingModeId?: string | null } = {}
): void {
  useCustomBayWorkshopStore.setState((state) => ({
    open: true,
    initialTab: options.initialTab ?? 'ai',
    editingModeId: options.editingModeId ?? null,
    session: state.session + 1
  }))
}

export function closeCustomBayWorkshop(): void {
  useCustomBayWorkshopStore.setState({ open: false })
}
