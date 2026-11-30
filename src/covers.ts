import type { Project, ThemeId } from './types.ts'

/** Pictures for a new project, picked in "Neues Abenteuer". Pictures: Twemoji (CC BY 4.0), public/emoji/cover-<id>.svg */
export type Cover = { id: string; name: string; color: string; theme: ThemeId }

export const COVERS: Cover[] = [
  { id: 'stern', name: 'Stern', color: '#3b5bdb', theme: 'space' },
  { id: 'herz', name: 'Herz', color: '#e8457b', theme: 'princess' },
  { id: 'rakete', name: 'Rakete', color: '#5b3fa8', theme: 'space' },
  { id: 'katze', name: 'Katze', color: '#f08c2e', theme: 'circus' },
  { id: 'hund', name: 'Hund', color: '#8d6e63', theme: 'skate' },
  { id: 'dino', name: 'Dino', color: '#2e9e5b', theme: 'pirates' },
  { id: 'einhorn', name: 'Einhorn', color: '#c06bd6', theme: 'princess' },
  { id: 'tannenbaum', name: 'Tannenbaum', color: '#c8304f', theme: 'christmas' },
  { id: 'schneemann', name: 'Schneemann', color: '#3d8fd1', theme: 'christmas' },
  { id: 'gespenst', name: 'Gespenst', color: '#ef7d1a', theme: 'halloween' },
  { id: 'burg', name: 'Burg', color: '#7a6a58', theme: 'castle' },
  { id: 'fussball', name: 'Fußball', color: '#43a047', theme: 'football' },
  { id: 'regenbogen', name: 'Regenbogen', color: '#26a69a', theme: 'ambience' },
  { id: 'musik', name: 'Musik', color: '#d84343', theme: 'circus' },
  { id: 'roboter', name: 'Roboter', color: '#546e7a', theme: 'space' },
  { id: 'sonne', name: 'Sonne', color: '#f2a900', theme: 'ambience' },
]

export const DEFAULT_COVER = 'stern'

export function coverById(id: string | undefined): Cover | undefined {
  return COVERS.find((cover) => cover.id === id)
}

export function coverUrl(cover: Cover): string {
  return `${import.meta.env?.BASE_URL ?? '/'}emoji/cover-${cover.id}.svg`
}

/** Older projects have no cover yet; they keep their theme picture. */
export function projectCover(project: Pick<Project, 'cover'>): Cover | undefined {
  return coverById(project.cover)
}
