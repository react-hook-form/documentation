import guides from "../data/guides.json"
import { useEffect, useMemo, useRef, useState, Fragment } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/router"
import clsx from "clsx"
import * as sidebar from "./Menu/MenuLinks"
import comparisons from "../data/comparisons.json"
import type { Pages } from "../types/types"
import { cleanErrorQuery } from "./utils/errorQuery.mjs"
import { getSitePath } from "./utils/remoteSearch.mjs"
import styles from "./CommandSearch.module.css"

const OPEN_EVENT = "rhf:open-search"

// Lets other UI (the mobile tab bar) open the dialog without owning its state.
export const openCommandSearch = () =>
  window.dispatchEvent(new Event(OPEN_EVENT))

const ALGOLIA_APP_ID = "Z2CKVVT2QA"
const ALGOLIA_SEARCH_KEY = "c56a3f265ffbf85c2c654f865cb09164"
const ALGOLIA_INDEX = "react-hook-form"
const MAX_REMOTE_QUERY_LENGTH = 100

type Result = {
  group: string
  title: string
  subtitle?: string
  href: string
  // Extra terms matched by local search but not displayed.
  keywords?: string
}

type AlgoliaHit = {
  url: string
  hierarchy: Record<string, string | null>
  _snippetResult?: { content?: { value: string } }
}

// Sidebar groups that are anchors on a single page, keyed by that page.
const ANCHOR_GROUPS: { group: string; page: string; links: Pages }[] = [
  {
    group: "Get Started",
    page: "/get-started",
    links: sidebar.getStartedLinks,
  },
  { group: "Advanced", page: "/advanced-usage", links: sidebar.advancedLinks },
  {
    group: "Schema Validation",
    page: "/resolvers",
    links: sidebar.resolverLinks,
  },
  {
    group: "Integrations",
    page: "/integrations",
    links: sidebar.integrationLinks,
  },
  { group: "TypeScript", page: "/ts", links: sidebar.tsLinks },
  { group: "FAQs", page: "/faqs", links: sidebar.faqLinks },
  {
    group: "Migrate to v8",
    page: "/migrate-v7-to-v8",
    links: sidebar.migrateV7ToV8Links,
  },
]

// Task-oriented entries so people can search by goal, not only by API name.
const TASKS: Result[] = [
  {
    title: "Validate with Zod, Yup or Valibot",
    href: "/resolvers/getting-started",
    keywords: "schema resolver zodresolver yupresolver",
  },
  {
    title: "Reset a form after submission",
    href: "/docs/useform/reset",
    keywords: "clear form isSubmitSuccessful",
  },
  {
    title: "Use Controller with custom inputs",
    href: "/get-started#IntegratingControlledInputs",
    keywords: "controlled component mui select datepicker",
  },
  {
    title: "Integrate with shadcn/ui and UI libraries",
    href: "/get-started#IntegratingwithUIlibraries",
    keywords: "component library material antd chakra",
  },
  {
    title: "Build dynamic field arrays",
    href: "/docs/usefieldarray",
    keywords: "add remove rows list append",
  },
  {
    title: "Show server errors",
    href: "/docs/useform/seterror",
    keywords: "api response backend seterror",
  },
  {
    title: "Build a multi-step form",
    href: "/advanced-usage/multi-step-forms",
    keywords: "wizard funnel steps",
  },
  {
    title: "Use with Next.js Server Actions",
    href: "/advanced-usage/server-actions",
    keywords: "nextjs useactionstate server action",
  },
].map((task) => ({ ...task, group: "Common tasks" }))

