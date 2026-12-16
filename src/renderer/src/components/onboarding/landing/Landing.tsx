import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ExternalLink, Star, X } from 'lucide-react'
import { cn } from '../../../lib/class-names'
import { useAppStore } from '../../../store/index'
import type { Repo } from '../../../../../shared/repository/repo-types'
import {
  dismissPreflightIssue,
  githubProjectKeys,
  isPreflightIssueDismissed
} from './landing-preflight-dismissal'
import { useMountedRef } from '@/hooks/useMountedRef'
import { useTranslate } from '@/i18n/use-translate'
import { hasGitHubBackedProject, type PreflightIssue } from './landing-preflight-issues'
import { useLandingPreflightRuntime } from './landing-preflight-runtime'
import { useLandingOrcaStarState, type LandingStarState } from './landing-github-star-state'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import {
  beginAgentModeProjectAdmission,
  nextAgentModeAdmissionId
} from '@/lib/agent-modes/agent-mode-project-admission'
import { LandingConsoleButton, LandingGreeting, LandingQuickActions } from './landing-layout'
import { LandingBayPortals, LandingRecentTrails, useLandingBays } from './landing-astral-sections'
import { LandingAstralHero } from './LandingAstralHero'
import {
  useActiveBay,
  useActiveCustomMode
} from '@/components/sidebar/worktree-list/listing/use-agent-mode-sidebar-catalog'
import { otherBay } from '@/components/sidebar/bay/bay-filter'
import {
  ENGINEERING_MODE_ID,
  RESEARCH_MODE_ID
} from '../../../../../shared/agent-modes/agent-mode-ids'
import type { Worktree } from '../../../../../shared/worktree/types'
import { useAnimeAmbient, useAnimeMotion } from '@/components/anime/use-anime-motion'
import { useAnimeWindowIdle } from '@/components/anime/use-anime-window-idle'
import { ClickSpark } from '@/vendor/react-bits/ClickSpark'

// Do not deep-link to /stargazers: GitHub 404s that page for users without repo write access.
const ORCA_GITHUB_URL = 'https://github.com/stablyai/orca'

type StarButtonProps = {
  hasRepos: boolean
  state: LandingStarState
  setState: React.Dispatch<React.SetStateAction<LandingStarState>>
}

function GitHubStarButton({
  hasRepos,
  state,
  setState
}: StarButtonProps): React.JSX.Element | null {
  const t = useTranslate()
  const [menuOpen, setMenuOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const mountedRef = useMountedRef()

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    const onDocClick = (e: MouseEvent): void => {
      if (!wrapperRef.current?.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen])

  const handleClick = async (): Promise<void> => {
    if (state === 'starred') {
      setMenuOpen((v) => !v)
      return
    }
    if (state === 'web-fallback') {
      await window.api.shell.openUrl(ORCA_GITHUB_URL)
      return
    }
    if (state !== 'not-starred') {
      return
    }
    setState('starred')
    const ok = await window.api.gh.starOrca('landing')
    if (!ok) {
      if (mountedRef.current) {
        setState('web-fallback')
      }
      return
    }
    // Starring anywhere must complete the nag so later thresholds cannot prompt again.
    await window.api.starNag.complete()
  }

  if (state === 'hidden' || (state === 'starred' && hasRepos)) {
    return null
  }

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[13px] font-medium transition-all duration-300',
          state === 'loading' && 'pointer-events-none opacity-0',
          state !== 'starred' &&
            'cursor-pointer border-amber-500/60 text-amber-700 hover:border-amber-500/80 hover:bg-amber-400/10 dark:border-amber-400/30 dark:text-amber-300/90 dark:hover:border-amber-400/50 dark:hover:bg-amber-400/[0.08]',
          state === 'starred' &&
            'cursor-pointer border-amber-500/50 bg-amber-400/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/[0.06] dark:text-amber-400/60'
        )}
        onClick={handleClick}
        onContextMenu={(event) => {
          if (state === 'starred') {
            event.preventDefault()
            setMenuOpen(true)
          }
        }}
        disabled={state === 'loading'}
      >
        {state === 'web-fallback' ? (
          <ExternalLink className="size-3.5 text-amber-600 transition-all duration-300 dark:text-amber-400/80" />
        ) : (
          <Star
            className={cn(
              'size-3.5 transition-all duration-300',
              state === 'starred'
                ? 'fill-amber-500/70 text-amber-500/70 dark:fill-amber-400/60 dark:text-amber-400/60'
                : 'text-amber-600 dark:text-amber-400/80'
            )}
          />
        )}
        {state === 'starred'
          ? t('auto.components.Landing.ec43b38ba7', 'Starred on GitHub')
          : state === 'web-fallback'
            ? t('auto.components.Landing.157bb5ecbb', 'Open GitHub')
            : t('auto.components.Landing.0d0ace8861', 'Star on GitHub')}
      </button>
      {state === 'starred' && menuOpen && (
        <div className="absolute right-0 bottom-[calc(100%+4px)] z-10 min-w-[100px] rounded-md border border-border bg-popover py-1 shadow-floating">
          <button
            className="w-full px-3 py-1.5 text-left text-[13px] text-foreground hover:bg-muted"
            onClick={() => {
              setMenuOpen(false)
              setState('hidden')
            }}
          >
            {t('auto.components.Landing.c1cf168479', 'Hide')}
          </button>
        </div>
      )}
    </div>
  )
}

