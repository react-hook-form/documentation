import type { ReactNode } from "react"
import { Highlight } from "prism-react-renderer"
import { darkTheme } from "./theme"

export const PrismSyntaxHighlight = ({
  children,
  className,
  scrollLabel,
}: {
  children: ReactNode
  className: string
  scrollLabel?: string
}) => {
  const language = className.replace(/language-/gm, "")

  return (
    <Highlight
      code={(children as string).trim()}
      language={language}
      theme={darkTheme}
    >
      {({ className, style, tokens, getLineProps, getTokenProps }) => (
        <pre
          className={className}
          style={style}
          {...(scrollLabel && {
            tabIndex: 0,
            role: "region",
            "aria-label": scrollLabel,
          })}
        >
          {tokens.map((line, lineIndex) => {
            const { key: lineKey, ...lineProps } = getLineProps({
              line,
              key: lineIndex,
            })

            return (
              <div key={lineKey as number} {...lineProps}>
                {line.map((lineToken, linenTokenIndex) => {
                  const { key: lineTokenKey, ...lineTokenProps } =
                    getTokenProps({
                      token: lineToken,
                      key: linenTokenIndex,
                    })
                  return (
                    <span key={lineTokenKey as number} {...lineTokenProps} />
                  )
                })}
              </div>
            )
          })}
        </pre>
      )}
    </Highlight>
  )
}
