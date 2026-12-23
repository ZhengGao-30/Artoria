import type { Platform } from './MobileHero'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

export type InstallCopy = { ctaLabel: string; url: string }

/** Browser-direct PWA mode requires zero external APK or App Store link. */
export const ANDROID_INSTALL_GUIDE_URL = ''

export function getInstallCopy(platform: Platform, t: Translate = translate): InstallCopy {
  return platform === 'ios'
    ? {
        ctaLabel: t('artoria.remote.pwaIosHint', 'Scan QR with Safari · Add to Home Screen'),
        url: ''
      }
    : {
        ctaLabel: t('artoria.remote.pwaAndroidHint', 'Scan QR with Chrome · Add to Home Screen'),
        url: ''
      }
}
