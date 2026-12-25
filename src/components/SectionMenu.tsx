import { useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import generic from "../data/generic"
import { keepLanguage } from "./utils/markdownSections.mjs"
import { readSection } from "./utils/readSection"
import {
  ASSISTANTS,
  SECTION_TASKS,
  encodeSectionPrompt,
} from "./utils/sectionPrompts.mjs"
import { useCodeLanguage } from "./utils/useCodeLanguage"
import useCopy from "./utils/useCopy"
import styles from "./SectionMenu.module.css"

const OPEN_EVENT = "rhf:open-section-menu"
const EDGE = 12
const GAP = 6
const LANGUAGES = ["TS", "JS"] as const

type Target = { id: string; trigger: HTMLElement }

export const openSectionMenu = (id: string, trigger: HTMLElement) =>
  window.dispatchEvent(
    new CustomEvent<Target>(OPEN_EVENT, { detail: { id, trigger } })
  )

function place(menu: HTMLElement, trigger: HTMLElement) {
  const anchor = trigger.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = menu
  const viewport = document.documentElement.clientWidth
  const left = Math.min(anchor.right - width, viewport - width - EDGE)
  const lowest = window.innerHeight - height - EDGE
  const above = anchor.top - height - GAP
  const top =
    anchor.bottom + GAP > lowest && above >= EDGE ? above : anchor.bottom + GAP
  menu.style.left = `${Math.max(left, EDGE) + window.scrollX}px`
  menu.style.top = `${Math.max(Math.min(top, lowest), EDGE) + window.scrollY}px`
}

export default function SectionMenu({ slug }: { slug: string }) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [section, setSection] = useState({ id: "", title: "" })
  const [markdown, setMarkdown] = useState<string>()
  const language = useCodeLanguage()
  const { copy, copyLabel } = useCopy()

  useEffect(() => {
    let request = 0
    let openTrigger: HTMLElement | null = null
    let dismissedBy: Element | null = null

    const onPointerDown = ({ target }: PointerEvent) => {
      const trigger =
        target instanceof Element ? target.closest("[data-section-menu]") : null
      dismissedBy =
        trigger &&
        openTrigger === trigger &&
        menuRef.current?.matches(":popover-open")
          ? trigger
          : null
    }

    const onOpen = (event: Event) => {
      const { id, trigger } = (event as CustomEvent<Target>).detail
      const menu = menuRef.current
      if (!menu || dismissedBy === trigger) {
        dismissedBy = null
        return
      }
      openTrigger = trigger
      const current = ++request
      flushSync(() => {
        setSection({
          id,
          title: document.getElementById(id)?.dataset.toc ?? id,
        })
        setMarkdown(undefined)
      })
      trigger.focus({ preventScroll: true })
      menu.showPopover()
      place(menu, trigger)
      menu.focus({ preventScroll: true })
      readSection(slug, id).then(
        (text) => {
          if (current !== request) return
          flushSync(() => setMarkdown(text))
          place(menu, trigger)
        },
        () => undefined
      )
    }

    const onResize = () => {
      const menu = menuRef.current
      if (openTrigger && menu?.matches(":popover-open"))
        place(menu, openTrigger)
    }

    document.addEventListener("pointerdown", onPointerDown, true)
    window.addEventListener("resize", onResize)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => {
      request = -1
      document.removeEventListener("pointerdown", onPointerDown, true)
      window.removeEventListener("resize", onResize)
      window.removeEventListener(OPEN_EVENT, onOpen)
    }
  }, [slug])

  const variants = LANGUAGES.filter(
    (item) => !language || item === language
  ).flatMap((item) => {
    const text = markdown && keepLanguage(markdown, item)
    return text && text !== markdown ? [{ language: item, text }] : []
  })
  const context =
    markdown && language ? keepLanguage(markdown, language) : markdown

  return (
    <div
      ref={menuRef}
      popover="auto"
      role="dialog"
      aria-label={`Ask AI about ${section.title}`}
      tabIndex={-1}
      className={styles.menu}
    >
      <p className={styles.title}>{section.title}</p>
      {variants.map((variant) => (
        <button
          key={variant.language}
          type="button"
          className={styles.copy}
          onClick={() => copy(variant.text, variant.language)}
        >
          <span aria-live="polite">
            {copyLabel(variant.language) === generic.copy
              ? `Copy section · ${variant.language} only`
              : copyLabel(variant.language)}
          </span>
        </button>
      ))}
      <ul className={styles.tasks}>
        {SECTION_TASKS.map(({ label, prompt }) => (
          <li key={label}>
            <span>{label}</span>
            <span className={styles.links}>
              {ASSISTANTS.map(({ name, url }) => (
                <a
                  key={name}
                  href={
                    url +
                    encodeSectionPrompt(prompt, {
                      ...section,
                      slug,
                      markdown: context,
                    })
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${label} in ${name}`}
                >
                  {name}
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
