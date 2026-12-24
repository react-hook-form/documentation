import { readFile, writeFile } from "node:fs/promises"

const repositories = [
  "react-hook-form/react-hook-form",
  "bluebill1049/react-hook-form-website",
  "react-hook-form/documentation",
  "react-hook-form/documentation-nextjs",
  "react-hook-form/resolvers",
  "react-hook-form/devtools",
  "react-hook-form/devtools-extension",
  "react-hook-form/lenses",
  "react-hook-form/error-message",
  "react-hook-form/core",
]
const file = "src/data/contributors.json"
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"))
// Keep historical credits even when GitHub stops returning an older account.
const accounts = await readJson(file)
async function get(path) {
  const response = await fetch("https://api.github.com/" + path, {
    headers: process.env.GITHUB_TOKEN
      ? { Authorization: "Bearer " + process.env.GITHUB_TOKEN }
      : {},
  })
  if (!response.ok) throw new Error(path + " returned " + response.status)
  return response.json()
}

function credit({ id, login, type }) {
  if (type === "User" && !/\[bot\]$/i.test(login)) accounts[id] = login
  else delete accounts[id]
}

for (const repo of repositories) {
  for (let page = 1; ; page++) {
    const users = await get(
      `repos/${repo}/contributors?per_page=100&page=${page}`
    )
    users.forEach(credit)
    if (users.length < 100) break
  }
  console.log(repo, Object.keys(accounts).length)
}
for (const login of await readJson("scripts/manual-contributors.json")) {
  credit(await get("users/" + encodeURIComponent(login)))
}
await writeFile(file, JSON.stringify(accounts, null, 2) + "\n")
