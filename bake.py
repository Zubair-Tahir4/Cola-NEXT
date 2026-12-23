"""Generate transparent WebP fallbacks with the actual Three.js geometry and shaders.

Run with Python 3 on Linux with Mesa EGL, OpenGL 3.3, Pillow and Node installed.
See scripts/README.md for setup. No web server, browser or GPU is required.
"""

import base64
import ctypes as c
import ctypes.util
import json
from pathlib import Path
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
EGL = c.CDLL(c.util.find_library("EGL") or "libEGL.so.1")
GL = c.CDLL(c.util.find_library("GL") or "libGL.so.1")
TEXTURE_2D, ARRAY, INDEX = 0x0DE1, 0x8892, 0x8893
RGBA, UBYTE, UINT, FLOAT = 0x1908, 0x1401, 0x1405, 0x1406
POSTER_SIZE, FRAME_SIZE = 1400, 720
SUPERSAMPLE = 2


def ints(*values):
    return (c.c_int * len(values))(*values)


def floats(*values):
    return (c.c_float * len(values))(*values)


def create_context(size):
    for func in (EGL.eglGetPlatformDisplay, EGL.eglCreateContext, EGL.eglCreatePbufferSurface):
        func.restype = c.c_void_p

    # EGL_PLATFORM_SURFACELESS_MESA and EGL_OPENGL_API
    display = c.c_void_p(EGL.eglGetPlatformDisplay(0x31DD, None, None))
    if not EGL.eglInitialize(display, None, None) or not EGL.eglBindAPI(0x30A2):
        raise RuntimeError("Cannot initialize Mesa EGL and desktop OpenGL")

    config, count = c.c_void_p(), c.c_int()
    # Pbuffer, OpenGL, 8 bits each RGBA, 24-bit depth
    attrs = ints(0x3033, 1, 0x3040, 8, 0x3021, 8, 0x3024, 8,
                 0x3023, 8, 0x3022, 8, 0x3025, 24, 0x3038)
    EGL.eglChooseConfig(display, attrs, c.byref(config), 1, c.byref(count))
    if not count.value:
        raise RuntimeError("No suitable RGBA8 EGL config")

    context = c.c_void_p(EGL.eglCreateContext(display, config, None, ints(0x3098, 3, 0x3038)))
    bounds = ints(0x3057, size, 0x3056, size, 0x3038)
    surface = c.c_void_p(EGL.eglCreatePbufferSurface(display, config, bounds))
    if not EGL.eglMakeCurrent(display, surface, surface, context):
        raise RuntimeError("Could not activate the offscreen buffer")
    GL.glEnable(0x0B71)  # depth
    GL.glEnable(0x0B44)  # back-face culling


def generate(fn):
    handle = c.c_uint()
    fn(1, c.byref(handle))
    return handle


def upload_texture(scene):
    GL.glBindTexture(TEXTURE_2D, generate(GL.glGenTextures))
    dims = (scene["width"], scene["height"])
    image = Image.frombytes("RGBA", dims, base64.b64decode(scene["texture"]))
    rgba = image.transpose(Image.Transpose.FLIP_TOP_BOTTOM).tobytes()
    GL.glTexImage2D(TEXTURE_2D, 0, RGBA, *dims, 0, RGBA, UBYTE, rgba)
    GL.glGenerateMipmap(TEXTURE_2D)


def compile_shader(code, kind):
    shader = GL.glCreateShader(kind)
    GL.glShaderSource(shader, 1, c.byref(c.c_char_p(code.encode())), None)
    GL.glCompileShader(shader)
    ok = c.c_int()
    GL.glGetShaderiv(shader, 0x8B81, c.byref(ok))
    if not ok.value:
        log = c.create_string_buffer(8192)
        GL.glGetShaderInfoLog(shader, len(log), None, log)
        raise RuntimeError(log.value.decode())
    return shader


def upload_buffer(target, encoded):
    data = base64.b64decode(encoded)
    GL.glBindBuffer(target, generate(GL.glGenBuffers))
    GL.glBufferData(target, c.c_size_t(len(data)), data, 0x88E4)
    return len(data)


