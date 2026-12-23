// Export the exact scene data used by React Three Fiber to the offscreen renderer.
const ts = require('typescript')
const fs = require('node:fs')
const THREE = require('three')
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas')

for (const family of ['liberation', 'liberation2']) {
  const path = `/usr/share/fonts/truetype/${family}/LiberationSans-Bold.ttf`
  if (fs.existsSync(path)) GlobalFonts.registerFromPath(path, 'Arial')
}

require.extensions['.tsx'] = require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8')
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  mod._compile(result.outputText, filename)
}
global.document = { createElement: () => createCanvas(2, 2) }

const { makeCan } = require('../components/ColaCan.tsx')
const { pose } = require('../lib/pose.ts')
const encode = data => Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64')

function geometry(mesh) {
  const { geometry, material, isInstancedMesh } = mesh
  const defines = Object.keys(material.defines).map(name => '#define ' + name + ' 1').join('\n')
  // Supply the same GLSL declarations as Three. The can's ink shader outputs
  // sRGB before the final linear-to-display round-trip, so skip both conversions.
  const vs = `#version 330
#define varying out
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform mat3 normalMatrix;
${defines}
${isInstancedMesh ? '#define USE_INSTANCING 1\nin mat4 instanceMatrix;' : ''}
${material.vertexShader}`
  const frag = `#version 330
#define varying in
#define gl_FragColor outputColor
#define texture2D texture
#define sRGBTransferEOTF(x) (x)
out vec4 outputColor;
${defines}
${material.fragmentShader.replace('#include <colorspace_fragment>', '')}`

  return {
    vs, frag,
    position: encode(geometry.attributes.position.array),
    normal: encode(geometry.attributes.normal.array),
    uv: encode(geometry.attributes.uv.array),
    indices: geometry.index && encode(new Uint32Array(geometry.index.array)),
    instanceMatrix: isInstancedMesh && encode(mesh.instanceMatrix.array),
    instances: isInstancedMesh ? mesh.count : 1,
  }
}

function shot(can, camera, index) {
  const { x, y, z, px, py, pz, d, open } = pose(index <= 60 ? index / 60 : 1 + (index - 60) / 20)
  camera.position.z = d
  can.root.position.set(px, py, pz)
  can.root.rotation.set(x, y, z, 'ZXY')
  can.setOpen(open)
  camera.updateMatrixWorld(true)
  can.root.updateMatrixWorld(true)
  return can.root.children.map(mesh => {
    const mv = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
    return {
      mv: mv.elements,
      n: new THREE.Matrix3().getNormalMatrix(mv).elements,
      proj: camera.projectionMatrix.elements,
      lift: mesh.material.uniforms.lift.value,
      visible: mesh.visible,
    }
  })
}

async function exportCan() {
  const logo = await loadImage(fs.readFileSync('public/logo.svg'))
  const can = makeCan(logo)
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100)
  const canvas = can.root.children[0].material.uniforms.label.value.image
  const { width, height } = canvas
  const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data
  return {
    width, height, texture: encode(rgba),
    meshes: can.root.children.map(geometry),
    shots: Array.from({ length: 121 }, (_, i) => shot(can, camera, i)),
  }
}

exportCan().then(data => process.stdout.write(JSON.stringify(data)))
