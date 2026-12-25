import { SITE_URL } from "../seo"
import { getSection } from "./markdownSections.mjs"

export async function readSection(slug: string, id: string) {
  const headings = Array.from(
    document.querySelectorAll("#docs-content [data-toc]")
  )
  const index = headings.findIndex((heading) => heading.id === id)
  const response = await fetch(`${slug}.md`)
  if (!response.ok) throw new Error(response.statusText)
  return getSection(await response.text(), index, `${SITE_URL}${slug}#${id}`)
}
