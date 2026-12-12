import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { LanguageProvider } from '@/components/language-provider'
import SoundProvider from '@/components/SoundProvider'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'HeroLift',
  description: 'Track and analyze your bench press workouts',
  generator: 'v0.app',
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      {
        url: '/icon-192.png?v=5',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        url: '/icon-512.png?v=5',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    apple: '/apple-touch-icon.png',
  },

}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#050505',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ru" suppressHydrationWarning className={`dark ${geistSans.variable} ${geistMono.variable} bg-background`}>
      <head>
        <link rel="manifest" href="/app-manifest" crossOrigin="use-credentials" />
        <script dangerouslySetInnerHTML={{ __html: `
          const root = document.documentElement;
          try {
            const language = localStorage.getItem('language');
            root.lang = language === 'ru' || language === 'en' ? language : (/^ru(?:-|$)/i.test(navigator.language) ? 'ru' : 'en');
            root.dataset.theme = localStorage.getItem('theme') || 'graphite';
            const color = root.dataset.theme === 'mono' ? '#000000' : root.dataset.theme === 'green' ? '#07120a' : '#050505';
            document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
          } catch {}
        ` }} />
      </head>
      <body className="font-sans antialiased bg-background text-foreground">

        <SoundProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </SoundProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
