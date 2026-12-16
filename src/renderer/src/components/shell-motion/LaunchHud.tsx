import type { LaunchTitlePhase } from './ArtoriaLaunchTitle'

const STATUS_WORDS = ['SUMMONING', 'DISPATCHING', 'RESEARCHING', 'ENGINEERING', 'REVIEWING']

// Out-of-focus motes in the dark half: x/y in % of the window, size in vw, lilac or gold.
const BOKEH = [
  { x: 9, y: 71, s: 5.2, gold: false },
  { x: 27, y: 82, s: 3.4, gold: true },
  { x: 33, y: 24, s: 2.2, gold: false },
  { x: 41, y: 63, s: 6.4, gold: false },
  { x: 18, y: 36, s: 1.6, gold: true },
  { x: 47, y: 88, s: 2.8, gold: false },
  { x: 52, y: 15, s: 4.1, gold: true }
]

// The orbit ring is drawn in a 1920x1080 frame stretched to the window, so it keeps hugging the title and
// reaching her hair at any size. Back arc: rises behind the wordmark to the dot and hooks down. Front arc:
// curls under the baseline's left end.
const ORBIT_BACK =
  'M163 500 177 494 193 487 209 480 227 473 247 466 267 459 288 452 310 446 333 440 357 434 381 428 406 422 431 417 456 412 481 408 506 403 531 400 556 396 580 393 604 391 627 389 650 387 672 386 692 385 712 385 731 385 748 386 764 387 779 389 792 391 804 394 814 397 822 401 829 404 835 409 838 413 840 418 840 424 838 429 835 435'
const ORBIT_FRONT =
  'M109 546 108 551 109 556 112 561 116 566 122 570 130 574 140 577 151 580 164 582 179 584 194 585 211 586 230 587 249 587'

function Crown({ className }: { className: string }): React.JSX.Element {
  return (
    <svg className={className} viewBox="0 0 24 18" aria-hidden>
      <path d="M2 4.5 7 9.5 12 1.5 17 9.5 22 4.5 20 14.5H4Z" />
      <path d="M4.5 17H19.5" />
    </svg>
  )
}

/**
 * Command-deck HUD after the reference: crest with a hairline rule, a dim status column with a moving
 * marker, the L-bracket and baseline the title sits on, a tilted orbit ring ending in a glint beside her
 * hair, a terminal line, corner captions and soft bokeh. Everything is on screen at the cut; only the
 * marker, the typing and the orbit draw move.
 */
export function LaunchHud({
  beat,
  title
}: {
  beat: 'cover' | 'preroll' | 'ghost' | 'live'
  title: LaunchTitlePhase
}): React.JSX.Element {
  return (
    <div className="artoria-hud" data-beat={beat} data-title={title}>
      <div className="artoria-bokeh" aria-hidden>
        {BOKEH.map((mote, index) => (
          <span
            key={index}
            data-gold={mote.gold || undefined}
            style={
              {
                left: `${mote.x}%`,
                top: `${mote.y}%`,
                '--s': `${mote.s}vw`,
                '--i': index
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="artoria-hud-crest" data-boot="" style={{ '--d': 0 } as React.CSSProperties}>
        <Crown className="artoria-hud-crown" />
        <div className="artoria-hud-name">
          <b>Artoria</b>
          <span>AGENT TEAM COMMAND</span>
          <span>FOR EVERY TASK</span>
        </div>
        <span className="artoria-hud-rule" />
      </div>

      <div className="artoria-hud-words" data-boot="" style={{ '--d': 1 } as React.CSSProperties}>
        <i className="artoria-hud-marker" />
        {STATUS_WORDS.map((word) => (
          <span key={word}>{word}</span>
        ))}
        <span className="artoria-hud-meter">
          <i />
        </span>
      </div>

      <span
        className="artoria-hud-bracket"
        data-boot=""
        style={{ '--d': 2 } as React.CSSProperties}
      />
      <span
        className="artoria-hud-baseline"
        data-boot=""
        style={{ '--d': 2 } as React.CSSProperties}
      />

      <svg
        className="artoria-hud-orbit"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient
            id="artoria-orbit-back"
            x1="163"
            y1="0"
            x2="840"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#efe6ff" stopOpacity="0" />
            <stop offset="0.35" stopColor="#efe6ff" stopOpacity="0.28" />
            <stop offset="0.92" stopColor="#f6efff" stopOpacity="0.8" />
            <stop offset="1" stopColor="#f6efff" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient
            id="artoria-orbit-front"
            x1="108"
            y1="0"
            x2="250"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#efe6ff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#efe6ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="artoria-hud-orbit-back" d={ORBIT_BACK} pathLength={1} />
        <path className="artoria-hud-orbit-front" d={ORBIT_FRONT} pathLength={1} />
      </svg>
      <span className="artoria-hud-glint" />
      <span className="artoria-hud-glint-small" />

      <div className="artoria-hud-type">
        <span>
          {'> initializing agent team ...'}
          <i />
        </span>
        <span>
          {'> 6/6 agents online · command link ready'}
          <i />
        </span>
      </div>

      <div className="artoria-hud-foot" data-boot="" style={{ '--d': 3 } as React.CSSProperties}>
        <span className="artoria-hud-foot-rule" />
        <span>SIX AGENTS · ONE TEAM</span>
        <span>RESEARCH AND ENGINEERING</span>
      </div>

      <div className="artoria-hud-tag" data-boot="" style={{ '--d': 1 } as React.CSSProperties}>
        <b>ARTORIA</b>
        <span>COMMAND DECK</span>
      </div>
      <div className="artoria-hud-side" data-boot="" style={{ '--d': 2 } as React.CSSProperties}>
        <span>AGENTS</span>
        <span>STANDING BY</span>
        <i />
      </div>
      <div className="artoria-hud-corner" data-boot="" style={{ '--d': 3 } as React.CSSProperties}>
        <span>//////</span>
        <Crown className="artoria-hud-crown" />
      </div>
    </div>
  )
}
