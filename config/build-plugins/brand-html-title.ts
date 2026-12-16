import type { Plugin } from 'vite'
import { applyBrandName } from '../../src/shared/brand/brand-config'

/** HTML titles name the app before React mounts; rebrand them like the i18n copy (TODO(brand)). */
export function createBrandHtmlTitlePlugin(): Plugin {
  return {
    name: 'orca-brand-html-title',
    transformIndexHtml: (html) =>
      html.replace(/<title>([^<]*)<\/title>/, (_match, title: string) => {
        return `<title>${applyBrandName(title)}</title>`
      })
  }
}
