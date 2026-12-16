import type React from 'react'
import { useStatusBarController } from './composition/use-status-bar-controller'
import { StatusBarUsageArea } from './StatusBarUsageArea'

export default function SidebarUsageArea(): React.JSX.Element | null {
  const controller = useStatusBarController(false)
  return controller ? <StatusBarUsageArea controller={controller} /> : null
}
