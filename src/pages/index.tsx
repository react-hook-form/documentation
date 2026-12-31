import Seo, { SITE_URL } from "../components/seo"
import Home from "../components/HomePage"
import home from "../data/home"
import accounts from "../data/contributors.json"
import type { NewYearProps } from "../components/NewYear"
import { getStaticProps as getSponsorProps } from "./sponsors"

const DAY = 86_400_000
const WALL_SIZE = 48

export const getStaticProps = async () => {
  let monthlyDownloads = 0
  try {
    const res = await fetch(
      "https://api.npmjs.org/downloads/point/last-month/react-hook-form"
    )
    const data = (await res.json()) as { downloads: number }
    monthlyDownloads = data.downloads || 0
  } catch {}

  const { props: sponsors } = await getSponsorProps()
  const people = Object.entries(accounts)
  const stride = Math.ceil(people.length / WALL_SIZE)
  const offset = Math.floor(Date.now() / DAY) % stride
  const newYear: NewYearProps = {
    supporting: sponsors.supportingSponsors,
    individuals: sponsors.individualSponsors,
    contributors: Array.from(
      { length: WALL_SIZE },
      (_, index) => people[(offset + index * stride) % people.length]
    ),
  }

  return {
    props: { monthlyDownloads, newYear },
    revalidate: 86400,
  }
}

// Identifies the npm package and repository the site documents.
const softwareSourceCodeSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: "React Hook Form",
  description: home.description,
  url: SITE_URL,
  codeRepository: "https://github.com/react-hook-form/react-hook-form",
  programmingLanguage: ["TypeScript", "JavaScript"],
  runtimePlatform: "React",
  license: "https://opensource.org/licenses/MIT",
  sameAs: ["https://www.npmjs.com/package/react-hook-form"],
}

const IndexPage = ({
  monthlyDownloads,
  newYear,
}: {
  monthlyDownloads: number
  newYear: NewYearProps
}) => (
  <>
    <Seo
      title={home.title}
      description={home.description}
      jsonLd={[softwareSourceCodeSchema]}
    />
    <Home monthlyDownloads={monthlyDownloads} newYear={newYear} />
  </>
)

export default IndexPage
