import styles from "./V8Notice.module.css"

export default function StatusNotice({
  status,
  since,
}: {
  status: string
  since: string | null
}) {
  if (status !== "beta" && status !== "unreleased") return null

  return (
    <aside className={styles.notice} aria-label={`Status: ${status}`}>
      <span className={styles.badge}>{status}</span>
      <p>
        {status === "beta"
          ? "This API is in beta, so its behavior may change."
          : `This API isn’t released yet.${since ? ` It requires React Hook Form v${since} or later.` : ""}`}
      </p>
    </aside>
  )
}
