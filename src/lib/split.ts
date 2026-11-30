import type { Clip } from '../types.ts'

/** Shortest piece a split may leave on either side, in seconds. */
export const MIN_PIECE = 0.1

/** Where in the sound (buffer seconds) the timeline playhead sits, if it is inside the clip. */
export function playheadInClip(clip: Clip, playhead: number): number | null {
  const at = clip.trimStart + (playhead - clip.startTime)
  return canSplitAt(clip, at) ? at : null
}

export function canSplitAt(clip: Pick<Clip, 'trimStart' | 'trimEnd'>, at: number): boolean {
  return at >= clip.trimStart + MIN_PIECE && at <= clip.trimEnd - MIN_PIECE
}

/** A sensible starting spot for the split marker: the playhead if it is inside the clip, else the middle. */
export function initialSplit(clip: Clip, playhead: number): number {
  return playheadInClip(clip, playhead) ?? (clip.trimStart + clip.trimEnd) / 2
}

/**
 * Cuts one clip into two at `at` (seconds inside the sound). The left piece keeps the id,
 * the right piece starts exactly where the left one ends, so together they sound like the original.
 */
export function splitClip(clip: Clip, at: number, rightId: string): [Clip, Clip] | null {
  if (!canSplitAt(clip, at)) return null
  const left: Clip = { ...clip, trimEnd: at }
  const right: Clip = { ...clip, id: rightId, trimStart: at, startTime: clip.startTime + (at - clip.trimStart) }
  return [left, right]
}

const EPS = 0.0015

function joins(a: Clip, b: Clip): boolean {
  return (
    a.soundId === b.soundId &&
    a.lane === b.lane &&
    Math.abs(a.volume - b.volume) < 0.001 &&
    Math.abs(a.trimEnd - b.trimStart) < EPS &&
    Math.abs(a.startTime + (a.trimEnd - a.trimStart) - b.startTime) < EPS
  )
}

/**
 * For each clip: does it continue straight into (or out of) a neighbour cut from the same sound?
 * Those edges get no fade, so a split clip plays back without a dip.
 */
export function seamEdges(clips: Clip[]): Map<string, { in: boolean; out: boolean }> {
  const out = new Map<string, { in: boolean; out: boolean }>()
  for (const clip of clips) out.set(clip.id, { in: false, out: false })
  for (const a of clips) {
    for (const b of clips) {
      if (a !== b && joins(a, b)) {
        out.get(a.id)!.out = true
        out.get(b.id)!.in = true
      }
    }
  }
  return out
}
