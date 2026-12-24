import { useSyncExternalStore } from "react"
import { flushSync } from "react-dom"

export type CodeLanguage = "TS" | "JS"

const STORAGE_KEY = "rhf-docs-code-language"
const listeners = new Set<() => void>()
let current: CodeLanguage | null | undefined

export const isCodeLanguage = (value: unknown): value is CodeLanguage =>
  value === "TS" || value === "JS"

function getSnapshot(): CodeLanguage | null {
  if (current === undefined) {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      current = isCodeLanguage(stored) ? stored : null
    } catch {
      current = null
    }
  }
  return current
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setCodeLanguage(language: CodeLanguage, trigger: HTMLElement) {
  const top = trigger.getBoundingClientRect().top
  current = language
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {}
  flushSync(() => listeners.forEach((listener) => listener()))
  window.scrollBy({
    top: trigger.getBoundingClientRect().top - top,
    behavior: "instant",
  })
}

export const useCodeLanguage = () =>
  useSyncExternalStore(subscribe, getSnapshot, () => null)
