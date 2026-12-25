/**
 * Audits the static HTML produced by `next build` for baseline SEO metadata
 * and broken internal links. Run through `pnpm seo:check` so the build exists.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import comparisons from "../src/data/comparisons.json" with { type: "json" }
import {
  findHeadings,
  getSection,
} from "../src/components/utils/markdownSections.mjs"
import { isNewerThanInstalled } from "./library-version.mjs"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const PAGES_DIR = join(ROOT, ".next/server/pages")
const PUBLIC_DIR = join(ROOT, "public")
const ERROR_ROUTES = new Set(["/404", "/500"])
const failures = []

function getHtmlFiles(directory, files = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name)
    if (entry.isDirectory()) getHtmlFiles(file, files)
    else if (entry.name.endsWith(".html")) files.push(file)
  }
  return files
}

function routeFromFile(file) {
  const urlPath = relative(PAGES_DIR, file).replaceAll(sep, "/")
  const route = `/${urlPath.replace(/\.html$/, "")}`
  return route === "/index" ? "/" : route.replace(/\/index$/, "")
}

function hasPublicTarget(pathname) {
  return existsSync(join(PUBLIC_DIR, pathname))
}

function report(route, message) {
  failures.push(`${route}: ${message}`)
}

if (!existsSync(PAGES_DIR)) {
  console.error("No production build found. Run `pnpm build` first.")
  process.exit(1)
}

const pages = new Map(
  getHtmlFiles(PAGES_DIR).map((file) => [
    routeFromFile(file),
    readFileSync(file, "utf8"),
  ])
)

for (const [route, html] of pages) {
  if (!ERROR_ROUTES.has(route)) {
    const title = html.match(/<title[^>]*>(.*?)<\/title>/)?.[1] ?? ""
    const description =
      html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ""
    const canonicalCount = (html.match(/rel="canonical"/g) ?? []).length
    const h1Count = (html.match(/<h1[ >]/g) ?? []).length

    if (!title) report(route, "missing title")
    else if (title.length > 65)
      report(route, `title is ${title.length} characters (maximum 65)`)

    if (!description) report(route, "missing meta description")
    else if (description.length > 165)
      report(
        route,
        `meta description is ${description.length} characters (maximum 165)`
      )

    if (canonicalCount !== 1)
      report(route, `expected one canonical URL, found ${canonicalCount}`)
    if (h1Count !== 1) report(route, `expected one H1, found ${h1Count}`)

    for (const match of html.matchAll(
      /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/g
    )) {
      try {
        JSON.parse(match[1])
      } catch {
        report(route, "contains invalid JSON-LD")
      }
    }
  }

  for (const match of html.matchAll(/href="((?:\/|#)[^"]*)"/g)) {
    const href = match[1].replaceAll("&amp;", "&")
    if (href.startsWith("/_next") || href.split(/[?#]/)[0].endsWith(".md")) {
      continue
    }

    const url = new URL(href, `https://local.test${route}`)
    const targetHtml = pages.get(url.pathname)

    if (!targetHtml && !hasPublicTarget(url.pathname)) {
      report(route, `broken internal link to ${url.pathname}`)
      continue
    }

    if (url.hash && targetHtml && !ERROR_ROUTES.has(url.pathname)) {
      const id = decodeURIComponent(url.hash.slice(1))
      if (!targetHtml.includes(`id="${id}"`)) {
        report(route, `broken anchor link to ${url.pathname}${url.hash}`)
      }
    }
  }
}

const guide = readFileSync(join(PUBLIC_DIR, "troubleshooting.md"), "utf8")
const full = readFileSync(join(PUBLIC_DIR, "llms-full.txt"), "utf8")
const index = readFileSync(join(PUBLIC_DIR, "llms.txt"), "utf8")
if (!index.includes("/troubleshooting.md)"))
  report("/llms.txt", "missing troubleshooting guide")
if (/<CodeArea\b|<TabGroup\b|@\/components\/codeExamples/.test(full))
  report("/llms-full.txt", "unresolved example markup")
const symptoms = JSON.parse(
  readFileSync(join(PUBLIC_DIR, "troubleshooting.json"), "utf8")
)
for (const { href } of symptoms) {
  if (!guide.includes(href + ")"))
    report("/troubleshooting.md", "missing link " + href)
  const [route, id] = href.split("#")
  if (!pages.get(route)?.includes(`id="${id}"`))
    report(route, "broken troubleshooting link " + href)
}

for (const { title, href } of comparisons) {
  const [route, id] = href.split("#")
  if (!pages.get(route)?.includes(`id="${id}"`))
    report(route, `broken comparison link ${href}`)
  if (!index.includes(`[${title}](https://react-hook-form.com${href})`))
    report("/llms.txt", `missing comparison ${title}`)
}

const plainText = (text) =>
  text
    .replace(/<(\w+)[^>]*>.*?<\/\1>/g, "")
    .replace(/\]\([^)]*\)/g, "")
    .replace(/&[a-z#0-9]+;/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase()

const { apis } = JSON.parse(
  readFileSync(join(PUBLIC_DIR, "api-index.json"), "utf8")
)
for (const { name, url, markdownUrl, typeUrls, v8 } of apis) {
  if (!hasPublicTarget(new URL(markdownUrl).pathname))
    report("/api-index.json", `${name} has no Markdown page`)
  for (const link of [url, ...typeUrls, v8?.url].filter(Boolean)) {
    const { pathname, hash } = new URL(link)
    const html = pages.get(pathname)
    if (!html || (hash && !html.includes(`id="${hash.slice(1)}"`)))
      report("/api-index.json", `${name} has a broken link ${link}`)
  }
}

const docs = JSON.parse(
  readFileSync(join(ROOT, ".contentlayer/generated/Doc/_index.json"), "utf8")
)
const isListed = (slug, items) =>
  items.some(
    ({ pathname, pages = [] }) => pathname === slug || isListed(slug, pages)
  )
for (const { slug, status, pages: menu } of docs) {
  if (
    slug.lastIndexOf("/") > 0 &&
    status !== "unreleased" &&
    !isListed(slug, menu)
  )
    report(slug, "missing from its menu in MenuLinks.ts")
}

const guideCards = guide.split(/^## /m)
for (const { href, status = "stable" } of symptoms) {
  const doc = docs.find(({ slug }) => slug === href.split("#")[0])
  if (status !== doc.status)
    report("/troubleshooting.json", `${href} should be ${doc.status}`)
  const card = guideCards.find((text) => text.includes(`${href})`))
  if (
    doc.status !== "stable" &&
    !card?.toLowerCase().includes(`status: ${doc.status}`)
  )
    report("/troubleshooting.md", `${href} omits its ${doc.status} status`)
}

for (const { url, status, since, deprecated, replacement } of apis) {
  const { pathname } = new URL(url)
  const isNewer = Boolean(since && isNewerThanInstalled(since))
  if (status === "unreleased" && !isNewer)
    report(pathname, "is marked unreleased but the installed version has it")
  if (status !== "unreleased" && isNewer)
    report(
      pathname,
      `needs v${since}: mark it unreleased or upgrade react-hook-form`
    )
  const html = pages.get(pathname) ?? ""
  if (
    ["beta", "unreleased"].includes(status) &&
    !html.includes(`aria-label="Status: ${status}"`)
  )
    report(pathname, `does not show its ${status} status`)
  if (status === "unreleased" && !html.includes(`React Hook Form v${since} or`))
    report(pathname, `does not say it requires v${since}`)
  if (replacement?.since && !deprecated.includes(`v${replacement.since}`))
    report(pathname, `deprecation notice omits v${replacement.since}`)
  const { raw } = docs.find(({ slug }) => slug === pathname).body
  if (status !== "beta" && /\*\*BETA\*\*/.test(raw))
    report(pathname, "says it is in beta but its status does not")
  if (status !== "deprecated" && /title="Deprecated"/.test(raw))
    report(pathname, "has a deprecation notice but its status does not")
}

