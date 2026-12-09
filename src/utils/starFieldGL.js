/**
 * starFieldGL.js
 *
 * WebGL2 renderer for the sky background, the Milky Way band and the star
 * field. Everything that is "light" goes here in a single additive pass:
 *
 *   1. a full-screen sky gradient, evaluated per fragment from precomputed
 *      altitude stops, plus the horizon light-pollution glow
 *   2. the Milky Way: either the photographic all-sky panorama, sampled by
 *      walking each fragment back out to a direction on the sky, or, until
 *      that image arrives (and on the Canvas 2D fallback), the low-res band
 *      the 2D path paints
 *   3. every star as one GL point sprite, with the bright core and the soft
 *      halo computed in the fragment shader
 *
 * Overlays (grid, deep-sky objects, constellations, Moon, planets, the ground
 * silhouette and the compass) stay on the Canvas 2D layer above this one.
 *
 * Additive blending is used throughout: light adds, which is both correct and
 * what makes dense fields and bright stars look photographic.
 *
 * The panorama is ESO/S. Brunier, CC BY 4.0, cut to a 2:1 Galactic
 * equirectangular texture by scripts/prepareMilkyway.cjs.
 */

import { cameraBasis } from './skyCalculations.js';

const MILKYWAY_URL = (import.meta.env.BASE_URL || '/') + 'textures/milkyway.jpg';


const STAR_VS = `#version 300 es
in vec2 aPos;      // CSS pixels
in vec3 aColor;
in float aSize;    // CSS pixels (halo diameter)
in float aBright;  // 0..1 intensity
in float aTight;   // core sharpness
uniform vec2 uRes;
uniform float uDpr;
out vec3 vColor;
out float vBright;
out float vTight;
void main() {
  vec2 c = (aPos / uRes) * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = max(1.0, aSize * uDpr);
  vColor = aColor;
  vBright = aBright;
  vTight = aTight;
}`;

const STAR_FS = `#version 300 es
precision mediump float;
in vec3 vColor;
in float vBright;
in float vTight;
out vec4 fragColor;
void main() {
  vec2 p = gl_PointCoord - vec2(0.5);
  float d = length(p) * 2.0;
  if (d > 1.0) discard;

  // tight gaussian core + wide soft halo
  float core = exp(-d * d * vTight);
  float halo = pow(max(0.0, 1.0 - d), 3.0) * 0.50;
  float a = (core + halo) * vBright;

  // white-hot centre fading to the star's colour
  vec3 col = mix(vec3(1.0), vColor, smoothstep(0.0, 0.55, d));
  fragColor = vec4(col * a, 1.0);
}`;

const SKY_VS = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
uniform float uYs[8];     // framebuffer y from the bottom, ascending
uniform vec3  uCols[8];
uniform int   uCount;
uniform float uHorizonY;  // framebuffer y from the bottom
uniform float uGlowH;
uniform vec3  uGlowCol;
uniform float uGlowA;

// Photographic Milky Way
uniform sampler2D uPhoto;
uniform mat3  uToGal;     // horizon (E,N,U) -> galactic
uniform vec3  uFwd;       // camera basis in horizon space
uniform vec3  uRight;
uniform vec3  uUp;
uniform vec2  uCenter;    // framebuffer pixels
uniform float uScale;     // framebuffer pixels per unit on the tangent plane
uniform float uResH;
uniform float uPhotoOn;
uniform float uPhotoGain;
uniform float uPhotoGamma;

out vec4 fragColor;

