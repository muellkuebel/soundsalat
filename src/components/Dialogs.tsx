import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { COVERS, DEFAULT_COVER, coverUrl } from '../covers.ts'
import { formatClock } from '../lib/time.ts'
import { projectDuration } from '../lib/time.ts'
import type { Project } from '../types.ts'
import { Illustration } from './illustrations.tsx'
import { UiIcon } from './ui-icons.tsx'
import { blurField } from '../lib/focus.ts'
import { canInstall, promptInstall, subscribeInstall } from '../install.ts'

function Sheet({
  title,
  children,
  onClose,
  wide,
  keepOpen,
}: {
  title: string
  children: ReactNode
  onClose?: () => void
  wide?: boolean
  /** Dialogs with a text field: a tap outside only hides the keyboard, it never closes the dialog. */
  keepOpen?: boolean
}) {
  useEffect(() => {
    if (!onClose) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      className="backdrop"
      role="presentation"
      data-keep-open={keepOpen ? '' : undefined}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (keepOpen) {
          event.preventDefault()
          blurField()
        } else {
          onClose?.()
        }
      }}
    >
      <div
        className={`sheet ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-label={title}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {keepOpen && onClose ? (
          <button type="button" className="sheet-close" aria-label="Schließen" onClick={onClose}>
            <UiIcon name="close" />
          </button>
        ) : null}
        {children}
      </div>
    </div>
  )
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Hilfe" onClose={onClose}>
      <h2>So geht Soundsalat</h2>
      <div className="help-steps">
        <div>
          <span className="help-bubble">+</span>
          <p>Neues Abenteuer</p>
        </div>
        <div>
          <Illustration name="music" />
          <p>Ton antippen, anhören, dann ziehen oder +</p>
        </div>
        <div>
          <Illustration name="mic" />
          <p>Stimme aufnehmen</p>
        </div>
      </div>
      <button type="button" className="primary" onClick={onClose}>
        Verstanden
      </button>
    </Sheet>
  )
}

export function NewProjectDialog({
  onClose,
  onCreate,
}: {
  onClose: () => void
  onCreate: (title: string, coverId: string) => void
}) {
  const [title, setTitle] = useState('Mein Salat')
  const [cover, setCover] = useState(DEFAULT_COVER)
  return (
    <Sheet title="Neues Abenteuer" onClose={onClose} keepOpen>
      <h2>Wie heißt dein Salat?</h2>
      <input
        className="name-input"
        value={title}
        maxLength={24}
        autoFocus
        aria-label="Name"
        onChange={(event) => setTitle(event.target.value)}
      />
      <p className="picker-label">Such dir ein Bild aus:</p>
      <div className="cover-picker" role="radiogroup" aria-label="Bild">
        {COVERS.map((item) => {
          const on = item.id === cover
          return (
            <button
              type="button"
              key={item.id}
              role="radio"
              className={`cover-choice${on ? ' active' : ''}`}
              style={{ '--cover': item.color } as CSSProperties}
              aria-label={item.name}
              aria-checked={on}
              onClick={() => setCover(item.id)}
            >
              <span className="cover-tile">
                <img src={coverUrl(item)} alt="" draggable={false} />
              </span>
              <span className="cover-name">{item.name}</span>
              {on ? (
                <span className="cover-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <div className="row-actions">
        <button type="button" className="ghost" onClick={onClose}>
          Abbrechen
        </button>
        <button type="button" className="primary" onClick={() => onCreate(title, cover)}>
          Los geht's!
        </button>
      </div>
    </Sheet>
  )
}

export function RenameDialog({
  project,
  onClose,
  onSave,
}: {
  project: Project
  onClose: () => void
  onSave: (title: string) => void
}) {
  const [title, setTitle] = useState(project.title)
  return (
    <Sheet title="Umbenennen" onClose={onClose} keepOpen>
      <h2>Neuer Name</h2>
      <input
        className="name-input"
        value={title}
        maxLength={24}
        autoFocus
        aria-label="Name"
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onSave(title)
        }}
      />
      <div className="row-actions">
        <button type="button" className="ghost" onClick={onClose}>
          Abbrechen
        </button>
        <button type="button" className="primary" onClick={() => onSave(title)}>
          Speichern
        </button>
      </div>
    </Sheet>
  )
}

export function MenuDialog({
  project,
  onClose,
  onOpen,
  onRename,
  onDelete,
}: {
  project: Project
  onClose: () => void
  onOpen: () => void
  onRename: () => void
  onDelete: () => void
}) {
  return (
    <Sheet title={project.title} onClose={onClose}>
      <h2>{project.title}</h2>
      <div className="stack-actions">
        <button type="button" className="primary" onClick={onOpen}>
          Öffnen
        </button>
        <button type="button" className="ghost" onClick={onRename}>
          Umbenennen
        </button>
        <button type="button" className="danger-text" onClick={onDelete}>
          Löschen
        </button>
        <button type="button" className="ghost" onClick={onClose}>
          Abbrechen
        </button>
      </div>
    </Sheet>
  )
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  title: string
  body: string
  confirmLabel: string
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="hint left">{body}</p>
      <div className="row-actions">
        <button type="button" className="ghost" onClick={onClose}>
          Nein
        </button>
        <button type="button" className="danger-text" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  )
}

export function ParentDialog({
  projects,
  onClose,
  onOpen,
  onRename,
  onDelete,
  onDeleteAll,
  onExportBackup,
  onImportBackup,
}: {
  projects: Project[]
  onClose: () => void
  onOpen: (id: string) => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
  onDeleteAll: () => void
  onExportBackup: () => void
  onImportBackup: (file: File) => void
}) {
  const [installable, setInstallable] = useState(canInstall())
  const [confirmAll, setConfirmAll] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => subscribeInstall(() => setInstallable(canInstall())), [])
  const sorted = [...projects].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <div className="backdrop" role="presentation">
      <div className="sheet wide parent-sheet" role="dialog" aria-label="Einstellungen" data-dialog="settings">
        <h2>Einstellungen</h2>
        <p className="hint left">
          Projekte und Aufnahmen bleiben auf diesem Gerät. Eine Sicherung kannst du in Dateien speichern und später wieder laden.
        </p>
        <div className="row-actions">
          <button type="button" className="primary" onClick={onExportBackup}>
            Sicherung speichern
          </button>
          <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>
            Sicherung laden
          </button>
        </div>
        <input
          ref={fileRef}
          className="sr"
          type="file"
          accept=".soundsalat,.zip,application/zip"
          aria-label="Sicherungsdatei"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) setPendingFile(file)
          }}
        />
        {pendingFile ? (
          <div className="row-actions">
            <p className="hint left">„{pendingFile.name}“ ersetzt alle Projekte auf diesem Gerät.</p>
            <button type="button" className="ghost" onClick={() => setPendingFile(null)}>
              Nicht laden
            </button>
            <button
              type="button"
              className="danger-text"
              onClick={() => {
                const file = pendingFile
                setPendingFile(null)
                onImportBackup(file)
              }}
            >
              Jetzt ersetzen
            </button>
          </div>
        ) : null}
        {installable ? (
          <button type="button" className="primary" onClick={() => void promptInstall()}>
            App installieren
          </button>
        ) : null}
        <ul className="parent-list">
          {sorted.length === 0 ? <li className="hint">Noch keine Projekte.</li> : null}
          {sorted.map((project) => (
            <li key={project.id}>
              <button type="button" className="linkish" onClick={() => onOpen(project.id)}>
                Öffnen
              </button>
              <input
                aria-label={`Name von ${project.title}`}
                defaultValue={project.title}
                maxLength={24}
                onBlur={(event) => onRename(project.id, event.target.value)}
              />
              <span>{formatClock(projectDuration(project.clips))}</span>
              <button type="button" className="danger-text slim" onClick={() => onDelete(project.id)}>
                Löschen
              </button>
            </li>
          ))}
        </ul>
        {confirmAll ? (
          <div className="row-actions">
            <button type="button" className="ghost" onClick={() => setConfirmAll(false)}>
              Nein
            </button>
            <button type="button" className="danger-text" onClick={onDeleteAll}>
              Ja, alles löschen
            </button>
          </div>
        ) : (
          <button type="button" className="ghost" onClick={() => setConfirmAll(true)}>
            Alle Projekte löschen
          </button>
        )}
        <button type="button" className="primary" onClick={onClose}>
          Fertig
        </button>
      </div>
    </div>
  )
}
