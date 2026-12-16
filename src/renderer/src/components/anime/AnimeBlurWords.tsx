import { motion } from 'motion/react'
import { useMemo } from 'react'
import { getIntlLocale } from '@/i18n/i18n'
import { useAnimeMotion } from './use-anime-motion'

function segmentWords(text: string): string[] {
  // Word segments keep CJK phrases and Latin words whole, with spaces riding on the word before.
  const segmenter = new Intl.Segmenter(getIntlLocale(), { granularity: 'word' })
  const words: string[] = []
  for (const { segment } of segmenter.segment(text)) {
    if (words.length > 0 && /^\s+$/.test(segment)) {
      words[words.length - 1] += segment
    } else {
      words.push(segment)
    }
  }
  return words
}

/** Text that blurs in word by word on mount (BlurText-style), at the lively level only. */
export function AnimeBlurWords({
  text,
  delay = 0
}: {
  text: string
  /** Seconds before the first word starts. */
  delay?: number
}): React.JSX.Element {
  const level = useAnimeMotion()
  const words = useMemo(() => segmentWords(text), [text])
  if (level !== 'lively') {
    return <>{text}</>
  }
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, index) => (
          <motion.span
            // oxlint-disable-next-line react/no-array-index-key -- SAFETY: words repeat; position is their identity.
            key={index}
            className="inline-block whitespace-pre"
            initial={{ opacity: 0, filter: 'blur(6px)', y: 4 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            transition={{ duration: 0.32, ease: [0.2, 0.7, 0.3, 1], delay: delay + index * 0.045 }}
          >
            {word}
          </motion.span>
        ))}
      </span>
    </>
  )
}
