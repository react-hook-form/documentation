/**
 * Generates clean Markdown copies of every doc page plus /llms.txt and
 * /llms-full.txt for AI agents and other non-browser readers.
 *
 * Runs after `contentlayer2 build` and writes into `public/`, so the files
 * are served statically (e.g. /docs/useform.md) with no client-side JS.
 *
 * @see https://llmstxt.org
 */
import ts from "typescript"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { isPlainJavaScript } from "./code-language.mjs"
import guides from "../src/data/guides.json" with { type: "json" }
import comparisons from "../src/data/comparisons.json" with { type: "json" }
import v8Changes from "../src/data/v8Changes.json" with { type: "json" }

const SITE_URL = "https://react-hook-form.com"
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const PUBLIC_DIR = join(ROOT, "public")
const INDEX = join(ROOT, ".contentlayer/generated/Doc/_index.json")

// Mirrors the sidebar order in the site navigation.
const SECTIONS = [
  ["getStartedLinks", "Get Started"],
  ["resolverLinks", "Schema Validation"],
  ["integrationLinks", "Integrations"],
  ["apiLinks", "API Reference"],
  ["tsLinks", "TypeScript"],
  ["advancedLinks", "Advanced"],
  ["faqLinks", "FAQs"],
  ["migrateV7ToV8Links", "Migrate to v8"],
]

const ADMONITION_LABELS = {
  important: "Important",
  info: "Info",
  warning: "Warning",
  danger: "Danger",
  tip: "Tip",
}

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const absolute = (href, slug = "") =>
  href.startsWith("/")
    ? `${SITE_URL}${href}`
    : href.startsWith("#")
      ? `${SITE_URL}${slug}${href}`
      : href

const compactTableRow = (line) =>
  line
    .trim()
    .replace(/[ \t]*(?<!\\)\|[ \t]*/g, " | ")
    .replace(/\| {2}(?=\|)/g, "| ")
    .replace(/-{3,}/g, (dashes) => (/^[\s|:-]+$/.test(line) ? "---" : dashes))
    .trim()

// `{value: 'number', message: 'string'}` -> `{ value: number, message: string }`
const prettyObject = (source) =>
  `{ ${source
    .replace(/^\{|\}$/g, "")
    .split(",")
    .map((pair) =>
      pair
        .replace(/['"]/g, "")
        .replace(/\s*:\s*/, ": ")
        .trim()
    )
    .join(", ")} }`

/** Rewrites the MDX-only syntax on a line that is not inside a code fence. */
function transformInline(line, slug) {
  // A literal `|` would split a table cell, so only unescape outside tables.
  const isTableRow = line.trimStart().startsWith("|")
  const text = line
    .replace(/^ {4,}(?=<\/?\w)/, "  ")
    // `## \</> \`register:\`` -> `## \`register:\``
    .replace(/\\<\/>\s*/g, "")
    // Custom heading ids: `### Props {#props}`
    .replace(/\s*\{#[\w-]+\}\s*$/, "")
    .replace(/<Since version="([^"]+)"\s*\/>/g, "_(since v$1)_")
    .replace(/<PrettyObject value=\{(\{[^}]*\})\}\s*\/>/g, (_, obj) =>
      prettyObject(obj)
    )
    .replace(
      /<CodeArea[^>]*rawData=(?:\{`([\s\S]*?)`\}|"([^"]*)")\s*\/>/g,
      (_, template, plain) => {
        const body = escapeHtml((template ?? plain).replace(/\\n/g, "\n"))
          .split("\n")
          .join("<br/>")
        return `<pre><code>${body}</code></pre>`
      }
    )
    .replace(/<CodeSandbox url="([^"]+)"\s*\/>/g, "[CodeSandbox]($1)")
    .replace(/<Popup[^>]*message="([^"]+)"[^>]*\/>/g, "($1)")
    .replace(
      /(\S?)<TypeText(?: pre)?>([\s\S]*?)<\/TypeText>/g,
      (_, before, type) => {
        // Types often follow a name with no space, e.g. `required`<TypeText>.
        const gap = before && before !== " " ? `${before} ` : before
        const text = isTableRow ? type : type.replace(/\\\|/g, "|")
        // Keep markdown links and existing code spans as they are.
        const plain =
          text.includes("](") || text.includes("<") || text.startsWith("`")
        return gap + (plain ? text.trim() : `\`${text.trim()}\``)
      }
    )
    // Page links -> absolute so they survive copy/paste.
    .replace(
      /\]\(([/#][^)\s]*)(?=[)\s])/g,
      (_, href) => `](${absolute(href, slug)}`
    )
    .replace(
      /<a href="([/#][^"]*)"/g,
      (_, href) => `<a href="${absolute(href, slug)}"`
    )

  return isTableRow ? compactTableRow(text) : text
}

