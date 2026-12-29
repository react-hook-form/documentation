import type { ReactNode } from "react"
import Link from "next/link"
import home from "../data/home"
import FormPlayground from "./FormPlayground"
import useCopy from "./utils/useCopy"
import styles from "./Hero.module.css"

const INSTALL = "npm install react-hook-form"

export default function Hero({ children }: { children?: ReactNode }) {
  const { copy, copyLabel } = useCopy()

  return (
    <>
      <section className={styles.hero} id="main">
        <h1 className={styles.headline}>
          The React form library <span>without the friction.</span>
        </h1>
        <p className={styles.slogan}>{home.slogan}</p>

        <div className={styles.actions}>
          <Link href="/get-started" className={styles.primary}>
            {home.getStarted}
          </Link>
          <Link href="/docs" className={styles.secondary}>
            API Documentation
          </Link>
        </div>

        <button
          type="button"
          className={styles.install}
          onClick={() => copy(INSTALL)}
        >
          <span className={styles.prompt} aria-hidden>
            $
          </span>
          <code>{INSTALL}</code>
          <span className={styles.copyHint} aria-live="polite">
            {copyLabel()}
          </span>
        </button>
      </section>

      {children}

      <section className={styles.quickStart} aria-labelledby="quick-start">
        <p className={styles.eyebrow} id="quick-start">
          Quick start · try it
        </p>
        <FormPlayground />
      </section>
    </>
  )
}
