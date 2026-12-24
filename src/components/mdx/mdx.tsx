import { PrismSyntaxHighlight } from "./code"
import { MDXLink } from "./link"
import { Pre } from "./pre"
import TabGroup from "../TabGroup"
import { YouTube } from "./youtube"
import TypeText from "../TypeText"
import Since from "../Since"
import Popup from "../Popup"
import type { MDXComponents as Components } from "mdx/types"
import { Admonition } from "../Admonition"
import { Troubleshoot, Why, Fix } from "../Troubleshoot"
import CopySection from "../CopySection"
import { Tips } from "../Tips"
import { NextStep, NextSteps } from "../NextSteps"
import { CodeSandBoxLink } from "../CodeSandbox"
import { LegacyAnchorRedirect } from "../LegacyAnchorRedirect"
import tableStyles from "../../styles/table.module.css"
import CodeArea from "@/components/CodeArea"

export const MDXComponents: Components = {
  // p: P,
  // strong: Strong,
  // blockquote: Blockquote,
  // ol: OL,
  // ul: UL,
  // li: LI,
  // h1: H1,
  // h2: H2,
  // h3: H3,
  // h4: H4,
  // hr: Divider,
  // img: ResponsiveImage,
  // Layout,
  a: MDXLink,
  CodeArea,
  table(props) {
    return (
      <div className={tableStyles.tableWrapper}>
        <table className={tableStyles.table} {...props} />
      </div>
    )
  },
  Admonition,
  LegacyAnchorRedirect,
  Troubleshoot,
  Tips,
  CopySection,
  NextStep,
  NextSteps,
  Why,
  Fix,
  Popup,
  TypeText,
  Since,
  YouTube(props) {
    return <YouTube {...props} />
  },
  CodeSandbox: CodeSandBoxLink,
  pre(props) {
    return <Pre {...props} />
  },
  code({ className, children, ...props }) {
    return className ? (
      <PrismSyntaxHighlight className={className}>
        {children}
      </PrismSyntaxHighlight>
    ) : (
      <code {...props}>{children}</code>
    )
  },
  TabGroup,
  PrettyObject({ value }: { value: Record<string, unknown> }) {
    return JSON.stringify(value, null, 2).replace(/"/g, "")
  },
}
