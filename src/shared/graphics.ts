const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/** Without a usable graphics chip, browsers imitate one on the processor, which is very slow. */
export function isSoftwareGraphics(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return SOFTWARE.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}
