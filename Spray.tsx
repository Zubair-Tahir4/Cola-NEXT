'use client'

import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { dropletShader, mistShader, particleVertex } from '../lib/sprayShaders'

type Timeline = { progress: MutableRefObject<number> }
type Layer = 'spray' | 'bubbles' | 'mist'
const idleCount = 176

// One quad per droplet. All trajectories are functions of scroll position,
// so a jump or reversal works without running a simulation backwards.
function buildParticles(layer: Layer) {
  let seed = 7719
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const spread = () => rand() * 2 - 1
  const origins: number[] = []
  const velocities: number[] = []
  const looks: number[] = []

  function emit(
    x: number, y: number, z: number, birth: number,
    vx: number, vy: number, vz: number, gravity: number,
    radius: number, stretch: number, opacity: number,
  ) {
    origins.push(x, y, z, birth)
    velocities.push(vx, vy, vz, gravity)
    looks.push(radius, stretch, opacity, rand())
  }

  if (layer === 'spray') {
    for (let i = 0; i < idleCount; i++) {
      const x = spread() * 6.4
      const z = Math.abs(x) < 1.52 ? -1.3 : spread() * 3.5
      emit(x, spread() * 3.6, z, 0, spread(), spread(), 0, -1,
        .006 + rand() ** 4 * .047, 1 + rand() * .22, .32 + rand() * .6)
    }

    // Each jet sheds a dense core, small satellite jets and finer spray.
    for (let i = 0; i < 44; i++) {
      const side = i % 2 ? 1 : -1
      const birth = rand() * .32
      const startY = spread() * .64 - .32 * side
      const speed = 2.9 + rand() * 4.15
      const rise = .58 + side * 1.45 + spread() * 2.38
      const depth = spread() * 3.6
      const gravity = 1.45 + rand() * 1.18
      for (let j = 0; j < 96; j++) {
        const scatter = .02 + rand() ** 3 * .92
        const scale = .55 + rand() * .75
        const s = Math.sin(scale * 11 + i)
        emit(
          side * .54, startY + spread() * scatter * .5, -.82, birth + scatter * .19,
          side * speed * scale, rise * scale + spread() * scatter * 2.7 + s * .25,
          depth * scale + spread() * scatter, gravity * scale * scale,
          .004 + rand() ** 5 * (.039 - scatter * .021),
          1.04 + rand() ** 2 * 1.31, .46 + rand() * .54,
        )
      }
    }
  } else if (layer === 'bubbles') {
    for (let i = 0; i < 670; i++) {
      const burst = i < 280
      const speed = burst ? 1 : .44
      emit(
        spread() * .102, 0, spread() * .09, 2.54 + rand() * (burst ? .13 : .88),
        spread() * 3.72 * speed, (5.2 + rand() * 5.6) * speed,
        (.38 + spread() * 2.85) * speed, burst ? 13 : 8,
        .004 + rand() ** 4 * .037, 1 + rand() ** 3 * .51, .57 + rand() * .43,
      )
    }
  } else {
    for (let i = 0; i < 26; i++) {
      emit(0, 0, 0, 2.53 + rand() ** 2 * .79,
        spread() * 1.31, 1.17 + rand() * 2.43, spread(), 0,
        .29 + rand() * .48, 1.2, .2 + rand() * .27)
    }
  }

  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3,
  ))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  for (const [name, data] of Object.entries({ origin: origins, velocity: velocities, look: looks })) {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), 4))
  }
  return { geometry, count: looks.length / 4 }
}

function Particles({ progress, layer }: Timeline & { layer: Layer }) {
  const mesh = useRef<THREE.Mesh>(null)
  const { geometry, count } = useMemo(() => buildParticles(layer), [layer])
  const initial = useMemo(() => ({
    progress: { value: 0 }, seconds: { value: 0 }, pixels: { value: 1 },
    reach: { value: 1 },
  }), [])
  const defines = useMemo(() => ({ [layer.toUpperCase()]: 1 }), [layer])

  useFrame(({ clock, size, viewport }) => {
    if (!mesh.current) return
    const p = progress.current
    mesh.current.visible = layer === 'spray' ? p < 1.78 : p > 2.53 && p < 3.65
    if (!mesh.current.visible) return
    geometry.instanceCount = layer === 'spray' && p < .01 ? idleCount : count
    // Fiber clones initial uniform descriptors. Animate the material's copy.
    const uniforms = (mesh.current.material as THREE.ShaderMaterial).uniforms
    uniforms.progress.value = p
    uniforms.seconds.value = clock.elapsedTime
    uniforms.pixels.value = size.height * viewport.dpr
    uniforms.reach.value = THREE.MathUtils.clamp(size.width / size.height / 1.29, .38, 1)
  })

  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false} renderOrder={layer === 'mist' ? 2 : 3}>
      <shaderMaterial
        defines={defines} uniforms={initial} vertexShader={particleVertex}
        fragmentShader={layer === 'mist' ? mistShader : dropletShader}
        transparent depthWrite={false} toneMapped={false}
      />
    </mesh>
  )
}

export default function Spray(props: Timeline) {
  return <Particles layer="spray" {...props} />
}

export function Fizz(props: Timeline) {
  return (
    <>
      <Particles layer="mist" {...props} />
      <Particles layer="bubbles" {...props} />
    </>
  )
}
