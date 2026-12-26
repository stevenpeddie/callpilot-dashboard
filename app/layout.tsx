import React from "react"
import type { Metadata } from 'next'
import { ThemeProvider } from "@/components/theme-provider"
import { BaseUIProvider } from "@/components/base-ui-provider"

import './globals.css'
import './corporate.css'
import './phone.css'


export const metadata: Metadata = {
  title: {
    default: "CallPilot",
    template: "%s | CallPilot",
  },
  description: "CallPilot account dashboard.",
  robots: {
    index: false,
    follow: false,
  }, // whole panel is private by default
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico?v=2" sizes="any" />
        <link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml" />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={true}
          disableTransitionOnChange
        >
          <BaseUIProvider>
            {children}
          </BaseUIProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
