import changes from "../data/v8Changes.json"
import Link from "next/link"
import styles from "./V8Notice.module.css"

// API pages affected by a breaking change in the v8 beta, pointing at the
// matching section of /migrate-v7-to-v8. Keep in sync with that guide.
const V8_CHANGES: Record<string, { summary: string; anchor: string }> = changes

export default function V8Notice({ slug }: { slug: string }) {
  const change = V8_CHANGES[slug]
  if (!change) return null

  return (
    <aside className={styles.notice} aria-label="Changes in v8">
      <span className={styles.badge}>v8 beta</span>
      <p>
        {change.summary}{" "}
        <Link href={`/migrate-v7-to-v8#${change.anchor}`}>
          Migration notes →
        </Link>
      </p>
    </aside>
  )
}
