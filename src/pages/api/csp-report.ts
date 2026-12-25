import type { NextApiRequest, NextApiResponse } from "next"
import { readCspReports } from "@/components/utils/cspReports.mjs"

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

  const body =
    typeof req.body === "string" ? req.body : JSON.stringify(req.body)
  const violations = readCspReports(body, req.headers.host ?? "")
  if (violations.length)
    console.warn(JSON.stringify({ event: "csp-violation", violations }))
  res.status(204).end()
}
