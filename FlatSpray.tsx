'use client'

import { useEffect, useRef, type MutableRefObject } from 'react'
import { pose, ramp } from '../lib/pose'

// Reuse a pair of small, procedurally painted sprites for the entire sequence.
function makeSprite(mist: boolean) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 96
  const g = sprite.getContext('2d')!
  const gradient = g.createRadialGradient(48, 48, 0, 48, 48, 48)
  if (mist) {
    gradient.addColorStop(0, '#fff8eacf')
    gradient.addColorStop(.55, '#fff8ea58')
    gradient.addColorStop(1, '#fff8ea00')
  } else {
    gradient.addColorStop(0, '#52050344')
    gradient.addColorStop(.65, '#2500016e')
    gradient.addColorStop(.87, '#ffc1a68f')
    gradient.addColorStop(.95, '#fff9eec7')
    gradient.addColorStop(1, '#fff9ee00')
  }
  g.fillStyle = gradient
  g.fillRect(0, 0, 96, 96)
  if (!mist) {
    g.fillStyle = '#fffdf7'
    g.beginPath()
    g.ellipse(30, 25, 13, 7, -.72, 0, Math.PI * 2)
    g.ellipse(77, 37, 5, 8, -.31, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#fff0d9cf'
    g.lineWidth = 7
    g.beginPath()
    g.arc(48, 48, 36, .69, 1.65)
    g.stroke()
  }
  return sprite
}

type Props = { progress: MutableRefObject<number>, reduced: boolean }

export default function FlatSpray({ progress, reduced }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const poster = el.parentElement?.querySelector<HTMLImageElement>('.poster')
    const bead = makeSprite(false), mist = makeSprite(true)
    let seed = 1294
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const drops = Array.from({ length: reduced ? 410 : 1250 }, (_, i) => ({
      side: i % 2 ? 1 : -1, birth: random(), depth: random() * 2 - 1,
      vx: random(), vy: random(), r: random() ** 4, alpha: .42 + random() * .58,
    }))
    let w = 0, h = 0, last = NaN, frame = 0
    const resize = () => {
      const dpr = Math.min(1.4, window.devicePixelRatio || 1, 1200 / Math.max(1, el.clientHeight))
      w = el.width = Math.round(el.clientWidth * dpr)
      h = el.height = Math.round(el.clientHeight * dpr)
      last = NaN
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)

    const paint = () => {
      frame = requestAnimationFrame(paint)
      const p = progress.current
      const spray = p > .1 && p < 1.78
      const fizz = p > 2.53 && p < 3.65
      const next = spray || fizz ? p : 0
      if (last === next || !h || !w) return
      last = next
      ctx.clearRect(0, 0, w, h)
      if (!next) return
      const { x, y, z, px, py, pz, d } = pose(p)
      const focal = h / (2 * Math.tan(Math.PI / 12))
      const alpha = reduced ? .66 : 1
      if (spray) {
        const reach = Math.min(1, Math.max(.38, w / h / 1.3))
        const fade = alpha * (1 - ramp(1.15, 1.78, p))
        ctx.fillStyle = '#ffdfd9'
        for (const a of drops) {
          const t = p - .1 - a.birth * .41
          if (t <= 0) continue
          const k = focal / (d + 1 - a.depth * t * 1.6)
          const drag = reach / (reach + (1 - reach) * t)
          const u = w / 2 + k * a.side * (.62 + (1.8 + a.vx * 5.7) * t * drag)
          const v = h / 2 - k * (a.depth * .6 - a.side * .33 +
            (.95 + a.side * 1.21 + (a.vy - .5) * 5.1) * t - 2.2 * t * t)
          if (u < -15 || u > w + 15 || v < -15 || v > h + 15) continue
          const r = k * (.006 + .048 * a.r)
          ctx.globalAlpha = fade * a.alpha * ramp(0, .19, t)
          if (r < 1.65) ctx.fillRect(u, v, Math.max(1, r * 1.6), Math.max(1, r))
          else ctx.drawImage(bead, u - r, v - r, r * 2.3, r * 2)
        }
        // The current transparent product frame doubles as an occlusion mask.
        if (poster?.complete && poster.naturalHeight) {
          const width = h * poster.naturalWidth / poster.naturalHeight
          ctx.globalAlpha = 1
          ctx.globalCompositeOperation = 'destination-out'
          ctx.drawImage(poster, (w - width) / 2, 0, width, h)
          ctx.globalCompositeOperation = 'source-over'
        }
      } else {
        // Project local coordinates about the opening using the same ZXY
        // rotation and lens as the rendered product frames.
        const sx = Math.sin(x), cx = Math.cos(x), sy = Math.sin(y), cy = Math.cos(y)
        const sz = Math.sin(z), cz = Math.cos(z)
        const fade = alpha * (1 - ramp(3.29, 3.65, p))
        for (let i = 0; i < (reduced ? 102 : 292); i++) {
          const a = drops[i]
          const vapor = i < 34
          const burst = i % 2 === 0
          const t = p - 2.53 - a.birth * (vapor ? .62 : burst ? .13 : .84)
          if (t <= 0) continue
          const speed = vapor ? .32 : burst ? 1 : .47
          const height = vapor ? t * (1 + a.vy * 2.5)
            : (5.1 + a.vy * 5.4) * speed * t - (burst ? 13 : 8) * t * t
          if (height < 0 || (vapor && t > .66)) continue
          const dx = a.side * a.vx * (t * speed * 3.51 + .066)
          const dy = 2.13 + height
          const dz = .384 + a.depth * (t * speed * 2.75 + .065)
          const rx = cy * dx + sy * dz, rz = cy * dz - sy * dx
          const ry = cx * dy - sx * rz
          const k = focal / Math.max(.5, d - pz - sx * dy - cx * rz)
          const u = w / 2 + k * (px + cz * rx - sz * ry)
          const v = h / 2 - k * (py + sz * rx + cz * ry)
          const r = k * (vapor ? (.08 + t * 1.23) * (.65 + a.r) : .004 + a.r * .033)
          ctx.globalAlpha = fade * a.alpha * ramp(0, .13, height) *
            (vapor ? .26 * (1 - ramp(.13, .66, t)) : 1)
          ctx.drawImage(vapor ? mist : bead, u - r, v - r, r * 2, r * 2)
        }
      }
    }
    paint()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [progress, reduced])

  return <canvas ref={canvas} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}
