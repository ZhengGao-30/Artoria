import logotype from '@/assets/brand/launch/artoria-logotype.webp'
import logotypeOutline from '@/assets/brand/launch/artoria-logotype-outline.webp'

export type LaunchTitlePhase = 'off' | 'build' | 'lit'

/**
 * The wordmark builds letter by letter as a thin outline with a flare riding the baseline, then fills with
 * chrome in one beat as her eyes open: a light sweep crosses the letters and the star sparkles.
 */
export function ArtoriaLaunchTitle({
  phase,
  tagline,
  subline
}: {
  phase: LaunchTitlePhase
  tagline: string
  subline: string
}): React.JSX.Element {
  return (
    <div
      className="artoria-title"
      data-title={phase}
      style={{ '--logo-mask': `url(${logotype})` } as React.CSSProperties}
    >
      <div className="artoria-title-logo">
        <img className="artoria-title-outline" src={logotypeOutline} alt="" draggable={false} />
        <img className="artoria-title-chrome" src={logotype} alt="" draggable={false} />
        <span className="artoria-title-shine">
          <i />
        </span>
        <span className="artoria-title-flare" />
        <span className="artoria-title-sparkle" />
      </div>
      <div className="artoria-title-tag">
        <span className="artoria-title-dashes">//////</span>
        <span className="artoria-title-zh">{tagline}</span>
        <span className="artoria-title-dashes">//////</span>
      </div>
      <div className="artoria-title-sub">{subline}</div>
    </div>
  )
}
