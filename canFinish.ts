import * as THREE from 'three'
import { height } from './canLabel'

// Product-photography light rig evaluated in view space. Keeping the
// softboxes analytic avoids HDR files, cube cameras and reflection passes.
const vertexShader = /* glsl */`
  varying vec3 V, N, axis, local;
  varying vec2 surface;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    surface = vec2(uv.x, .5 + position.y / ${height});
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      mat3 basis = mat3(instanceMatrix);
      n = basis * (normal / vec3(
        dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2])
      ));
      surface = vec2(.5 + atan(p.x, p.z) * .15915494, .5 + p.y / ${height});
    #endif
    local = p.xyz;
    vec4 view = modelViewMatrix * p;
    V = -view.xyz;
    N = normalize(normalMatrix * n);
    axis = normalize(normalMatrix[1]);
    gl_Position = projectionMatrix * view;
  }
`

const studio = /* glsl */`
  varying vec3 V, N, axis, local;
  varying vec2 surface;
  uniform sampler2D label;
  uniform float lift;

  float grain(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z) - .5;
  }
  float strip(float x, float radius) {
    x /= radius;
    return exp(-x*x);
  }
  float rounded(vec2 p, vec2 halfSize, float rounding) {
    vec2 q = abs(p) - halfSize + rounding;
    return min(max(q.x, q.y), 0.) + length(max(q, vec2(0.))) - rounding;
  }

  void main() {
    vec3 n = normalize(N);
    vec3 v = normalize(V);
    vec3 r = reflect(-v, n);
    float facing = clamp(dot(n, v), 0., 1.);
    float rim = 1. - facing;
    float side = dot(n, normalize(cross(axis, v)));
    float bevel = dot(n, axis);
    float noise = grain(gl_FragCoord.xy);
    vec3 color;
`

const ink = /* glsl */`
    vec3 paint = texture2D(label, surface).rgb;
    float white = paint.g;
    float x = side + .018 * local.y;
    float y = local.y;
    float rightFlag = strip(x - .70, .23);
    float key = strip(x + .44, .28);
    float diffuse = .50 + .53 * strip(x + .22, .86) - .22 * rightFlag;
    diffuse *= 1. - .18 * strip(y + 1.78, .5) + .05 * strip(y - 1.3, .65);
    diffuse *= 1. - .37 * abs(bevel);
    color = paint * mix(diffuse, .38 + .65 * diffuse, white);

    // The long key strip, negative fill and two narrow edge lights follow
    // the curvature of the lacquer. Flag the ends of each rectangular light.
    float softBox = .24 * strip(x + .59, .103) + .20 * key;
    softBox *= .24 + .76 * strip(y - .75, 1.78);
    softBox += .10 * strip(x + .50, .016) * strip(y - .8, 1.45);
    softBox += .18 * strip(x - .855, .077) * strip(y - .8, 2.72);
    softBox += .12 * strip(x - .264, .175) * strip(y + 1., 1.2);
    softBox *= 1. - smoothstep(.08, .76, abs(bevel));
    color += softBox * mix(vec3(.40, .59, .55), vec3(.95, .97, 1.), white);
    color += vec3(.074, .003, .005) * strip(y - .72, 1.25) * strip(x + .08, .57);
    color += vec3(.95, .31, .27) * .63 * strip(abs(x) - .964, .042);
    color += vec3(1., .86, .81) * .72 * strip(abs(x) - .987, .012);
    color += vec3(1., .88, .87) * .48 * strip(bevel - .335, .092) * strip(x + .24, .75);
    color += vec3(1., .66, .62) * .32 * strip(bevel + .43, .09);
    color += vec3(1., .48, .42) * .56 * rim * rim * rim;
    color *= 1. - .34 * smoothstep(1.97, 2.04, y);
    color += .054 * noise + .027 * grain(floor(surface * vec2(42., 1750.)));
`

