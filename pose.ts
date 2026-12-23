// Progress is measured in chapters and is the same for live and offline renders.
export function ramp(a: number, b: number, p: number) {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function pose(p: number) {
  // The first turn finishes at contact. The can and palm dip and then
  // rise together as the player takes the weight of the can.
  const spin = ramp(0, .86, p)
  const fall = Math.max(0,Math.min(1,(p-.36)/.50))
  const drop = 1.02*ramp(0,.36,p) - .77*fall*fall - .24*ramp(.86,.925,p) + .21*ramp(.925,1,p)
  const turn = ramp(1.06, 2.06, p)
  const crack = ramp(2.04, 3.03, p)
  const settle = ramp(3.06, 3.91, p)
  const end = ramp(6.08, 7, p)
  const x = .1 + .11 * spin + .84 * turn - .33 * crack - .42 * settle - .16 * end
  const y = -.055 + 2 * Math.PI * spin + .055 * settle - 1.34 * (ramp(5,6,p) - end)
  const z = -.22 + .22 * spin + .22 * Math.sin(spin*Math.PI) - .26 * turn + .40 * crack - .14 * settle + .12 * end
  const aim = 1.96 * turn - .31 * crack - 1.65 * settle
  const px = aim * Math.cos(x) * Math.sin(z) - .09 * settle * (1 - end)
  const py = drop * (1-turn) - aim * Math.cos(x) * Math.cos(z) + .13 * turn - .22 * crack + .09 * settle
  const pz = -aim * Math.sin(x)
  const d = 11.6 + 3.5 * ramp(0,.55,p) - 10.15 * turn + .86 * crack + 2.93 * settle + 2.66 * end
  const open = ramp(2.32, 2.96, p) * (1 - ramp(4.6, 6, p))
  return {x, y, z, px, py, pz, d, open}
}

// Project the ring at the foot of the can onto the palm. Both elements
// stay in contact through the recoil and the subsequent camera move.
export function contact(p: number) {
  const {x,z,px,py,pz,d} = pose(Math.max(.86,p))
  const focal = 1 / (2 * Math.tan(Math.PI / 12))
  const bottom = 2.12 * Math.cos(x)
  const k = focal / (d - pz + 2.12 * Math.sin(x))
  return {offsetX:k*(px + bottom * Math.sin(z)), offsetY:k*(bottom * Math.cos(z) - py), scale:k*8.29}
}
