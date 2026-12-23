'use client'

import { useEffect, useMemo, type MutableRefObject } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { canPrint } from '../lib/canLabel'
import { canFinish } from '../lib/canFinish'

function lathe(profile: [number, number][]) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 128, -Math.PI)
}

function aperture() {
  const s = new THREE.Shape()
  s.moveTo(.068, -.112)
  s.bezierCurveTo(.22, -.114, .317, -.281, .317, -.418)
  s.bezierCurveTo(.317, -.56, .226, -.63, 0, -.637)
  s.bezierCurveTo(-.226, -.63, -.317, -.56, -.317, -.418)
  s.bezierCurveTo(-.317, -.281, -.22, -.114, -.068, -.112)
  s.closePath()
  return s
}

function ringPull() {
  const shape = new THREE.Shape()
  shape.moveTo(0, -.213)
  shape.bezierCurveTo(.136, -.213, .194, -.131, .187, -.005)
  shape.lineTo(.214, .386)
  shape.bezierCurveTo(.223, .554, .173, .62, 0, .62)
  shape.bezierCurveTo(-.173, .62, -.223, .554, -.214, .386)
  shape.lineTo(-.187, -.005)
  shape.bezierCurveTo(-.194, -.131, -.136, -.213, 0, -.213)
  shape.closePath()
  const grip = new THREE.Path()
  grip.moveTo(0, .174)
  grip.bezierCurveTo(.113, .174, .144, .247, .144, .369)
  grip.bezierCurveTo(.144, .47, .091, .512, 0, .512)
  grip.bezierCurveTo(-.091, .512, -.144, .47, -.144, .369)
  grip.bezierCurveTo(-.144, .247, -.113, .174, 0, .174)
  grip.closePath()
  shape.holes.push(grip)

  // U-shaped relief leaves the rivet attached to the lid.
  const relief = new THREE.Path()
  relief.moveTo(-.132, -.05)
  relief.bezierCurveTo(-.171, .184, .171, .184, .132, -.05)
  relief.lineTo(.088, -.05)
  relief.bezierCurveTo(.10, .115, -.10, .115, -.088, -.05)
  relief.closePath()
  shape.holes.push(relief)
  return new THREE.ExtrudeGeometry(shape, {
    depth: .017, bevelSegments: 3, bevelSize: .011, bevelThickness: .014, curveSegments: 12,
  }).rotateX(-Math.PI / 2)
}

export function makeCan(logo: HTMLImageElement) {
  const root = new THREE.Group()
  const { texture, transforms } = canPrint(logo)
  const finish = canFinish(texture)
  function add(geometry: THREE.BufferGeometry, material: THREE.Material, y = 0) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = y
    root.add(mesh)
    return mesh
  }

  // Rolled foot, lacquered wall and neck, and the crimped double seam.
  add(lathe([
    [0, -1.964], [.38, -1.973], [.63, -2.033], [.699, -2.1], [.718, -2.121],
    [.746, -2.125], [.763, -2.124], [.784, -2.115], [.8, -2.082],
    [.817, -2.056], [.841, -2.031], [.88, -2.018], [.898, -2.008],
  ]), finish.rim)
  add(lathe([
    [.894, -2.01], [.917, -1.995], [.946, -1.967], [.974, -1.933],
    [.991, -1.904], [.998, -1.88], [1, -1.854], [1, -1.833],
    [1, 1.757], [1, 1.782], [.998, 1.81], [.99, 1.834],
    [.977, 1.853], [.957, 1.875], [.902, 1.93], [.875, 1.959],
    [.854, 1.984], [.842, 2.006], [.84, 2.031], [.84, 2.045],
  ]), finish.lacquer)
  add(lathe([
    [.832, 2.025], [.843, 2.03], [.86, 2.038], [.873, 2.051], [.875, 2.079],
    [.874, 2.102], [.868, 2.115], [.855, 2.124], [.835, 2.125],
    [.82, 2.12], [.812, 2.109], [.81, 2.073], [.8, 2.02],
    [.79, 1.989], [.779, 1.981], [.766, 1.985], [.75, 2.028],
    [.735, 2.044], [.72, 2.046], [.71, 2.045],
  ]), finish.rim)

  // The aperture is cut in the lid, allowing the scored flap to fold inside.
  const lid = new THREE.Shape()
  lid.absarc(0, 0, .718, 0, Math.PI * 2, false)
  lid.holes.push(aperture())
  add(new THREE.ShapeGeometry(lid, 64).rotateX(-Math.PI / 2), finish.lid, 2.045)
  add(new THREE.CircleGeometry(.74, 96).rotateX(-Math.PI / 2), finish.liquid, 2.016)
  const flapGeometry = new THREE.ShapeGeometry(aperture(), 20).rotateX(-Math.PI / 2)
    .translate(0, 0, -.374).scale(.965, 1, .953).translate(0, 0, .262)
  const flap = add(flapGeometry, finish.flap, 2.042)
  flap.position.z = .112
  const tab = add(ringPull(), finish.tab, 2.071)
  add(lathe([
    [.068, 2.044], [.068, 2.094], [.065, 2.108], [.059, 2.112],
    [.046, 2.112], [.04, 2.109], [.02, 2.113], [0, 2.115],
  ]), finish.rim)

  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI * .52),
    finish.water, transforms.length
  )
  transforms.forEach((matrix, i) => drops.setMatrixAt(i, matrix))
  root.add(drops)

  return {
    root,
    setOpen(progress: number) {
      const up = THREE.MathUtils.smootherstep(progress, 0, .52)
      const down = THREE.MathUtils.smootherstep(progress, .52, 1)
      finish.lift.value = up - .92 * down
      tab.rotation.x = finish.lift.value * .82
      tab.position.y = 2.071 + .097 * finish.lift.value
      flap.rotation.x = THREE.MathUtils.smootherstep(progress, .16, .55) * 1.32
      flap.visible = progress < .55
    },
    dispose() {
      for (const obj of root.children) {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          obj.material.dispose()
        }
      }
      drops.dispose()
      texture.dispose()
    }
  }
}

export default function ColaCan({ open }: { open: MutableRefObject<number> }) {
  const logo = useLoader(THREE.TextureLoader, '/logo.svg')
  const can = useMemo(() => makeCan(logo.image as HTMLImageElement), [logo])
  useFrame(() => can.setOpen(open.current))
  useEffect(() => () => can.dispose(), [can])
  return <primitive object={can.root} />
}
