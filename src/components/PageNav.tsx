import Link from "next/link"
import clsx from "clsx"
import styles from "./PageNav.module.css"

type PageLink = { name: string; pathname: string }

export default function PageNav({
  previous,
  next,
}: {
  previous: PageLink | null
  next: PageLink | null
}) {
  if (!previous && !next) return null

  return (
    <nav className={styles.root} aria-label="Previous and next pages">
      {previous && (
        <Link href={previous.pathname} className={styles.link}>
          <span className={styles.label}>← Previous</span>
          <span className={styles.name}>{previous.name}</span>
        </Link>
      )}
      {next && (
        <Link href={next.pathname} className={clsx(styles.link, styles.next)}>
          <span className={styles.label}>Next →</span>
          <span className={styles.name}>{next.name}</span>
        </Link>
      )}
    </nav>
  )
}
