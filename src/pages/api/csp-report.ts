import type { NextApiRequest, NextApiResponse } from "next"
import { readCspReports } from "@/components/utils/cspReports.mjs"

const REPORT_TYPES = ["application/csp-report", "application/reports+json"]

export const config = {
  api: { bodyParser: { sizeLimit: "64kb" } },
  maxDuration: 5,
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store")
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST")
    res.status(405).end()
    return
  }

  const type = req.headers["content-type"]?.split(";")[0].trim().toLowerCase()
  if (!type || !REPORT_TYPES.includes(type)) {
    res.status(415).end()
    return
  }

  const body = typeof req.body === "string" ? req.body : ""
  const violations = readCspReports(body, req.headers.host ?? "")
  if (violations.length)
    console.warn(JSON.stringify({ event: "csp-violation", violations }))
  res.status(204).end()
}
