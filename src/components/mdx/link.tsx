import Link from "next/link"
import type { ComponentPropsWithoutRef } from "react"

const isPageLink = (href: string) =>
  /^\/(?!\/)/.test(href) && !/\.\w+$/.test(href.split(/[?#]/)[0])

export const MDXLink = ({
  href,
  children,
  ...props
}: ComponentPropsWithoutRef<"a">) =>
  href && isPageLink(href) ? (
    <Link href={href} prefetch={false} {...props}>
      {children}
    </Link>
  ) : (
    <a href={href} {...props}>
      {children}
    </a>
  )
