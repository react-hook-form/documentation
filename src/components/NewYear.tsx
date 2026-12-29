import { useEffect, useRef } from "react"
import Link from "next/link"
import clsx from "clsx"
import styles from "./NewYear.module.css"

interface Sponsor {
  name: string
  url: string
  imgUrl: string | null
}

export interface NewYearProps {
  supporting: Sponsor[]
  individuals: Sponsor[]
  contributors: [id: string, login: string][]
}

const CONFETTI_KEY = "rhf-new-year-2027-confetti"

const ExternalIcon = () => (
  <svg viewBox="0 0 24 24" className={styles.external} aria-hidden>
    <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </svg>
)

const SponsorChips = ({
  sponsors,
  individual = false,
}: {
  sponsors: Sponsor[]
  individual?: boolean
}) => (
  <ul className={styles.chips}>
    {sponsors.map(({ name, url, imgUrl }) => (
      <li key={name}>
        <a
          href={url}
          target="_blank"
          rel={
            individual
              ? "noopener noreferrer nofollow sponsored"
              : "noopener noreferrer"
          }
          className={clsx(styles.chip, individual && styles.individual)}
        >
          {imgUrl ? (
            <img src={imgUrl} alt="" width={32} height={32} loading="lazy" />
          ) : (
            <span className={styles.initial} aria-hidden>
              {name.charAt(0)}
            </span>
          )}
          {name}
        </a>
      </li>
    ))}
  </ul>
)

export default function NewYear({
  supporting,
  individuals,
  contributors,
}: NewYearProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (
      !canvas ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return

    let visible = false
    let stop: (() => void) | undefined

    const play = async () => {
      const { default: celebrate } = await import("./utils/celebrate")
      if (!visible || stop) return
      let played = false
      try {
        played = !!sessionStorage.getItem(CONFETTI_KEY)
        sessionStorage.setItem(CONFETTI_KEY, "1")
      } catch {}
      stop = celebrate(canvas, !played)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          visible = false
          stop?.()
          stop = undefined
        } else if (!visible && entry.intersectionRatio >= 0.3) {
          visible = true
          play().catch(() => {})
        }
      },
      { threshold: [0, 0.3] }
    )
    observer.observe(canvas)

    return () => {
      visible = false
      observer.disconnect()
      stop?.()
    }
  }, [])

  return (
    <section
      id="new-year-2027"
      className={styles.root}
      aria-labelledby="new-year-heading"
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />

      <header className={styles.header}>
        <p className={styles.eyebrow}>
          Happy New Year <span aria-hidden>/</span> 2027
        </p>
        <h2 id="new-year-heading" className={styles.title}>
          Thank you, sponsors<span>.</span>
        </h2>
        <p className={styles.lead}>
          React Hook Form exists because of you. Thank you for making it
          possible to keep this project free, independent and open source.
        </p>
      </header>

      <ul className={styles.majors}>
        <li>
          <a
            href="https://elevenlabs.io/"
            target="_blank"
            rel="noopener noreferrer"
            className={clsx(styles.major, styles.elevenlabs)}
          >
            <img src="/images/elevenlabs-avatar.svg" alt="" />
            <span>ElevenLabs</span>
            <ExternalIcon />
          </a>
        </li>
        <li>
          <a
            href="https://www.follower24.de/"
            target="_blank"
            rel="noopener noreferrer"
            className={clsx(styles.major, styles.follower24)}
          >
            <img
              src="https://images.opencollective.com/follower24/00297f8/avatar/512.png"
              alt="follower24"
            />
            <ExternalIcon />
          </a>
        </li>
      </ul>

      {supporting.length > 0 && (
        <>
          <h3 className={styles.tier}>Supporting sponsors</h3>
          <SponsorChips sponsors={supporting} />
        </>
      )}
      {individuals.length > 0 && (
        <>
          <h3 className={styles.tier}>Individual backers</h3>
          <SponsorChips sponsors={individuals} individual />
        </>
      )}

      <p className={styles.links}>
        <Link href="/sponsors">Meet all our sponsors →</Link>
        <a
          href="https://opencollective.com/react-hook-form"
          target="_blank"
          rel="noopener noreferrer"
        >
          Become a sponsor ↗
        </a>
      </p>

      <div className={styles.community}>
        <ul className={styles.wall}>
          {contributors.map(([id, login]) => (
            <li key={id}>
              <a
                href={`https://github.com/${login}`}
                target="_blank"
                rel="noopener noreferrer"
                title={login}
              >
                <img
                  src={`https://avatars.githubusercontent.com/u/${id}?s=96`}
                  alt={login}
                  width={48}
                  height={48}
                  loading="lazy"
                />
              </a>
            </li>
          ))}
        </ul>
        <div className={styles.message}>
          <h3>To every contributor, thank you.</h3>
          <p>
            To everyone who contributed code, improved documentation, reported
            bugs or helped fellow developers: thank you for making React Hook
            Form better for everyone.
          </p>
          <p>Here’s to another year of building together.</p>
          <p className={styles.signature}>— The React Hook Form team</p>
          <Link href="/contributors">Meet the contributors →</Link>
        </div>
      </div>
    </section>
  )
}
