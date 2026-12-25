import { readFileSync } from "node:fs"

export const installedVersion = JSON.parse(
  readFileSync(
    new URL("../node_modules/react-hook-form/package.json", import.meta.url),
    "utf8"
  )
).version

export function isNewerThanInstalled(version) {
  const [a, b] = [version, installedVersion].map((value) =>
    value.split("-")[0].split(".").map(Number)
  )
  const index = a.findIndex((part, position) => part !== b[position])
  return index !== -1 && a[index] > b[index]
}
