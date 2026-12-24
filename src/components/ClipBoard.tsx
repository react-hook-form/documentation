import generic from "../data/generic"
import useCopy from "./utils/useCopy"

const ClipBoard = ({
  className,
  getText,
}: {
  getText: () => string
  className?: string
}) => {
  const { copy, copyLabel } = useCopy()

  return (
    <button
      type="button"
      className={className}
      onClick={() => copy(getText())}
      aria-label={generic.copied}
    >
      <span aria-live="polite">{copyLabel()}</span>
    </button>
  )
}

export default ClipBoard