// Read static example strings without executing modules from the docs.
function readExample(name) {
  const file = join(ROOT, "src/components/codeExamples", name + ".ts")
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest
  )
  const value = source.statements.find(ts.isExportAssignment)?.expression
  if (!value || !ts.isStringLiteralLike(value))
    throw new Error("Expected a static example in " + file)
  return value.text
}

function renderCodeArea(source, examples) {
  const file = ts.createSourceFile(
    "example.tsx",
    source,
    ts.ScriptTarget.Latest
  )
  const node = file.statements[0]?.expression
  if (!node || !ts.isJsxSelfClosingElement(node))
    throw new Error("Invalid CodeArea: " + source)
  const props = new Map()
  for (const prop of node.attributes.properties) {
    if (!ts.isJsxAttribute(prop) || !prop.initializer) continue
    const value = ts.isJsxExpression(prop.initializer)
      ? prop.initializer.expression
      : prop.initializer
    if (!value) continue
    props.set(
      prop.name.text,
      ts.isStringLiteralLike(value)
        ? value.text
        : examples.get(value.getText(file))
    )
  }
  const lines = []
  const hasBoth = props.has("rawData") && props.has("tsRawData")
  for (const [key, url, lang, label] of [
    ["rawData", "url", "jsx", "JS"],
    ["tsRawData", "tsUrl", "tsx", "TS"],
  ]) {
    if (!props.has(key)) continue
    if (hasBoth) lines.push(`**${label}**`, "")
    const code = props.get(key)
    if (!code) throw new Error("Unresolved example: " + source)
    if (props.get(url))
      lines.push("[Open in CodeSandbox](" + props.get(url) + ")", "")
    lines.push("```" + lang, ...code.trim().split("\n"), "```", "")
  }
  if (!lines.length) throw new Error("Missing CodeArea example: " + source)
  return lines
}

