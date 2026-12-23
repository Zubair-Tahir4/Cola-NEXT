# Cola Next Pakistan

Zubair Tahir · BSCS – Al Kawthar University

Yeh ek independent, unofficial portfolio concept hai. Cola Next ya Mezan Beverages ne isay sponsor ya endorse nahi kiya. Naam aur logo unke maalikon ki milkiyat hain.

![Cola Next Pakistan homepage](assets/preview.webp)

## Website kaise chalayein

Node.js 22 ya 24 aur npm ke saath project ke folder mein yeh commands chalayein.

```sh
npm ci
npm run dev
```

Browser mein `http://localhost:3000` kholein. Production build aur local preview ke liye yeh commands hain.

```sh
npm run typecheck
npm run build
npm start
```

Build ka static output `out/` mein milta hai. Hosting ke liye is folder ke andar ki files domain ki root par serve karein. Preview ke liye HTML file ko seedha file manager se kholne par scripts aur graphics ke paths kaam nahi karenge.

## Scroll se kya hota hai

1. Shuru mein thanda can hawa mein tairta hai.
2. Pehla scroll karte hi can pani ki boondon ke beech 360° ghoom kar haath par girta hai. Chhota scroll bhi catch poora kar deta hai. Haath wazan lete hue thora neeche jaata hai.
3. Camera can ki silver pull tab ke qareeb aata hai.
4. Tab uthta hai, andar ka flap khulta hai aur cola se bubbles aur thandi bhaap nikalti hai.
5. Khilaari ki ungliyan khulay can ko pakarti hain.
6. Lahore ki gali mein aakhri over ke baad khilaari nazar aata hai.
7. Woh pehla ghoont leta hai.
8. Aakhri shot mein can aur “Apna Cola” dikhte hain. Replay se wapas shuru mein ja sakte hain.

Scroll ulta karein to movement bhi ulat jaati hai. Keyboard par left aur right keys, side ke dots aur menu se scenes badal sakte hain. Sound shuru mein band rehta hai. “Unofficial concept” kholne par developer aur university ki details milti hain.

## GitHub par upload

GitHub ke browser upload ko aasaan banane ke liye 120 fallback frames ko `assets/frames.json.gz` mein rakha hai. `npm run dev` aur `npm run build` inhein khud `public/frames/` mein nikaal dete hain. Agar aap frames dobara render karein, apni nayi files ke liye `node scripts/restore-frames.mjs --pack` chalayein.

## Development ke qadam

- Next.js App Router, TypeScript aur Tailwind CSS se responsive layout tayyar kiya. Anton aur Manrope fonts build ke andar se load hote hain.
- Three.js mein aluminium can ka side profile ghumakar body aur rims banaye. Tab aur opening ki geometry alag rakhi. `components/ColaCan.tsx`, `lib/canLabel.ts` aur `lib/canFinish.ts` mein label, brushed metal, studio reflections aur condensation ka code hai.
- React Three Fiber mein scene render hota hai. `lib/pose.ts` mein camera, can ki rotation aur uske nichlay kinare ki screen position calculate hoti hai. Usi position se hatheli aur contact shadow ki jagah tay hoti hai.
- GSAP ScrollTrigger ki aik timeline 0 se 7 tak chalti hai. `lib/sequence.ts` aur `app/page.tsx` mein timing aur scene transitions badal sakte hain. `components/Spray.tsx` aur `lib/sprayShaders.ts` pani aur carbonation ko scroll position se calculate karte hain.
- Haath, street cricket aur drinking shots ke liye original AI-generated photographic assets use kiye. Athlete fictional hai. In shots mein alag layers, camera movement aur crossfades hain. Insani character ka rigged 3D model ya video use nahi hua.
- `lib/audio.ts` Web Audio API se music, spray, catch, tab aur bat ki awaaz banata hai. Audio sirf user ke sound on karne par start hota hai.
- WebGL 2 unavailable ho to usi 3D can ke 120 pre-rendered WebP frames aur Canvas 2D spray load hote hain. Browser sirf qareebi frames ka cache rakhta hai. Agar device ki reduced motion setting on ho to seedha scene ki key poses dikhayi jaati hain.
- Can ya camera mein tabdeeli ke baad fallback frames dobara banane ke qadam [scripts/README.md](scripts/README.md) mein hain.

## Tests

Build ke baad `npm test` chalayein. Agar Chromium pehle se install na ho to `npx playwright install chromium` karein. Apne browser ka path `CHROME_BIN` se bhi de sakte hain.

Playwright production export ko local files se load karta hai. Tests desktop, phone aur tablet widths par scenes, reverse scroll, pehli wheel gesture, sound, menu, credits, WebGL aur fallback check karte hain. Screenshots ke liye `CAPTURES=./captures npm test` chalayein.

## Visual credits

[Cola Next ke asli wordmark](https://colanext.com/assets/logo-j-kQleCs.png) ko dekh kar SVG paths banaye gaye. Can ka design aur “Apna Cola” wali presentation is concept ke liye banayi gayi hai.
