// Wood smoke: one small shader. It drifts up, and the pointer pushes it around.
import { gl3d } from './gpu.js';
const FRAG = `precision mediump float;uniform vec2 r;uniform float t,a;uniform vec3 m,c;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float v=0.,k=.5;for(int i=0;i<5;i++){v+=k*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;k*=.5;}return v;}
void main(){vec2 u=gl_FragCoord.xy/r,p=u*vec2(r.x/r.y,1.)*2.1;vec2 d=(u-m.xy)*vec2(r.x/r.y,1.);
p+=normalize(d+.0001)*exp(-dot(d,d)*16.)*m.z*-.55;
vec2 q=vec2(f(p+vec2(0,-t*.16)),f(p+vec2(5.2,1.3-t*.13)));float v=f(p+1.9*q+vec2(.3*sin(t*.09),-t*.22));
v=smoothstep(.42,.9,v)*(.35+.65*smoothstep(1.05,.1,u.y))*smoothstep(0.,.22,u.y+.06);gl_FragColor=vec4(c*v*a,v*a);}`;

export function smoke(canvas, { color = [0.95, 0.9, 0.84], strength = 0.5 } = {}) {
  const gl = gl3d(canvas, { powerPreference: 'low-power' }); if (!gl) { canvas.hidden = true; return null; }
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['r', 't', 'a', 'm', 'c'].map(k => [k, gl.getUniformLocation(pr, k)])), m = [0.5, 0.3, 0]; let on = false, t = 40, push = 0;
  const fit = () => { canvas.width = Math.max(2, canvas.clientWidth * 0.4 | 0); canvas.height = Math.max(2, canvas.clientHeight * 0.4 | 0); gl.viewport(0, 0, canvas.width, canvas.height); };
  new ResizeObserver(fit).observe(canvas); fit();
  new IntersectionObserver(e => { on = e[0].isIntersecting; }).observe(canvas);
  canvas.parentElement.addEventListener('pointermove', e => { const b = canvas.getBoundingClientRect(); m[0] = (e.clientX - b.left) / b.width; m[1] = 1 - (e.clientY - b.top) / b.height; push = 1; }, { passive: true });
  gl.uniform3fv(U.c, color);
  return { puff() { this.extra = 1; }, extra: 0, more: 0, tick(dt) { if (!on || canvas.hidden) return; t += dt * (1 + this.extra * 3); this.extra *= 0.97; push *= 0.965; m[2] += (push - m[2]) * 0.08; gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform1f(U.t, t); gl.uniform1f(U.a, Math.min(1, strength * (1 + this.extra * 0.7) + this.more)); gl.uniform3fv(U.m, m); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