/** Converts a doc's raw MDX body into portable GitHub-flavored Markdown. */
export function mdxToMarkdown(raw, slug) {
  const lines = raw.split("\n")
  const out = []
  const examples = new Map()
  let fence = null
  let fenceIndent = 0
  let tabLabels = null
  let tabIndex = 0
  let quoteDepth = 0
  let jsxBlock = null
  let nextStep = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const quote = "> ".repeat(quoteDepth)

    if (fence) {
      out.push(quote + line.slice(Math.min(fenceIndent, line.search(/\S|$/))))
      if (line.trim() === fence) fence = null
      continue
    }

    const example = line.match(
      /^import (\w+) from ["']@\/components\/codeExamples\/(\w+)["'];?$/
    )
    if (example) {
      examples.set(example[1], readExample(example[2]))
      continue
    }
    if (line.trim() === "<LegacyAnchorRedirect />") continue
    if (/^\s*<CodeArea\b/.test(line)) {
      let source = line
      while (!/\/>\s*$/.test(source) && i + 1 < lines.length)
        source += "\n" + lines[++i]
      if (tabLabels?.[tabIndex])
        out.push(quote + "**" + tabLabels[tabIndex++] + "**", quote.trimEnd())
      for (const part of renderCodeArea(source, examples))
        out.push(part ? quote + part : quote.trimEnd())
      continue
    }

    if (/^<\/?NextSteps>\s*$/.test(line)) continue

    const nextStepOpen = line.match(
      /^\s*<NextStep href="([^"]+)" title="([^"]+)">/
    )
    if (nextStepOpen) {
      const [, href, title] = nextStepOpen
      out.push(`${quote}- [${title}](${absolute(href, slug)})`)
      nextStep = true
      continue
    }
    if (/^\s*<\/NextStep>/.test(line)) {
      nextStep = false
      continue
    }
    if (nextStep && line.trim()) {
      out.push(`${quote}  ${transformInline(line.trim(), slug)}`)
      continue
    }

    // Multi-line JSX elements such as <SelectNav options={[...]} />
    if (jsxBlock !== null || /^<(SelectNav|TsSelectNav)\b/.test(line)) {
      jsxBlock = (jsxBlock ?? "") + line + "\n"
      if (!/\/>\s*$/.test(line)) continue
      const links = [
        ...jsxBlock.matchAll(/label:\s*"([^"]+)",\s*value:\s*"([^"]+)"/g),
      ].map(([, label, href]) => `[${label}](${absolute(href, slug)})`)
      if (links.length) out.push(`Related: ${links.join(" · ")}`)
      jsxBlock = null
      continue
    }

    const fenceOpen = line.match(/^(\s*)(`{3,})(\w*)(.*)$/)
    if (fenceOpen) {
      const [, indent, ticks, lang, meta] = fenceOpen
      const label = tabLabels?.[tabIndex]
      if (label) {
        out.push(`${quote}**${label}**`, quote.trimEnd())
        tabIndex++
      }
      const close = lines.findIndex(
        (text, position) =>
          position > i && text.trim() === `${indent.trim()}${ticks}`
      )
      const language =
        label !== "TS" &&
        /^(?:tsx?|typescript)$/.test(lang) &&
        isPlainJavaScript(lines.slice(i + 1, close).join("\n"))
          ? "jsx"
          : lang
      const sandbox = meta.match(/sandbox="([^"]+)"/)?.[1]
      if (sandbox) {
        const name = sandbox.includes("expo") ? "Expo Snack" : "CodeSandbox"
        out.push(`${quote}[Open in ${name}](${sandbox})`, quote.trimEnd())
      }
      fenceIndent = indent.length > 3 ? indent.length : 0
      out.push(`${quote}${indent.slice(fenceIndent)}${ticks}${language}`)
      fence = `${indent.trim()}${ticks}`
      continue
    }

    const tabs = line.trim().match(/^<TabGroup buttonLabels=\{\[(.*)\]\}\s*>/)
    if (tabs) {
      tabLabels = [...tabs[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1])
      tabIndex = 0
      continue
    }
    if (/^<\/TabGroup>/.test(line.trim())) {
      tabLabels = null
      continue
    }

    const admonition = line.match(
      /^<Admonition type="(\w+)"(?: title="([^"]+)")?\s*>/
    )
    if (admonition) {
      const [, type, title] = admonition
      const label = ADMONITION_LABELS[type] ?? type
      out.push(`${quote}> **${title ? `${label}: ${title}` : label}**`)
      quoteDepth++
      continue
    }
    if (/^<\/Admonition>/.test(line)) {
      quoteDepth = Math.max(0, quoteDepth - 1)
      continue
    }

    // Troubleshooting cards: keep the heading, label the Why/Fix blocks.
    if (/^<\/?(Troubleshoot|Why|Fix)>\s*$/.test(line)) {
      if (line.startsWith("<Why>")) out.push(`${quote}**Why it happens:**`)
      if (line.startsWith("<Fix>")) out.push(`${quote}**Fix:**`)
      continue
    }

    const youtube = line.match(/^<YouTube youTubeId="([^"]+)"\s*\/>/)
    if (youtube) {
      out.push(
        `${quote}[Watch on YouTube](https://www.youtube.com/watch?v=${youtube[1]})`
      )
      continue
    }

    out.push(
      (quote + transformInline(line, slug)).replace(/^(> )+$/, (q) =>
        q.trimEnd()
      )
    )
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

const outputPath = (slug) => join(PUBLIC_DIR, `${slug}.md`)

function getSince(doc) {
  return doc.body.raw.match(/^## .*<Since version="([^"]+)"/m)?.[1]
}

function getReplacement(doc, docs) {
  if (doc.status !== "deprecated") return
  const notice = doc.body.raw.match(
    /<Admonition type="warning" title="Deprecated">\s*(.+)/
  )?.[1]
  if (!notice) throw new Error("Missing deprecation notice in " + doc.slug)
  const [, name, slug] = notice.match(/\[`([^`]+)`\]\((\/docs\/[^)#]+)/) ?? []
  if (!slug) return
  const target = docs.find((item) => item.slug === slug)
  if (!target) throw new Error("Unknown replacement in " + doc.slug)
  const since = getSince(target)
  if (since && !notice.includes(`v${since}`))
    throw new Error(`Deprecation notice omits v${since} in ${doc.slug}`)
  return { name, status: target.status, since }
}

function describeStatus(doc, docs) {
  const since = getSince(doc)
  const replacement = getReplacement(doc, docs)
  const requirement = (version) =>
    version ? `requires v${version} or later` : ""
  const details = replacement
    ? [
        `use ${replacement.name}`,
        requirement(replacement.since),
        replacement.status !== "stable" && `currently ${replacement.status}`,
      ]
    : [doc.status === "unreleased" && requirement(since)]
  return [
    `${doc.status[0].toUpperCase()}${doc.status.slice(1)}`,
    details.filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" — ")
}

function renderPage(doc, docs) {
  const description = doc.metaDescription ?? doc.description
  const change = v8Changes[doc.slug]
  const version =
    doc.sidebar === "migrateV7ToV8Links"
      ? "React Hook Form v7 to v8 (beta) migration"
      : "React Hook Form v7"

  return [
    `# ${doc.title}`,
    "",
    `> ${description}`,
    "",
    `Version: ${version}`,
    "",
    ...(doc.status === "stable"
      ? []
      : [`Status: ${describeStatus(doc, docs)}`, ""]),
    `Source: ${SITE_URL}${doc.slug}`,
    ...(change
      ? [
          "",
          `> **v8 beta:** ${change.summary} [Migration notes](${SITE_URL}/migrate-v7-to-v8#${change.anchor})`,
        ]
      : []),
    "",
    mdxToMarkdown(doc.body.raw, doc.slug),
    "",
  ].join("\n")
}

function renderLlmsTxt(docs) {
  const sections = SECTIONS.map(([sidebar, heading]) => {
    const items = docs
      .filter((doc) => doc.sidebar === sidebar)
      .map(
        (doc) =>
          `- [${doc.title}](${SITE_URL}${doc.slug}.md)${doc.status === "stable" ? "" : ` (${doc.status})`}: ${doc.metaDescription ?? doc.description}`
      )
    return items.length ? `## ${heading}\n\n${items.join("\n")}` : ""
  }).filter(Boolean)

  return `# React Hook Form

> Performant, flexible and extensible forms for React with easy-to-use validation. These docs describe React Hook Form v7 (the latest stable release); v8 is in beta and its changes are covered in the migration guide.

- Package: [react-hook-form on npm](https://www.npmjs.com/package/react-hook-form)
- Source: [github.com/react-hook-form/react-hook-form](https://github.com/react-hook-form/react-hook-form)
- Guides and learning paths: [Guides](${SITE_URL}/guides.md)
- Schema resolvers (Zod, Yup, Valibot, etc.): [@hookform/resolvers](https://github.com/react-hook-form/resolvers)
- [Troubleshooting](${SITE_URL}/troubleshooting.md): Find symptoms, error messages, causes and fixes across the API and integrations.
- Full documentation in a single file: [llms-full.txt](${SITE_URL}/llms-full.txt)

Every page below is also available as HTML by dropping the \`.md\` suffix.

## Choosing between APIs

${comparisons.map(({ title, href }) => `- [${title}](${SITE_URL}${href})`).join("\n")}

${sections.join("\n\n")}

## Optional

- [DevTools](${SITE_URL}/dev-tools): Visual debugging for React Hook Form.
- [Form Builder](${SITE_URL}/form-builder): Generate form code with validation.
- [Community Integrations](${SITE_URL}/resources/3rd-party-bindings): Community bindings for UI libraries.
`
}

function sortDocs(docs) {
  const order = SECTIONS.map(([sidebar]) => sidebar)
  return [...docs].sort(
    (a, b) =>
      order.indexOf(a.sidebar) - order.indexOf(b.sidebar) ||
      a.slug.localeCompare(b.slug)
  )
}

// Each card starts with a symptom heading, followed by Why and Fix blocks.
function troubleshooting(doc, docs) {
  const isStable = doc.status === "stable"
  return Array.from(
    doc.body.raw.matchAll(/^<Troubleshoot>\s*([\s\S]*?)^<\/Troubleshoot>/gm),
    ([, card]) => {
      const heading = card.match(/^#### (.+?)(?: \{#([\w-]+)\})?$/m)
      const why = card.match(/<Why>([\s\S]*?)<\/Why>/)?.[1]
      const fix = card.match(/<Fix>([\s\S]*?)<\/Fix>/)?.[1]
      if (!heading || !why || !fix)
        throw new Error("Invalid troubleshooting card in " + doc.slug)
      const title = heading[1].replaceAll("`", "")
      // Same default anchor as rehypeHeadingAnchors. Verify against built HTML in check-seo.
      const id = heading[2] ?? title.replace(/[^a-zA-Z0-9]/g, "")
      const href = doc.slug + "#" + id
      const terms = new Set([doc.title])
      for (const [, term] of why.matchAll(/`([\w.]+)`/g)) terms.add(term)
      return {
        result: {
          title,
          subtitle: isStable ? doc.title : `${doc.title} (${doc.status})`,
          status: isStable ? undefined : doc.status,
          href,
          keywords: [...terms].join(" "),
        },
        markdown: [
          `## ${doc.title} — ${heading[1]}`,
          "",
          `[View in docs](${SITE_URL}${href})`,
          "",
          ...(isStable ? [] : [`Status: ${describeStatus(doc, docs)}`, ""]),
          mdxToMarkdown(card.slice(heading[0].length), doc.slug),
        ].join("\n"),
      }
    }
  )
}

function writeTroubleshooting(docs) {
  const cards = docs.flatMap((doc) => troubleshooting(doc, docs))
  const index = cards.map((card) => card.result)
  if (
    !cards.length ||
    new Set(index.map((item) => item.href)).size !== cards.length
  )
    throw new Error("Missing or duplicate troubleshooting anchors")
  writeFileSync(join(PUBLIC_DIR, "troubleshooting.json"), JSON.stringify(index))
  writeFileSync(
    join(PUBLIC_DIR, "troubleshooting.md"),
    [
      "# React Hook Form v7 troubleshooting",
      ...cards.map((card) => card.markdown),
    ].join("\n\n") + "\n"
  )
}

function renderGuides(docs) {
  const paths = new Set(docs.map((doc) => doc.slug))
  const sections = Object.values(guides).map(({ heading, items }) => {
    const links = items.map(({ title, href, lead }) => {
      if (href !== "/resources" && !paths.has(href))
        throw new Error("Missing Markdown guide: " + href)
      const url = SITE_URL + href + (paths.has(href) ? ".md" : "")
      return `- [${title}](${url}): ${lead}`
    })
    return `## ${heading}\n\n${links.join("\n")}`
  })
  return (
    [
      "# React Hook Form guides",
      `For v7 API details, see the [documentation index](${SITE_URL}/llms.txt). For errors and fixes, see [troubleshooting](${SITE_URL}/troubleshooting.md).`,
      ...sections,
    ].join("\n\n") + "\n"
  )
}

function main() {
  const docs = sortDocs(JSON.parse(readFileSync(INDEX, "utf8")))
  writeFileSync(join(PUBLIC_DIR, "guides.md"), renderGuides(docs))
  writeTroubleshooting(docs)
  const pages = docs.map((doc) => {
    const markdown = renderPage(doc, docs)
    const file = outputPath(doc.slug)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, markdown)
    return markdown
  })

  writeFileSync(join(PUBLIC_DIR, "llms.txt"), renderLlmsTxt(docs))
  writeFileSync(join(PUBLIC_DIR, "llms-full.txt"), pages.join("\n---\n\n"))
  console.log(
    `Generated ${docs.length} Markdown pages, llms.txt, llms-full.txt`
  )
}

main()
