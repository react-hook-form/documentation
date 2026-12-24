import { useEffect, useState } from "react"
import generic from "../data/generic"

const ClipBoard = ({
  className,
  onClick,
}: {
  onClick: () => Promise<unknown>
  className?: string
}) => {
  const [copiedCode, setCopiedCode] = useState<boolean>(false)

  useEffect(() => {
    if (!copiedCode) {
      return
    }

    const timerId = setTimeout(() => {
      setCopiedCode(false)
    }, 3000)

    return () => {
      clearTimeout(timerId)
    }
  }, [copiedCode])

  return (
    <button
      className={className}
      onClick={() => {
        onClick().then(
          () => setCopiedCode(true),
          () => {}
        )
      }}
      aria-label={generic.copied}
    >
      <span aria-live="polite">
        {copiedCode ? generic.codeCopied : generic.copy}
      </span>
    </button>
  )
}

export default ClipBoard
