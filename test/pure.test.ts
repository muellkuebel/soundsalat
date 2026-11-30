import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BUILTIN_SOUNDS } from '../src/audio/catalog.ts'
import { CATEGORIES, isCategoryId, isIconName } from '../src/categories.ts'
import { chipState } from '../src/lib/tray.ts'
import { buildBackup, parseBackup } from '../src/backup.ts'
import { encodeWav } from '../src/audio/wav.ts'
import { clampTrim, clipLength, formatClock, formatClip, projectDuration } from '../src/lib/time.ts'
import { isUntouchedDemo } from '../src/seed.ts'
import type { Clip, Project, RecordingRecord } from '../src/types.ts'

test('formatClock matches a minute display', () => {
  assert.equal(formatClock(88), '01:28')
  assert.equal(formatClip(23), '0:23')
  assert.equal(formatClock(0.4), '00:01')
})

test('project duration uses trimmed clip ends', () => {
  const duration = projectDuration([
    { startTime: 1, trimStart: 0.2, trimEnd: 1.2 },
    { startTime: 4, trimStart: 0, trimEnd: 2 },
  ])
  assert.equal(duration, 6)
})

test('clampTrim keeps a minimum slice inside the buffer', () => {
  const result = clampTrim(2, 2.01, 3)
  assert.ok(result.end - result.start >= 0.08)
  assert.ok(result.start >= 0)
  assert.ok(result.end <= 3)
})

function demoClip(soundId: string, lane: number, startTime: number, volume = 0.85): Clip {
  return { id: 'c', soundId, lane, startTime, trimStart: 0, trimEnd: 1, volume, locked: false }
}

test('untouched demo projects match the original seed', () => {
  const demo: Project = {
    id: 'p',
    title: 'Für Leo',
    theme: 'fire',
    createdAt: 1000,
    updatedAt: 1000,
    clips: [
      demoClip('fire-knistern', 0, 0.2),
      demoClip('circus-pauke', 1, 0.4),
      demoClip('football-pfeife', 2, 2.2),
      demoClip('space-laser', 3, 3.4, 0.7),
      demoClip('princess-funkeln', 2, 4.8),
      demoClip('castle-fanfare', 1, 6.2),
    ],
  }
  assert.equal(isUntouchedDemo(demo), true)
  assert.equal(isUntouchedDemo({ ...demo, title: 'Mein Salat' }), false)
  assert.equal(isUntouchedDemo({ ...demo, updatedAt: demo.createdAt + 5 }), false)
  assert.equal(isUntouchedDemo({ ...demo, clips: [] }), false)
})

test('backup roundtrip keeps projects and recording bytes', async () => {
  const projects: Project[] = [
    { id: 'p', title: 'Hallo', theme: 'fire', createdAt: 1, updatedAt: 1, clips: [] },
  ]
  const recordings: RecordingRecord[] = [
    {
      id: 'r',
      projectId: 'p',
      name: 'Aufnahme 1',
      duration: 1,
      createdAt: 2,
      blob: new Blob([Uint8Array.from([1, 2, 3])], { type: 'audio/webm' }),
    },
  ]
  const parsed = await parseBackup(await buildBackup(projects, recordings))
  assert.equal(parsed.projects[0]?.title, 'Hallo')
  assert.deepEqual([...new Uint8Array(await parsed.recordings[0]!.blob.arrayBuffer())], [1, 2, 3])
})

test('wav header is 16-bit stereo-ready pcm', async () => {
  const blob = encodeWav([new Float32Array([0, 0.5, -1])], 44100)
  const bytes = new Uint8Array(await blob.arrayBuffer())
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'RIFF')
  assert.equal(String.fromCharCode(...bytes.slice(8, 12)), 'WAVE')
  assert.equal(bytes[22], 1)
  assert.equal(blob.type, 'audio/wav')
  assert.equal(bytes.length, 44 + 3 * 2)
})

test('the + stays on the last tapped tile after playback ends', () => {
  assert.deepEqual(chipState('a', 'a', 'a'), { playing: true, showAdd: true })
  assert.deepEqual(chipState('a', null, 'a'), { playing: false, showAdd: true })
  assert.deepEqual(chipState('a', null, 'b'), { playing: false, showAdd: false })
  assert.deepEqual(chipState('b', 'b', 'b'), { playing: true, showAdd: true })
})

