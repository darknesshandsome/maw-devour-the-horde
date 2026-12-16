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
    uniform sampler2D galaxy, farStars, nearStars, granules;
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
        light = tint * (.089 * glow + .073 * rim);

        // Sheared gas streams drift at different rates through the outer well.
        // Only the local projection samples turbulence. The rest is a static sky.
        vec2 disk = vec2(dot(delta, vec2(.984, -.178)), dot(delta, vec2(.178, .984)) * 2.46) / radius;
        float orbit2 = dot(disk, disk);
        if (orbit2 > 1.25 * 1.25 && orbit2 < 6.1 * 6.1) {
          float orbit = sqrt(orbit2);
          float a = atan(disk.y, disk.x) - t * .88;
          vec2 flow = vec2(cos(a),sin(a));
          vec2 turbulence = texture(granules,(flow * 3.5 + orbit * vec2(2.4,6.2)) / 128.0).rg;
          float phase = orbit * 7.4 + 3.0 * a + .85 * sin(a * 2.0 + orbit * 2.6 + t) + .76*turbulence.r;
          float eddy = .5 + .5 * sin(phase - .7 * t);
          float strand = .5 + .5 * sin(phase * 2.0 + a + 1.5 * eddy);
          float streak = strand * strand * strand;
          float gas = .068 + .25 * eddy * eddy + .48 * streak * streak;
          float envelope = smoothstep(1.36, 2.32, orbit) * (1.0 - smoothstep(2.3, 6.1, orbit));
          float side = .5 - .5 * disk.x / orbit;
          vec3 plasma = mix(tint * tint, tint + vec3(.13), .14 + .5 * side + .32 * streak);
          light += plasma * gas * envelope * (.41 + .86 * side) * (.2+.91*turbulence.g);
        }
        light *= (.41 + .31 * heat) * falloff;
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
      vec3 farLight = texture(farStars, (at + camera * .36) / vec2(textureSize(farStars, 0))).rgb;
      vec3 nearLight = texture(nearStars, (at + camera * .65) / vec2(textureSize(nearStars, 0))).rgb;
      float twinkle = .94 + .13 * sin(t * 1.54 + dot(at + camera * .65,vec2(.058,.042)));
      vec2 v = .5 - uv;
      vec3 grade = mix(vec3(.96,1.0,1.08),vec3(.79,.79,.92),smoothstep(.07,.44,dot(v,v)));
      pixel = vec4(sky * grade + (farLight + nearLight * twinkle) * (1.0 + light * 2.3) + light, 1.0);
    }`;

  // Four columns of hulls and projectiles. The first three kinds are procedural particles.
  const hulls = Shipyard.hulls;
  const bolts = ['spark', 'shard', 'nova', 'sickle', 'rime'];
  const atlasRows = Math.ceil((hulls.length + bolts.length) / 4);
  const tileKind = Object.fromEntries([...hulls, ...bolts].map((id, i) => [id, 3 + i]));
  const jetConfig = Object.entries(Shipyard.jets).map(([id, values]) => {
    const rgb = parseInt(Catalog.enemies[id][5].slice(1), 16);
    const channels = [rgb >> 16, rgb >> 8 & 255, rgb & 255].map(c => (c / 255).toFixed(4));
    return 'if (kind == ' + tileKind[id] + '.0) { nozzle = vec4(' + values.map(v => v.toFixed(3)) +
      '); exhaust = vec3(' + channels + '); }';
  }).join('\n');

  const batchVertex = `#version 300 es
    layout(location=0) in vec4 rect;
    layout(location=1) in vec3 rotationKind;
    layout(location=2) in vec4 color;
    uniform vec4 view, lamp;
    flat out vec4 incident, nozzle;
    flat out vec3 exhaust;
    out vec2 local;
    flat out float kind;
    flat out vec4 tint;
    void main() {
      local = vec2((gl_VertexID & 1) == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0);
      kind = rotationKind.z;
      tint = color;
      vec2 corner = local;
      vec2 axis = rotationKind.xy;
      mat2 rotation = mat2(axis, vec2(-axis.y, axis.x));
      incident = vec4(0.0);
      nozzle = vec4(0.0);
      exhaust = vec3(0.0);
      if (kind >= ${tileKind.spark}.0) {
        // Match the 2D bolt's tip offset and its 80 x 36 source texture.
        corner.x -= 9.0 / 13.0;
        local.y *= 36.0 / 80.0;
      } else if (kind >= 3.0) {
        // Bring the stellar key light into each hull's tangent space once per vertex.
        vec2 toCore = lamp.xy - rect.xy;
        float attenuation = lamp.z / (1.0 + dot(toCore, toCore) * .000019);
        vec3 key = normalize(vec3(toCore * rotation, 62.0));
        incident = vec4(key, attenuation);
        if (lamp.w > 0.0) {
          ${jetConfig}
          if (nozzle.z > 0.0) {
            nozzle.z *= 1.0 + .14 * sin(color.r);
            if (local.x < 0.0) corner.x = local.x = -1.12;
          }
        }
        tint.r = .57 + .31 * sin(color.r);
      }
      // Recover along the impact axis, independent of the ship's heading.
      if (kind >= 3.0 && kind < ${tileKind.spark}.0 && color.b > 0.0) {
        vec2 hit = vec2(cos(color.g), sin(color.g));
        corner += color.b * (.13 * corner - .29 * dot(hit, corner) * hit);
      }
      vec2 offset = rotation * (corner * rect.zw);
      gl_Position = vec4((rect.xy - view.xy + offset) * view.zw, 0.0, 1.0);
    }`;

  const batchFragment = `#version 300 es
    precision highp float;
    uniform sampler2D fleet, relief;
    uniform vec3 hue;
    flat in vec4 incident, nozzle;
    flat in vec3 exhaust;
    in vec2 local;
    flat in float kind;
    flat in vec4 tint;
    out vec4 pixel;
    void main() {
      if (kind >= 3.0) {
        float slot = kind - 3.0;
        vec2 tile = vec2(mod(slot, 4.0), floor(slot / 4.0));
        vec2 coord = (tile + .5 + local * (40.0 / 96.0)) / vec2(4.0, ${atlasRows}.0);
        float bias = kind >= ${tileKind.spark}.0 ? -.8 : -.55;
        pixel = texture(fleet, coord, bias) * tint.a;
        if (kind >= ${tileKind.spark}.0) {
          pixel.a = 0.0;
          return;
        }
        if (incident.w > .012) {
          vec3 material = texture(relief, coord, -.2).rgb;
          vec2 n = material.rg * 2.0 - 1.0;
          vec3 normal = vec3(n, sqrt(max(0.0, 1.0 - dot(n,n))));
          float facing = max(0.0, dot(normal, incident.xyz));
          vec3 halfway = normalize(incident.xyz + vec3(0.0, 0.0, 1.0));
          float glossy = pow(max(dot(normal, halfway), 0.0), 24.0);
          float energy = incident.w * material.b * pixel.a;
          pixel.rgb += (.215 * facing * hue + .55 * glossy * mix(hue, vec3(1.0), .37)) * energy;
        }
        if (tint.b > 0.0) {
          float luma = dot(pixel.rgb, vec3(.213, .715, .072));
          pixel.rgb = min(vec3(pixel.a), (1.0 + .81 * tint.b) * mix(vec3(luma), pixel.rgb, .81));
        }
        if (nozzle.z > 0.0) {
          float depth = (-local.x * 1.74 - nozzle.x) / nozzle.z;
          float side = abs(abs(local.y * 1.74) - nozzle.y) / nozzle.w;
          float jet = max(0.0, 1.0 - side * .8 - abs(depth - .04));
          float halo = max(0.0, 1.0 - side * .42 - abs(depth - .02)) * .28;
          pixel.rgb += tint.a * (exhaust * (jet * 1.24 + halo) + vec3(jet * jet * 1.16));
        } else if (kind == ${tileKind.volatile}.0 || kind == ${tileKind.mirror}.0) {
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
    if (image instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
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
          this.links = [link(gl, skyVertex, skyFragment), link(gl, batchVertex, batchFragment),
            link(gl, Stellar.vertex, Stellar.fragment)];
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
        ['screen', 'camera', 'well', 'wave', 'tint', 'energy', 'crop', 'galaxy', 'farStars', 'nearStars', 'granules']);
      this.batch = program(gl, this.links[1], ['view', 'fleet', 'relief', 'lamp', 'hue']);
      this.star = program(gl, this.links[2], ['frame', 'grain', 'state', 'body', 'tint']);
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
      gl.uniform1i(this.sky.granules, 5);

      const atlas = document.createElement('canvas');
      atlas.width = 576; atlas.height = 144 * atlasRows;
      const c = atlas.getContext('2d');
      const place = (id, image) => {
        const i = tileKind[id] - 3, h = 120 * image.height / image.width;
        c.drawImage(image, (i % 4) * 144 + 12, Math.floor(i / 4) * 144 + (144 - h) / 2, 120, h);
      };
      if (!local) for (const id of hulls) {
        place(id, scene.sprites[id].tex);
        this.slots.set(id, tileKind[id]);
      }
      for (const id of bolts) place(id, scene.bolts[id]);
      const upload = unit => {
        texture(gl, unit, atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      };
      upload(3);
      c.fillStyle = '#808000'; c.fillRect(0, 0, atlas.width, atlas.height);
      if (!local) for (const id of hulls) place(id, scene.sprites[id].relief);
      upload(4);
      gl.useProgram(this.batch.handle);
      gl.uniform1i(this.batch.fleet, 3);
      gl.uniform1i(this.batch.relief, 4);
      texture(gl, 5, Stellar.noise(), true);
      gl.useProgram(this.star.handle);
      gl.uniform1i(this.star.grain, 5);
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
      gl.uniform3f(sky.energy, budget.reduced ? 0 : (run.visualTime ?? run.time), budget.reduced ? 0 : heat, budget.reduced ? 0 : 1);
      if (collapse?.fired && !budget.reduced) {
        const life = Math.max(0, 1 - (collapse.age - MAW.CHAIN.charge) / .5);
        gl.uniform4f(sky.wave, w / 2 + (collapse.x - centerX) * scale, h / 2 + (collapse.y - centerY) * scale,
          collapse.radius * scale * (1 - .88 * life * life), life);
      } else if (!budget.reduced && run.cast && run.time - run.cast.time < .32) {
        const cast = run.cast, life = Math.max(0, 1 - ((run.visualTime ?? run.time) - cast.time) / .32);
        gl.uniform4f(sky.wave, w / 2 + (cast.x - centerX) * scale, h / 2 + (cast.y - centerY) * scale,
          (stats.core + 95 * (1 - life * life)) * scale, .48 * life);
      } else gl.uniform4f(sky.wave, 0, 0, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(this.batch.handle);
      gl.enable(gl.BLEND);
      gl.uniform4f(this.batch.view, centerX, centerY, 2 * scale / w, -2 * scale / h);
      const detailed = !budget.reduced && budget.detail.trails > 2;
      gl.uniform4f(this.batch.lamp, run.x, run.y, detailed ? .86 + heat * .66 : 0, detailed ? 1 : 0);
      gl.uniform3f(this.batch.hue, (rgb >> 16) / 255, (rgb >> 8 & 255) / 255, (rgb & 255) / 255);
      this.used = 0;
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

    mote(x, y, radius) {
      const r = radius * 1.65;
      this.tinted(x, y, r, r, 0, 0, 0xffbe62, 1);
    }

    flare(f, radius, opacity) {
      const r = radius * 2.7;
      this.tinted(f.x, f.y, r, r, 0, -1, parseInt(f.color.slice(1), 16), opacity);
    }

    ship(e, x, y, angle, motion, squash) {
      const kind = this.slots.get(e.type);
      if (kind === undefined) return false;
      // Hulls use the particle tint channels for animation phase and hit response.
      const phase = kind === tileKind.volatile || kind === tileKind.mirror ? motion * 9 + e.seed : motion * 26 + e.seed;
      this.push(x, y, e.r * 1.74, e.r * 1.74, angle, kind, e.phased ? .18 : 1,
        phase, squash ? e.impact.angle - angle : 0, squash);
      return true;
    }

    shot(p, x, y) {
      const halfHeight=p.kind==='sickle' ? (p.backcut ? 17 : 11) : 5.2;
      this.push(x, y, p.kind === 'sickle' ? 18 : 13, halfHeight, p.angle, tileKind[p.kind] ?? tileKind.spark, 1);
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

    drawStar(scene, run, x, y, radius) {
      const gl = this.gl, star = this.star;
      const { width, height, budget } = scene;
      const dpr = scene.cosmos.width / width;
      const rgb = parseInt(run.core.color.slice(1), 16);
      const heat = run.collapse ? 1 : run.chain / run.chainGoal;
      const cast = run.cast ? Math.max(0, 1 - (run.time - run.cast.time) / .24) : 0;
      const surge = Math.min(1, cast + scene.swallowPulse + (run.activeAura ? .42 : 0) + (run.collapse ? .54 : 0));
      gl.useProgram(star.handle);
      gl.uniform4f(star.frame, x * 2 / width - 1, 1 - y * 2 / height, radius * 8 / width, -radius * 8 / height);
      gl.uniform4f(star.state, budget.reduced ? 0 : (run.visualTime ?? run.time), heat, 1 / Math.max(1, radius * dpr), budget.reduced ? 0 : surge);
      gl.uniform1i(star.body, Stellar.ids.indexOf(run.coreId));
      gl.uniform3f(star.tint, (rgb >> 16) / 255, (rgb >> 8 & 255) / 255, (rgb & 255) / 255);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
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
    catch { return null; }
    return gl ? new Renderer(gl, redraw) : null;
  }
  return { create };
})();
