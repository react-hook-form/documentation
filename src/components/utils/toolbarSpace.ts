import type { CSSProperties } from "react"
import styles from "../CodeArea.module.css"

const CONTROL_WIDTHS = {
  language: 38,
  types: 52,
  copy: 82,
  sandbox: 140,
}
const GAP = 6
const MAX_INLINE_WIDTH = 240

export function toolbarSpace(
  controls: Partial<Record<keyof typeof CONTROL_WIDTHS, number>>
): { className?: string; style?: CSSProperties } {
  const width = Object.entries(controls).reduce(
    (total, [name, count]) =>
      total +
      count * (CONTROL_WIDTHS[name as keyof typeof CONTROL_WIDTHS] + GAP),
    0
  )

  if (!width) return {}
  if (width > MAX_INLINE_WIDTH) return { className: styles.toolbarAbove }

  return {
    className: styles.toolbarInline,
    style: { "--toolbar-width": `${width}px` } as CSSProperties,
  }
}
