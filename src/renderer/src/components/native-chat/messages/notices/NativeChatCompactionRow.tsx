import { AlertCircle, Minimize2 } from 'lucide-react'
import { cn } from '@/lib/class-names'

export type NativeChatCompactionRowState = 'running' | 'compacted' | 'failed'

/** A compaction marks where the agent's history was summarized: a centered label between two
 *  short flat rules, so it reads as a quiet break without a line across the transcript. */
export function NativeChatCompactionRow({
  label,
  sizes,
  detail,
  state = 'compacted'
}: {
  label: string
  /** The context sizes the provider reported, such as "152k → 9.8k tokens". */
  sizes?: string
  /** A failure's whole provider detail, which the sentence may cut. */
  detail?: string
  state?: NativeChatCompactionRowState
}): React.JSX.Element {
  const failed = state === 'failed'
  const rule = failed ? 'bg-destructive/40' : 'bg-foreground/25 dark:bg-foreground/15'
  const Icon = failed ? AlertCircle : Minimize2
  return (
    <div
      role="separator"
      aria-label={sizes ? `${label} · ${sizes}` : label}
      title={detail}
      className={cn(
        'flex items-center justify-center gap-2.5 py-1 text-xs',
        failed ? 'text-destructive' : 'text-chat-foreground-faint'
      )}
    >
      <span aria-hidden className={cn('h-px w-7 shrink-0', rule)} />
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <Icon aria-hidden className="size-3 shrink-0" />
        <span
          className={cn(
            failed ? 'text-pretty break-words' : 'truncate',
            state === 'running' && 'shimmer motion-reduce:animate-none'
          )}
        >
          {label}
          {sizes ? <span className="tabular-nums"> · {sizes}</span> : null}
        </span>
      </span>
      <span aria-hidden className={cn('h-px w-7 shrink-0', rule)} />
    </div>
  )
}
