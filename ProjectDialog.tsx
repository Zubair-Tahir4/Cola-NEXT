import { useEffect, useRef } from 'react'
import { chapters } from '../lib/chapters'

type DialogProps = {
  view: 'about' | 'chapters'
  changeView: (to:'about'|'chapters') => void
  current: number
  go: (i:number) => void
  close: () => void
}

export default function ProjectDialog({view, changeView, current, go, close}: DialogProps) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = before
    }
  }, [])
  const about = view === 'about'
  return <dialog ref={modal} className="panel" aria-label={about ? 'About this project' : 'Scenes'} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="panel-inner">
      <div className="panel-head flex items-center justify-between">
        <button className="small underline-link" onClick={()=>changeView(about ? 'chapters' : 'about')}>{about ? 'All scenes' : 'About the project'}</button>
        <button className="circle close" aria-label="Close" onClick={close}><span /><span /></button>
      </div>
      {about ? <article className="credits">
        <p className="small accent">Unofficial portfolio concept</p>
        <h2>Cola Next<br/>Pakistan</h2>
        <p>An independent 3D story about the first sip after a game of street cricket in Lahore.</p>
        <p>This student project has no affiliation with or endorsement from Cola Next or Mezan Beverages. The brand and logo belong to their respective owners.</p>
        <div className="author"><h3>Zubair Tahir</h3><p>Developer · BSCS – Al Kawthar University</p></div>
      </article> :
      <nav aria-label="Jump to a scene" className="chapter-list">
        {chapters.map(({name},i) => <button key={name} aria-current={current === i ? 'step' : undefined} onClick={()=>go(i)}>
          <span className="small">0{i+1}</span>{name}
        </button>)}
      </nav>}
    </div>
  </dialog>
}
