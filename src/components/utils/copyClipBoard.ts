function copyWithTextarea(text: string) {
  const textarea = document.createElement("textarea")
  textarea.value = text
  document.body.appendChild(textarea)

  try {
    textarea.select()
    if (!document.execCommand("copy")) throw new Error("Copy failed")
  } finally {
    textarea.remove()
  }
}

export default async function copyToClipboard(text: string) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text)
  } else {
    copyWithTextarea(text)
  }
}
