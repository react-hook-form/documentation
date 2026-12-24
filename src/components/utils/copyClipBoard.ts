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

export default async function copyToClipboard(
  source: string | Promise<string>
) {
  if (
    typeof source !== "string" &&
    typeof ClipboardItem !== "undefined" &&
    navigator.clipboard
  ) {
    const blob = source.then((text) => new Blob([text], { type: "text/plain" }))
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })])
    return
  }

  const text = await source
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text)
  } else {
    copyWithTextarea(text)
  }
}
