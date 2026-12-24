import { toolbarSpace } from "./utils/toolbarSpace"
import ClipBoard from "./ClipBoard"
import { setCodeLanguage, useCodeLanguage } from "./utils/useCodeLanguage"
import styles from "./CodeArea.module.css"
import { useRef, useState } from "react"
import { CodeSandBoxLink } from "./CodeSandbox"
import { PrismSyntaxHighlight } from "./mdx/code"

const ToggleTypes = {
  js: "JS",
  ts: "TS",
  types: "TYPES",
} as const

export default function CodeArea({
  rawData,
  tsRawData,
  rawTypes,
  url,
  tsUrl,
  withOutCopy,
  isExpo,
}: {
  rawData?: string
  tsRawData?: string
  rawTypes?: string
  url?: string
  tsUrl?: string
  withOutCopy?: boolean
  isExpo?: boolean
}) {
  const language = useCodeLanguage()
  const [showTypes, setShowTypes] = useState(false)
  const preferTs = language === "TS" && !!tsRawData
  const currentType =
    showTypes || (!rawData && !tsRawData)
      ? ToggleTypes.types
      : rawData && !preferTs
        ? ToggleTypes.js
        : ToggleTypes.ts

  const showJs = !!rawData && !!(tsRawData || rawTypes)
  const showTs = !!tsRawData && !!(rawData || rawTypes)
  const showTypesButton = !!rawTypes && !!(rawData || tsRawData)
  const sandboxUrl = currentType === ToggleTypes.js ? url : tsUrl

  const codeAreaRef = useRef<HTMLDivElement | null>(null)

  return (
    <section
      style={{
        position: "relative",
      }}
    >
      <div className={styles.buttonWrapper}>
        {showJs && (
          <button
            onClick={(event) => {
              setShowTypes(false)
              setCodeLanguage(ToggleTypes.js, event.currentTarget)
            }}
            className={`${styles.button} ${styles.codeLink} ${
              currentType === ToggleTypes.js ? styles.active : ""
            }`}
          >
            JS
          </button>
        )}
        {showTs && (
          <button
            onClick={(event) => {
              setShowTypes(false)
              setCodeLanguage(ToggleTypes.ts, event.currentTarget)
            }}
            className={`${styles.button} ${styles.codeLink} ${
              currentType === ToggleTypes.ts ? styles.active : ""
            }`}
          >
            TS
          </button>
        )}
        {showTypesButton && (
          <button
            onClick={() => {
              setShowTypes(true)
            }}
            className={`${styles.button} ${styles.codeLink} ${
              currentType === ToggleTypes.types ? styles.active : ""
            }`}
          >
            Types
          </button>
        )}
        {!withOutCopy && (
          <ClipBoard
            className={styles.button}
            getText={() => codeAreaRef.current?.innerText ?? ""}
          />
        )}

        {sandboxUrl && (
          <CodeSandBoxLink
            isExpo={isExpo}
            isJS={!!(url && currentType === ToggleTypes.js && url && tsUrl)}
            url={sandboxUrl}
          />
        )}
      </div>

      <div
        ref={codeAreaRef}
        {...toolbarSpace({
          language: Number(showJs) + Number(showTs),
          types: Number(showTypesButton),
          copy: withOutCopy ? 0 : 1,
          sandbox: sandboxUrl ? 1 : 0,
        })}
      >
        {currentType === ToggleTypes.js && (
          <PrismSyntaxHighlight className="language-javascript">
            {rawData}
          </PrismSyntaxHighlight>
        )}
        {currentType === ToggleTypes.ts && (
          <PrismSyntaxHighlight className="language-typescript">
            {tsRawData}
          </PrismSyntaxHighlight>
        )}
        {currentType === ToggleTypes.types && (
          <PrismSyntaxHighlight className="language-javascript">
            {rawTypes}
          </PrismSyntaxHighlight>
        )}
      </div>
    </section>
  )
}
