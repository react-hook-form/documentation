import styles from "./sponsorsList.module.css"

const sponsors: {
  name: string
  url: string
  logo: string
  invertOnLight?: boolean
}[] = [
  {
    name: "ElevenLabs",
    url: "https://elevenlabs.io/",
    logo: "/images/elevenlabs-avatar.svg",
    invertOnLight: true,
  },
  {
    name: "follower24",
    url: "https://www.follower24.de/",
    logo: "https://images.opencollective.com/follower24/00297f8/avatar/256.png?height=256",
  },
]

export function SponsorsList() {
  return (
    <section className={styles.root} aria-labelledby="sponsors-heading">
      <p className={styles.eyebrow}>Sponsors</p>
      <h2 id="sponsors-heading" className={styles.title}>
        Supported and backed by
      </h2>
      <p className={styles.lead}>
        React Hook Form is free and open source, sustained by the companies and
        individuals who sponsor its development.
      </p>

      <ul className={styles.grid}>
        {sponsors.map(({ name, url, logo, invertOnLight }) => (
          <li key={name}>
            <a
              className={styles.card}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                className={
                  invertOnLight
                    ? `${styles.logo} ${styles.invertOnLight}`
                    : styles.logo
                }
                src={logo}
                alt=""
              />
              <span className={styles.name}>{name}</span>
            </a>
          </li>
        ))}
        <li>
          <a
            className={`${styles.card} ${styles.add}`}
            href="https://opencollective.com/react-hook-form"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className={styles.plus} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22">
                <path
                  d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className={styles.name}>Become a sponsor</span>
          </a>
        </li>
      </ul>
    </section>
  )
}