const LOCAL_INDEX: Result[] = [
  {
    group: "Guides",
    title: "Guides",
    href: "/guides",
    keywords: "learning path tutorials examples integrations advanced",
  },
  {
    group: "Resources",
    title: "Resource directory",
    href: "/resources",
    keywords: "community tools videos articles",
  },
  {
    group: "Guides",
    title: "Use the docs with AI",
    href: "/guides#ai",
    keywords: "llms.txt markdown chatgpt claude copy documentation index",
  },
  ...TASKS,
  ...Object.values(guides).flatMap(({ items }) =>
    items.map(({ title, href, lead }) => ({
      group: "Guides",
      title,
      href,
      keywords: lead,
    }))
  ),
  ...sidebar.apiLinks.flatMap((page) => [
    { group: "API", title: page.name, href: page.pathname },
    ...(page.pages ?? []).map((child) => ({
      group: "API",
      title: child.name,
      subtitle: page.name,
      href: child.pathname,
    })),
  ]),
  ...ANCHOR_GROUPS.flatMap(({ group, page, links }) =>
    links
      .flatMap((link) => [link, ...(link.pages ?? [])])
      .map((link) => ({
        group,
        title: link.name === "Overview" ? group : link.name,
        href: link.pathname.startsWith("#")
          ? `${page}${link.pathname}`
          : link.pathname,
      }))
  ),
  ...comparisons.map((item) => ({ ...item, group: "Compare" })),
]

const QUICK_LINKS: Result[] = [
  ...TASKS.slice(0, 5),
  { group: "Jump to", title: "Get Started", href: "/get-started" },
  { group: "Jump to", title: "Guides", href: "/guides" },
  { group: "Jump to", title: "useForm", href: "/docs/useform" },
  { group: "Jump to", title: "register", href: "/docs/useform/register" },
  {
    group: "Jump to",
    title: "Controller",
    href: "/docs/usecontroller/controller",
  },
  { group: "Jump to", title: "useFieldArray", href: "/docs/usefieldarray" },
  {
    group: "Jump to",
    title: "Migrate to v8 (beta)",
    href: "/migrate-v7-to-v8",
  },
]

const decode = (value: string) =>
  value
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/^<\/>\s*/, "")
    .trim()

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim()

// Keep exact API names intact, then compare common ways to describe a symptom.
const symptomTerms = (text: string) =>
  text
    .replace(
      /\b(?:never|doesnt|dont|isnt|wont|does not|do not|is not)\b/g,
      "not"
    )
    .replace(/\b(?:changes?|changing|updates?|updating|updated)\b/g, "update")
    .replace(/\b(?:stuck|stays|still)\b/g, "stuck")

const COMPARISON = /\b(?:vs|versus|or|compare|compared|difference|between)\b/
const COMPARISON_FILLER =
  /\b(?:vs|versus|or|and|compare|compared|difference|between|should|when|what|which|is|the|i|to|use|with)\b/g

function matchesComparison(item: Result, query: string) {
  if (item.group !== "Compare" || !COMPARISON.test(query)) return false
  const terms = query.replace(COMPARISON_FILLER, " ").split(" ").filter(Boolean)
  const text = normalize(`${item.title} ${item.keywords ?? ""}`).split(" ")
  return terms.length > 0 && terms.every((term) => text.includes(term))
}

function rankLocal(item: Result, query: string, words: string[]) {
  if (matchesComparison(item, query)) return 0
  const title = normalize(item.title)
  if (title === query) return 0
  if (title.startsWith(query)) return 1
  if (title.includes(query)) return 2
  if (words.every((word) => title.includes(word))) return 3
  const text = `${title} ${normalize(item.keywords ?? "")}`
  if (words.every((word) => text.includes(word))) return 4
  if (item.group !== "Troubleshooting") return -1
  const symptom = symptomTerms(text)
  return symptomTerms(query)
    .split(" ")
    .every((word) => symptom.includes(word))
    ? 5
    : -1
}

function groupResults(results: Result[]) {
  const groups = [...new Set(results.map((result) => result.group))]
  return groups.flatMap((group) =>
    results.filter((result) => result.group === group)
  )
}

