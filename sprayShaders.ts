export const particleVertex = /* glsl */ `
  uniform float progress;
  uniform float seconds;
  uniform float pixels;
  uniform float reach;
  attribute vec4 origin;
  attribute vec4 velocity;
  attribute vec4 look;
  varying vec2 vUv;
  varying vec4 vDrop;

  void main() {
    float t = max(0.0, progress - origin.w);
    float alpha = look.z;
    float radius = look.x;
    vec3 center = origin.xyz + velocity.xyz * t;
    center.y -= velocity.w * t * t;
    vec3 tangent = velocity.xyz - vec3(0.0, 2.0 * velocity.w * t, 0.0);
    float phase = look.w * 97.0 + seconds * .63;
    float blur = 0.0;

    #ifdef SPRAY
      if (velocity.w < 0.0) {
        // The idle droplets drift independently of the scroll-controlled jet.
        center = origin.xyz * (1.0 + progress * .32);
        center.xy += .071 * vec2(cos(phase), sin(phase * .78));
      } else {
        alpha *= smoothstep(.0, .22, t);
        // Extra horizontal drag keeps the arc in frame in portrait.
        float drag = reach / (reach + (1.0 - reach) * t);
        center.x = origin.x + velocity.x * t * drag;
        tangent.x *= drag * drag;
        center.y += .011 * sin(phase);
      }
      blur = smoothstep(1.8, 3.78, abs(center.z));
      alpha *= (1.0 - smoothstep(1.15, 1.78, progress)) * (1.0 - .46 * blur);
    #else
      alpha *= 1.0 - smoothstep(3.29, 3.65, progress);
      #ifdef MIST
        alpha *= smoothstep(.0, .13, t) * (1.0 - smoothstep(.13, .63, t));
        radius *= .09 + 2.0 * t;
        center.x += sin(phase + 8.0 * t) * .17 * t;
      #else
        alpha *= smoothstep(.0, .074, t) * smoothstep(.0, .18, center.y);
        center.x += .017 * t * cos(phase);
      #endif
    #endif
    vec4 view = modelViewMatrix * vec4(center, 1.0);
    // Let the closest particles dissolve before the lens passes through them.
    alpha *= smoothstep(.43, 1.57, -view.z);
    if (alpha < .001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vec2 axis = normalize((mat3(modelViewMatrix) * tangent).xy + vec2(.00001));
    mat2 rotation = mat2(axis, vec2(-axis.y, axis.x));
    // Resolve subpixel beads as softer highlights instead of flashing pixels.
    float sizePx = pixels * projectionMatrix[1][1] * radius / max(.01, -2.0 * view.z);
    float minPx = .95;
    alpha *= min(1.0, sizePx / minPx);
    radius *= max(1.0, minPx / max(sizePx, .01));
    view.xy += rotation * (position.xy * vec2(look.y, 1.0)) * radius * (1.0 + blur);
    gl_Position = projectionMatrix * view;
    vUv = rotation * position.xy;
    vDrop = vec4(alpha, sizePx, look.w, blur);
  }
`

// Spherical normals give each bead a reflected softbox, a backlit caustic
// and a narrow rim. Colors are specified directly in display space.
export const dropletShader = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vDrop;
  void main() {
    float r2 = dot(vUv, vUv);
    float blur = vDrop.w;
    float edge = clamp(1.0 / vDrop.y + blur, .05, .96);
    float mask = 1.0 - smoothstep(1.0 - edge, 1.0, r2);
    if (mask < .001) discard;
    vec3 normal = vec3(vUv, sqrt(1.0 - r2));
    vec3 ray = reflect(vec3(0.0, 0.0, -1.0), normal);
    vec3 light = normalize(vec3(-.77 + vDrop.z * .31, .72, .47));
    float key = smoothstep(.78, .97, dot(light, ray));
    float strip = smoothstep(.86, .99, ray.x) * smoothstep(-.58, .0, ray.y);
    float rim = smoothstep(.48, .89, r2) * (.28 + .72 * abs(ray.x));
    float lens = pow(max(0.0, dot(normal, vec3(.34, -.78, .52))), 8.0);
    float white = clamp(key + strip + rim + lens * .52, .0, 1.0);
    #ifdef BUBBLES
      vec3 shade = vec3(.37, .092, .012) + vec3(.77, .52, .17) * lens;
    #else
      vec3 shade = vec3(.28, .013, .023) + vec3(.88, .22, .18) * lens;
    #endif
    vec3 color = mix(shade, vec3(1.0, .98, .96), white);
    float opacity = min(1.0, .28 + white);
    float soft = max(1.0 - smoothstep(.94, 3.38, vDrop.y), blur);
    color = mix(color, mix(vec3(.95, .42, .39), vec3(1.0), vDrop.z), soft);
    opacity = mix(opacity, .86, soft);
    gl_FragColor = vec4(color, mask * opacity * vDrop.x);
  }
`

export const mistShader = /* glsl */ `
  uniform float seconds;
  varying vec2 vUv;
  varying vec4 vDrop;
  float hash(vec2 p) {
    vec3 h = fract(vec3(p.xyx) * .1031);
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }
  float field(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1., 0.)), f.x),
      mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x),
      f.y
    );
  }
  void main() {
    float mask = 1.0 - smoothstep(.0, 1.0, dot(vUv, vUv));
    if (mask < .001) discard;
    vec2 p = vUv * 2.5 + vDrop.z * 53.0 - vec2(.11, .35) * seconds;
    float fog = field(p) * .57 + field(p * 2.25) * .28 + field(p * 5.1) * .15;
    gl_FragColor = vec4(1.0, .95, .91, mask * vDrop.x * smoothstep(.24, .96, fog));
  }
`
