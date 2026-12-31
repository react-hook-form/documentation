import Link from "next/link"
import styles from "./NewYearBanner.module.css"

const DISMISSED_KEY = "rhf-new-year-2027-dismissed"

const github = (id: number, login: string) => ({
  name: login,
  url: `https://github.com/${login}`,
  avatar: `https://avatars.githubusercontent.com/u/${id}?s=64`,
})

const PEOPLE = [
  {
    ...github(302437, "ccheney"),
    name: "Chris Cheney",
    role: "backer",
  },
  {
    name: "Miyamae Yuya",
    url: "https://opencollective.com/miyamae-yuya",
    avatar:
      "https://images.opencollective.com/miyamae-yuya/e8218bf/avatar/64.png",
    role: "backer",
  },
  ...[
    github(12913947, "kotarella1110"),
    github(34934510, "keiya01"),
    github(14857042, "AyumiKai"),
    github(84620852, "maxymlyskov"),
    github(64079946, "dfedoryshchev"),
    github(86667412, "candymask0712"),
  ].map((person) => ({ ...person, role: "contributor" })),
]

export const restoreDismissed = `try{if(localStorage.getItem("${DISMISSED_KEY}"))document.documentElement.dataset.newYear="dismissed"}catch{}`

const dismiss = () => {
  document.documentElement.dataset.newYear = "dismissed"
  try {
    localStorage.setItem(DISMISSED_KEY, "1")
  } catch {}
}

export default function NewYearBanner() {
  return (
    <aside className={styles.banner} aria-label="Announcement">
      <ul className={styles.people}>
        {PEOPLE.map(({ name, url, avatar, role }) => (
          <li key={url}>
            <a
              href={url}
              target="_blank"
              rel={
                role === "backer"
                  ? "noopener noreferrer nofollow sponsored"
                  : "noopener noreferrer"
              }
              title={`${name}, ${role}`}
            >
              <img
                src={avatar}
                alt={`${name}, ${role}`}
                width={28}
                height={28}
              />
            </a>
          </li>
        ))}
      </ul>
      <p>
        <span aria-hidden>🎉</span> Happy New Year, 2027!{" "}
        <Link href="/#new-year-2027">
          Celebrate our sponsors<span> and contributors</span> →
        </Link>
      </p>
      <button type="button" aria-label="Dismiss announcement" onClick={dismiss}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </aside>
  )
}
