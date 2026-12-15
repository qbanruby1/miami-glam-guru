import { useEffect, useState } from 'react'

type GuideText = {
  master: string
  condensed: string
}

export function useGuide(): { guide: GuideText | null; error: string | null } {
  const [guide, setGuide] = useState<GuideText | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    import('./loadGuide')
      .then((module) => {
        if (live) setGuide({ master: module.master, condensed: module.condensed })
      })
      .catch((reason: unknown) => {
        if (live) setError(reason instanceof Error ? reason.message : 'Could not open the guide.')
      })
    return () => {
      live = false
    }
  }, [])

  return { guide, error }
}
