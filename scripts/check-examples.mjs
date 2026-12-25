import { readdirSync, readFileSync } from "node:fs"
import { basename, dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import ts from "typescript"
import { KNOWN_TYPE_GAPS, UNINSTALLED_MODULES } from "./example-exceptions.mjs"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const CONTENT_DIR = join(ROOT, "src/content")
const CODE_DIR = join(ROOT, "src/components/codeExamples")
const VIRTUAL_DIR = join(ROOT, "src/__examples__")
const AMBIENT = join(VIRTUAL_DIR, "ambient.d.ts")
const LIBRARY = join(VIRTUAL_DIR, "library.ts")
const SCRIPT_LANGUAGES = /^(?:js|jsx|ts|tsx|javascript|typescript)$/
const UNRESOLVED_MODULE = new Set([2307, 7016])
const UNTYPED_JS_ERRORS = new Set([2322, 2339])

const installed = JSON.parse(
  readFileSync(join(ROOT, "node_modules/react-hook-form/package.json"), "utf8")
).version

const isNewer = (version) => {
  const [a, b] = [version, installed].map((value) =>
    value.split("-")[0].split(".").map(Number)
  )
  const index = a.findIndex((part, position) => part !== b[position])
  return index !== -1 && a[index] > b[index]
}

function readExamples(file) {
  const source = readFileSync(file, "utf8")
  const lines = source.split("\n")
  const since = source.match(/^## .*<Since version="([^"]+)"/m)?.[1]
  const unreleased = since && isNewer(since) ? since : ""
  const examples = []
  let open

  for (const [index, line] of lines.entries()) {
    const fence = line.match(/^([\s>]*)(`{3,})(\w*)/)
    if (!fence) continue
    const [, indent, ticks, language] = fence
    if (!open) {
      open = { indent: indent.length, ticks, language, start: index + 1 }
      continue
    }
    if (language || ticks.length < open.ticks.length) continue
    if (SCRIPT_LANGUAGES.test(open.language)) {
      const { indent: width, start } = open
      examples.push({
        file: relative(ROOT, file),
        line: start,
        isJs: open.language.startsWith("j"),
        unreleased,
        code: lines
          .slice(start, index)
          .map((text) => text.slice(Math.min(width, text.search(/\S|$/))))
          .join("\n"),
      })
    }
    open = undefined
  }

  return examples
}

function readTemplates(file) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.ESNext,
    true
  )
  const examples = []
  const visit = (node) => {
    if (
      ts.isNoSubstitutionTemplateLiteral(node) &&
      /^import /m.test(node.text)
    ) {
      examples.push({
        file: relative(ROOT, file),
        line: source.getLineAndCharacterOfPosition(node.getStart()).line,
        isJs: !/ts\.tsx?$/i.test(file),
        unreleased: "",
        code: node.text,
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return examples
}

const listFiles = (directory, extension) =>
  readdirSync(directory, { recursive: true })
    .filter((name) => extension.test(name))
    .sort()
    .map((name) => join(directory, name))

const siteSource = listFiles(join(ROOT, "src"), /\.(?:tsx?|mdx)$/)
  .map((file) => readFileSync(file, "utf8"))
  .join("\n")
const isRendered = (file) =>
  siteSource.includes(`codeExamples/${basename(file).split(".")[0]}"`)

const examples = [
  ...listFiles(CONTENT_DIR, /\.mdx$/).flatMap(readExamples),
  ...listFiles(CODE_DIR, /\.tsx?$/)
    .filter(isRendered)
    .flatMap(readTemplates),
].filter(({ code }) => /^import /m.test(code))

const virtualFiles = new Map([
  [LIBRARY, 'import "react-hook-form"'],
  [
    AMBIENT,
    `declare const jest: any, test: any, it: any, describe: any, expect: any
declare module "little-state-machine" {
  export interface GlobalState { [key: string]: any }
  export type Action = (state: GlobalState, payload: any) => GlobalState
  export function createStore(state: GlobalState, options?: object): void
  export function useStateMachine<T extends Record<string, Action>>(options?: { actions?: T }): {
    state: GlobalState
    actions: { [K in keyof T]: (payload?: Parameters<T[K]>[1], options?: { skipRender?: boolean }) => void }
  }
}`,
  ],
])
for (const [index, example] of examples.entries()) {
  example.path = join(VIRTUAL_DIR, `${index}.${example.isJs ? "jsx" : "tsx"}`)
  virtualFiles.set(example.path, example.code)
}

const libraryFiles = new Map()

function createProgram(group, isJs) {
  const options = {
    allowJs: true,
    checkJs: true,
    jsx: ts.JsxEmit.ReactJSX,
    lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    module: ts.ModuleKind.ESNext,
    moduleDetection: ts.ModuleDetectionKind.Force,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    noImplicitAny: false,
    skipLibCheck: true,
    strict: !isJs,
    target: ts.ScriptTarget.ESNext,
    types: ["node"],
  }
  const host = ts.createCompilerHost(options)
  const { fileExists, readFile, getSourceFile } = host
  host.fileExists = (name) =>
    virtualFiles.has(resolve(name)) || fileExists(name)
  host.readFile = (name) => virtualFiles.get(resolve(name)) ?? readFile(name)
  host.getSourceFile = (name, target) => {
    const code = virtualFiles.get(resolve(name))
    if (code !== undefined) return ts.createSourceFile(name, code, target, true)
    if (!libraryFiles.has(name))
      libraryFiles.set(name, getSourceFile(name, target))
    return libraryFiles.get(name)
  }
  return ts.createProgram(
    [AMBIENT, LIBRARY, ...group.map(({ path }) => path)],
    options,
    host
  )
}

const groups = new Map()
for (const example of examples) {
  const changesGlobalTypes = /^declare (?:module|global)\b/m.test(example.code)
  const scope = changesGlobalTypes ? example.path : "shared"
  const key = `${example.isJs}:${scope}`
  groups.set(key, [...(groups.get(key) ?? []), example])
}

const getModuleName = (source, { start, length }) =>
  source.text.slice(start, start + length).replace(/["']/g, "")

const failures = []
const usedExceptions = new Set()
for (const group of groups.values()) {
  const program = createProgram(group, group[0].isJs)
  for (const { path, file, line, isJs, unreleased } of group) {
    const source = program.getSourceFile(path)
    const syntax = program.getSyntacticDiagnostics(source)
    const semantic =
      syntax.length || unreleased ? [] : program.getSemanticDiagnostics(source)
    const missing = semantic
      .filter(({ code }) => UNRESOLVED_MODULE.has(code))
      .map((diagnostic) => getModuleName(source, diagnostic))
    const types = semantic.filter((diagnostic) => {
      const { code, messageText } = diagnostic
      if (UNRESOLVED_MODULE.has(code)) {
        const name = getModuleName(source, diagnostic)
        usedExceptions.add(name)
        return !name.startsWith(".") && !UNINSTALLED_MODULES.includes(name)
      }
      if (isJs && UNTYPED_JS_ERRORS.has(code)) return false
      const message = ts.flattenDiagnosticMessageText(messageText, " ")
      const gap = KNOWN_TYPE_GAPS.find(
        (item) =>
          item.file === file &&
          item.code === code &&
          missing.includes(item.module) &&
          message.includes(item.message)
      )
      if (gap) usedExceptions.add(gap)
      return !gap
    })
    for (const { start, code, messageText } of [...syntax, ...types]) {
      const position = source.getLineAndCharacterOfPosition(start).line
      const message = ts.flattenDiagnosticMessageText(messageText, " ")
      failures.push(`${file}:${line + position + 1} TS${code} ${message}`)
    }
  }
}

for (const exception of [...UNINSTALLED_MODULES, ...KNOWN_TYPE_GAPS]) {
  if (!usedExceptions.has(exception))
    failures.push(
      `scripts/example-exceptions.mjs has an unused exception: ${JSON.stringify(exception)}`
    )
}

const waiting = examples.filter(({ unreleased }) => unreleased)
if (waiting.length)
  console.log(
    `${waiting.length} examples need a newer React Hook Form than ${installed}, so only their syntax was checked: ${[...new Set(waiting.map(({ file, unreleased }) => `${file} (${unreleased})`))].join(", ")}`
  )

if (failures.length) {
  console.error(`Example check failed with ${failures.length} problem(s):`)
  for (const failure of failures) console.error(`- ${failure}`)
  process.exitCode = 1
} else {
  console.log(
    `Example check passed for ${examples.length} examples against React Hook Form ${installed}.`
  )
}