function dismissedPreflightIssueIds(issues: PreflightIssue[], repos: readonly Repo[]): Set<string> {
  return new Set(
    issues
      .filter((issue) => issue.dismissible && isPreflightIssueDismissed(issue.id, repos))
      .map((issue) => issue.id)
  )
}

function PreflightBanner({
  issues,
  repos
}: {
  issues: PreflightIssue[]
  repos: readonly Repo[]
}): React.JSX.Element | null {
  const t = useTranslate()
  // Recheck dismissals when the GitHub project set changes so expired nudges can reappear.
  const githubKey = githubProjectKeys(repos).join('|')
  const [dismissed, setDismissed] = useState<Set<string>>(() =>
    dismissedPreflightIssueIds(issues, repos)
  )

  // Reseed only when GitHub projects change; issues identity is stable and would reset transient dismissals each render.
  const reseedDismissed = useEffectEvent(() =>
    setDismissed(dismissedPreflightIssueIds(issues, repos))
  )
  useEffect(() => {
    reseedDismissed()
  }, [githubKey])

  const visibleIssues = issues.filter((issue) => !dismissed.has(issue.id))
  if (visibleIssues.length === 0) {
    return null
  }

  const dismiss = (issue: PreflightIssue): void => {
    dismissPreflightIssue(issue.id, repos)
    setDismissed((prev) => new Set(prev).add(issue.id))
  }

  return (
    // Keep setup nudges narrow and muted; the styleguide reserves warning/error framing for actual problems.
    <div className="w-full max-w-sm space-y-1.5 rounded-lg border border-border bg-muted/40 p-3">
      {visibleIssues.map((issue) => (
        <div
          key={issue.id}
          className="flex items-start gap-3 rounded-md px-1 py-1.5 first:pt-0 last:pb-0"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500/70" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-[13px] font-medium leading-snug text-foreground">{issue.title}</p>
            <p className="text-xs leading-snug text-muted-foreground">{issue.description}</p>
            <button
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
              onClick={(event) => openAppHttpLink(issue.fixUrl, { event })}
            >
              {issue.fixLabel}
              <ExternalLink className="size-3" />
            </button>
          </div>
          {issue.dismissible && (
            <button
              className="-mr-1 -mt-0.5 shrink-0 rounded p-1 text-muted-foreground/70 transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              onClick={() => dismiss(issue)}
              aria-label={t('auto.components.Landing.preflightDismiss', 'Dismiss')}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export default function Landing(): React.JSX.Element {
  const t = useTranslate()
  const repos = useAppStore((s) => s.repos)
  const openModal = useAppStore((s) => s.openModal)
  const setActiveWorktree = useAppStore((s) => s.setActiveWorktree)
  const hasProjects = repos.length > 0
  const hasGitHubProject = useMemo(() => hasGitHubBackedProject(repos), [repos])
  const showGitHubSupportFooter = repos.length === 0 || hasGitHubProject

  // Probe the active execution host, including remote runtimes.
  const { preflightIssues } = useLandingPreflightRuntime()
  const [starState, setStarState] = useLandingOrcaStarState()
  const bays = useLandingBays()
  const latestWorktree = useAppStore((s) => {
    let latest: Worktree | null = null
    for (const list of Object.values(s.worktreesByRepo)) {
      for (const worktree of list) {
        if (!worktree.isArchived && (!latest || worktree.lastActivityAt > latest.lastActivityAt)) {
          latest = worktree
        }
      }
    }
    return latest
  })
  const latestBay = useAppStore((s) =>
    latestWorktree ? (s.settings?.agentModeProjectBindings?.[latestWorktree.repoId] ?? null) : null
  )
  const activeBay = useActiveBay()
  const activeCustomMode = useActiveCustomMode()
  // In a custom team no built-in portal is current, whatever the latest project's bay.
  const currentBay =
    activeBay ??
    (!activeCustomMode && (latestBay === RESEARCH_MODE_ID || latestBay === ENGINEERING_MODE_ID)
      ? latestBay
      : null)
  // The composer opens in the active bay: its latest project, else the latest one not in the other bay.
  // A custom team never opens on a project bound to a built-in bay, which would switch the user out of it.
  const composerRepoId = activeBay
    ? (bays[activeBay].latestRepoId ??
      (latestBay === otherBay(activeBay) ? undefined : latestWorktree?.repoId))
    : activeCustomMode && (latestBay === RESEARCH_MODE_ID || latestBay === ENGINEERING_MODE_ID)
      ? undefined
      : latestWorktree?.repoId

  const newChat = (repoId?: string): void =>
    hasProjects
      ? openModal('new-workspace-composer', {
          telemetrySource: 'unknown',
          ...(repoId ? { initialRepoId: repoId } : {})
        })
      : openModal('add-repo')

  const motionLevel = useAnimeMotion()
  const windowIdle = useAnimeWindowIdle(motionLevel === 'lively')
  // Sparks are part of the ambient layer: lively motion with ambient on.
  const ambient = useAnimeAmbient()
  const consoleButton = (
    <LandingConsoleButton
      placeholder={
        hasProjects
          ? t(
              'astralChat.landing.placeholder',
              'Describe a task, an error, or a paper to reproduce...'
            )
          : t('components.antigravity.landingAddProject', 'Add a project to get started')
      }
      chips={
        composerRepoId ? (
          <span className="art-chip landing-chip">
            {repos.find((repo) => repo.id === composerRepoId)?.displayName ?? ''}
          </span>
        ) : null
      }
      onClick={() => newChat(composerRepoId)}
    />
  )
  return (
    <div
      data-anime-motion={motionLevel}
      data-anime-window-idle={windowIdle ? '' : undefined}
      className="landing-astral absolute inset-0 overflow-y-auto overflow-x-hidden"
    >
      <div className="landing-astral-grid">
        <section className="landing-astral-main">
          <LandingGreeting />
          {preflightIssues.length > 0 && (
            <div className="mt-5">
              <PreflightBanner issues={preflightIssues} repos={repos} />
            </div>
          )}
          {ambient ? <ClickSpark>{consoleButton}</ClickSpark> : consoleButton}
          <LandingQuickActions
            hasProjects={hasProjects}
            onNewChat={() => newChat()}
            onAddProject={() => openModal('add-repo')}
            onResume={latestWorktree ? () => setActiveWorktree(latestWorktree.id) : undefined}
          />
          <LandingBayPortals
            currentBay={currentBay}
            onOpenBay={(bay) => {
              const repoId = bays[bay].latestRepoId
              if (repoId) {
                newChat(repoId)
              } else {
                const admissionId = nextAgentModeAdmissionId()
                beginAgentModeProjectAdmission(bay, admissionId)
                openModal('add-repo', { agentModeAdmissionId: admissionId })
              }
            }}
          />
          <LandingRecentTrails onOpen={(worktree) => setActiveWorktree(worktree.id)} />
        </section>
        <LandingAstralHero />
      </div>

      {showGitHubSupportFooter && (
        <div className="landing-astral-footer">
          <GitHubStarButton hasRepos={repos.length > 0} state={starState} setState={setStarState} />
        </div>
      )}
    </div>
  )
}
