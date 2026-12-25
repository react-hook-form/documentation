const MAX_REPORTS = 10
const MAX_VALUE_LENGTH = 200

/**
 * @param {unknown} value
 * @returns {string}
 */
function text(value) {
  return typeof value === "string" ? value.slice(0, MAX_VALUE_LENGTH) : ""
}

/**
 * @param {unknown} value
 * @param {string} siteHost
 * @returns {string}
 */
function source(value, siteHost) {
  if (typeof value !== "string" || !value) return ""
  if (!URL.canParse(value)) return text(value.split(/[?#]/)[0])
  const url = new URL(value)
  if (!/^https?:$/.test(url.protocol)) return url.protocol
  return text(url.host === siteHost ? url.pathname : url.origin)
}

/**
 * @param {unknown} value
 * @returns {Record<string, unknown>}
 */
function record(value) {
  return value && typeof value === "object"
    ? /** @type {Record<string, unknown>} */ (value)
    : {}
}

/**
 * @param {string} body
 * @returns {Record<string, unknown>[]}
 */
function readViolations(body) {
  /** @type {unknown} */
  let parsed
  try {
    parsed = JSON.parse(body)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return [record(record(parsed)["csp-report"])]
  return parsed
    .map(record)
    .filter(({ type }) => type === "csp-violation")
    .map((report) => record(report.body))
}

/**
 * @param {string} body
 * @param {string} siteHost
 * @returns {{ page: string, directive: string, blocked: string, source: string, line: number | null }[]}
 */
export function readCspReports(body, siteHost) {
  return readViolations(body)
    .slice(0, MAX_REPORTS)
    .flatMap((violation) => {
      const page = violation.documentURL ?? violation["document-uri"]
      if (typeof page !== "string" || !URL.canParse(page)) return []
      if (new URL(page).host !== siteHost) return []

      const file = source(
        violation.sourceFile ?? violation["source-file"],
        siteHost
      )
      if (/^[\w-]*extension:?$/.test(file)) return []

      const line = violation.lineNumber ?? violation["line-number"]
      return [
        {
          page: source(page, siteHost),
          directive: text(
            violation.effectiveDirective ??
              violation["effective-directive"] ??
              violation["violated-directive"]
          ),
          blocked: source(
            violation.blockedURL ?? violation["blocked-uri"],
            siteHost
          ),
          source: file,
          line: typeof line === "number" ? line : null,
        },
      ]
    })
}
