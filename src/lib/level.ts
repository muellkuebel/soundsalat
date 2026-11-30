/**
 * Loudness balance between library effects and the children's own recordings.
 * Effects are mastered loud (about -16 dBFS in their loudest moment), voices on a tablet mic
 * come in much quieter, so effects are turned down and quiet voices are lifted a little.
 */

/** Library sounds play at this level (about -8 dB). The clip volume slider works on top of it. */
export const EFFECT_GAIN = 0.4

/** Recordings are lifted towards this level (RMS of the loudest 0.4 s, about -18 dBFS). */
export const VOICE_TARGET = 0.125
/** Never lift a recording by more than this (+12 dB), so a whisper does not turn into hiss. */
export const VOICE_MAX_GAIN = 4

/** RMS of the loudest `windowSeconds` stretch, across channels. */
export function loudRms(channels: Float32Array[], sampleRate: number, windowSeconds = 0.4): number {
  if (channels.length === 0 || channels[0].length === 0) return 0
  const length = channels[0].length
  const window = Math.max(1, Math.min(length, Math.round(sampleRate * windowSeconds)))
  const power = new Float64Array(length)
  for (const data of channels) for (let i = 0; i < length; i += 1) power[i] += (data[i] * data[i]) / channels.length
  let sum = 0
  for (let i = 0; i < window; i += 1) sum += power[i]
  let best = sum
  for (let i = window; i < length; i += 1) {
    sum += power[i] - power[i - window]
    if (sum > best) best = sum
  }
  return Math.sqrt(Math.max(0, best) / window)
}

export function peakOf(channels: Float32Array[]): number {
  let peak = 0
  for (const data of channels) for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]))
  return peak
}

/** Gain for a recording: lift quiet voices towards VOICE_TARGET, never above 0 dBFS peaks, never down. */
export function voiceGain(rms: number, peak: number): number {
  if (rms <= 0.0005 || peak <= 0) return 1
  const want = Math.min(VOICE_MAX_GAIN, VOICE_TARGET / rms, 0.98 / peak)
  return Math.max(1, want)
}
