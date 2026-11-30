import { EFFECT_GAIN, loudRms, peakOf, voiceGain } from '../lib/level.ts'

const voiceGains = new WeakMap<AudioBuffer, number>()

/** How loud a sound plays before its clip volume: effects quieter, recordings levelled. */
export function soundGain(soundId: string, buffer: AudioBuffer): number {
  if (!soundId.startsWith('rec:')) return EFFECT_GAIN
  let gain = voiceGains.get(buffer)
  if (gain === undefined) {
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index))
    gain = voiceGain(loudRms(channels, buffer.sampleRate), peakOf(channels))
    voiceGains.set(buffer, gain)
  }
  return gain
}
