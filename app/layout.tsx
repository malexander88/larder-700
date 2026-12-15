import type { Metadata } from "next"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"
import { MobileTabs } from "@/components/mobile-tabs"
import { ExternalLinks } from "@/components/external-links"
import { LibraryProvider } from "@/components/library-provider"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { AndroidBack } from "@/components/android-back"
import "./globals.css"

export const metadata: Metadata = {
  applicationName: "Low Cal Dinners",
  title: {
    default: "Low Cal Dinners",
    template: "%s · Low Cal Dinners",
  },
  description: "Tasty dinners under 700 calories. UK measures, supermarket ingredients, every plate under 700 kcal.",
  appleWebApp: {
    title: "Low Cal Dinners",
  },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${GeistSans.variable} ${GeistMono.variable} dark`} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("larder700:theme");var light=t==="light";document.documentElement.classList.toggle("dark",!light);document.documentElement.classList.toggle("light",light);document.documentElement.style.colorScheme=light?"light":"dark"}catch(e){}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var a=["workshop","parchment","boiler"];var l=new URLSearchParams(location.search).get("look");if(a.indexOf(l)<0)l=sessionStorage.getItem("larder700:look");if(a.indexOf(l)>=0){sessionStorage.setItem("larder700:look",l);document.documentElement.dataset.look=l;if(l==="parchment")document.documentElement.style.colorScheme="light"}}catch(e){}`,
          }}
        />
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <LibraryProvider>
          <ExternalLinks />
          <SiteHeader />
          <main id="content" className="pb-28 md:pb-10">{children}</main>
          <SiteFooter />
          <MobileTabs />
          <AndroidBack />
        </LibraryProvider>
      </body>
    </html>
  )
}