void main() {
  float y = gl_FragCoord.y;

  vec3 col = uCols[0];
  for (int i = 0; i < 7; i++) {
    if (i + 1 >= uCount) break;
    float y0 = uYs[i];
    float y1 = uYs[i + 1];
    if (y >= y0) {
      float t = clamp((y - y0) / max(1.0, y1 - y0), 0.0, 1.0);
      col = mix(uCols[i], uCols[i + 1], t);
    }
  }

  float g = clamp((uHorizonY + uGlowH - y) / uGlowH, 0.0, 1.0);
  col += uGlowCol * (uGlowA * g * g);

  if (uPhotoOn > 0.5) {
    // Walk this pixel back out to a direction on the sky, then into Galactic
    // coordinates, and read the panorama there. Same tangent-plane maths as
    // the star projection, so the photograph registers with the star field.
    vec2 css = vec2(gl_FragCoord.x, uResH - y);
    vec2 t = (css - uCenter) / uScale;
    vec3 n = normalize(uFwd + t.x * uRight + t.y * uUp);

    float alt = asin(clamp(n.z, -1.0, 1.0));
    vec3 gal = uToGal * n;
    float b = asin(clamp(gal.z, -1.0, 1.0));
    float l = atan(gal.y, gal.x);

    // The panorama runs the other way round: l = 0 in the middle of the image,
    // longitude increasing leftwards, the plane on the middle row.
    vec2 uv = vec2(0.5 - l * 0.15915494, 0.5 - b * 0.31830989);
    vec3 photo = texture(uPhoto, uv).rgb;

    // The panorama is a photographic print: empty sky is not black, it is
    // faint stars and grain. A gamma lift keeps only the bright band while
    // quieting that noise, so it does not float over the sky gradient.
    photo = pow(photo, vec3(uPhotoGamma));

    // Nothing in the photograph is extincted, so let the haze near the
    // horizon thin it out rather than having it float over the glow.
    float haze = mix(0.28, 1.0, smoothstep(0.0, 22.0, alt * 57.2957795));
    col += photo * (uPhotoGain * haze);
  }

  fragColor = vec4(col, 1.0);
}`;

const QUAD_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const QUAD_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uOpacity;
out vec4 fragColor;
void main() {
  vec4 t = texture(uTex, vUv);
  fragColor = vec4(t.rgb * t.a * uOpacity, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('shader compile failed: ' + log);
  }
  return sh;
}

function program(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    throw new Error('program link failed: ' + log);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return p;
}

export class StarFieldGL {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 unavailable');

    this.canvas = canvas;
    this.gl = gl;

    this.starProgram = program(gl, STAR_VS, STAR_FS);
    this.skyProgram = program(gl, SKY_VS, SKY_FS);
    this.quadProgram = program(gl, QUAD_VS, QUAD_FS);

    this.loc = {
      star: {
        aPos: gl.getAttribLocation(this.starProgram, 'aPos'),
        aColor: gl.getAttribLocation(this.starProgram, 'aColor'),
        aSize: gl.getAttribLocation(this.starProgram, 'aSize'),
        aBright: gl.getAttribLocation(this.starProgram, 'aBright'),
        aTight: gl.getAttribLocation(this.starProgram, 'aTight'),
        uRes: gl.getUniformLocation(this.starProgram, 'uRes'),
        uDpr: gl.getUniformLocation(this.starProgram, 'uDpr'),
      },
      sky: {
        uYs: gl.getUniformLocation(this.skyProgram, 'uYs'),
        uCols: gl.getUniformLocation(this.skyProgram, 'uCols'),
        uCount: gl.getUniformLocation(this.skyProgram, 'uCount'),
        uHorizonY: gl.getUniformLocation(this.skyProgram, 'uHorizonY'),
        uGlowH: gl.getUniformLocation(this.skyProgram, 'uGlowH'),
        uGlowCol: gl.getUniformLocation(this.skyProgram, 'uGlowCol'),
        uGlowA: gl.getUniformLocation(this.skyProgram, 'uGlowA'),
        uPhoto: gl.getUniformLocation(this.skyProgram, 'uPhoto'),
        uToGal: gl.getUniformLocation(this.skyProgram, 'uToGal'),
        uFwd: gl.getUniformLocation(this.skyProgram, 'uFwd'),
        uRight: gl.getUniformLocation(this.skyProgram, 'uRight'),
        uUp: gl.getUniformLocation(this.skyProgram, 'uUp'),
        uCenter: gl.getUniformLocation(this.skyProgram, 'uCenter'),
        uScale: gl.getUniformLocation(this.skyProgram, 'uScale'),
        uResH: gl.getUniformLocation(this.skyProgram, 'uResH'),
        uPhotoOn: gl.getUniformLocation(this.skyProgram, 'uPhotoOn'),
        uPhotoGain: gl.getUniformLocation(this.skyProgram, 'uPhotoGain'),
        uPhotoGamma: gl.getUniformLocation(this.skyProgram, 'uPhotoGamma'),
      },
      quad: {
        aPos: gl.getAttribLocation(this.quadProgram, 'aPos'),
        uTex: gl.getUniformLocation(this.quadProgram, 'uTex'),
        uOpacity: gl.getUniformLocation(this.quadProgram, 'uOpacity'),
      },
    };

    // One interleaved buffer: x, y, r, g, b, size, brightness, tightness
    this.stride = 8;
    this.starData = new Float32Array(0);
    this.starVbo = gl.createBuffer();
    this.starCount = 0;

    this.skyVao = gl.createVertexArray();

    // Full-screen quad for the Milky Way texture
    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(this.loc.quad.aPos);
    gl.vertexAttribPointer(this.loc.quad.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.mwTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.mwTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    // The photographed sky. Longitude wraps at the seam, so S repeats; the
    // mip chain matters here, because a 4096-wide starfield squeezed into a
    // phone-width canvas aliases badly without one.
    this.photoTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.photoTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    this.photo = false;
    this.disposed = false;

    this.starVao = gl.createVertexArray();
    gl.bindVertexArray(this.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starVbo);
    const S = this.stride * 4;
    const L = this.loc.star;
    gl.enableVertexAttribArray(L.aPos);    gl.vertexAttribPointer(L.aPos,    2, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(L.aColor);  gl.vertexAttribPointer(L.aColor,  3, gl.FLOAT, false, S, 8);
    gl.enableVertexAttribArray(L.aSize);   gl.vertexAttribPointer(L.aSize,   1, gl.FLOAT, false, S, 20);
    gl.enableVertexAttribArray(L.aBright); gl.vertexAttribPointer(L.aBright, 1, gl.FLOAT, false, S, 24);
    gl.enableVertexAttribArray(L.aTight);  gl.vertexAttribPointer(L.aTight,  1, gl.FLOAT, false, S, 28);
    gl.bindVertexArray(null);

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    this._loadPanorama(MILKYWAY_URL);
  }

  _loadPanorama(url) {
    const gl = this.gl;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.disposed) return;
      gl.bindTexture(gl.TEXTURE_2D, this.photoTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);

      const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
        || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (aniso) {
        const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
      }
      gl.bindTexture(gl.TEXTURE_2D, null);

      this.photo = true;
      if (this.onPanoramaReady) this.onPanoramaReady();
    };
    img.onerror = () => {
      // No photograph: the low-res band drawn by the 2D path stays in use.
      this.photo = false;
    };
    img.src = url;
  }

  resize(cssW, cssH, dpr) {
    const gl = this.gl;
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    gl.viewport(0, 0, w, h);
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
  }

  _ensureCapacity(n) {
    if (this.starData.length < n * this.stride) {
      this.starData = new Float32Array(n * this.stride);
    }
  }

  /**
   * @param {object} s
   * @param {Array<{x,y,color:[r,g,b],size,brightness,tightness}>} s.stars
   * @param {Array<[number, [number,number,number]]>} s.skyStops  framebuffer y, rgb 0-255
   * @param {number} s.horizonFbY
   * @param {number} s.glowH        framebuffer pixels
   * @param {[number,number,number]} s.glowColor 0-255
   * @param {number} s.glowAlpha
   * @param {HTMLCanvasElement|null} s.mwCanvas
   */
  render(s) {
    const gl = this.gl;
    const dpr = this.dpr;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    // ── sky ────────────────────────────────────────────────────────────────
    gl.disable(gl.BLEND);
    gl.useProgram(this.skyProgram);

    const raw = s.skyStops || [];
    const count = Math.min(8, raw.length);
    const ys = this._ys || (this._ys = new Float32Array(8));
    const cols = this._cols || (this._cols = new Float32Array(24));
    for (let i = 0; i < count; i++) {
      ys[i] = raw[i][0];
      const c = raw[i][1];
      cols[i * 3] = c[0] / 255;
      cols[i * 3 + 1] = c[1] / 255;
      cols[i * 3 + 2] = c[2] / 255;
    }
    const L = this.loc.sky;
    gl.uniform1fv(L.uYs, ys);
    gl.uniform3fv(L.uCols, cols);
    gl.uniform1i(L.uCount, count);
    gl.uniform1f(L.uHorizonY, s.horizonFbY || 0);
    gl.uniform1f(L.uGlowH, Math.max(1, s.glowH || 1));
    const gc = s.glowColor || [140, 164, 205];
    gl.uniform3f(L.uGlowCol, gc[0] / 255, gc[1] / 255, gc[2] / 255);
    gl.uniform1f(L.uGlowA, s.glowAlpha != null ? s.glowAlpha : 0.16);

    // Photographic sky: where each pixel looks, and how bright it is.
    gl.uniform1f(L.uPhotoOn, this.photo ? 1 : 0);
    gl.uniform1f(L.uPhotoGain, s.photoGain != null ? s.photoGain : 1.0);
    gl.uniform1f(L.uPhotoGamma, s.photoGamma != null ? s.photoGamma : 1.7);
    if (this.photo) {
      if (s.toGal) gl.uniformMatrix3fv(L.uToGal, false, s.toGal);
      const basis = cameraBasis(s.camAz ?? 180, s.camAlt ?? 0);
      gl.uniform3fv(L.uFwd, basis.fwd);
      gl.uniform3fv(L.uRight, basis.right);
      gl.uniform3fv(L.uUp, basis.up);
      const fov = s.fov || 90;
      const scale = (this.cssW / 2) / Math.tan((fov / 2) * Math.PI / 180) * dpr;
      gl.uniform2f(L.uCenter, this.canvas.width / 2, this.canvas.height / 2);
      gl.uniform1f(L.uScale, scale);
      gl.uniform1f(L.uResH, this.canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.photoTexture);
      gl.uniform1i(L.uPhoto, 0);
    }

    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    // ── additive light from here on ────────────────────────────────────────
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // Milky Way: the photograph covers this unless it failed to load.
    if (!this.photo) {
      if (s.mwCanvas && s.mwCanvas.width > 1) {
        gl.useProgram(this.quadProgram);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.mwTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.mwCanvas);
        this.mwReady = true;
      }
      if (this.mwReady) {
        const q = this.loc.quad;
        gl.useProgram(this.quadProgram);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.mwTexture);
        gl.uniform1i(q.uTex, 0);
        gl.uniform1f(q.uOpacity, s.mwOpacity != null ? s.mwOpacity : 1.0);
        gl.bindVertexArray(this.quadVao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindVertexArray(null);
      }
    }

    // Stars
    const stars = s.stars || [];
    const n = stars.length;
    if (n > 0) {
      this._ensureCapacity(n);
      const d = this.starData;
      const S = this.stride;
      for (let i = 0; i < n; i++) {
        const st = stars[i];
        const o = i * S;
        d[o]     = st.x;
        d[o + 1] = st.y;
        d[o + 2] = st.color[0] / 255;
        d[o + 3] = st.color[1] / 255;
        d[o + 4] = st.color[2] / 255;
        d[o + 5] = st.size;
        d[o + 6] = st.brightness;
        d[o + 7] = st.tightness;
      }

      gl.useProgram(this.starProgram);
      const LS = this.loc.star;
      gl.uniform2f(LS.uRes, this.cssW, this.cssH);
      gl.uniform1f(LS.uDpr, dpr);
      gl.bindVertexArray(this.starVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.starVbo);
      gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * S), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.bindVertexArray(null);
      this.starCount = n;
    } else {
      this.starCount = 0;
    }

    gl.disable(gl.BLEND);
  }

  dispose() {
    const gl = this.gl;
    this.disposed = true;
    try {
      gl.deleteBuffer(this.starVbo);
      gl.deleteTexture(this.mwTexture);
      gl.deleteTexture(this.photoTexture);
      gl.deleteProgram(this.starProgram);
      gl.deleteProgram(this.skyProgram);
      gl.deleteProgram(this.quadProgram);
      gl.deleteVertexArray(this.starVao);
      gl.deleteVertexArray(this.skyVao);
      gl.deleteVertexArray(this.quadVao);
    } catch {
      // context may already be gone
    }
  }
}

export function isWebGL2Available() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}
