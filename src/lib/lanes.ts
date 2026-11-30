import { LANES } from '../layout.ts'
import type { Clip } from '../types.ts'
import { clipLength } from './time.ts'

/** First lane (top down) where a sound of `duration` fits at `start` without overlapping; lane 0 if none is free. */
export function freeLane(clips: Clip[], start: number, duration: number, lanes = LANES) {
  for (let lane = 0; lane < lanes; lane++) {
    const overlap = clips.some((clip) => {
      if (clip.lane !== lane) return false
      const end = clip.startTime + clipLength(clip)
      return clip.startTime < start + duration && end > start
    })
    if (!overlap) return lane
  }
  return 0
}
