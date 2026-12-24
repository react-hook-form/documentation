import { useRouter } from "next/router"
import generic from "../data/generic"
import { SITE_URL } from "./seo"
import { getSection } from "./utils/markdownSections.mjs"
import useCopy from "./utils/useCopy"
import styles from "./CopySection.module.css"

async function readSection(slug: string, id: string) {
  const headings = Array.from(
    document.querySelectorAll("#docs-content [data-toc]")
  )
  const index = headings.findIndex((heading) => heading.id === id)
  const response = await fetch(`${slug}.md`)
  if (!response.ok) throw new Error(response.statusText)
  return getSection(await response.text(), index, `${SITE_URL}${slug}#${id}`)
}

export default function CopySection({ id }: { id: string }) {
  const { asPath } = useRouter()
  const { copy, copyLabel } = useCopy()
  const label = copyLabel()

  return (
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
  )
}
