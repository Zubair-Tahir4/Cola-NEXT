import { ramp, contact } from './pose'

// Layout reads happen only when binding the timeline. ScrollTrigger then
// writes compositor styles without driving React re-renders on every frame.
export function bindSequence(root: HTMLElement) {
  const el = (selector: string) => root.querySelector<HTMLElement>(selector)!.style
  const water = el('.water'), heading = el('.heading'), product = el('.product')
  const haze = el('.grip-haze')
  const grip = el('.grip'), photo = el('.grip-photo'), reach = el('.reach')
  const thumb = el('.thumb'), fingers = el('.fingers')
  const athlete = el('.player'), sip = el('.sip'), shade = el('.film-shade')
  const over = el('.over'), drink = el('.drink'), finish = el('.finish')
  const palm = el('.palm'), contactShadow = el('.contact-shadow')
  const meter = el('.meter-fill')
  return (p: number) => {
    const t = (a:number,b:number) => ramp(a,b,p)
    const opacity = (style: CSSStyleDeclaration, value: number) => {
      style.opacity = value.toFixed(3)
      style.visibility = value <= 0 ? 'hidden' : 'visible'
    }
    meter.transform = 'scaleX(' + ((p + 1)/8) + ')'
    const lift = t(0,.65)
    root.style.setProperty("--macro", String(t(.96,1.82)*(1-t(3.12,3.89))))
    product.setProperty("--catch",String(t(.09,.43)*(1-t(1.12,1.94))))
    opacity(heading, 1 - t(.05,.51))
    heading.transform = 'scale('+(1+lift*.34)+')'
    water.transform = 'scale('+(1 + t(0,1.52)*.32 - t(6.18,7)*.32)+')'
    opacity(water, 1 - .86 * t(1.1,2.1) - .14 * t(3.65,4) + t(6.2,7))
    opacity(product, 1 - t(3.83,3.965) + t(6.25,6.73))
    opacity(palm,t(.26,.55)*(1-t(1.36,1.58)))
    if (p > .26 && p < 1.58) {
      const {offsetX, offsetY, scale} = contact(p)
      const entry = 1 - t(.28,.84)
      palm.transform = 'translate('+(100*offsetX + 39*entry)+'%,'+(100*offsetY + 35*entry)+'%) scale('+scale+') rotate('+(entry*13)+'deg)'
      opacity(contactShadow,t(.64,.864))
    }
    opacity(haze,t(3.51,3.92)*(1-t(4.28,4.6)))
    opacity(grip, t(3.37,3.69)*(1-t(4.22,4.57)))
    opacity(photo,t(3.78,3.965))
    opacity(reach,1-t(3.965,4.06))
    thumb.transform = 'translate('+690*(1-t(3.42,3.95))+'px,'+230*(1-t(3.46,3.94))+'px)'
    fingers.transform = 'translate('+74*(1-t(3.83,3.97))+'px,'+40*(1-t(3.8,3.97))+'px)'
    opacity(fingers,t(3.8,3.96))
    const pull = t(4,4.61)
    grip.transform = 'translate(-50%, -50%) scale('+(1 - pull*.26)+')'
    opacity(athlete,t(4.25,4.61)*(1-t(5.43,5.57)))
    athlete.transform = 'scale('+(1.66 - t(4.28,5.06)*.66 + t(5.05,5.6)*.18)+')'
    opacity(sip,t(5.38,5.62)*(1-t(6.2,6.66)))
    sip.transform = 'scale('+(1.08 - t(5.43,6.02)*.08 + t(6,6.7)*.19)+')'
    opacity(shade,t(3.52,3.9)*(1-t(6.16,6.68)))
    opacity(over,t(4.68,4.97)*(1-t(5.12,5.39)))
    opacity(drink,t(5.64,5.97)*(1-t(6.09,6.37)))
    over.transform = 'translateY('+(1 - t(4.55,5.39)*2)*14+'%)'
    drink.transform = 'translateY('+(1 - t(5.6,6.39)*2)*14+'%)'
    opacity(finish,t(6.56,7))
    finish.transform = 'translateY('+45*(1-t(6.58,7))+'px)'
  }
}
