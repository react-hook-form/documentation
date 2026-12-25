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
  let parentLevel = start.level
  const parents = headings.slice(0, index).reduceRight((found, heading) => {
    if (heading.level >= parentLevel) return found
    parentLevel = heading.level
    return [...found, heading]
  }, /** @type {typeof headings} */ ([]))
  const since = [start, ...parents]
    .map(({ text }) => text.match(/_\(since (v[\d.]+)\)_/)?.[1])
    .find(Boolean)
  const title = markdown.match(/^# (.+)$/m)?.[1] ?? ""
  const [, marks = "", label = ""] =
    start.text.match(/^((?:> ?)*\s*#+ )(.+)$/) ?? []
  const isNamed = label
    .replace(/[^\w ]/g, "")
    .toLowerCase()
    .startsWith(title.replace(/[^\w ]/g, "").toLowerCase())
  const version = markdown.match(/^Version: (.+)$/m)?.[1]
  const status = markdown.match(/^Status: .+$/m)?.[0]
  const deprecated = markdown.match(
    /^> \*\*Warning: Deprecated\*\*\n(?:>\n)*> (.+)$/m
  )?.[1]
  const body = markdown
    .split("\n")
    .slice(start.line + 1, end?.line)
    .join("\n")
    .trim()
    .replace(/(?:\n+---)+$/, "")

  return [
    isNamed ? start.text : `${marks}${title} — ${label}`,
    version && `Version: ${version}`,
    status,
    since && `Available since: ${since}`,
    `Source: ${url}`,
    deprecated &&
      !body.includes(deprecated) &&
      `> **Deprecated:** ${deprecated}`,
    markdown.match(/^> \*\*v8 beta:\*\* .+$/m)?.[0],
    body,
  ]
    .filter(Boolean)
    .join("\n\n")
}
