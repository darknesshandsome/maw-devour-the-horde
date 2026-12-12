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
      float d2 = dot(delta, delta), radius = well.z, reach = well.w;
      float t = energy.x, heat = energy.y;
      vec3 light = vec3(0.0);
      if (d2 < reach * reach * (1.65 * 1.65)) {
        float d = sqrt(d2), r = d / radius;
        float falloff = 1.0 - smoothstep(.48, 1.65, d / reach);
        float bend = (3.4 + heat * 2.1) * falloff / (r * r + 0.65);
        at -= (delta + vec2(-delta.y, delta.x) * 0.14) * bend * energy.z;
        float rim = 1.0 / (1.0 + 38.0 * (r - 2.05) * (r - 2.05));
        float glow = 1.0 / (1.0 + r * r * .22);
        light = tint * (.23 * glow + .26 * rim);

        // Only the projected disk needs angular detail. Its approaching side burns brighter.
        vec2 disk = vec2(dot(delta, vec2(.984, -.178)), dot(delta, vec2(.178, .984)) * 2.04) / radius;
        float orbit2 = dot(disk, disk);
        if (orbit2 > 1.25 * 1.25 && orbit2 < 5.8 * 5.8) {
          float orbit = sqrt(orbit2);
          float a = atan(disk.y, disk.x) - t * .92;
          float phase = orbit * 6.4 + 3.0 * a + .85 * sin(a * 2.0 + orbit * 2.6 + t);
          float eddy = .5 + .5 * sin(phase - .7 * t);
          float strand = .5 + .5 * sin(phase * 2.0 + a + 1.5 * eddy);
          float streak = strand * strand * strand;
          float gas = .08 + .36 * eddy * eddy + .56 * mix(.2, streak * streak, smoothstep(10.0, 29.0, radius));
          float envelope = smoothstep(1.25, 2.35, orbit) * (1.0 - smoothstep(2.4, 5.8, orbit));
          float side = .5 - .5 * disk.x / orbit;
          vec3 plasma = mix(tint * tint, tint + vec3(.13), .16 + .48 * side + .36 * streak);
          light += plasma * gas * envelope * (.58 + .95 * side);
        }
        light *= (.74 + .63 * heat) * falloff;
      }
      if (wave.w > 0.0) {
        vec2 v = uv * screen - wave.xy;
        float band = length(v) - wave.z;
        if (abs(band) < 96.0) {
          float crest = wave.w * (1.0 - smoothstep(44.0, 96.0, abs(band))) / (1.0 + band * band / 256.0);
          at -= v * (crest * 14.0 / max(1.0, length(v)));
          light += tint * crest * (.22 + .21 / (1.0 + band * band * .22));
        }
      }
      vec3 sky = texture(galaxy, at * crop.xy + crop.zw).rgb;
      vec3 stars = texture(farStars, (at + camera * .36) / vec2(textureSize(farStars, 0))).rgb
                 + texture(nearStars, (at + camera * .65) / vec2(textureSize(nearStars, 0))).rgb;
      pixel = vec4(sky + stars * (1.0 + light * 3.0) + light, 1.0);
    }`;

  // A 4 x 4 atlas. The first three instance kinds are procedural particles.
  const hulls = ['asteroid', 'drifter', 'swarmer', 'splitter', 'spitter', 'husk', 'charger', 'wraith', 'leech',
    'volatile', 'mirror', 'anchor', 'courier'];
  const bolts = ['spark', 'shard', 'nova'];
  const tileKind = Object.fromEntries([...hulls, ...bolts].map((id, i) => [id, 3 + i]));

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
      kind = rotationKind.z;
      tint = color;
      vec2 corner = local;
      if (kind >= ${tileKind.spark}.0) {
        // Match the 2D bolt's tip offset and its 80 x 36 source texture.
        corner.x -= 9.0 / 13.0;
        local.y *= 36.0 / 80.0;
      } else if (kind >= ${tileKind.anchor}.0) {
        if (local.x < 0.0) corner.x = local.x = -1.1;
        tint.r = 1.0 + .17 * sin(color.r);
      } else if (kind >= ${tileKind.volatile}.0) {
        tint.r = .57 + .31 * sin(color.r);
      }
      // Recover along the impact axis, independent of the ship's heading.
      if (kind >= 3.0 && kind < ${tileKind.spark}.0 && color.b > 0.0) {
        vec2 hit = vec2(cos(color.g), sin(color.g));
        corner += color.b * (.13 * corner - .29 * dot(hit, corner) * hit);
      }
      vec2 axis = rotationKind.xy;
      vec2 offset = mat2(axis, vec2(-axis.y, axis.x)) * (corner * rect.zw);
      gl_Position = vec4((rect.xy - view.xy + offset) * view.zw, 0.0, 1.0);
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
        float bias = kind >= ${tileKind.spark}.0 ? -.8 : 0.0;
        pixel = texture(fleet, (tile + .5 + local * (40.0 / 96.0)) / 4.0, bias) * tint.a;
        if (kind >= ${tileKind.spark}.0) {
          pixel.a = 0.0;
          return;
        }
        if (tint.b > 0.0) {
          float luma = dot(pixel.rgb, vec3(.213, .715, .072));
          pixel.rgb = min(vec3(pixel.a), 1.9 * mix(vec3(luma), pixel.rgb, .6));
        }
        if (kind >= ${tileKind.anchor}.0) {
          bool courier = kind == ${tileKind.courier}.0;
          float aft = (-local.x * 1.74 - 1.07) / (tint.r * (courier ? .68 : .33));
          float side = abs(abs(local.y) * 1.74 - (courier ? .12 : .32));
          float jet = max(0.0, 1.0 - side * 13.0 - abs(aft - .1) * .96);
          vec3 flame = courier ? vec3(.54, 1.0, .94) : vec3(1.0, .7, .32);
          pixel.rgb += flame * jet * 1.8;
        } else if (kind >= ${tileKind.volatile}.0) {
          bool hot = kind == ${tileKind.volatile}.0;
          float d = length(local) * 1.74 / (hot ? .23 : .14);
          vec3 light = hot ? vec3(1.0, .94, .63) : vec3(.67, .98, 1.0);
          pixel.rgb = mix(pixel.rgb, light, tint.r * (1.0 - smoothstep(.72, 1.18, d)));
        }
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

  function link(gl, vertex, fragment) {
    const handle = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(handle, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    return handle;
  }

  function program(gl, handle, names) {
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
        this.links = null;
        this.sky = null;
        this.slots.clear();
        redraw();
      });
    }

    prepare(scene) {
      const gl = this.gl;
      if (this.offline || gl.isContextLost()) return false;
      if (this.sky) return true;
      if (this.waiting) return false;
      try {
        if (!this.links) {
          this.parallel = gl.getExtension('KHR_parallel_shader_compile');
          this.links = [link(gl, skyVertex, skyFragment), link(gl, batchVertex, batchFragment)];
        }
        if (!scene.galaxy || !hulls.every(type => scene.sprites[type])) return false;
        // Checking link status too early can block the main thread on a cold driver.
        if (this.parallel && !this.links.every(p => gl.getProgramParameter(p, this.parallel.COMPLETION_STATUS_KHR))) {
          this.waiting = requestAnimationFrame(() => {
            this.waiting = 0;
            if (scene.useWebGL && this.prepare(scene)) scene.redraw();
          });
          return false;
        }
        this.setup(scene);
        return true;
      } catch (error) {
        this.offline = true;
        console.warn('MAW: using Canvas 2D', error);
        return false;
      }
    }

    setup(scene) {
      const gl = this.gl;
      this.sky = program(gl, this.links[0],
        ['screen', 'camera', 'well', 'wave', 'tint', 'energy', 'crop', 'galaxy', 'farStars', 'nearStars']);
      this.batch = program(gl, this.links[1], ['view', 'fleet']);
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
      const place = (id, image) => {
        const i = tileKind[id] - 3;
        c.drawImage(image, (i % 4) * 96 + 8, Math.floor(i / 4) * 96 + (96 - image.height) / 2);
      };
      if (!local) for (const id of hulls) {
        place(id, scene.sprites[id].tex);
        this.slots.set(id, tileKind[id]);
      }
      for (const id of bolts) place(id, scene.bolts[id]);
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
      if (!this.prepare(scene)) return false;
      const gl = this.gl;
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

    push(x, y, w, h, angle, kind, opacity, red = 0, green = 0, blue = 0) {
      const data = this.data;
      if (this.used === data.length) this.flush();
      let i = this.used;
      data[i++] = x; data[i++] = y; data[i++] = w; data[i++] = h;
      data[i++] = Math.cos(angle); data[i++] = Math.sin(angle); data[i++] = kind;
      data[i++] = red; data[i++] = green; data[i++] = blue; data[i++] = opacity;
      this.used = i;
    }

    tinted(x, y, w, h, angle, kind, color, opacity) {
      this.push(x, y, w, h, angle, kind, opacity, (color >> 16) / 255, (color >> 8 & 255) / 255, (color & 255) / 255);
    }

    mote(m, radius) {
      const r = radius * 1.65;
      this.tinted(m.x, m.y, r, r, 0, 0, 0xffbe62, 1);
    }

    flare(f, radius, opacity) {
      const r = radius * 2.7;
      this.tinted(f.x, f.y, r, r, 0, -1, parseInt(f.color.slice(1), 16), opacity);
    }

    ship(e, x, y, angle, motion, squash) {
      const kind = this.slots.get(e.type);
      if (kind === undefined) return false;
      // Hulls use the particle tint channels for animation phase and hit response.
      const phase = kind === tileKind.volatile || kind === tileKind.mirror ? motion * 9 + e.seed : motion * 26;
      this.push(x, y, e.r * 1.74, e.r * 1.74, angle, kind, e.phased ? .18 : 1,
        phase, squash ? e.impact.angle - angle : 0, squash);
      return true;
    }

    shot(p) {
      this.push(p.x, p.y, 13, 5.2, p.angle, tileKind[p.kind] ?? tileKind.spark, 1);
    }

    particle(pt, p) {
      const color = parseInt(pt.color.slice(1), 16), alpha = 1 - p * p;
      if (pt.kind === 'spark') {
        const dx = pt.vx * .018, dy = pt.vy * .018;
        this.tinted(pt.x - dx, pt.y - dy, Math.hypot(dx, dy) + .7, pt.size * 1.3,
          Math.atan2(dy, dx), 1, color, alpha);
      } else {
        const r = pt.size * (1 - p * .4);
        this.tinted(pt.x, pt.y, r, r * .65, pt.rot, 2, color, alpha);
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
