import type { DetailedHTMLProps, HTMLAttributes, ReactNode } from "react"
import { isValidElement, useRef } from "react"
import ClipBoard from "../ClipBoard"
import styles from "../CodeArea.module.css"
import { toolbarSpace } from "../utils/toolbarSpace"
import { CodeSandBoxLink } from "../CodeSandbox"

export const Pre = (
  props: DetailedHTMLProps<HTMLAttributes<HTMLPreElement>, HTMLPreElement> & {
    copy?: boolean
    sandbox?: string
    expo?: boolean
  }
) => {
  const preRef = useRef<HTMLDivElement | null>(null)

  const language = isValidElement<{ className?: string }>(props.children)
    ? props.children.props.className?.replace(/language-/gm, "") || ""
    : ""

  const code = isValidElement<{ children?: ReactNode }>(props.children)
    ? props.children.props.children
    : ""
  const lineCount =
    typeof code === "string" ? code.trim().split("\n").length : 0
  const canCopy = props.copy ?? (language === "bash" || lineCount > 3)

  const isJs = language === "javascript"

  return (
    <div
      style={{
        position: "relative",
      }}
    >
      <div className={styles.buttonWrapper}>
        {canCopy && (
          <ClipBoard
            className={styles.button}
            getText={() => preRef.current?.innerText ?? ""}
          />
        )}
        {props.sandbox && (
          <CodeSandBoxLink
            url={props.sandbox}
            isExpo={props.expo}
            isJS={isJs}
          />
        )}
      </div>
      <div
        ref={preRef}
        {...toolbarSpace({
          copy: canCopy ? 1 : 0,
          sandbox: props.sandbox ? 1 : 0,
        })}
      >
        {props.children}
      </div>
    </div>
  )
}
