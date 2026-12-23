'use client'

import { Suspense, useEffect, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import ColaCan from './ColaCan'
import Spray, { Fizz } from './Spray'
import { pose, ramp } from '../lib/pose'

interface Props {
  progress: MutableRefObject<number>
  reduced: boolean
  onReady: () => void
  onFailure: () => void
}

function Rig({ progress, reduced, onReady, onFailure }: Props) {
  const can = useRef<Group>(null)
  const open = useRef(0)
  const gl = useThree(s => s.gl)
  const dirty = useThree(s => s.invalidate)
  const ready = useRef(false)

  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onFailure)
    // Wake the demand renderer only when motion is visible or scroll changes.
    let timer = 0
    let previous = -1
    const refresh = () => {
      const p = progress.current
      if (p !== previous || (!reduced && (p < 1.8 || p > 6.25))) dirty()
      previous = p
      timer = requestAnimationFrame(refresh)
    }
    refresh()
    return () => {
      cancelAnimationFrame(timer)
      canvas.removeEventListener('webglcontextlost', onFailure)
    }
  }, [dirty, progress, reduced, onFailure, gl])

  useFrame(({camera, clock}, delta) => {
    if (!can.current) return
    const p = progress.current
    const {x, y, z, px, py, pz, d, open: lid} = pose(p)
    const drift = reduced ? 0 : 1 - ramp(.05, .67, p) + ramp(6.7, 7, p)
    const t = clock.elapsedTime
    can.current.position.set(px, py + drift * .049 * Math.sin(t * 1.52), pz)
    can.current.rotation.set(x + drift * .02 * Math.sin(t), y + drift * .046 * Math.sin(.84*t), z + drift * .022 * Math.sin(.78*t), 'ZXY')
    can.current.visible = p < 3.99 || p > 6.12
    open.current = lid
    camera.position.z = d
    if (!ready.current && delta > 0) {
      ready.current = true
      requestAnimationFrame(onReady)
    }
  }, -1)

  return <>
    <group ref={can}>
      <ColaCan open={open} />
      <group position={[0, 2.13, .384]}><Fizz progress={progress} /></group>
    </group>
    <Spray progress={progress} />
  </>
}

export default function ProductScene(props: Props) {
  return (
    <Canvas aria-hidden camera={{ position: [0,0,11.6], near: .1, far: 40, fov: 30 }}
      gl={{alpha:true, antialias:true, powerPreference:'high-performance'}}
      dpr={[1, 1.7]} frameloop="demand">
      <Suspense fallback={null}><Rig {...props}/></Suspense>
    </Canvas>
  )
}
