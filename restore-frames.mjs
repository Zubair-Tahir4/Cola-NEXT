import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'

const bundle = 'assets/frames.json.gz'
const paths = Array.from({ length: 120 }, (_, i) => `public/frames/${i + 1}.webp`)

if (process.argv.includes('--pack')) {
  const frames = paths.map(file => readFileSync(file, 'base64'))
  writeFileSync(bundle, gzipSync(JSON.stringify(frames), { level: 9 }))
} else {
  const frames = JSON.parse(gunzipSync(readFileSync(bundle)).toString())
  if (frames.length !== paths.length) throw new Error('Incomplete frame bundle')
  mkdirSync('public/frames', { recursive: true })
  paths.forEach((file, i) => {
    const data = Buffer.from(frames[i], 'base64')
    if (!existsSync(file) || !readFileSync(file).equals(data)) writeFileSync(file, data)
  })
}
