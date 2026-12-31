// 3D only where a real graphics card draws it. Without one the processor would do all the work and the page would
// stutter, so those devices get the flat version of the same animations.
export const gl3d = (canvas, options) => {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, failIfMajorPerformanceCaveat: true, ...options }); if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return gl;
  gl.getExtension('WEBGL_lose_context')?.loseContext(); return null;
};
