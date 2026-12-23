'use client'

import dynamic from 'next/dynamic'
import { Component, useCallback, useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import FlatSpray from './FlatSpray'

const Live = dynamic(() => import('./ProductScene'), { ssr: false })
class RendererBoundary extends Component<{ children: ReactNode; fallback: () => void }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken:true } }
  componentDidCatch() { this.props.fallback() }
  render() { return this.state.broken ? null : this.props.children }
}

type Props = { progress: MutableRefObject<number>, reduced: boolean }
type Mode = 'poster' | 'loading' | 'live' | 'frames'

// The poster doubles as the first frame. Keep the last decoded frame on
// screen until the next one arrives even when navigating the story quickly.
export default function Product({ progress, reduced }: Props) {
  const [mode, setMode] = useState<Mode>('poster')
  const poster = useRef<HTMLImageElement>(null)
  const fail = useCallback(() => setMode('frames'), [])
  const show = useCallback(() => setMode(previous => previous === 'loading' ? 'live' : previous), [])
  useEffect(() => {
    let available = false
    try {
      const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
      available = !!gl
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {}
    setMode(available ? 'loading' : 'frames')
  }, [])
  useEffect(() => {
    if (mode !== 'frames' && mode !== 'loading') return
    let frame = -1, tick = 0, last = -1
    const cache = new Map<number, HTMLImageElement>()
    const preload = (n: number) => {
      if (!cache.has(n)) {
        const asset = new Image()
        asset.decoding = 'async'
        asset.fetchPriority = 'low'
        asset.src = n ? '/frames/' + n + '.webp' : '/poster.webp'
        cache.set(n,asset)
      }
      return cache.get(n)!
    }
    function swap() {
      const p = progress.current
      const next = p > 6 ? 0 : Math.min(120, Math.round(p <= 1 ? p*60 : 60 + (p-1)*20))
      if (last !== next && mode === 'frames') {
        // Keep a short sliding cache of nearby frames.
        const direction = next >= last ? 1 : -1
        for (let i=0;i<10;i++) preload(Math.min(120,Math.max(0,next + i*direction)))
        for (const key of cache.keys()) if (Math.abs(key-next)>12) cache.delete(key)
        last = next
      }
      if (next !== frame && poster.current) {
        const target = preload(next)
        if (target.complete && target.naturalWidth) {
          poster.current.src = target.getAttribute('src')!
          frame = next
        }
      }
      tick = requestAnimationFrame(swap)
    }
    swap()
    return () => cancelAnimationFrame(tick)
  }, [mode,progress])
  return (
    <div className="product" data-mode={mode} aria-hidden="true">
      <div className="palm">
        <div className="waiting-hand">
          <img src="/catch.webp" alt="" width="2172" height="724" />
          <div className="contact-shadow" />
        </div>
      </div>
      {mode !== 'live' && <img ref={poster} className="poster" alt="" src="/poster.webp" fetchPriority="high" />}
      {mode === 'frames' && <FlatSpray progress={progress} reduced={reduced} />}
      {(mode === 'loading' || mode === 'live') &&
        <div className="live"><RendererBoundary fallback={fail}>
          <Live progress={progress} reduced={reduced} onReady={show} onFailure={fail}/>
        </RendererBoundary></div>}
    </div>
  )
}
