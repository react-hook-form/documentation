/**
 * Collects sponsors from Open Collective and GitHub Sponsors into
 * src/data/sponsors.json, which the /sponsors page reads.
 *
 * Usage:
 *   GITHUB_TOKEN=$(gh auth token) pnpm sponsors:fetch
 *
 * Each sponsor gets a `rank`: their position when everyone is sorted by the
 * total they have given, adding both platforms together. Amounts are used to
 * sort and are never written to the file. Only public profile fields are
 * stored: no emails.
 *
 * GitHub Sponsors needs a token with the `read:user` scope, from the account
 * that receives the sponsorships. Without one, the GitHub entries already in
 * the file are kept and ranked after the Open Collective ones. Only public
 * sponsorships are listed.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const OUTPUT = join(ROOT, "src/data/sponsors.json")
const OPEN_COLLECTIVE_MEMBERS =
  "https://opencollective.com/react-hook-form/members/all.json"
const GITHUB_MAINTAINER = "bluebill1049"

// GitHub's matching fund pays into the collective; it isn't a sponsor to list.
const NOT_SPONSORS = new Set(["incognito", "githubsponsors"])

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
  const cutoff = Date.now() - 13 * 30 * 24 * 60 * 60 * 1000
  const isCurrent = (m) =>
    m.isActive &&
    m.lastTransactionAt &&
    Date.parse(m.lastTransactionAt) >= cutoff

  return members
    .filter((m) => m.role === "BACKER" && m.name?.trim())
    .map((m) => ({
      name: m.name.trim(),
      url: m.website || m.profile,
      imgUrl: m.image || null,
      kind: m.type === "ORGANIZATION" ? "organization" : "individual",
      source: "opencollective",
      active: Boolean(isCurrent(m)),
      total: m.totalAmountDonated || 0,
    }))
}

const SPONSORS_QUERY = `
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

const LIFETIME_QUERY = `
  query ($login: String!, $cursor: String) {
    user(login: $login) {
      lifetimeReceivedSponsorshipValues(first: 100, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          amountInCents
          sponsor {
            ... on User { login }
            ... on Organization { login }
          }
        }
      }
    }
  }
`

async function queryAllPages(token, query, field) {
  const nodes = []
  let cursor = null
  do {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        variables: { login: GITHUB_MAINTAINER, cursor },
      }),
    })
    const body = await res.json()
    if (body.errors) throw new Error(`GitHub: ${body.errors[0].message}`)

    const page = body.data.user[field]
    nodes.push(...page.nodes)
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
  } while (cursor)
  return nodes
}

async function fetchGitHub(token) {
  const [sponsorships, lifetime] = await Promise.all([
    queryAllPages(token, SPONSORS_QUERY, "sponsorshipsAsMaintainer"),
    queryAllPages(token, LIFETIME_QUERY, "lifetimeReceivedSponsorshipValues"),
  ])
  const totals = new Map(
    lifetime
      .filter((v) => v.sponsor?.login)
      .map((v) => [v.sponsor.login, v.amountInCents / 100])
  )

  return sponsorships
    .filter((s) => s.privacyLevel === "PUBLIC" && s.sponsorEntity)
    .map(({ isActive, sponsorEntity: s }) => ({
      name: (s.name || s.login).trim(),
      url: s.websiteUrl || s.url,
      imgUrl: s.avatarUrl,
      kind: s.__typename === "Organization" ? "organization" : "individual",
      source: "github",
      active: isActive,
      total: totals.get(s.login) ?? 0,
    }))
}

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
