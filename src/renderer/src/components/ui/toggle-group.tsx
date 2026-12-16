'use client'

import * as React from 'react'
import type { VariantProps } from 'class-variance-authority'
import * as ToggleGroupPrimitive from 'radix-ui/toggle-group'

import { cn } from '@/lib/class-names'
import { toggleVariants } from '@/components/ui/toggle'

type ToggleGroupVariantProps = Omit<VariantProps<typeof toggleVariants>, 'variant'> & {
  variant?:
    | VariantProps<typeof toggleVariants>['variant']
    | 'segmented-card'
    | 'segmented-pill'
    | 'underline'
}

const ToggleGroupContext = React.createContext<
  ToggleGroupVariantProps & {
    spacing?: number
    density?: 'default' | 'compact'
  }
>({
  size: 'default',
  variant: 'default',
  spacing: 0
})

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 0,
  density = 'default',
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  ToggleGroupVariantProps & {
    spacing?: number
    density?: 'default' | 'compact'
  }) {
  const contextValue = React.useMemo(
    () => ({ variant, size, spacing, density }),
    [variant, size, spacing, density]
  )

  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ '--gap': spacing } as React.CSSProperties}
      className={cn(
        'group/toggle-group flex w-fit items-center gap-[--spacing(var(--gap))] rounded-md data-[spacing=default]:data-[variant=outline]:shadow-xs',
        variant === 'segmented-card' &&
          'grid w-full grid-cols-2 rounded-md p-0.5 shadow-[inset_0_0_0_1px_var(--art-line)]',
        variant === 'segmented-pill' && 'shrink-0 p-0.5 shadow-[inset_0_0_0_1px_var(--art-line)]',
        // A rail page's view row: flush tabs sharing the toolbar's bottom hairline.
        variant === 'underline' && 'h-full shrink-0 items-stretch gap-4.5 rounded-none',
        className
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={contextValue}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & ToggleGroupVariantProps) {
  const context = React.useContext(ToggleGroupContext)
  const selectedVariant = context.variant || variant

  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      data-variant={selectedVariant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        toggleVariants({
          variant:
            selectedVariant === 'segmented-card' ||
            selectedVariant === 'segmented-pill' ||
            selectedVariant === 'underline'
              ? 'default'
              : selectedVariant,
          size: context.size || size
        }),
        'w-auto min-w-0 shrink-0 px-3 focus:z-10 focus-visible:z-10',
        context.density === 'compact' ? 'data-[size=xs]:px-1' : 'data-[size=xs]:px-2',
        'data-[spacing=0]:rounded-none data-[spacing=0]:shadow-none data-[spacing=0]:first:rounded-l-md data-[spacing=0]:last:rounded-r-md data-[spacing=0]:data-[variant=outline]:border-l-0 data-[spacing=0]:data-[variant=outline]:first:border-l',
        // Selected = a tone step plus the 2px selection line, so it never relies on --card vs --muted alone.
        selectedVariant === 'segmented-card' &&
          'h-7 rounded-sm border-0 bg-transparent text-muted-foreground shadow-none hover:bg-card/70 hover:text-foreground data-[state=on]:bg-art-raise data-[state=on]:font-semibold data-[state=on]:text-art-tx-1 data-[state=on]:shadow-[inset_0_-2px_0_var(--art-sel,var(--mc-text))]',
        // Compact pill for a block header: 20px segments, the same foreground-derived thumb.
        selectedVariant === 'segmented-pill' &&
          'h-5 rounded-sm border-0 bg-transparent px-2 text-xs font-normal text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground data-[state=on]:bg-art-raise data-[state=on]:text-art-tx-1 data-[state=on]:shadow-[inset_0_-2px_0_var(--art-sel,var(--mc-text))]',
        selectedVariant === 'underline' && RAIL_UNDERLINE_ITEM_CLASS,
        className
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Item>
  )
}

/**
 * One underline view item: full band height, 2px accent selection line on the band's bottom hairline when on. Exported so a page's
 * navigation row (buttons with aria-current) looks identical to a view row.
 */
const RAIL_UNDERLINE_ITEM_CLASS =
  "relative h-full gap-1.5 rounded-none border-0 bg-transparent px-0 text-xs font-medium text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground focus-visible:ring-inset data-[state=on]:bg-transparent data-[state=on]:text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-t-sm after:bg-transparent after:content-[''] data-[state=on]:after:bg-(--art-sel,var(--mc-text)) aria-[current=page]:text-foreground aria-[current=page]:after:bg-(--art-sel,var(--mc-text))"

export { ToggleGroup, ToggleGroupItem, RAIL_UNDERLINE_ITEM_CLASS }
