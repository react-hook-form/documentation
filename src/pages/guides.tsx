import guides from "../data/guides.json"
import DocPageActions from "../components/DocPageActions"
import Link from "next/link"
import Seo from "../components/seo"
import Footer from "../components/Footer"
import PageHeader from "../components/PageHeader"
import DirectoryCards from "../components/DirectoryCards"
import cards from "../styles/cards.module.css"
import styles from "../components/ResourcePage.module.css"
import journey from "../components/GuideJourney.module.css"

const STEPS = [
  { href: "#start", title: "Start here", description: "Learn the foundations" },
  {
    href: "#patterns",
    title: "Build a form",
    description: "Solve everyday problems",
  },
  {
    href: "#integrations",
    title: "Integrate your stack",
    description: "Connect schemas & UI",
  },
  {
    href: "#advanced",
    title: "Go deeper",
    description: "Explore advanced patterns",
  },
]

export default function Guides() {
  return (
    <>
      <Seo
        hasMarkdown
        title="React Hook Form Guides"
        description="Learn React Hook Form with a practical path from form fundamentals to validation, server errors, integrations, testing, and advanced patterns."
      />
      <div className={cards.page}>
        <PageHeader
          eyebrow="Guides"
          title="Build better forms"
          lead="Follow a learning path or jump to the problem you need to solve. Start with the foundations, then explore integrations and advanced patterns."
        />
        <main>
          <nav className={journey.journey} aria-label="Explore guides">
            <ol className={journey.steps}>
              {STEPS.map((step, index) => (
                <li key={step.href}>
                  <a href={step.href} className={journey.step}>
                    <span className={journey.number} aria-hidden>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className={journey.stepText}>
                      <strong>{step.title}</strong>
                      <span>{step.description}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
            <p className={journey.aside}>
              Working with an AI assistant?{" "}
              <a href="#ai">Use the docs with AI</a>
            </p>
          </nav>
          <section className={styles.section} aria-labelledby="start">
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>Recommended starting points</p>
              <h2 id="start" data-toc={guides.start.heading}>
                {guides.start.heading}
              </h2>
              <p>
                New to React Hook Form? Start here. For function signatures and
                options, keep the <Link href="/docs">API reference</Link> handy.
              </p>
            </div>
            <DirectoryCards items={guides.start.items} />
          </section>
          <section className={styles.section} aria-labelledby="patterns">
            <div className={styles.sectionHeading}>
              <h2 id="patterns" data-toc={guides.patterns.heading}>
                {guides.patterns.heading}
              </h2>
              <p>
                Put the APIs together with practical examples for common
                workflows. For quick answers about form behavior, check the{" "}
                <Link href="/faqs">FAQs</Link>.
              </p>
            </div>
            <DirectoryCards items={guides.patterns.items} />
          </section>
          <section className={styles.section} aria-labelledby="integrations">
            <div className={styles.sectionHeading}>
              <h2 id="integrations" data-toc={guides.integrations.heading}>
                {guides.integrations.heading}
              </h2>
              <p>
                Connect validation libraries, frameworks, and UI components.
                Browse <Link href="/integrations">all integration guides</Link>{" "}
                for more examples.
              </p>
            </div>
            <DirectoryCards items={guides.integrations.items} />
          </section>
          <section className={styles.section} aria-labelledby="advanced">
            <div className={styles.sectionHeading}>
              <h2 id="advanced" data-toc={guides.advanced.heading}>
                {guides.advanced.heading}
              </h2>
              <p>
                Ready for larger forms or a library upgrade? Continue with
                advanced patterns, migration guidance, and community examples.
              </p>
            </div>
            <DirectoryCards items={guides.advanced.items} />
          </section>
          <section className={styles.section} aria-labelledby="ai">
            <div className={styles.sectionHeading}>
              <h2 id="ai">Use the docs with AI</h2>
              <p>
                Copy this guide list or give your assistant the{" "}
                <a href="/llms.txt">documentation index</a> to find individual
                Markdown pages. For debugging, start with the{" "}
                <a href="/troubleshooting.md">troubleshooting guide</a>.
              </p>
              <DocPageActions slug="/guides" />
            </div>
          </section>
        </main>
        <Footer />
      </div>
    </>
  )
}