type ManifestClip = { id: string; name: string; category: string; icon: string; file: string; duration: number }
const publicDir = new URL('../public/', import.meta.url)
const manifestClips = (JSON.parse(readFileSync(new URL('sounds/manifest.json', publicDir), 'utf8')) as { clips: ManifestClip[] }).clips

test('every sound in the manifest has a file, an icon, and a known category', () => {
  const ids = new Set<string>()
  for (const clip of manifestClips) {
    assert.ok(isCategoryId(clip.category) && clip.category !== 'mic', `${clip.id} category`)
    assert.ok(isIconName(clip.icon), `${clip.id} icon name`)
    assert.ok(existsSync(new URL(`sounds/${clip.file}`, publicDir)), `${clip.id} file`)
    assert.ok(existsSync(new URL(`emoji/${clip.id}.svg`, publicDir)), `${clip.id} emoji`)
    assert.ok(clip.duration > 0)
    assert.ok(!ids.has(clip.id), `${clip.id} unique`)
    ids.add(clip.id)
  }
})

test('every category has a tab picture, a cached tab, sounds, and a fallback', () => {
  const sw = readFileSync(new URL('sw.js', publicDir), 'utf8')
  for (const category of CATEGORIES) {
    assert.ok(existsSync(new URL(`tabs/${category.id}.svg`, publicDir)), `${category.id} tab`)
    assert.ok(sw.includes(`tabs/${category.id}.svg`), `${category.id} precached`)
    if (category.id === 'mic') continue
    assert.ok(manifestClips.filter((clip) => clip.category === category.id).length >= 8, `${category.id} sounds`)
    assert.ok(BUILTIN_SOUNDS.some((sound) => sound.category === category.id && sound.recipe), `${category.id} fallback`)
  }
  assert.equal(new Set(CATEGORIES.map((category) => category.color)).size, CATEGORIES.length)
})

test('Weihnachten is the second tab and has every story sound with its own picture', () => {
  assert.equal(CATEGORIES[0]?.id, 'mic')
  assert.equal(CATEGORIES[1]?.id, 'christmas')
  const christmas = manifestClips.filter((clip) => clip.category === 'christmas')
  assert.ok(christmas.length >= 90)
  const names = christmas.map((clip) => clip.name)
  for (const name of ['Niesen', 'Schnarchen', 'Weihnachtsmusik', 'Karussellmusik', 'Hämmern', 'Eule', 'Telefon klingelt', 'Wind', 'Plumps']) {
    assert.ok(names.includes(name), name)
  }
  assert.equal(new Set(names).size, names.length, 'labels are unique')
  const pictures = christmas.map((clip) => readFileSync(new URL(`emoji/${clip.id}.svg`, publicDir), 'utf8'))
  assert.equal(new Set(pictures).size, pictures.length, 'every Weihnachten tile has its own picture')
})

test('christmas has sleigh bells and snow steps, ambience clips are long', () => {
  const christmas = manifestClips.filter((clip) => clip.category === 'christmas').map((clip) => clip.id)
  assert.ok(christmas.includes('christmas-schlitten'))
  assert.ok(christmas.includes('christmas-stapfen'))
  assert.ok(christmas.includes('christmas-jinglebells'))
  const ambience = manifestClips.filter((clip) => clip.category === 'ambience')
  assert.ok(ambience.length >= 8)
  for (const clip of ambience) assert.ok(clip.duration >= 8, `${clip.id} long enough`)
})

test('audiobook pages have URL-safe names, a page per mp3, and stay out of the service worker cache', () => {
  const stories = JSON.parse(readFileSync(new URL('hoeren/stories.json', publicDir), 'utf8')) as { slug: string; url: string }[]
  assert.equal(stories.length, 44)
  for (const story of stories) {
    assert.match(story.slug, /^[a-z0-9-]+$/)
    assert.ok(existsSync(new URL(`hoeren/${story.slug}.mp3`, publicDir)), story.slug)
    const page = readFileSync(new URL(`hoeren/${story.slug}.html`, publicDir), 'utf8')
    assert.ok(page.includes(`src="${story.slug}.mp3"`) && page.includes('<audio'), story.slug)
    assert.equal(story.url, `https://muellkuebel.github.io/soundsalat/hoeren/${story.slug}.html`)
  }
  const sw = readFileSync(new URL('sw.js', publicDir), 'utf8')
  assert.ok(!sw.includes("withBase('hoeren"), 'nothing under hoeren/ is precached')
  assert.ok(sw.includes("UNCACHED = BASE + 'hoeren/'") && sw.includes('if (url.pathname.startsWith(UNCACHED)) return false'))
})

