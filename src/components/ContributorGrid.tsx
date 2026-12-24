import accounts from "../data/contributors.json"
import styles from "./ContributorGrid.module.css"

export const contributors = Object.entries(accounts).sort(([, a], [, b]) =>
  a.localeCompare(b, "en", { sensitivity: "base" })
)

export default function ContributorGrid({
  people,
  preview = false,
  layout = "grid",
}: {
  people: typeof contributors
  preview?: boolean
  layout?: "grid" | "list"
}) {
  return (
    <ul className={preview ? styles.preview : styles[layout]}>
      {people.map(([id, login]) => (
        <li key={id}>
          <a
            className={preview ? undefined : styles.card}
            href={`https://github.com/${login}`}
            title={login}
          >
            <img
              src={`https://avatars.githubusercontent.com/u/${id}?s=128`}
              width={64}
              height={64}
              alt={preview ? login : ""}
              loading="lazy"
            />
            {!preview && <span className={styles.name}>{login}</span>}
          </a>
        </li>
      ))}
    </ul>
  )
}
