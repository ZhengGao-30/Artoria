import { useAppStore } from '@/store'

/** Whether mascots, anime avatars and decorative animations render; defaults on until settings load. */
export function useAnimeDecorations(): boolean {
  return useAppStore((s) => s.settings?.animeDecorations !== false)
}
