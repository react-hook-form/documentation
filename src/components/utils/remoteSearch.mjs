const SITE_HOSTS = new Set(["react-hook-form.com", "www.react-hook-form.com"])

const PRIVATE_PATTERNS = [
  /\b[a-z][a-z\d+.-]*:\/\/\S+/gi,
  /[^\s@'"<>()]+@[^\s@'"<>()]+\.[a-z]{2,}/gi,
  /\beyJ[\w-]+(?:\.[\w-]+)*/g,
  /\b(?:set-)?cookie["']?\s*[:=].*/gi,
  /["']?[\w-]*(?:password|passwd|passphrase|pwd|secret|token|api[_-]?key|private[_-]?key|authorization|credentials?|session[_-]?id)[\w-]*["']?\s*[:=]\s*(?!(?:string|number|boolean|undefined|null|unknown|any|true|false)(?:[\s;,|})\]]|$))(?:"[^"]*"?|'[^']*'?|(?:(?:bearer|basic|digest|token)\s+)?\S+)/gi,
  /\bbearer\s+(?!token\b)\S+/gi,
  /\bbasic\s+(?=\S*[\d=])[\w+/=-]{8,}/gi,
  /(?:\b[a-z]:)?[\\/](?:users|home|var|private|tmp|root|mnt|opt)[\\/][^\s'"()]+/gi,
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  /\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{20,}/gi,
  /\+?\b\d(?:[ -]?\d){5,}\b/g,
]

/**
 * @param {string} query
 * @returns {string}
 */
export function removePrivateData(query) {
  return PRIVATE_PATTERNS.reduce(
    (text, pattern) => text.replace(pattern, " "),
    query
  )
    .replace(/(["'])\s*\1/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * @param {unknown} url
 * @returns {string | null}
 */
export function getSitePath(url) {
  if (typeof url !== "string" || !URL.canParse(url)) return null
  const { protocol, host, pathname, hash } = new URL(url)
  const isSitePage =
    protocol === "https:" && SITE_HOSTS.has(host) && !pathname.startsWith("//")
  return isSitePage ? `${pathname}${hash}` : null
}
