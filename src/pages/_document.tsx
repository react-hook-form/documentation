import { Html, Head, Main, NextScript } from "next/document"
import { restoreDismissed } from "../components/NewYearBanner"

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="theme-color" content="#081229" />
        <meta name="format-detection" content="telephone=no" />
        <link
          rel="shortcut icon"
          href="/images/logo/react-hook-form-logo-only.png"
        />
      </Head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: restoreDismissed }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
