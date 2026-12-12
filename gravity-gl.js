// WebGL draws behind the 2D field. Only the sky bends, never a target or a hazard.
const GravityGL = (() => {
  const skyVertex = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
      gl_Position = vec4(2.0 * uv.x - 1.0, 1.0 - 2.0 * uv.y, 0.0, 1.0);
    }`;

  const skyFragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D galaxy, farStars, nearStars;
    uniform vec2 screen, camera;
    uniform vec4 crop, well, wave;
    uniform vec3 tint, energy;
    out vec4 pixel;

    void main() {
      vec2 at = uv * screen;
      vec2 delta = at - well.xy;
      float d = length(delta), radius = well.z, reach = well.w;
      float t = energy.x, heat = energy.y;
      vec3 light = vec3(0.0);
      if (d < reach * 1.65) {
        // Radial lens mapping with a soft outer edge and a rotating band of hot gas.
        float r = d / radius;
        float falloff = 1.0 - smoothstep(0.48, 1.65, d / reach);
        float bend = (3.4 + heat * 2.1) * falloff / (r * r + 0.65);
        at -= (delta + vec2(-delta.y, delta.x) * 0.14) * bend * energy.z;
        vec2 disk = vec2(dot(delta, vec2(.984, -.178)), dot(delta, vec2(.178, .984)) * 1.95) / radius;
        float orbit = length(disk);
        float a = atan(disk.y, disk.x + .0001) - t * 1.1;
        float phase = 13.0 * log(orbit + 1.0) + 2.0 * a;
        float eddy = sin(phase + sin(3.0 * a + orbit)) * .5 + .5;
        float fibers = sin(phase * 7.0 - 5.0 * a + sin(phase + t) - t * .8);
        float streak = pow(.5 + .5 * sin(phase * 4.0 + 2.0 * eddy + t), 6.0);
        float envelope = smoothstep(1.25, 2.35, orbit) * (1.0 - smoothstep(2.4, 5.35, orbit));
        float gas = envelope * (.1 + .38 * eddy * eddy + streak * .52) * (.91 + .18 * fibers);
        float rim = 1.0 / (1.0 + 38.0 * (r - 2.05) * (r - 2.05));
        float glow = 1.0 / (1.0 + r * r * .22);
        vec3 plasma = mix(tint * tint, tint + vec3(.15), .38 + .33 * eddy + .22 * streak);
        light = (plasma * gas + tint * (.25 * glow + .29 * rim)) * (.67 + .56 * heat) * falloff;
      }
      if (wave.w > 0.0) {
        vec2 v = uv * screen - wave.xy;
        float band = (length(v) - wave.z) / 16.0;
        float crest = wave.w / (1.0 + band * band);
        at -= v * (crest * 14.0 / max(1.0, length(v)));
        light += tint * crest * .26;
      }
      vec3 sky = texture(galaxy, at * crop.xy + crop.zw).rgb;
      vec3 stars = texture(farStars, (at + camera * .36) / vec2(textureSize(farStars, 0))).rgb
                 + texture(nearStars, (at + camera * .65) / vec2(textureSize(nearStars, 0))).rgb;
      pixel = vec4(sky + stars * (1.0 + light * 3.0) + light, 1.0);
    }`;

  const batchVertex = `#version 300 es
    layout(location=0) in vec4 rect;
    layout(location=1) in vec3 rotationKind;
    layout(location=2) in vec4 color;
    uniform vec4 view;
    out vec2 local;
    flat out float kind;
    flat out vec4 tint;
    void main() {
      local = vec2((gl_VertexID & 1) == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0);
      vec2 axis = rotationKind.xy;
      vec2 offset = mat2(axis, vec2(-axis.y, axis.x)) * (local * rect.zw);
      gl_Position = vec4((rect.xy - view.xy + offset) * view.zw, 0.0, 1.0);
      kind = rotationKind.z;
      tint = color;
    }`;

  const batchFragment = `#version 300 es
    precision highp float;
    uniform sampler2D fleet;
    in vec2 local;
    flat in float kind;
    flat in vec4 tint;
    out vec4 pixel;
    void main() {
      if (kind >= 3.0) {
        float slot = kind - 3.0;
        vec2 tile = vec2(mod(slot, 4.0), floor(slot / 4.0));
        pixel = texture(fleet, (tile + .5 + local * (40.0 / 96.0)) / 4.0) * tint.a;
        return;
      }
      vec2 p = abs(local);
      float power;
      if (kind < 0.0) {
        float d = dot(p, p);
        power = .64 * max(0.0, 1.0 - d) / (1.0 + 15.0 * d);
      } else if (kind == 0.0) {
        float d = dot(p, p);
        power = .42 * max(0.0, 1.0 - d) / (1.0 + 9.0 * d)
              + 1.2 * (1.0 - smoothstep(.09, .24, p.x + p.y));
      } else if (kind == 1.0) {
        power = (1.0 - smoothstep(.08, 1.0, p.y)) * (.5 + local.x * .5);
      } else {
        power = 1.0 - smoothstep(.65, 1.0, p.x + p.y);
      }
      // Zero source alpha keeps sparks additive in the premultiplied sprite batch.
      pixel = vec4(tint.rgb * tint.a * power, 0.0);
    }`;

  function program(gl, vertex, fragment, names) {
    const handle = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(handle, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      const log = gl.getAttachedShaders(handle).map(s => gl.getShaderInfoLog(s)).join(' ');
      throw new Error(log || gl.getProgramInfoLog(handle));
    }
    const p = { handle };
    for (const name of names) p[name] = gl.getUniformLocation(handle, name);
    return p;
  }

  function texture(gl, unit, image, repeat = false) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, axis, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  // Leave bosses, animated hulls, impact squash and warning details on the foreground layer.
  const hulls = ['asteroid', 'drifter', 'swarmer', 'splitter', 'spitter', 'husk', 'charger', 'wraith', 'leech'];
  const stride = 11;

  class Renderer {
    constructor(gl, redraw) {
      this.gl = gl;
      this.data = new Float32Array(1024 * stride);
      this.slots = new Map();
      gl.canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        this.offline = true;
        redraw();
      });
      gl.canvas.addEventListener('webglcontextrestored', () => {
        this.offline = false;
        this.sky = null;
        this.slots.clear();
        redraw();
      });
    }

    setup(scene) {
      const gl = this.gl;
      this.sky = program(gl, skyVertex, skyFragment,
        ['screen', 'camera', 'well', 'wave', 'tint', 'energy', 'crop', 'galaxy', 'farStars', 'nearStars']);
      this.batch = program(gl, batchVertex, batchFragment, ['view', 'fleet']);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.useProgram(this.sky.handle);
      // Files opened directly from disk may not be uploaded as WebGL textures.
      const local = scene.galaxy.src.startsWith('file:');
      this.plate = local ? scene.layers[0].image : scene.galaxy;
      texture(gl, 0, this.plate);
      texture(gl, 1, scene.layers[2].image, true);
      texture(gl, 2, scene.layers[3].image, true);
      gl.uniform1i(this.sky.galaxy, 0);
      gl.uniform1i(this.sky.farStars, 1);
      gl.uniform1i(this.sky.nearStars, 2);

      const atlas = document.createElement('canvas');
      atlas.width = atlas.height = 384;
      const c = atlas.getContext('2d');
      if (!local) hulls.forEach((type, i) => {
        c.drawImage(scene.sprites[type].tex, (i % 4) * 96 + 8, Math.floor(i / 4) * 96 + 8);
        this.slots.set(type, 3 + i);
      });
      texture(gl, 3, atlas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.useProgram(this.batch.handle);
      gl.uniform1i(this.batch.fleet, 3);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      for (const [index, size, offset] of [[0, 4, 0], [1, 3, 4], [2, 4, 7]]) {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(index, 1);
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture or buffer setup failed');
    }

    begin(scene, run, stats, cx, cy, scale, sx, sy) {
      const gl = this.gl;
      if (this.offline || gl.isContextLost()) return false;
      if (!this.sky) {
        if (!scene.galaxy || !hulls.every(type => scene.sprites[type])) return false;
        try { this.setup(scene); }
        catch (error) {
          this.offline = true;
          console.warn('MAW: using Canvas 2D', error);
          return false;
        }
      }
      const { width: w, height: h, budget } = scene, sky = this.sky;
      const centerX = cx - sx / scale, centerY = cy - sy / scale;
      const x = w * .5 + (run.x - centerX) * scale, y = h * .5 + (run.y - centerY) * scale;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.disable(gl.BLEND);
      gl.useProgram(sky.handle);
      const factor = Math.max((w + 64) / this.plate.width, (h + 64) / this.plate.height);
      const dw = this.plate.width * factor, dh = this.plate.height * factor;
      gl.uniform4f(sky.crop, 1 / dw, 1 / dh,
        (8 + 48 * cx / MAW.WIDTH + (dw - w - 64) * (w < h ? .93 : .56)) / dw,
        (8 + 48 * cy / MAW.HEIGHT + (dh - h - 64) * .35) / dh);
      gl.uniform2f(sky.screen, w, h);
      gl.uniform2f(sky.camera, cx, cy);
      gl.uniform4f(sky.well, x, y, Math.max(1, stats.core * scale), stats.pull * scale);
      const rgb = parseInt(run.core.color.slice(1), 16);
      gl.uniform3f(sky.tint, (rgb >> 16) / 255, (rgb >> 8 & 255) / 255, (rgb & 255) / 255);
      const collapse = run.collapse;
      const heat = collapse ? 1 : run.chain / run.chainGoal + scene.swallowPulse * .45;
      gl.uniform3f(sky.energy, budget.reduced ? 0 : run.time, budget.reduced ? 0 : heat, budget.reduced ? 0 : 1);
      if (collapse?.fired && !budget.reduced) {
        const life = Math.max(0, 1 - (collapse.age - MAW.CHAIN.charge) / .5);
        gl.uniform4f(sky.wave, w / 2 + (collapse.x - centerX) * scale, h / 2 + (collapse.y - centerY) * scale,
          collapse.radius * scale * (1 - .88 * life * life), life);
      } else gl.uniform4f(sky.wave, 0, 0, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(this.batch.handle);
      gl.enable(gl.BLEND);
      gl.uniform4f(this.batch.view, centerX, centerY, 2 * scale / w, -2 * scale / h);
      this.used = 0;
      return true;
    }

    push(x, y, w, h, angle, kind, color, opacity) {
      const data = this.data;
      if (this.used === data.length) this.flush();
      let i = this.used;
      data[i++] = x; data[i++] = y; data[i++] = w; data[i++] = h;
      data[i++] = Math.cos(angle); data[i++] = Math.sin(angle); data[i++] = kind;
      data[i++] = (color >> 16) / 255; data[i++] = (color >> 8 & 255) / 255;
      data[i++] = (color & 255) / 255; data[i++] = opacity;
      this.used = i;
    }

    mote(m, radius) {
      const r = radius * 1.65;
      this.push(m.x, m.y, r, r, 0, 0, 0xffbe62, 1);
    }

    flare(f, radius, opacity) {
      const r = radius * 2.7;
      this.push(f.x, f.y, r, r, 0, -1, parseInt(f.color.slice(1), 16), opacity);
    }

    ship(e, angle) {
      const kind = this.slots.get(e.type);
      if (kind === undefined) return false;
      this.push(e.x, e.y, e.r * 1.74, e.r * 1.74, angle, kind, 0xffffff, e.phased ? .18 : 1);
      return true;
    }

    particle(pt, p) {
      const color = parseInt(pt.color.slice(1), 16), alpha = 1 - p * p;
      if (pt.kind === 'spark') {
        const dx = pt.vx * .018, dy = pt.vy * .018;
        this.push(pt.x - dx, pt.y - dy, Math.hypot(dx, dy) + .7, pt.size * 1.3,
          Math.atan2(dy, dx), 1, color, alpha);
      } else {
        const r = pt.size * (1 - p * .4);
        this.push(pt.x, pt.y, r, r * .65, pt.rot, 2, color, alpha);
      }
    }

    flush() {
      if (!this.used) return;
      const gl = this.gl;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.used);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.used / stride);
      this.used = 0;
    }
  }

  function create(canvas, redraw) {
    if (typeof WebGL2RenderingContext === 'undefined') return null;
    let gl;
    try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false }); }
    catch (error) {
      if (error.name !== 'SecurityError' && error.name !== 'NotAllowedError') throw error;
      return null;
    }
    return gl ? new Renderer(gl, redraw) : null;
  }
  return { create };
})();
