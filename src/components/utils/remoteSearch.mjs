const SITE_HOSTS = new Set(["react-hook-form.com", "www.react-hook-form.com"])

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
