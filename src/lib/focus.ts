/** Hides the on-screen keyboard by taking the focus out of a text field. */
export function blurField() {
  const active = document.activeElement
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) active.blur()
}
