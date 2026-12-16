import { glassSurfaceClass } from './glass-surface'

/** Menus and popovers share the float glass; data-glass=off (and plugin themes) paint a solid --popover.
 *  Submenus add data-glass-nested so a stack never blurs twice. */
export const MENU_SURFACE_CLASS = `rounded-[12px] p-[6px] text-popover-foreground ${glassSurfaceClass('float')}`