function checkMarkdown(name, markdown) {
  let fence = ""
  for (const line of markdown.split("\n")) {
    const ticks = line.match(/^(?:> ?)*\s*(`{3,})/)?.[1]
    if (ticks) {
      if (!fence) fence = ticks
      else if (ticks.length >= fence.length) fence = ""
      continue
    }
    if (fence) continue
    if (/\]\([/#]/.test(line)) report(name, `relative link in "${line}"`)
    if (/^\|/.test(line) && /(?<!\\)\| {2,}\S|\S {2,}\||-{4,}/.test(line))
      report(name, `padded table row "${line.slice(0, 80)}"`)
  }
}

checkMarkdown("/llms-full.txt", full)
checkMarkdown("/troubleshooting.md", guide)

for (const [route, html] of pages) {
  const file = join(PUBLIC_DIR, `${route}.md`)
  if (route === "/" || !existsSync(file)) continue
  const markdown = readFileSync(file, "utf8")
  const labels = [
    ...html.matchAll(/<h[2-4][^>]* id="([^"]+)" data-toc="([^"]*)"/g),
  ]
  const headings = findHeadings(markdown)
  if (labels.length !== headings.length) {
    report(
      route,
      `${labels.length} HTML headings but ${headings.length} in Markdown`
    )
    continue
  }
  labels.forEach(([, id, label], position) => {
    if (!plainText(headings[position].text).includes(plainText(label)))
      report(route, `section "${id}" does not match its Markdown heading`)
    const section = getSection(markdown, position, `#${id}`)
    const title = markdown.match(/^# (.+)$/m)[1]
    const api = apis.find(({ url }) => new URL(url).pathname === route)
    if (section.trimEnd().endsWith(`Source: #${id}`))
      report(route, `section "${id}" is empty`)
    if (!plainText(section.split("\n")[0]).startsWith(plainText(title)))
      report(route, `copied section "${id}" does not name its page`)
    if (api?.since && !section.includes("Available since: v"))
      report(route, `copied section "${id}" omits its minimum version`)
    if (api?.v8 && !section.includes(api.v8.summary))
      report(route, `copied section "${id}" omits its v8 change`)
    if (
      api &&
      api.status !== "stable" &&
      !section.toLowerCase().includes(`status: ${api.status}`)
    )
      report(route, `copied section "${id}" omits its ${api.status} status`)
    if (
      api?.replacement?.since &&
      !section.includes(`v${api.replacement.since}`)
    )
      report(route, `copied section "${id}" omits its replacement version`)
  })
}

if (failures.length) {
  console.error(`SEO check failed with ${failures.length} problem(s):`)
  for (const failure of [...new Set(failures)]) console.error(`- ${failure}`)
  process.exit(1)
}

console.log(`SEO check passed for ${pages.size} static HTML pages.`)
