import { useRouter } from "next/router"
import generic from "../data/generic"
import { openSectionMenu } from "./SectionMenu"
import { readSection } from "./utils/readSection"
import useCopy from "./utils/useCopy"
import styles from "./CopySection.module.css"

export default function CopySection({ id }: { id: string }) {
  const { asPath } = useRouter()
  const { copy, copyLabel } = useCopy()
  const label = copyLabel()

  return (
    <span className={styles.actions}>
      <button
        type="button"
        className={styles.button}
        aria-label="Copy section as Markdown"
        title="Copy section as Markdown"
        onClick={() => copy(readSection(asPath.split(/[?#]/)[0], id))}
      >
        <svg viewBox="0 0 24 24" aria-hidden>
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        <span aria-live="polite">{label === generic.copy ? "" : label}</span>
      </button>
      <button
        type="button"
        className={styles.button}
        aria-label="Ask AI about this section"
        aria-haspopup="dialog"
        title="Ask AI about this section"
        data-section-menu={id}
        onClick={(event) => openSectionMenu(id, event.currentTarget)}
      >
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
          <path d="M19 16v5M16.5 18.5h5" />
        </svg>
      </button>
    </span>
  )
}
