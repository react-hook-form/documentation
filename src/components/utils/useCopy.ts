import { useEffect, useState } from "react"
import generic from "../../data/generic"
import copyClipBoard from "./copyClipBoard"

type Result = { key: string; label: string }

export default function useCopy() {
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!result) return
    const id = setTimeout(() => setResult(null), 2000)
    return () => clearTimeout(id)
  }, [result])

  const copy = (text: string | Promise<string>, key = "") =>
    void copyClipBoard(text).then(
      () => setResult({ key, label: generic.codeCopied }),
      () => setResult({ key, label: generic.copyFailed })
    )

  const copyLabel = (key = "") =>
    result?.key === key ? result.label : generic.copy

  return { copy, copyLabel }
}
