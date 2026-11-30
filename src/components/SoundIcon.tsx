export function SoundIcon({ id }: { id: string }) {
  const name = id.startsWith('rec:') ? 'mic' : id
  return (
    <img
      className="sound-icon"
      alt=""
      draggable={false}
      src={`${import.meta.env.BASE_URL}emoji/${name}.svg`}
      onError={(event) => {
        // A sound that was removed from the library: show a plain note instead of a broken picture.
        const fallback = `${import.meta.env.BASE_URL}emoji/unknown.svg`
        if (!event.currentTarget.src.endsWith('/emoji/unknown.svg')) event.currentTarget.src = fallback
      }}
    />
  )
}
