import { Children, useId, useState } from "react"
import type { ReactNode } from "react"
import {
  isCodeLanguage,
  setCodeLanguage,
  useCodeLanguage,
} from "./utils/useCodeLanguage"
import styles from "./TabGroup.module.css"

const TabGroup = ({
  children,
  buttonLabels,
}: {
  children: ReactNode[]
  buttonLabels: string[]
}) => {
  const [selected, setSelected] = useState<number | null>(null)
  const language = useCodeLanguage()
  const hasLanguages =
    buttonLabels.includes("TS") && buttonLabels.includes("JS")
  const index =
    selected ?? (hasLanguages && language ? buttonLabels.indexOf(language) : 0)
  const id = useId()
  const panels = Children.toArray(children)

  const selectTab = (nextIndex: number, trigger: HTMLElement) => {
    const label = buttonLabels[nextIndex]
    if (hasLanguages && isCodeLanguage(label)) {
      setSelected(null)
      setCodeLanguage(label, trigger)
    } else {
      setSelected(nextIndex)
    }
  }

  const selectAdjacentTab = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    direction: -1 | 1
  ) => {
    event.preventDefault()
    const nextIndex =
      (index + direction + buttonLabels.length) % buttonLabels.length
    selectTab(nextIndex, event.currentTarget)
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [nextIndex]?.focus()
  }

  return (
    <div className={styles.root}>
      <div className={styles.buttonTabGroup} role="tablist">
        {buttonLabels.map((label, currentIndex) => (
          <button
            key={label}
            id={`${id}-tab-${currentIndex}`}
            className={currentIndex === index ? styles.active : undefined}
            type="button"
            role="tab"
            aria-selected={currentIndex === index}
            aria-controls={`${id}-panel-${currentIndex}`}
            tabIndex={currentIndex === index ? 0 : -1}
            onClick={(event) => {
              selectTab(currentIndex, event.currentTarget)
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") selectAdjacentTab(event, -1)
              if (event.key === "ArrowRight") selectAdjacentTab(event, 1)
              if (event.key === "Home") {
                event.preventDefault()
                selectTab(0, event.currentTarget)
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>('[role="tab"]')
                  ?.focus()
              }
              if (event.key === "End") {
                event.preventDefault()
                const tabs =
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    '[role="tab"]'
                  )
                const last = buttonLabels.length - 1
                selectTab(last, event.currentTarget)
                tabs?.[last]?.focus()
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {panels.map((child, currentIndex) => {
        return (
          <div
            key={currentIndex}
            id={`${id}-panel-${currentIndex}`}
            className={styles.panel}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${currentIndex}`}
            hidden={index !== currentIndex}
          >
            {child}
          </div>
        )
      })}
    </div>
  )
}

export default TabGroup
