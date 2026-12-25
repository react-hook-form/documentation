export const reportPath = "/csp-report"

const reportGroup = "csp"

export const directives = {
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "https://cdn.carbonads.com",
    "https://srv.carbonads.net",
  ],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "https:"],
  "font-src": ["'self'"],
  "connect-src": [
    "'self'",
    "https://z2ckvvt2qa-dsn.algolia.net",
    "https://api.github.com",
    "https://srv.carbonads.net",
  ],
  "frame-src": ["https://www.youtube.com", "https://www.youtube-nocookie.com"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'self'"],
  "report-uri": [reportPath],
  "report-to": [reportGroup],
}

export const contentSecurityPolicy = Object.entries(directives)
  .map(([name, sources]) => `${name} ${sources.join(" ")}`)
  .join("; ")

export const reportingEndpoints = `${reportGroup}="${reportPath}"`
