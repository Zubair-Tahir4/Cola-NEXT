'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Product from '../components/Product'
import Film from '../components/Film'
import ProjectDialog from '../components/ProjectDialog'
import { chapters } from '../lib/chapters'
import { bindSequence } from '../lib/sequence'
import { Soundtrack } from '../lib/audio'

function SoundIcon() {
  return <svg viewBox="0 0 26 24" width="26" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    {[4, 10, 17, 8, 14, 5].map((h, i) => <path d={'M'+(2.4+4.15*i)+' '+(12-h/2)+'v'+h} key={i} />)}
  </svg>
}

function Title({final = false}: {final?:boolean}) {
  return <svg className="display-type" viewBox="0 0 1000 286" aria-hidden="true" preserveAspectRatio="none">
    <text x="0" y="270" textLength="399" lengthAdjust="spacingAndGlyphs">{final ? 'APNA' : 'COLA'}</text>
    <text x="595" y="270" textLength="404" lengthAdjust="spacingAndGlyphs">{final ? 'COLA' : 'NEXT'}</text>
  </svg>
}

export default function Home() {
  const stage = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const soundtrack = useRef<Soundtrack | null>(null)
  const [scene, setScene] = useState(0)
  const [dialog, setDialog] = useState<'chapters'|'about'|null>(null)
  const [sound, setSound] = useState(false)
  const [muted, setMuted] = useState(false)
  const [reduced, setReduced] = useState(false)
  const go = useCallback((i:number) => {
    setDialog(null)
    requestAnimationFrame(() => {
      const height = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({top:height*Math.min(7,Math.max(0,i))/7, behavior:reduced ? 'instant' : 'smooth'})
    })
  },[reduced])
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    update()
    query.addEventListener('change',update)
    return () => {
      query.removeEventListener('change',update)
      soundtrack.current?.dispose()
    }
  },[])
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    const apply = bindSequence(stage.current!)
    const clock = { value:0 }
    let last = -1
    const render = () => {
      const which = Math.round(clock.value)
      progress.current = reduced ? which : clock.value
      apply(progress.current)
      soundtrack.current?.update(progress.current)
      if (which !== last) { last = which; setScene(which) }
    }
    const tween = gsap.to(clock,{value:7,ease:'none',onUpdate:render,
      scrollTrigger:{
        start:0, end:'max', scrub:reduced ? true : .38, invalidateOnRefresh:true,
        // A short first wheel gesture finishes the catch. Further scrolling
        // or reversing immediately takes back control of the animation.
        snap:reduced ? undefined : {
          snapTo:(v:number, trigger?: ScrollTrigger | null) => {
            if (v < .002 || v >= 1/7) return v
            return (trigger?.direction ?? 1) < 0 ? 0 : 1/7
          },
          delay:.08, inertia:false, duration:{min:.42,max:1.25}, ease:'power1.inOut',
        },
      }
    })
    render()
    return () => { tween.scrollTrigger?.kill(); tween.kill() }
  },[reduced])

  useEffect(()=>{
    function key(e: KeyboardEvent) {
      if (dialog || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        go(scene + (e.key === 'ArrowRight' ? 1 : -1))
      }
    }
    window.addEventListener('keydown',key)
    return () => window.removeEventListener('keydown',key)
  },[dialog,scene,go])

  async function toggleSound() {
    if (sound) { soundtrack.current?.disable(); setSound(false); return }
    try {
      const track = soundtrack.current ??= new Soundtrack()
      await track.enable()
      track.update(progress.current)
      setSound(true)
    } catch { setMuted(true) }
  }

  return <main ref={stage} className="story">
    <section className="stage fixed inset-0 isolate overflow-hidden" aria-label="Cola Next Pakistan">
      <div className="water absolute inset-0" aria-hidden />
      <h1 className="heading"><span className="sr-only">Cola Next Pakistan</span><Title/></h1>
      <div className="finish" aria-hidden><Title final/></div>
      <Product progress={progress} reduced={reduced} />
      <Film />
      <div className="vignette absolute inset-0 pointer-events-none" />
      <header className="site-header flex justify-between items-center">
        <button className="brand" aria-label="Cola Next Pakistan, return to start" onClick={()=>go(0)}>
          <img src="/logo.svg" width="400" height="220" alt="Cola Next" />
        </button>
        <div className="controls flex items-center">
          <button className="sound small inline-flex items-center" aria-pressed={sound} onClick={toggleSound} disabled={muted}>
            <SoundIcon/> <span>{muted ? 'No audio' : sound ? 'Sound on' : 'Sound off'}</span>
          </button>
          <button className="circle menu" aria-label="Open scene menu" aria-haspopup="dialog" onClick={()=>setDialog('chapters')}><span/><span/></button>
        </div>
      </header>
      <nav className="rail" aria-label="Scene position">
        {chapters.map(({name},i) => <button aria-label={'Scene '+(i+1)+', '+name} aria-current={scene===i?'step':undefined} onClick={()=>go(i)} key={name}>
          <span className="tip small">{name}</span><i/>
        </button>)}
      </nav>
      <footer className="site-footer">
        <button className="scene-info flex items-center" onClick={()=>setDialog('chapters')} aria-label="Choose a scene" aria-haspopup="dialog">
          <span className="counter">0{scene+1}</span>
          <span className="meter"><span className="meter-fill"/></span>
          <span className="total">08</span>
          <span className="scene-name small" key={scene}>{chapters[scene].name}</span>
        </button>
        <button className="scroll-prompt small" onClick={()=>go(scene===7 ? 0 : scene+1)}>
          {scene===7 ? <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/></svg> :
            <span className="mouse"><i/></span>}
          {scene===7 ? 'Replay' : scene===0 ? 'Scroll to explore' : 'Next scene'}
        </button>
        <button className="about inline-flex items-center" onClick={()=>setDialog('about')} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden>
            <circle cx="12" cy="12" r="10"/><path d="M12 11.5v5" strokeLinecap="round" strokeWidth="2"/><circle cx="12" cy="7.8" r="1.15" stroke="none" fill="currentColor"/>
          </svg>
          Unofficial concept
        </button>
      </footer>
      <p role="status" className="sr-only">{chapters[scene].alt}</p>
    </section>
    {dialog && <ProjectDialog view={dialog} changeView={setDialog} current={scene} go={go} close={()=>setDialog(null)} />}
  </main>
}