test('new project pictures are distinct Twemoji files, precached, and old projects fall back to their theme', async () => {
  const { COVERS, DEFAULT_COVER, coverById, projectCover } = await import('../src/covers.ts')
  assert.ok(COVERS.length >= 12 && COVERS.length <= 16)
  assert.equal(new Set(COVERS.map((cover) => cover.id)).size, COVERS.length)
  assert.ok(coverById(DEFAULT_COVER))
  const sw = readFileSync(new URL('sw.js', publicDir), 'utf8')
  const pictures = COVERS.map((cover) => {
    assert.match(cover.id, /^[a-z]+$/)
    assert.ok(isCategoryId(cover.theme) && cover.theme !== 'mic', cover.id)
    assert.ok(sw.includes(`withBase('emoji/cover-${cover.id}.svg')`), `${cover.id} precached`)
    return readFileSync(new URL(`emoji/cover-${cover.id}.svg`, publicDir), 'utf8')
  })
  assert.equal(new Set(pictures).size, pictures.length, 'every picture looks different')
  assert.equal(projectCover({}), undefined, 'a project from before the pictures keeps its theme art')
  assert.equal(projectCover({ cover: 'gibtsnicht' }), undefined)
  assert.equal(projectCover({ cover: 'dino' })?.name, 'Dino')
})

test('splitting a clip gives two pieces that line up exactly and play without a dip', async () => {
  const { splitClip, seamEdges, initialSplit, playheadInClip, canSplitAt } = await import('../src/lib/split.ts')
  const clip: Clip = { id: 'c1', soundId: 'castle-tor', lane: 2, startTime: 3, trimStart: 0.5, trimEnd: 4.5, volume: 0.8, locked: false }
  // playhead inside the clip: 1.5 s into the clip = 2.0 s into the sound
  assert.equal(playheadInClip(clip, 4.5), 2)
  assert.equal(initialSplit(clip, 4.5), 2)
  // playhead outside: marker starts in the middle
  assert.equal(playheadInClip(clip, 1), null)
  assert.equal(initialSplit(clip, 1), 2.5)
  assert.equal(canSplitAt(clip, 0.55), false)
  assert.equal(splitClip(clip, 4.45, 'x'), null, 'no slivers')
  const pieces = splitClip(clip, 2, 'c2')
  assert.ok(pieces)
  const [a, b] = pieces
  assert.deepEqual(a, { ...clip, trimEnd: 2 })
  assert.deepEqual(b, { ...clip, id: 'c2', trimStart: 2, startTime: 4.5 })
  assert.equal(a.startTime + clipLength(a), b.startTime, 'second piece starts where the first ends')
  assert.equal(clipLength(a) + clipLength(b), clipLength(clip))
  assert.equal(projectDuration([a, b]), projectDuration([clip]))
  // every moment on the timeline maps to the same spot in the sound as before
  for (const t of [3, 3.7, 4.49, 4.5, 5.2, 6.9]) {
    const piece = t < b.startTime ? a : b
    assert.ok(Math.abs(piece.trimStart + (t - piece.startTime) - (clip.trimStart + (t - clip.startTime))) < 1e-9)
  }
  const seams = seamEdges([a, b, { ...clip, id: 'other', lane: 0 }])
  assert.deepEqual(seams.get('c1'), { in: false, out: true })
  assert.deepEqual(seams.get('c2'), { in: true, out: false })
  assert.deepEqual(seams.get('other'), { in: false, out: false })
  // moved apart: fades come back
  assert.deepEqual(seamEdges([a, { ...b, startTime: 6 }]).get('c2'), { in: false, out: false })
})

test('split pieces survive a backup roundtrip', async () => {
  const { splitClip } = await import('../src/lib/split.ts')
  const clip: Clip = { id: 'c1', soundId: 'castle-tor', lane: 0, startTime: 0, trimStart: 0, trimEnd: 3, volume: 1, locked: false }
  const project: Project = { id: 'p', title: 'Teilen', theme: 'castle', cover: 'burg', createdAt: 1, updatedAt: 1, clips: splitClip(clip, 1.25, 'c2')! }
  const back = await parseBackup(await buildBackup([project], []))
  assert.deepEqual(back.projects[0].clips, project.clips)
  assert.equal(back.projects[0].cover, 'burg')
})