def create_mesh(mesh):
    vao = generate(GL.glGenVertexArrays)
    GL.glBindVertexArray(vao)
    program = GL.glCreateProgram()
    GL.glAttachShader(program, compile_shader(mesh["vs"], 0x8B31))
    GL.glAttachShader(program, compile_shader(mesh["frag"], 0x8B30))
    GL.glLinkProgram(program)
    ok = c.c_int()
    GL.glGetProgramiv(program, 0x8B82, c.byref(ok))
    if not ok.value:
        log = c.create_string_buffer(8192)
        GL.glGetProgramInfoLog(program, len(log), None, log)
        raise RuntimeError(log.value.decode())

    attributes = {"position": 3, "normal": 3, "uv": 2, "instanceMatrix": 16}
    for key, size in attributes.items():
        location = GL.glGetAttribLocation(program, key.encode())
        if location < 0:
            continue
        nbytes = upload_buffer(ARRAY, mesh[key])
        if key == "position":
            vertex_count = nbytes // 12
        # Each instance matrix is four adjacent vec4 attributes.
        for i in range(4 if size == 16 else 1):
            slot = location + i
            GL.glEnableVertexAttribArray(slot)
            GL.glVertexAttribPointer(slot, min(4, size), FLOAT, 0, 4 * size, c.c_void_p(16 * i))
            GL.glVertexAttribDivisor(slot, int(size == 16))
    indices = upload_buffer(INDEX, mesh["indices"]) // 4 if mesh["indices"] else 0
    return program, vao, indices, vertex_count, mesh["instances"]


def draw(mesh, transform):
    if not transform["visible"]:
        return
    program, vao, count, vertices, instances = mesh
    GL.glBindVertexArray(vao)
    GL.glUseProgram(program)

    def location(name):
        return GL.glGetUniformLocation(program, name.encode())

    GL.glUniformMatrix4fv(location("projectionMatrix"), 1, 0, floats(*transform["proj"]))
    GL.glUniformMatrix4fv(location("modelViewMatrix"), 1, 0, floats(*transform["mv"]))
    GL.glUniformMatrix3fv(location("normalMatrix"), 1, 0, floats(*transform["n"]))
    GL.glUniform1f(location("lift"), c.c_float(transform["lift"]))
    if count:
        GL.glDrawElementsInstanced(4, count, UINT, None, instances)
    else:
        GL.glDrawArrays(4, 0, vertices)


def render(meshes, transforms, size):
    side = size * SUPERSAMPLE
    GL.glViewport(0, 0, side, side)
    GL.glClear(0x4100)
    for mesh, transform in zip(meshes, transforms):
        draw(mesh, transform)
    pixels = c.create_string_buffer(side * side * 4)
    GL.glReadPixels(0, 0, side, side, RGBA, UBYTE, pixels)
    err = GL.glGetError()
    if err:
        raise RuntimeError(f"OpenGL error {err}")
    image = Image.frombytes("RGBA", (side, side), pixels.raw)
    image = image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main():
    scene = json.loads(subprocess.check_output(["node", "scripts/can-scene.cjs"], cwd=ROOT))
    create_context(POSTER_SIZE * SUPERSAMPLE)
    upload_texture(scene)
    meshes = list(map(create_mesh, scene["meshes"]))
    public = ROOT / "public"
    (public / "frames").mkdir(exist_ok=True)
    for i, transforms in enumerate(scene["shots"]):
        image = render(meshes, transforms, FRAME_SIZE if i else POSTER_SIZE)
        bounds = image.getbbox()
        if not bounds or bounds[0] == 0 or bounds[2] == image.width:
            raise RuntimeError(f"Adjust framing for pose {i / 60 if i <= 60 else 1 + (i - 60) / 20}")
        path = public / "frames" / f"{i}.webp" if i else public / "poster.webp"
        image.save(path, quality=86 if i else 92, method=4)
        if i % 10 == 0:
            print(f"Rendered {path.name}", flush=True)


if __name__ == "__main__":
    main()
