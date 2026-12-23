import type { Metadata, Viewport } from 'next'
import '@fontsource/anton/latin-400.css'
import '@fontsource-variable/manrope/index.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Cola Next Pakistan — A 3D experience by Zubair Tahir',
  description: 'From the crack of a cold can to the last over in Lahore. An independent, unofficial portfolio concept by Zubair Tahir, BSCS – Al Kawthar University.',
  icons: { icon: '/icon.svg' },
}
export const viewport: Viewport = { themeColor: '#140104' }
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