test('effects play quieter than voices, quiet voices are lifted but not clipped', async () => {
  const { EFFECT_GAIN, VOICE_MAX_GAIN, loudRms, peakOf, voiceGain } = await import('../src/lib/level.ts')
  assert.ok(EFFECT_GAIN >= 0.3 && EFFECT_GAIN <= 0.6, 'effects about -6 to -10 dB')
  const sr = 8000
  const tone = (amp: number, seconds = 1) => Float32Array.from({ length: sr * seconds }, (_, i) => amp * Math.sin((2 * Math.PI * 220 * i) / sr))
  const quiet = tone(0.02)
  assert.ok(Math.abs(loudRms([quiet], sr) - 0.02 / Math.SQRT2) < 0.002)
  // a very quiet voice (-37 dBFS RMS) is lifted by the full +12 dB, no more
  assert.equal(voiceGain(loudRms([quiet], sr), peakOf([quiet])), VOICE_MAX_GAIN)
  // a loud voice is left alone, never turned down
  const loud = tone(0.6)
  assert.equal(voiceGain(loudRms([loud], sr), peakOf([loud])), 1)
  // a quiet voice with a pop: the lift stops before the pop clips
  const pop = tone(0.05); pop[100] = 0.7
  const g = voiceGain(loudRms([pop], sr), peakOf([pop]))
  assert.ok(g * 0.7 <= 0.98 + 1e-6 && g >= 1 && g < 2)
  // silence stays as it is
  assert.equal(voiceGain(loudRms([new Float32Array(sr)], sr), 0), 1)
  // a typical tablet voice (-24 dBFS) lands above an effect mastered at -16 dBFS
  const voice = tone(0.09)
  const voiceLevel = loudRms([voice], sr) * voiceGain(loudRms([voice], sr), peakOf([voice]))
  const effectLevel = 0.158 * EFFECT_GAIN
  assert.ok(voiceLevel > effectLevel * 1.5, `${voiceLevel} vs ${effectLevel}`)
})

test('a new sound or recording at the playhead goes to the first free lane at that time', async () => {
  const { freeLane } = await import('../src/lib/lanes.ts')
  const clip = (lane: number, startTime: number, length: number): Clip => ({ id: `${lane}-${startTime}`, soundId: 'rec:a', lane, startTime, trimStart: 0, trimEnd: length, volume: 1, locked: false })
  const first = clip(0, 0, 4)
  assert.equal(freeLane([first], 6, 2), 0, 'after the first recording: same lane')
  assert.equal(freeLane([first], 2.5, 2), 1, 'overlapping the first: next lane, same time')
  assert.equal(freeLane([first, clip(1, 2, 3)], 3, 1), 2)
  assert.equal(freeLane([first], 4, 1), 0, 'touching the end is fine')
})

test('removed Weihnachten sounds are gone from the library, other categories keep theirs', () => {
  const removed = ['weinen', 'kueche', 'milch', 'boden', 'schwereschritte', 'zugglocke', 'muenzen', 'kiste'].map((id) => `christmas-${id}`)
  const ids = manifestClips.map((clip) => clip.id)
  for (const id of removed) {
    assert.ok(!ids.includes(id), id)
    assert.ok(!existsSync(new URL(`emoji/${id}.svg`, publicDir)), `${id} picture`)
  }
  const christmasNames = manifestClips.filter((clip) => clip.category === 'christmas').map((clip) => clip.name)
  for (const name of ['Weinen', 'Küchengeräusche', 'Milch im Eimer', 'Knarrender Boden', 'Schwere Schritte', 'Glocke vom Spielzeugzug', 'Münzen', 'Kiste öffnen']) {
    assert.ok(!christmasNames.includes(name), name)
  }
  assert.ok(ids.includes('circus-muenzen') && ids.includes('pirates-muenzen'), 'Münzen stays in Zirkus and Piraten')
  assert.ok(existsSync(new URL('emoji/unknown.svg', publicDir)), 'fallback picture for removed sounds')
})
