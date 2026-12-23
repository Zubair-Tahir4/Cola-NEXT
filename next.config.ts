import type { NextConfig } from 'next'
const config: NextConfig = {
  output: 'export',
  devIndicators: false,
  images: { unoptimized: true },
  allowedDevOrigins: process.env.CODEX_PREVIEW_HOST ? [process.env.CODEX_PREVIEW_HOST] : [],
}
export default config
