const MAX_INPUT_LENGTH = 10_000
const MAX_LINE_LENGTH = 1_000
const MAX_QUERY_LENGTH = 300

const PREFIXES = [
  /^(?:⨯|×|✖|❌|>)\s*/u,
  /^(?:\d{1,2}:\d{2}:\d{2}(?:\.\d+)?|VM\d+(?::\d+)*)\s+/,
  /^Uncaught(?: \(in promise\))?:?\s+(?=\S)/i,
  /^Unhandled (?:Runtime Error|promise rejection|rejection)\b:?\s*/i,
  /^(?:\[[\w ./-]+\]\s*)?(?:(?:[A-Z]\w*)?(?:Error|Exception)(?: \[\w+\])?|type error|error|warning):\s*/i,
  /^(?:error\s+)?TS\d{4,5}:?\s*/i,
  /^(?:(?:https?|file|webpack(?:-internal)?):\/\/|(?:[A-Za-z]:)?[\\/]|\.{1,2}[\\/])?[\w@.()[\]\\/+~-]+\.(?:[cm]?[jt]sx?|vue|mdx?)(?:\?\w+)?(?:[:(]\d+(?:[:,]\d+)?\)?)(?:\s*[:-])?\s*/,
]
const SUFFIXES = [
  /\s*\.?\s*ts\s?\(\d{4,5}\)(?:\s*\[Ln \d+, Col \d+\])?\s*$/i,
  /\s+at\s+(?:async\s+)?(?:new\s+)?(?:[^\s()]+\s+)?(?:\[as [^\]]+\]\s*)?\(?[^\s()]+:\d+(?::\d+)?\)?(?:\s.*)?$/,
  /\s+at\s+[^\s()]+\s+\(<anonymous>\)(?:\s.*)?$/,
  /\s*\(?(?:at\s+)?(?:https?|file|webpack(?:-internal)?):\/\/\S+:\d+(?::\d+)?\)?$/,
  /\s*\(?(?:at\s+)?[\w@./\\-]+\.[cm]?[jt]sx?:\d+(?::\d+)?\)?$/,
]
const STACK_LINE =
  /^(?:at\s.*(?::\d+\b|<anonymous>|\(native\)).*|\S*@(?:\S+:\d+:\d+|\[native code\])(?:\s.*)?)$/
const COMPONENT_LINE = /^(?:at\s+\S|in\s+\S+(?:\s+\(.*\))?$)/
const JOINED_COMPONENTS =
  /^(?:at\s+\S+(?:\s+\([^)]*\))?(?:\s+at\s+\S+(?:\s+\([^)]*\))?)+|in\s+\S+(?:\s+\([^)]*\))?(?:\s+in\s+\S+(?:\s+\([^)]*\))?)+)$/
const ERROR_LINE = /(?:\b\w*Error(?: \[\w+\])?:|\bTS\d{4,5}\b|^Warning:)/i

/**
 * @param {string} line
 * @returns {string}
 */
function cleanLine(line) {
  let text = line.trim()
  let previous
  do {
    previous = text
    for (const pattern of [...PREFIXES, ...SUFFIXES])
      text = text.replace(pattern, "").trim()
  } while (text !== previous)
  return text
}

/**
 * @param {string} query
 * @returns {string}
 */
export function cleanErrorQuery(query) {
  const lines = query
    .slice(0, MAX_INPUT_LENGTH)
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim().slice(0, MAX_LINE_LENGTH))
    .filter(
      (line, _, { length }) =>
        line &&
        !STACK_LINE.test(line) &&
        !JOINED_COMPONENTS.test(line) &&
        !(length > 1 && COMPONENT_LINE.test(line))
    )
    .map((line) => ({ isError: ERROR_LINE.test(line), text: cleanLine(line) }))
    .filter(({ text }) => text)
  const match = lines.find(({ isError }) => isError) ?? lines[0]
  return match?.text.slice(0, MAX_QUERY_LENGTH).trim() ?? ""
}
