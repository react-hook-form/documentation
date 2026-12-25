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

const CODE_LABEL = /^(?:> ?)*\s*\*\*(.+)\*\*$/
const TYPESCRIPT_OMITTED = "_TypeScript-only example omitted._"
const BLANK = /^[>\s]*$/
const SANDBOX = /^(?:> ?)*\s*\[Open in [^\]]+\]\([^)]+\)$/

/**
 * @param {string[]} lines
 * @returns {{ label: string, start: number, end: number }[]}
 */
function findLabelledCode(lines) {
  const blocks = []
  let fence = ""

  for (let start = 0; start < lines.length; start++) {
    const ticks = lines[start].match(FENCE)
    if (fence) {
      if (ticks && ticks[1].length >= fence.length && !ticks[2].trim())
        fence = ""
      continue
    }
    if (ticks) {
      fence = ticks[1]
      continue
    }
    const label = lines[start].match(CODE_LABEL)?.[1]
    if (!label) continue

    let open = start + 1
    while (
      open < lines.length &&
      (BLANK.test(lines[open]) || SANDBOX.test(lines[open]))
    )
      open++
    const opening = lines[open]?.match(FENCE)
    if (!opening) continue
    const end = lines.findIndex((line, position) => {
      const closing = position > open && line.match(FENCE)
      return (
        closing && closing[1].length >= opening[1].length && !closing[2].trim()
      )
    })
    if (end < 0) continue
    blocks.push({ label, start, end })
    start = end
  }

  return blocks
}

/**
 * @param {string} markdown
 * @param {"TS" | "JS"} language
 * @returns {string}
 */
export function keepLanguage(markdown, language) {
  const lines = markdown.split("\n")
  const groups = findLabelledCode(lines).reduce((found, block) => {
    const last = found.at(-1)
    const isAdjacent =
      last && lines.slice(last.at(-1).end + 1, block.start).every(isBlank)
    if (isAdjacent) last.push(block)
    else found.push([block])
    return found
  }, /** @type {{ label: string, start: number, end: number }[][]} */ ([]))
  const removed = new Set()

  for (const group of groups) {
    const labels = group.map(({ label }) => label)
    if (!labels.includes("TS") || !labels.includes("JS")) continue
    for (const { label, start, end } of group) {
      if (label === language || (label !== "TS" && label !== "JS")) continue
      let last = end
      while (last + 1 < lines.length && isBlank(lines[last + 1])) last++
      for (let line = start; line <= last; line++) removed.add(line)
    }
  }

  if (!removed.size) return markdown

  const kept = lines.filter((_, line) => !removed.has(line))
  return (language === "JS" ? omitTypeScript(kept) : kept).join("\n").trimEnd()
}

/**
 * @param {string[]} lines
 * @returns {string[]}
 */
function omitTypeScript(lines) {
  const kept = []
  let fence = ""
  let isOmitted = false

  for (const line of lines) {
    const ticks = line.match(FENCE)
    if (fence) {
      if (!isOmitted) kept.push(line)
      if (ticks && ticks[1].length >= fence.length && !ticks[2].trim())
        fence = ""
      continue
    }
    if (ticks) {
      fence = ticks[1]
      isOmitted = /^(?:tsx?|typescript)$/.test(ticks[2].trim())
      if (isOmitted) {
        const last = kept.findLastIndex((text) => !isBlank(text))
        if (last >= 0 && SANDBOX.test(kept[last])) kept.splice(last)
        kept.push(line.replace(/`{3}.*$/, TYPESCRIPT_OMITTED))
        continue
      }
    }
    kept.push(line)
  }

  return kept
}

/** @param {string} line */
function isBlank(line) {
  return BLANK.test(line)
}
