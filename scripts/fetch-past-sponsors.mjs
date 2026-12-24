/**
 * Collects past sponsors (no longer active) from Open Collective and GitHub
 * Sponsors into src/data/pastSponsors.json, which the /sponsors page reads.
 *
 * Usage:
 *   GITHUB_TOKEN=$(gh auth token) node scripts/fetch-past-sponsors.mjs
 *
 * GitHub Sponsors needs a token with the `read:user` scope, from the account
 * that receives the sponsorships. Without one, the GitHub entries already in
 * the JSON file are kept. Only public sponsorships are listed, and only public
 * profile fields are stored: no emails and no amounts.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const OUTPUT = join(ROOT, "src/data/pastSponsors.json")
const OPEN_COLLECTIVE_MEMBERS =
  "https://opencollective.com/react-hook-form/members/all.json"
const GITHUB_MAINTAINER = "bluebill1049"

const readExisting = () => {
  try {
    return JSON.parse(readFileSync(OUTPUT, "utf8")).sponsors
  } catch {
    return []
  }
}

async function fetchOpenCollective() {
  const res = await fetch(OPEN_COLLECTIVE_MEMBERS)
  if (!res.ok) throw new Error(`Open Collective: HTTP ${res.status}`)
  const members = await res.json()

  // One-time donors stay "active" forever, so a backer whose last payment is
  // over 13 months old also counts as past (yearly backers pay within 12).
  const cutoff = Date.now() - 13 * 30 * 24 * 60 * 60 * 1000
  const isPast = (m) =>
    !m.isActive ||
    !m.lastTransactionAt ||
    Date.parse(m.lastTransactionAt) < cutoff

  return members
    .filter((m) => m.role === "BACKER" && isPast(m))
    .filter((m) => m.name && m.name !== "Incognito")
    .sort((a, b) => b.totalAmountDonated - a.totalAmountDonated)
    .map((m) => ({
      name: m.name.trim(),
      url: m.website || m.profile,
      imgUrl: m.image || null,
      kind: m.type === "ORGANIZATION" ? "organization" : "individual",
      source: "opencollective",
    }))
}

const SPONSORSHIPS_QUERY = `
  query ($login: String!, $cursor: String) {
    user(login: $login) {
      sponsorshipsAsMaintainer(first: 100, after: $cursor, activeOnly: false) {
        pageInfo { hasNextPage endCursor }
        nodes {
          isActive
          privacyLevel
          sponsorEntity {
            __typename
            ... on User { login name avatarUrl url websiteUrl }
            ... on Organization { login name avatarUrl url websiteUrl }
          }
        }
      }
    }
  }
`

async function fetchGitHub(token) {
  const sponsors = []
  let cursor = null

  do {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: SPONSORSHIPS_QUERY,
        variables: { login: GITHUB_MAINTAINER, cursor },
      }),
    })
    const body = await res.json()
    if (body.errors) throw new Error(`GitHub: ${body.errors[0].message}`)

    const page = body.data.user.sponsorshipsAsMaintainer
    for (const { isActive, privacyLevel, sponsorEntity: s } of page.nodes) {
      if (isActive || privacyLevel !== "PUBLIC" || !s) continue
      sponsors.push({
        name: (s.name || s.login).trim(),
        url: s.websiteUrl || s.url,
        imgUrl: s.avatarUrl,
        kind: s.__typename === "Organization" ? "organization" : "individual",
        source: "github",
      })
    }
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
  } while (cursor)

  return sponsors
}

const key = (sponsor) => sponsor.name.toLowerCase().replace(/[^a-z0-9]/g, "")

const openCollective = await fetchOpenCollective()

let github
if (process.env.GITHUB_TOKEN) {
  try {
    github = await fetchGitHub(process.env.GITHUB_TOKEN)
  } catch (error) {
    console.warn(`${error.message}. Keeping the existing GitHub entries.`)
  }
} else {
  console.warn("GITHUB_TOKEN is not set. Keeping the existing GitHub entries.")
}
github ??= readExisting().filter((s) => s.source === "github")

// Someone who sponsored through both is listed once.
const seen = new Set()
const sponsors = [...openCollective, ...github].filter((sponsor) => {
  if (seen.has(key(sponsor))) return false
  seen.add(key(sponsor))
  return true
})

writeFileSync(
  OUTPUT,
  JSON.stringify({ updatedAt: new Date().toISOString(), sponsors }, null, 2) +
    "\n"
)
console.log(
  `Wrote ${sponsors.length} past sponsors (${openCollective.length} from Open Collective, ${github.length} from GitHub).`
)
