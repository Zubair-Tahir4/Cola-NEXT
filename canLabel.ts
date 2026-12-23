import * as THREE from 'three'

const TAU = Math.PI * 2
export const height = 4.25
const width = 2048
const scale = width / TAU

function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function lettering(ctx: CanvasRenderingContext2D, content: string, y: number, size: number, spacing: number) {
  ctx.font = `700 ${size}px Arial, "Liberation Sans", sans-serif`
  ctx.textAlign = 'center'
  const advance = (letter: string) => ctx.measureText(letter).width + spacing
  let x = -(Array.from(content).reduce((w, c) => w + advance(c), 0) - spacing) / 2
  for (const c of content) {
    ctx.fillText(c, x + (advance(c) - spacing) / 2, y)
    x += advance(c)
  }
}

// The print coordinate system uses the can's unwrapped circumference.
// Wrap all rear artwork across the seam at both ends of the canvas.
function artwork(ctx: CanvasRenderingContext2D, logo: HTMLImageElement) {
  const h = ctx.canvas.height
  const lacquer = ctx.createLinearGradient(0, 0, 0, h)
  lacquer.addColorStop(0, '#ba0010')
  lacquer.addColorStop(.28, '#ef0716')
  lacquer.addColorStop(.6, '#e3000e')
  lacquer.addColorStop(.9, '#b6000a')
  lacquer.addColorStop(1, '#950008')
  ctx.fillStyle = lacquer
  ctx.fillRect(0, 0, width, h)
  ctx.translate(width / 2, h / 2)

  // Fine pinstripes follow a sweeping cherry-red ribbon under the wordmark.
  const ribbon = ctx.createLinearGradient(0, -80, 0, 460)
  ribbon.addColorStop(0, '#ff5260')
  ribbon.addColorStop(.52, '#fa0c19')
  ribbon.addColorStop(1, '#820007')
  ctx.beginPath()
  ctx.moveTo(-1024, 225)
  ctx.bezierCurveTo(-770, 150, -276, 610, 296, 164)
  ctx.bezierCurveTo(610, -82, 852, 282, 1024, 225)
  ctx.bezierCurveTo(735, 328, 680, 12, 296, 299)
  ctx.bezierCurveTo(-300, 760, -652, 120, -1024, 225)
  ctx.fillStyle = ribbon
  ctx.globalAlpha = .72
  ctx.fill()
  ctx.lineWidth = 2.4
  ctx.strokeStyle = 'rgba(255,145,147,.52)'
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.save()
  ctx.rotate(-.115)
  ctx.drawImage(logo, -355, -272, 710, 447)
  ctx.restore()
  ctx.fillStyle = '#fff6ee'
  lettering(ctx, 'ORIGINAL TASTE', -436, 23, 5)
  lettering(ctx, '330 ml', 514, 30, 1.5)
  for (const seam of [-1024, 1024]) {
    ctx.save()
    ctx.translate(seam, 0)
    ctx.drawImage(logo, -210, -475, 420, 255)
    lettering(ctx, 'C O L A   N E X T   /   P A K I S T A N', -146, 17, 1)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#ffe6e3'
    ctx.strokeRect(-243, -103, 486, 215)
    lettering(ctx, 'UNOFFICIAL PORTFOLIO CONCEPT', -53, 20, 1)
    ctx.fillRect(-229, -26, 458, 3)
    lettering(ctx, 'Zubair Tahir', 29, 30, 1)
    lettering(ctx, 'BSCS  –  Al Kawthar University', 81, 22, 1)
    ctx.fillRect(-163, 320, 326, 136)
    const rand = generator(3936)
    ctx.fillStyle = '#390811'
    for (let x = -146; x < 143; x += 4 + Math.floor(rand() * 5)) {
      ctx.fillRect(x, 331, 1 + Math.floor(rand() * 4), 114)
    }
    ctx.restore()
  }
}

// A tiny caustic and a soft contact shadow. Reuse this stamp for the
// sub-pixel moisture so the cost of the geometry stays independent of it.
function beadStamp() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 40
  const g = tile.getContext('2d')!
  const shadow = g.createRadialGradient(21, 23, 10, 21, 23, 17)
  shadow.addColorStop(0, 'rgba(20,0,0,.47)')
  shadow.addColorStop(1, 'rgba(20,0,0,0)')
  g.fillStyle = shadow
  g.fillRect(0, 0, 40, 40)
  const glint = g.createRadialGradient(18, 12, 0, 20, 20, 13)
  glint.addColorStop(0, '#ffffff')
  glint.addColorStop(.17, '#ffe9e0')
  glint.addColorStop(.42, 'rgba(13,0,0,.45)')
  glint.addColorStop(.8, 'rgba(60,0,0,.12)')
  glint.addColorStop(1, 'rgba(255,210,192,.72)')
  g.fillStyle = glint
  g.beginPath()
  g.arc(20, 20, 13, 0, TAU)
  g.fill()
  return tile
}

export function canPrint(logo: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round(scale * height)
  const ctx = canvas.getContext('2d', { alpha: false })!
  artwork(ctx, logo)
  const rand = generator(24680)
  const stamp = beadStamp()
  for (let i = 0; i < 9600; i++) {
    const size = 2.8 + Math.pow(rand(), 3) * 9
    const x = (rand() - .5) * width, y = (rand() - .5) * 3.91 * scale
    ctx.globalAlpha = .58 + .42 * rand()
    ctx.drawImage(stamp, x, y, size, size * (.92 + rand() * .46))
  }
  ctx.globalAlpha = 1

  // The larger drops are real hemispheres. The instance basis orients
  // each one on the cylinder with a slight vertical stretch from gravity.
  const transforms: THREE.Matrix4[] = []
  const occupied: [number, number, number][] = []
  for (let i = 0; i < 1040; i++) {
    const angle = (rand() - .5) * TAU
    const y = (rand() - .5) * 3.54
    const radius = .009 + .042 * Math.pow(rand(), 3.8)
    if (Math.abs(angle) < 1 && Math.abs(y) < .7 && rand() < .3) continue
    if (occupied.some(([ax, ay, ar]) => (angle-ax)**2 + (y-ay)**2 < (radius + ar)**2)) continue
    occupied.push([angle, y, radius])
    const length = radius * (.93 + .55 * rand())
    const depth = radius * (.45 + .42 * rand())
    if (Math.abs(angle) < .57 && Math.abs(y - 1.36) < .088) continue
    if (Math.abs(angle) < .24 && Math.abs(y + 1.54) < .087) continue
    const x = Math.sin(angle), z = Math.cos(angle)
    transforms.push(new THREE.Matrix4().set(
      z * radius, x * depth, 0, x * .9995,
      0, 0, -length, y,
      -x * radius, z * depth, 0, z * .9995,
      0, 0, 0, 1
    ))
    ctx.fillStyle = 'rgba(35,0,0,.39)'
    ctx.beginPath()
    ctx.ellipse(scale * (angle + radius * .14), scale * (-y + radius * .29),
      scale * radius * 1.06, scale * length * 1.04, 0, 0, TAU)
    ctx.fill()
  }

  // This texture is authored directly in display space for the custom
  // ink shader. It is converted to linear colour after shading.
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 4
  return { texture, transforms }
}
