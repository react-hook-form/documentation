import { useState } from "react"
import Seo from "../components/seo"
import PageHeader from "../components/PageHeader"
import Footer from "../components/Footer"
import ContributionGuide from "../components/ContributionGuide"
import ContributorGrid, { contributors } from "../components/ContributorGrid"
import cards from "../styles/cards.module.css"
import resources from "../components/ResourceList.module.css"
import SegmentedControl from "../components/SegmentedControl"

export default function Contributors() {
  const [query, setQuery] = useState("")
  const [layout, setLayout] = useState<"grid" | "list">("grid")
  const search = query.trim().replace(/^@/, "").toLowerCase()
  const matches = contributors.filter(([, login]) =>
    login.toLowerCase().includes(search)
  )
  return (
    <>
      <Seo
        title="Contributors"
        description="Meet the people who contribute to React Hook Form, its documentation, website, resolvers and DevTools."
      />
      <div className={cards.page}>
        <PageHeader
          eyebrow="Community"
          title="Contributors"
          lead="React Hook Form is made possible by amazing people around the world. Thank you for every contribution, big or small. ❤️"
        />
        <main>
          <div className={resources.toolbar}>
            <label className={resources.search}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                aria-label="Search by GitHub username"
                placeholder="Search contributors…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <p className={resources.count} aria-live="polite">
              {search && `${matches.length} of `}
              {contributors.length} contributors
            </p>
            <SegmentedControl
              label="Layout"
              options={[
                { value: "grid", label: "Grid" },
                { value: "list", label: "List" },
              ]}
              value={layout}
              onChange={setLayout}
            />
          </div>
          {matches.length ? (
            <ContributorGrid people={matches} layout={layout} />
          ) : (
            <p className={resources.empty}>
              No matching usernames. Try a shorter search.
            </p>
          )}
          <ContributionGuide directory />
        </main>
        <Footer />
      </div>
    </>
  )
}
