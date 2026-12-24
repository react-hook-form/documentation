import CtaCard from "./CtaCard"
const CodeIcon = (
  <svg viewBox="0 0 16 16">
    <path d="M4.72 3.22a.75.75 0 011.06 1.06L2.06 8l3.72 3.72a.75.75 0 11-1.06 1.06L.47 8.53a.75.75 0 010-1.06l4.25-4.25zm6.56 0a.75.75 0 10-1.06 1.06L13.94 8l-3.72 3.72a.75.75 0 101.06 1.06l4.25-4.25a.75.75 0 000-1.06l-4.25-4.25z" />
  </svg>
)

const CONTRIBUTING_URL =
  "https://github.com/react-hook-form/react-hook-form/blob/master/CONTRIBUTING.md"

export default function ContributionGuide({
  directory = false,
}: {
  directory?: boolean
}) {
  return (
    <CtaCard
      icon={CodeIcon}
      title={directory ? "Get involved" : "Become a contributor"}
      description="React Hook Form is built in the open. Bug fixes, docs, translations and ideas are all welcome."
      href={CONTRIBUTING_URL}
      label={directory ? "Become a contributor" : "Read the guide"}
    />
  )
}
