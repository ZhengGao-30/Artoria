import { createElement } from 'react'
import type { LucideProps } from 'lucide-react'
import logo from '@/assets/brand/app-logo-mark.webp'
import { cn } from '@/lib/class-names'

export function OrcaLogoSettingsIcon({ className }: LucideProps): React.JSX.Element {
  return createElement('img', {
    src: logo,
    alt: '',
    'aria-hidden': true,
    className: cn('rounded-full object-cover', className)
  })
}
