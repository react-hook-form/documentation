const HEADING = /^(?:> ?)*\s*(#{2,4}) /
const FENCE = /^(?:> ?)*\s*(`{3,})(.*)$/

/**
 * @param {string} markdown
 * @returns {{ line: number, level: number, text: string }[]}
 */
export function findHeadings(markdown) {
  const headings = []
  let fence = ""

  for (const [line, text] of markdown.split("\n").entries()) {
    const ticks = text.match(FENCE)
    if (fence) {
      if (ticks && ticks[1].length >= fence.length && !ticks[2].trim())
        fence = ""
      continue
    }
    if (ticks) {
      fence = ticks[1]
      continue
    }
    const heading = text.match(HEADING)
    if (heading) headings.push({ line, level: heading[1].length, text })
  }

  return headings
}

/**
 * @param {string} markdown
 * @param {number} index
 * @param {string} url
 * @returns {string}
 */
export function getSection(markdown, index, url) {
  const headings = findHeadings(markdown)
  const start = headings[index]
  if (!start) throw new Error("Section not found")

  const end = headings.find(
    (heading, position) => position > index && heading.level <= start.level
  )
  const version = markdown.match(/^Version: (.+)$/m)?.[1]
  const body = markdown
    .split("\n")
    .slice(start.line + 1, end?.line)
    .join("\n")
    .trim()
    .replace(/(?:\n+---)+$/, "")

  return [
    start.text,
    `Source: ${url}${version ? ` (${version})` : ""}`,
    body,
  ].join("\n\n")
}
