/**
 * Collects sponsors from Open Collective and GitHub Sponsors into
 * src/data/sponsors.json, which the /sponsors page reads.
 *
 * Usage:
 *   GITHUB_TOKEN=$(gh auth token) pnpm sponsors:fetch <github-export.csv>
 *
 * The CSV is the "all time" export from GitHub Sponsors (Your sponsors >
 * Export). It holds sponsor emails, so keep it out of the repository: only the
 * public profile fields read from the GitHub API are written. The token only
 * reads public profiles and needs no scopes. Without the CSV, the GitHub
 * entries already in the file are kept and ranked after the Open Collective
 * ones.
 *
 * Each sponsor gets a `rank`: their position when everyone is sorted by the
 * total they have given, adding both platforms together. Amounts are used to
 * sort and are never written to the file. Private sponsorships are skipped.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const OUTPUT = join(ROOT, "src/data/sponsors.json")
const OPEN_COLLECTIVE_MEMBERS =
  "https://opencollective.com/react-hook-form/members/all.json"
const DAY = 24 * 60 * 60 * 1000

// GitHub's matching fund pays into the collective; it isn't a sponsor to list.
const NOT_SPONSORS = new Set(["incognito", "githubsponsors"])

// Sponsors write their own website field: keep only real web links, so a
// value like `javascript:` can never reach the page.
const webUrl = (value, fallback) => {
  try {
    const url = new URL(value)
    return /^https?:$/.test(url.protocol) ? url.href : fallback
  } catch {
    return fallback
  }
}

const key = (sponsor) => sponsor.name.toLowerCase().replace(/[^a-z0-9]/g, "")

const readExisting = () => {
  try {
    const { current = [], past = [] } = JSON.parse(readFileSync(OUTPUT, "utf8"))
    return [
      ...current.map((s) => ({ ...s, active: true })),
      ...past.map((s) => ({ ...s, active: false })),
    ]
  } catch {
    return []
  }
}

async function fetchOpenCollective() {
  const res = await fetch(OPEN_COLLECTIVE_MEMBERS)
  if (!res.ok) throw new Error(`Open Collective: HTTP ${res.status}`)
  const members = await res.json()

  // One-time donors stay "active" forever, so a backer whose last payment is
  // over 13 months old counts as past (yearly backers pay within 12).
  const cutoff = Date.now() - 395 * DAY
  const isCurrent = (m) =>
    m.isActive &&
    m.lastTransactionAt &&
    Date.parse(m.lastTransactionAt) >= cutoff

  return members
    .filter((m) => m.role === "BACKER" && m.name?.trim())
    .map((m) => ({
      name: m.name.trim(),
      url: webUrl(m.website, m.profile),
      imgUrl: m.image || null,
      kind: m.type === "ORGANIZATION" ? "organization" : "individual",
      source: "opencollective",
      active: Boolean(isCurrent(m)),
      total: m.totalAmountDonated || 0,
    }))
}

// Parses RFC 4180 CSV: quoted fields may hold commas, quotes and newlines.
const parseCsv = (text) => {
  const rows = [[]]
  let field = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') field += text[i++]
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      rows.at(-1).push(field)
      field = ""
    } else if (char === "\n") {
      rows.at(-1).push(field.replace(/\r$/, ""))
      rows.push([])
      field = ""
    } else field += char
  }
  if (field || rows.at(-1).length) rows.at(-1).push(field)
  const [header, ...records] = rows.filter((row) => row.some(Boolean))
  return records.map((row) =>
    Object.fromEntries(header.map((name, i) => [name, row[i] ?? ""]))
  )
}

const dollars = (value) => Number(value.replace(/[$,]/g, "")) || 0

async function fetchProfile(login, token) {
  const res = await fetch(`https://api.github.com/users/${login}`, {
    headers: token ? { Authorization: `bearer ${token}` } : {},
  })
  if (res.status === 404) return null // the account was deleted
  if (!res.ok) throw new Error(`GitHub: HTTP ${res.status} for ${login}`)
  return res.json()
}

async function readGitHubExport(path, token) {
  const sponsors = new Map()
  for (const row of parseCsv(readFileSync(path, "utf8"))) {
    const login = row["Sponsor Handle"]
    const sponsor = sponsors.get(login) ?? {
      login,
      total: 0,
      lastPaid: 0,
      yearly: false,
      public: true,
    }
    sponsor.total += dollars(row["Processed Amount"])
    sponsor.lastPaid = Math.max(
      sponsor.lastPaid,
      Date.parse(row["Transaction Date"])
    )
    sponsor.yearly ||= row["Is Yearly?"] === "true"
    // Anyone who ever sponsored privately stays private.
    sponsor.public &&= row["Is Public?"] === "true"
    sponsors.set(login, sponsor)
  }

  // Monthly sponsors pay every month, yearly ones every year: allow for late
  // payments.
  const isCurrent = ({ lastPaid, yearly }) =>
    Date.now() - lastPaid < (yearly ? 395 : 45) * DAY

  const result = []
  for (const sponsor of sponsors.values()) {
    if (!sponsor.public) continue
    const profile = await fetchProfile(sponsor.login, token)
    if (!profile) continue
    const blog = profile.blog?.trim()
    result.push({
      name: (profile.name || profile.login).trim(),
      url: webUrl(
        blog && !/^[a-z][a-z0-9+.-]*:/i.test(blog) ? `https://${blog}` : blog,
        profile.html_url
      ),
      imgUrl: profile.avatar_url,
      kind: profile.type === "Organization" ? "organization" : "individual",
      source: "github",
      active: isCurrent(sponsor),
      total: sponsor.total,
    })
  }
  return result
}

const openCollective = await fetchOpenCollective()

const csvPath = process.argv[2]
let github
if (csvPath) {
  github = await readGitHubExport(csvPath, process.env.GITHUB_TOKEN)
} else {
  console.warn(
    "No GitHub Sponsors export given. Keeping the existing GitHub entries."
  )
}
// Without fresh amounts, kept entries sort after everyone with a known total.
github ??= readExisting()
  .filter((s) => s.source === "github")
  .sort((a, b) => a.rank - b.rank)
  .map(({ rank, ...s }) => ({ ...s, total: -rank }))

// Someone who gave through both platforms is listed once, with both totals
// added together, and is current if either sponsorship is.
const byKey = new Map()
for (const sponsor of [...openCollective, ...github]) {
  if (NOT_SPONSORS.has(key(sponsor))) continue
  const existing = byKey.get(key(sponsor))
  if (!existing) {
    byKey.set(key(sponsor), { ...sponsor })
    continue
  }
  existing.total += Math.max(sponsor.total, 0)
  existing.active ||= sponsor.active
  existing.imgUrl ??= sponsor.imgUrl
}

const ranked = [...byKey.values()]
  .sort((a, b) => b.total - a.total)
  .map(({ total, active, ...sponsor }, index) => ({
    sponsor: { ...sponsor, rank: index + 1 },
    active,
  }))

const current = ranked.filter((s) => s.active).map((s) => s.sponsor)
const past = ranked.filter((s) => !s.active).map((s) => s.sponsor)

writeFileSync(
  OUTPUT,
  JSON.stringify(
    { updatedAt: new Date().toISOString(), current, past },
    null,
    2
  ) + "\n"
)
console.log(
  `Wrote ${current.length} current and ${past.length} past sponsors (${openCollective.length} from Open Collective, ${github.length} from GitHub).`
)