function searchLocal(query: string, symptoms: Result[]): Result[] {
  const q = normalize(query)
  if (!q) return []
  const words = q.split(" ")
  const matches = [...LOCAL_INDEX, ...symptoms]
    .map((item) => ({ item, rank: rankLocal(item, q, words) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank
      if (
        a.item.group === "Troubleshooting" &&
        b.item.group === "Troubleshooting"
      )
        return a.item.title.length - b.item.title.length
      return 0
    })
    .map(({ item }) => item)
  return dedupe(matches).slice(0, 6)
}

async function searchAlgolia(
  query: string,
  signal: AbortSignal
): Promise<Result[]> {
  const res = await fetch(
    `https://${ALGOLIA_APP_ID}-dsn.algolia.net/1/indexes/${ALGOLIA_INDEX}/query`,
    {
      method: "POST",
      signal,
      headers: {
        "X-Algolia-Application-Id": ALGOLIA_APP_ID,
        "X-Algolia-API-Key": ALGOLIA_SEARCH_KEY,
      },
      body: JSON.stringify({
        query,
        hitsPerPage: 12,
        attributesToRetrieve: ["hierarchy", "url"],
        attributesToSnippet: ["content:14"],
      }),
    }
  )
  if (!res.ok) throw new Error(res.statusText)
  const { hits = [] } = (await res.json()) as { hits: AlgoliaHit[] }

  return hits.flatMap((hit) => {
    const href = getSitePath(hit.url)
    if (!href) return []
    const levels = ["lvl1", "lvl2", "lvl3", "lvl4"]
      .map((lvl) => hit.hierarchy[lvl])
      .filter((v): v is string => !!v)
      .map(decode)
    const snippet = hit._snippetResult?.content?.value

    return {
      group: decode(hit.hierarchy.lvl0 ?? "Docs"),
      title: levels[levels.length - 1] ?? decode(hit.hierarchy.lvl0 ?? ""),
      subtitle: snippet ? decode(snippet) : levels.slice(0, -1).join(" › "),
      href,
    }
  })
}

function dedupe(results: Result[]) {
  const seen = new Set<string>()
  return results.filter((r) => {
    if (seen.has(r.href)) return false
    seen.add(r.href)
    return true
  })
}

export default function CommandSearch() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [symptoms, setSymptoms] = useState<Result[] | null>(null)
  const [remote, setRemote] = useState<Result[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [selected, setSelected] = useState("")
  const [isStackOnly, setIsStackOnly] = useState(false)
  const [isMultilinePaste, setIsMultilinePaste] = useState(false)
  const [isMac, setIsMac] = useState(true)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform))

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key === "/" && !isTyping) {
        e.preventDefault()
        setOpen(true)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener("keydown", onKey)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(OPEN_EVENT, onOpen)
    }
  }, [])

  // Load the generated symptom index once, only when search is used.
  useEffect(() => {
    if (!open || symptoms) return
    const controller = new AbortController()
    fetch("/troubleshooting.json", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return
        const cards = (await response.json()) as Omit<Result, "group">[]
        setSymptoms(
          cards.map((card) => ({ ...card, group: "Troubleshooting" }))
        )
      })
      .catch(() => {
        // The built-in index and Algolia remain available. Retry on next open.
      })
    return () => controller.abort()
  }, [open, symptoms])

  useEffect(() => {
    if (!open) return
    setQuery("")
    setIsStackOnly(false)
    setIsMultilinePaste(false)
    setRemote([])
    setSelected("")
    document.body.style.overflow = "hidden"
    const previousFocus = document.activeElement
    requestAnimationFrame(() => inputRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
      } else if (e.key === "Tab") {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [open])

  useEffect(() => {
    const close = () => setOpen(false)
    router.events.on("routeChangeStart", close)
    return () => router.events.off("routeChangeStart", close)
  }, [router.events])

  const isLocalOnly =
    isMultilinePaste || query.trim().length > MAX_REMOTE_QUERY_LENGTH

  useEffect(() => {
    const q = isLocalOnly ? "" : cleanErrorQuery(query)
    setFailed(false)
    setRemote([])
    if (!q) {
      setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)
    const timer = setTimeout(() => {
      searchAlgolia(q, controller.signal)
        .then(setRemote)
        .catch(() => {
          if (controller.signal.aborted) return
          setRemote([])
          setFailed(true)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 120)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, isLocalOnly])

  const results = useMemo(() => {
    const q = cleanErrorQuery(query)
    if (!q) return QUICK_LINKS
    return groupResults(dedupe([...searchLocal(q, symptoms ?? []), ...remote]))
  }, [query, remote, symptoms])

  const active = Math.max(
    results.findIndex((result) => result.href === selected),
    0
  )

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" })
  }, [active])

  const go = (result?: Result) => {
    if (!result) return
    setOpen(false)
    router.push(result.href)
  }

  const onInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text")
    const message = cleanErrorQuery(text)
    if (message && !/[\r\n]/.test(text.trim())) return
    e.preventDefault()
    setIsStackOnly(!message)
    if (!message) return
    setIsMultilinePaste(true)
    const { value, selectionStart, selectionEnd } = e.currentTarget
    setQuery(
      value.slice(0, selectionStart ?? value.length) +
        message +
        value.slice(selectionEnd ?? value.length)
    )
    setSelected("")
  }

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setSelected(results[Math.min(active + 1, results.length - 1)]?.href ?? "")
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setSelected(results[Math.max(active - 1, 0)]?.href ?? "")
    } else if (e.key === "Enter") {
      e.preventDefault()
      go(results[active])
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen(true)}
        aria-label="Search docs"
        aria-keyshortcuts="Meta+K Control+K"
      >
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className={styles.triggerLabel}>Search docs…</span>
        <kbd className={styles.triggerKbd} aria-hidden>
          {isMac ? "⌘" : "Ctrl"} K
        </kbd>
      </button>

      {open &&
        // Portal out of the header: its backdrop-filter would otherwise
        // become the containing block and trap this fixed overlay.
        createPortal(
          <div
            className={styles.overlay}
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                e.preventDefault()
                setOpen(false)
              }
            }}
          >
            <div
              className={styles.dialog}
              role="dialog"
              aria-modal="true"
              aria-label="Search documentation"
            >
              <div className={styles.inputRow}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  ref={inputRef}
                  className={styles.input}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setIsStackOnly(false)
                    if (e.target.value.length <= 1) setIsMultilinePaste(false)
                    setSelected("")
                  }}
                  onPaste={onInputPaste}
                  onKeyDown={onInputKeyDown}
                  placeholder="Search APIs, guides, errors…"
                  spellCheck={false}
                  autoComplete="off"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="command-search-results"
                  aria-activedescendant={`command-search-${active}`}
                />
                {loading && <span className={styles.spinner} aria-hidden />}
                <kbd className={styles.esc}>Esc</kbd>
              </div>

              <p className={styles.notice} role="status">
                {isStackOnly || (query.trim() && !cleanErrorQuery(query))
                  ? "Add the error message to search. A stack trace alone can’t be matched."
                  : isLocalOnly
                    ? "Long pastes are only matched against known errors and APIs. Search a shorter phrase for all docs."
                    : failed &&
                      "Full search is unavailable right now. Showing local matches only."}
              </p>

              <ul
                id="command-search-results"
                ref={listRef}
                className={styles.results}
                role="listbox"
              >
                {results.length === 0 && !loading && !failed && (
                  <li className={styles.empty}>
                    No results for <strong>“{query}”</strong>
                  </li>
                )}
                {results.map((result, index) => (
                  <Fragment key={result.href + index}>
                    {(index === 0 ||
                      results[index - 1].group !== result.group) && (
                      <li className={styles.group} role="presentation">
                        {result.group}
                      </li>
                    )}
                    {/* Keyboard selection is handled by the combobox input via
                      aria-activedescendant, so options only need a click. */}
                    {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
                    <li
                      id={`command-search-${index}`}
                      data-index={index}
                      role="option"
                      aria-selected={index === active}
                      className={clsx(
                        styles.item,
                        index === active && styles.itemActive
                      )}
                      onMouseMove={() => setSelected(result.href)}
                      onClick={() => go(result)}
                    >
                      <code aria-hidden className={styles.glyph}>{`</>`}</code>
                      <span className={styles.itemText}>
                        <span className={styles.itemTitle}>{result.title}</span>
                        {result.subtitle && (
                          <span className={styles.itemSubtitle}>
                            {result.subtitle}
                          </span>
                        )}
                      </span>
                      <span className={styles.enter} aria-hidden>
                        ↵
                      </span>
                    </li>
                  </Fragment>
                ))}
              </ul>

              <div className={styles.footer}>
                <span>
                  <kbd>↑</kbd> <kbd>↓</kbd> navigate
                </span>
                <span>
                  <kbd>↵</kbd> open
                </span>
                <span>
                  <kbd>esc</kbd> close
                </span>
                <span className={styles.poweredBy}>Search by Algolia</span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