const aluminium = /* glsl */`
    vec2 p = local.xz;
    float radius = length(p);
    float u = r.x - .16 * r.y;
    float reflection = .23 + .18 * smoothstep(-.84, .73, r.y)
      + .55 * strip(u + .65, .23) + .36 * strip(u - .09, .34)
      + .58 * strip(u - .87, .10) - .24 * strip(u - .48, .13)
      + .19 * strip(u + .36, .032);
    reflection += .28 * strip(r.y + .53, .19) - .18 * strip(r.y + .29, .10);
    reflection += .36 * rim * rim;
    float red = .24 * smoothstep(.10, .85, -r.y) + .31 * strip(u - .72, .11);
    #ifdef LID
      // Milled edges, the shadow cast by the ring pull and a stamped
      // finger recess. The tab's shadow shortens as its handle rises.
      float sweep = dot(p, vec2(.85, .33)) + r.x * .5;
      reflection = .54 + .36 * strip(sweep + .39, .27) - .25 * strip(sweep - .31, .26)
        + .24 * strip(sweep - .72, .21) + .08 * sin(sweep * 21.);
      reflection += .045 * cos(2. * atan(p.y,p.x) + 1.);
      reflection -= .31 * smoothstep(.61, .724, radius);
      float groove = rounded(p - vec2(0., -.365), vec2(.281, .286), .18);
      reflection -= .23 * strip(groove, .014);
      reflection += .23 * strip(groove + .021, .010);
      float pull = rounded(p - vec2(.015, -.181 + lift * .13), vec2(.21, .436 - lift * .112), .129);
      float hole = rounded(p - vec2(.014, -.359 + lift * .177), vec2(.112,.113), .08);
      float shadow = max(pull, -hole);
      reflection *= .38 + .62 * smoothstep(-.067, .064 + .109*lift, shadow);
      reflection -= .23 * strip(radius - .69, .009);
      reflection += .26 * strip(radius - .68, .008);
      red = .033;
    #endif
    #ifdef FLAP
      reflection = .54 + .26 * strip(p.x + .2, .17) - .26 * strip(p.x - .22, .19);
      reflection -= .19 * strip(radius, .155);
      reflection *= 1. - lift * .94;
      red = .028;
    #endif
    #ifdef TAB
      reflection += .21 * strip(p.x + .071, .104);
      reflection -= .28 * strip(p.x - .142, .061);
      red *= .4;
    #endif
    color = reflection * vec3(.99, 1., 1.025) + red * vec3(.73, -.13, -.18);
    color += .095 * noise + .059 * grain(vec2(floor(radius * 940.), 0.));
`

const cola = /* glsl */`
    // A thin amber meniscus and irregular cells of foam concentrated
    // along the walls where the escaping gas collects.
    vec2 p = (local.xz - vec2(0., .344)) * vec2(3.35, 3.95);
    p.x *= 1. - p.y * .14;
    float d = length(p);
    float wet = smoothstep(.50, .98, d);
    float foam = 0.;
    vec2 cell = local.xz * 30. + .25 * sin(p.yx*13.);
    for (int k=0; k<2; k++) {
      vec2 q = floor(cell);
      float size = .04 + .38 * (grain(q + 15.) + .5);
      vec2 st = fract(cell) - .5 + .53 * vec2(grain(q+9.),grain(q+128.));
      st /= size;
      float edge = strip(length(st) - .82, .16);
      float shine = strip(length(st - vec2(.24,-.42)), .32);
      foam += (.38 * edge + 1.02 * shine) * (.11 + .87 * wet);
      cell = mat2(1.52,1.22,-1.22,1.52) * cell;
    }
    color = vec3(.057, .012, .008) + vec3(.21,.067,.016)*wet;
    color += vec3(1., .88, .65) * foam;
    color *= 1. - .85 * smoothstep(.86, 1.08, d);
`

const droplet = /* glsl */`
    vec3 base = texture2D(label, surface + vec2(n.x * .004, n.y * .007)).rgb;
    float spec = strip(length(r.xy - vec2(-.54,.63)), .215)
               + strip(length(r.xy - vec2(.62,.38)), .141);
    float bounce = strip(n.y + .59, .17) * strip(n.x - .18, .43);
    float fresnel = rim * rim * rim;
    color = base * (.5 + .45 * facing - .22 * n.y);
    color += vec3(.99, .82, .77) * bounce * .83;
    color += spec * 1.16 + fresnel * vec3(.87, .55, .50);
    color += .22 * strip(r.x + .84, .09);
`

const output = /* glsl */`
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(color, 0., 1.), 1.));
    #include <colorspace_fragment>
  }
`

export function canFinish(texture: THREE.Texture) {
  const lift = { value: 0 }
  const label = { value: texture }
  const material = (shader: string, part?: string) => new THREE.ShaderMaterial({
    name: part || 'Lacquer',
    uniforms: { lift, label },
    defines: part ? { [part]: 1 } : {},
    vertexShader,
    fragmentShader: studio + shader + output,
    toneMapped: false,
  })
  return {
    lift,
    lacquer: material(ink),
    rim: material(aluminium, 'RIM'),
    lid: material(aluminium, 'LID'),
    flap: material(aluminium, 'FLAP'),
    tab: material(aluminium, 'TAB'),
    liquid: material(cola, 'COLA'),
    water: material(droplet, 'WATER'),
  }
}
