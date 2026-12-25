/**
 * Audits the static HTML produced by `next build` for baseline SEO metadata
 * and broken internal links. Run through `pnpm seo:check` so the build exists.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import remarkGfm from "remark-gfm"
import remarkParse from "remark-parse"
import { unified } from "unified"
import {
  contentSecurityPolicy,
  directives,
  reportingEndpoints,
  reportPath,
} from "../contentSecurityPolicy.mjs"
import comparisons from "../src/data/comparisons.json" with { type: "json" }
import {
  findHeadings,
  getSection,
  keepLanguage,
} from "../src/components/utils/markdownSections.mjs"
import { readCspReports } from "../src/components/utils/cspReports.mjs"
import { cleanErrorQuery } from "../src/components/utils/errorQuery.mjs"
import {
  getSitePath,
  removePrivateData,
} from "../src/components/utils/remoteSearch.mjs"
import { isPlainJavaScript } from "./code-language.mjs"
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

const isAllowed = (directive, url) =>
  directives[directive].some(
    (source) =>
      source === url.origin ||
      source === url.protocol ||
      (source === "'self'" && url.hostname === "local.test")
  )
for (const [route, html] of pages) {
  for (const [, tag, src] of html.matchAll(
    /<(script|img|iframe)\b[^>]*?\ssrc="([^"]+)"/g
  )) {
    const url = new URL(
      src.replaceAll("&amp;", "&"),
      `https://local.test${route}`
    )
    const directive = {
      script: "script-src",
      img: "img-src",
      iframe: "frame-src",
    }[tag]
    if (!isAllowed(directive, url))
      report(route, `${directive} in contentSecurityPolicy.mjs blocks ${src}`)
  }
}

const { headers: headerRules, rewrites } = JSON.parse(
  readFileSync(join(ROOT, ".next/routes-manifest.json"), "utf8")
)
const sentHeaders = headerRules.flatMap(({ headers }) => headers)
for (const [name, expected] of [
  ["Content-Security-Policy-Report-Only", contentSecurityPolicy],
  ["Reporting-Endpoints", reportingEndpoints],
]) {
  if (sentHeaders.find(({ key }) => key === name)?.value !== expected)
    report("headers", `${name} does not match contentSecurityPolicy.mjs`)
}
const reportRoute = Object.values(rewrites)
  .flat()
  .find(({ source }) => source === reportPath)?.destination
const pagesManifest = JSON.parse(
  readFileSync(join(ROOT, ".next/server/pages-manifest.json"), "utf8")
)
if (!pagesManifest[reportRoute])
  report("headers", `${reportPath} does not reach an API route`)

const violation = {
  page: "/docs/useform",
  directive: "script-src-elem",
  blocked: "https://evil.example",
  source: "/docs/useform",
  line: 3,
}
const reportsApi = (body) =>
  JSON.stringify([
    {
      type: "csp-violation",
      body: {
        documentURL: "https://site.test/docs/useform?q=private#section",
        effectiveDirective: "script-src-elem",
        blockedURL: "https://evil.example/x.js?token=private",
        sourceFile: "https://site.test/docs/useform?q=private",
        lineNumber: 3,
        ...body,
      },
    },
  ])
const reportUri = JSON.stringify({
  "csp-report": {
    "document-uri": "https://site.test/docs/useform?q=private",
    "effective-directive": "script-src-elem",
    "blocked-uri": "https://evil.example/x.js?token=private",
    "source-file": "https://site.test/docs/useform",
    "line-number": 3,
  },
})
for (const [name, body, expected] of [
  ["Reporting API", reportsApi({}), [violation]],
  ["report-uri", reportUri, [violation]],
  [
    "inline",
    reportsApi({ blockedURL: "inline" }),
    [{ ...violation, blocked: "inline" }],
  ],
  ["other site", reportsApi({ documentURL: "https://other.test/" }), []],
  ["extension", reportsApi({ sourceFile: "chrome-extension://abc/x.js" }), []],
  ["malformed", "{", []],
  ["empty", "null", []],
  ["wrong types", '[null,{"type":"csp-violation","body":1}]', []],
]) {
  const actual = readCspReports(body, "site.test")
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    report("csp reports", `${name} gives ${JSON.stringify(actual)}`)
}
if (
  readCspReports(
    JSON.stringify(Array(50).fill(JSON.parse(reportsApi({}))[0])),
    "site.test"
  ).length !== 10
)
  report("csp reports", "a request can log more than 10 violations")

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

const wrapped = [
  (text) => `TypeError: ${text}`,
  (text) => `Uncaught TypeError: ${text}`,
  (text) => `Uncaught (in promise) Error: ${text}`,
  (text) => `Unhandled Runtime Error\n\nTypeError: ${text}`,
  (text) => `Warning: ${text}`,
  (text) => `TS2322: ${text}`,
  (text) => `src/App.tsx:12:5 - error TS2322: ${text}`,
  (text) => `./src/app/page.tsx:12:5\nType error: ${text}\n\n  10 | <A />`,
  (text) => `src/App.tsx(12,5): error TS2345: ${text}`,
  (text) => `${text}.ts(2322)`,
  (text) => `TypeError: ${text} at onClick (App.tsx:12:5)`,
  (text) =>
    `TypeError: ${text}\n    at App (http://localhost:3000/src/App.tsx?t=1:12:5)\n    at renderWithHooks (react-dom.js:1:2)`,
  (text) => `TypeError: ${text}\nApp@http://localhost:3000/App.tsx:12:5`,
]
for (const { title } of symptoms) {
  if (removePrivateData(title) !== title)
    report("search", `removes part of the symptom "${title}" as private data`)
  if (cleanErrorQuery(title) !== title)
    report("search", `changes the symptom "${title}"`)
  for (const wrap of wrapped)
    if (cleanErrorQuery(wrap(title)) !== title)
      report(
        "search",
        `"${wrap(title)}" becomes "${cleanErrorQuery(wrap(title))}"`
      )
}

for (const stack of [
  "at onClick (/Users/me/app/src/App.tsx:12:5)",
  "    at onClick (/Users/me/app/src/App.tsx:12:5)\n    at div\n    at Object.<anonymous> (C:\\app\\a.js:1:2)",
  "at App\n    at MyForm\n    at div",
  "    in MyForm (created by App)\n    in App",
  "onClick@http://localhost:3000/App.tsx:12:5\nforEach@[native code]",
  "/Users/me/app/src/App.tsx:12:5",
]) {
  for (const text of [stack, stack.trim().replace(/\s+/g, " ")])
    if (cleanErrorQuery(text))
      report("search", `sends the stack "${cleanErrorQuery(text)}"`)
}
for (const text of ["at least one checkbox", "in a nested field array"])
  if (cleanErrorQuery(text) !== text)
    report("search", `treats "${text}" as a stack`)

for (const secret of [
  "jane.doe@example.com",
  "https://internal.example.com/users?id=4",
  "/Users/jane/app/src/App.tsx",
  "C:\\Users\\jane\\app.ts",
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln",
  "example-token-1234567890",
  "Bearer abc123def456",
  'password: "hunter two"',
  "password=exampleonly",
  "password: exampleonly",
  "Bearer exampleonly",
  "token: exampleonly",
  "access_token=exampleonly",
  "accessToken: exampleonly",
  "DB_PASSWORD=exampleonly",
  "x-api-key: exampleonly",
  "client_secret='example only'",
  '"password":"exampleonly"',
  "Authorization: Basic exampleonly",
  "Authorization: Bearer exampleonly",
  "Basic dXNlcjpwYXNz=",
  "4242 4242 4242 4242",
  "192.168.10.24",
  "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
]) {
  const query = removePrivateData(`setValue failed for ${secret} in form`)
  if (query !== "setValue failed for in form")
    report("search", `sends private data in "${query}"`)
}
if (removePrivateData("failed Cookie: a=one; b=two") !== "failed")
  report("search", "sends cookies")
for (const text of [
  "basic validation",
  "password: string",
  "confirm password must match",
  "Unexpected token < in JSON",
  "Property 'password' does not exist on type 'FormValues'",
  "Type '{ password: string; }' is not assignable to type 'FieldValues'",
])
  if (removePrivateData(text) !== text)
    report("search", `"${text}" becomes "${removePrivateData(text)}"`)
for (const api of apis)
  if (removePrivateData(api.name) !== api.name)
    report("search", `removes the API name ${api.name} as private data`)

for (const [url, expected] of [
  ["https://react-hook-form.com/docs/useform#Props", "/docs/useform#Props"],
  ["https://evil.example/docs", null],
  ["https://react-hook-form.com//evil.example", null],
  ["https://react-hook-form.com@evil.example/docs", null],
  ["http://react-hook-form.com/docs", null],
  ["javascript:alert(1)", null],
  ["/docs/useform", null],
  [undefined, null],
])
  if (getSitePath(url) !== expected)
    report("search", `opens the result URL ${url}`)

for (const [name, text] of Object.entries({
  spaces: `x${" ".repeat(200_000)}y`,
  frames: "at a (".repeat(40_000),
  components: `${"at App ".repeat(40_000)}!`,
  prefixes: "Error: ".repeat(40_000),
  letters: "a".repeat(200_000),
  paths: "a.".repeat(100_000),
  digits: "1 ".repeat(100_000),
  lines: "at a\n".repeat(50_000),
})) {
  const start = performance.now()
  const query = removePrivateData(cleanErrorQuery(text))
  const duration = performance.now() - start
  if (duration > 1000 || query.length > 300)
    report("search", `takes ${Math.round(duration)}ms for a long ${name} paste`)
}

for (const [code, expected] of [
  ["const { reset } = useForm({ defaultValues })", true],
  ["const { reset } = useForm<FormValues>({ defaultValues })", false],
  ["const options = [] as Option[]", false],
  ["const save = (data: FormValues) => send(data)", false],
  ['import type { Control } from "react-hook-form"', false],
  ["type FormValues = { email: string }", false],
])
  if (isPlainJavaScript(code) !== expected)
    report("code language", `misreads "${code}"`)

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

const parser = unified().use(remarkParse).use(remarkGfm)
function checkCode(name, markdown) {
  const visit = (node) => {
    if (node.type === "code") {
      const opening = markdown.slice(node.position.start.offset)
      if (!/^`{3,}/.test(opening) || /^\s*`{3,}/m.test(node.value))
        report(name, `malformed code block at line ${node.position.start.line}`)
    }
    node.children?.forEach(visit)
  }
  visit(parser.parse(markdown))
}

checkMarkdown("/llms-full.txt", full)
checkCode("/troubleshooting.md", guide)
checkMarkdown("/troubleshooting.md", guide)

const FULL_INDEX = "/troubleshooting-full.json"
const { entries } = JSON.parse(
  readFileSync(join(PUBLIC_DIR, FULL_INDEX), "utf8")
)
if (!index.includes(`${FULL_INDEX})`))
  report("/llms.txt", "missing troubleshooting index")
if (entries.length !== symptoms.length)
  report(
    FULL_INDEX,
    `has ${entries.length} entries but expected ${symptoms.length}`
  )
entries.forEach((entry, position) => {
  const { symptom, status, statusNote, cause, fix, url, markdownUrl } = entry
  const { title, href, status: expected = "stable" } = symptoms[position] ?? {}
  if (symptom !== title || new URL(url).pathname + new URL(url).hash !== href)
    report(FULL_INDEX, `"${symptom}" does not match ${href}`)
  if (status !== expected || (status !== "stable" && !statusNote))
    report(FULL_INDEX, `"${symptom}" should be ${expected}`)
  if (!hasPublicTarget(new URL(markdownUrl).pathname))
    report(FULL_INDEX, `"${symptom}" has no Markdown page`)
  for (const [name, text] of Object.entries({ cause, fix })) {
    const label = `${FULL_INDEX} "${symptom}" ${name}`
    if (!text || !guide.includes(text))
      report(label, "is empty or differs from /troubleshooting.md")
    checkMarkdown(label, text)
    checkCode(label, text)
    if (/<\/?(?:Why|Fix|Troubleshoot|CodeArea|TabGroup|TypeText)\b/.test(text))
      report(label, "contains unresolved markup")
  }
})

for (const [route, html] of pages) {
  const file = join(PUBLIC_DIR, `${route}.md`)
  if (route === "/" || !existsSync(file)) continue
  const markdown = readFileSync(file, "utf8")
  const labels = [
    ...html.matchAll(/<h[2-4][^>]* id="([^"]+)" data-toc="([^"]*)"/g),
  ]
  const headings = findHeadings(markdown)
  checkCode(`${route}.md`, markdown)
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
    for (const [language, other] of [
      ["TS", "JS"],
      ["JS", "TS"],
    ]) {
      const kept = keepLanguage(section, language)
      if (
        kept === section &&
        /\*\*TS\*\*\n[^]*?\n[> ]*```\n[>\s]*\*\*JS\*\*/.test(section)
      )
        report(route, `section "${id}" cannot be split by language`)
      if (kept !== section && !kept.includes(`**${language}**`))
        report(route, `section "${id}" loses its ${language} example`)
      if (
        language === "JS" &&
        kept !== section &&
        /^[>\s]*`{3,}(?:tsx?|typescript)$/m.test(kept)
      )
        report(route, `section "${id}" keeps TypeScript in its JS copy`)
      if (keepLanguage(kept, other) !== kept)
        report(route, `section "${id}" keeps both languages`)
    }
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
