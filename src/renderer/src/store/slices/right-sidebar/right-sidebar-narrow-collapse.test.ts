import { afterEach, expect, it } from 'vitest'
import { useAppStore } from '@/store'
import { makePersistedUI } from '../ui/ui-slice-test-harness'
import { selectRightSidebarShown } from './right-sidebar-state'

const initial = useAppStore.getState()

afterEach(() => {
  useAppStore.setState(initial, true)
})

it('a narrow window hides the pane without ever rewriting the saved open choice', () => {
  const store = useAppStore
  const shown = (): boolean => selectRightSidebarShown(store.getState())
  store.setState({
    rightSidebarOpen: true,
    rightSidebarNarrowWindow: true,
    rightSidebarNarrowShown: false
  })
  expect(shown()).toBe(false)

  // A persisted-UI sync broadcast carries the saved choice back; the pane stays collapsed.
  store.getState().hydratePersistedUI(makePersistedUI({ rightSidebarOpen: true }), 'sync')
  expect([shown(), store.getState().rightSidebarOpen]).toEqual([false, true])

  // Toggling shows and hides what is on screen; the saved choice is never written false.
  store.getState().toggleRightSidebar()
  expect([shown(), store.getState().rightSidebarOpen]).toEqual([true, true])
  store.getState().toggleRightSidebar()
  expect([shown(), store.getState().rightSidebarOpen]).toEqual([false, true])

  store.setState({ rightSidebarNarrowWindow: false })
  expect(shown()).toBe(true)
})
