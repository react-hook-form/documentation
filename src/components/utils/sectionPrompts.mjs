const SITE_URL = "https://react-hook-form.com"
const MAX_PROMPT_LENGTH = 8000

export const ASSISTANTS = [
  { name: "ChatGPT", url: "https://chatgpt.com/?q=" },
  { name: "Claude", url: "https://claude.ai/new?q=" },
]

export const SECTION_TASKS = [
  {
    label: "Explain this section",
    prompt:
      "Explain this section of the React Hook Form docs. Include a short example and the common mistakes to avoid.",
  },
  {
    label: "Help me debug this API",
    prompt: `Help me debug code that uses this React Hook Form API. First ask me for my code and the error or behavior I see. Known symptoms and fixes are in ${SITE_URL}/troubleshooting-full.json.`,
  },
  {
    label: "Generate a TypeScript example",
    prompt:
      "Write a minimal, complete TypeScript example of this React Hook Form API that I can paste into a React project.",
  },
  {
    label: "Compare with another API",
    prompt: `Compare this React Hook Form API with another one and explain when to use each. First ask me which API to compare it with. ${SITE_URL}/api-index.json lists them all.`,
  },
]

/**
 * @param {string} prompt
 * @param {{ slug: string, id: string, title: string, markdown?: string }} section
 * @returns {string}
 */
export function encodeSectionPrompt(prompt, { slug, id, title, markdown }) {
  if (markdown) {
    const inline = encodeURIComponent(`${prompt}\n\n${markdown}`)
    if (inline.length <= MAX_PROMPT_LENGTH) return inline
  }
  return encodeURIComponent(
    `${prompt}\n\nRead ${SITE_URL}${slug}.md and focus only on the "${title}" section (${SITE_URL}${slug}#${id}).`
  )
}
