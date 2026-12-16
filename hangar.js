// The guide projects the original meshes at inspection size. Depth, normals
// and the frame buffer are retained while turning one exhibit. It never
// needs a second WebGL context or a running game.
const Hangar = (() => {
  const tau = Math.PI * 2;
  const guardians = typeof Frontier === 'undefined' ? {} : Frontier.guardians;
  const ships = [...Shipyard.hulls, 'knight', 'dwarf', ...Object.keys(guardians)];
  const mounts = Shipyard.mounts;

  function assembly(id) {
    const mesh = HullMesh.build(id);
    if (id !== 'knight' && id !== 'dwarf') return mesh;
    const vanes = HullMesh.build(id + 'Vane'), dwarf = id === 'dwarf';
    const count = dwarf ? 8 : 6, scale = (dwarf ? 185 : 217) / 410;
    for (let j = 0; j < count; j++) {
      const a = tau * j / count, co = Math.cos(a), si = Math.sin(a);
      const project = ([x,y,z]) => {
        const reach = 112 + x * scale;
        return [co * reach - si * y * scale, si * reach + co * y * scale, 55 + z * scale];
      };
      for (const [p,q,r,m] of vanes) mesh.push([project(p),project(q),project(r),m]);
    }
    return mesh;
  }

  class Turntable {
    constructor(canvas, size = 400) {
      this.c = canvas.getContext('2d');
      this.size = canvas.width = canvas.height = size;
      this.frame = this.c.createImageData(this.size,this.size);
      this.target = {};
      const count = (this.size/4)**2;
      this.glow = new Float32Array(count);
      this.horizontal = new Float32Array(count);
    }

    select(id) {
      const color = HullMesh.colorOf(id);
      const packed = parseInt(color.slice(1),16);
      this.tint = [packed>>16,packed>>8&255,packed&255].map(v => (v/255)**1.5);
      this.mesh = assembly(id);
      this.faces = this.mesh.map(() => [[0,0,0],[0,0,0],[0,0,0]]);
      this.light = new Float32Array(this.mesh.length * 4);
      let radius = 0, low = Infinity, high = -Infinity;
      for (const face of this.mesh) {
        for (let i = 0; i < 3; i++) {
          const [x,y,z] = face[i];
          radius = Math.max(radius,Math.hypot(x,y));
          low = Math.min(low,z); high = Math.max(high,z);
        }
      }
      this.center = (low + high) / 2;
      this.extent = Math.hypot(radius,(high-low)/2) * 1.08;
    }

    draw(yaw,pitch) {
      const { mesh, faces, light, center, extent, size } = this;
      const co = Math.cos(yaw), si = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      for (let i = 0; i < mesh.length; i++) {
        const src = mesh[i], dst = faces[i];
        for (let j = 0; j < 3; j++) {
          const v = src[j], out = dst[j], y = si*v[0]+co*v[1], z = v[2]-center;
          out[0] = co*v[0]-si*v[1];
          out[1] = cp*y-sp*z;
          out[2] = sp*y+cp*z;
        }
      }
      const result = HullMesh.raster(faces,extent,size,this.target);
      // Two fixed studio lights make the moving facets readable even on
      // the dark reverse side of a plate. Emissive strips keep their hue.
      for (let i = 0; i < mesh.length; i++) {
        const n = result.normals[i], m = mesh[i][3];
        const key = Math.max(0, -.34*n[0]-.76*n[1]+.55*n[2]);
        const rim = Math.max(0, .83*n[0]+.51*n[1]+.21*n[2]);
        const gloss = Math.max(0, -.19*n[0]-.43*n[1]+.883*n[2]);
        const shine = m.spec * (154*gloss**36 + 112*rim**6 + 49*(1-n[2])**3);
        const level = (.20+.93*key+.22*rim) * (1-Math.min(1,m.emit)) + m.emit;
        const j = i*4;
        light[j] = m.rgb[0]*level + shine*.86;
        light[j+1] = m.rgb[1]*level + shine*.96 + 4;
        light[j+2] = m.rgb[2]*level + shine + 13;
        light[j+3] = m.emit;
      }
      this.shade(result);
      this.c.putImageData(this.frame,0,0);
    }

    shade({ id, z, scale }) {
      const { light, size, glow, horizontal, tint } = this, frame = this.frame.data;
      const side = size / 4;
      glow.fill(0);
      frame.fill(0);
      // Sample the local depth field for contact shadows and bevels.
      const far = size*9+4, near = size*3+1;
      for (let i = 0; i < id.length; i++) {
        if (id[i] < 0) continue;
        const f = id[i]*4, p = i*4, h = z[i];
        const shadow = z[i-near] > h + 3/scale || z[i-far] > h + 10/scale;
        const rim = z[i-2] < h-4 || z[i-2*size] < h-4;
        const occ = z[i+2] > h+3 || z[i+size*2] > h+3;
        const lit = light[f+3] > 0;
        if (lit) glow[(i % size >> 2) + ((i / size >> 2) * side)] += light[f+3]/16;
        const grain = (Math.imul(i, 1597334677) >>> 24) / 255 - .5;
        const exposure = lit ? 1 : (shadow ? .48 : 1) * (occ ? .65 : 1) * (1 + .14*grain);
        const bevel = !lit && rim ? (shadow ? 27 : 83) : 0;
        frame[p] = light[f]*exposure + bevel;
        frame[p+1] = light[f+1]*exposure + bevel;
        frame[p+2] = light[f+2]*exposure + bevel;
        frame[p+3] = 255;
      }
      // Separable glow at quarter resolution, only from emissive faces.
      for (let i = 2; i < glow.length-2; i++) {
        horizontal[i] = (glow[i-2]+4*glow[i-1]+6*glow[i]+4*glow[i+1]+glow[i+2])/16;
      }
      const s = side, g = horizontal;
      for (let i = 2*s; i < glow.length-2*s; i++) {
        glow[i] = (g[i-2*s]+4*g[i-s]+6*g[i]+4*g[i+s]+g[i+2*s])/16;
      }
      for (let y = 0; y < size - 4; y++) {
        const row = (y>>2)*side, v = (y&3)/4;
        for (let x = 0; x < size - 4; x++) {
          const j = row+(x>>2), u = (x&3)/4;
          const a = glow[j]*(1-u) + glow[j+1]*u, b = glow[j+s]*(1-u) + glow[j+s+1]*u;
          const emission = a*(1-v) + b*v;
          if (emission < .004) continue;
          const p = 4*(x+y*size);
          if (!frame[p+3]) {
            frame[p+3] = emission*142;
            for (let k = 0; k < 3; k++) frame[p+k] = 255*tint[k];
          } else {
            for (let k = 0; k < 3; k++) frame[p+k] += 137*emission*tint[k];
          }
        }
      }
    }
  }

  // Share the z-buffered model between the guide and live encounters.
  // Cache only the lit surface, never the scratch buffers or triangle lists.
  const plates = new Map();
  function portrait(id) {
    if (!plates.has(id)) {
      const canvas = document.createElement('canvas');
      const view = new Turntable(canvas, guardians[id] ? 224 : 128);
      view.select(id);
      view.draw(0,.15);
      plates.set(id,canvas);
    }
    return plates.get(id);
  }

  function panel() {
    const t = I18n.t;
    return '<details id="hangar" class="hangar"><summary><span class="hangar-badge">3D</span>' +
      '<strong>' + t('hangarTitle') + '</strong><small>' + t('hangarCount', { n:ships.length+mounts.length }) +
      '</small></summary><div class="hangar-body"><div class="hangar-stage">' +
      '<div class="hangar-viewport"><span id="hangar-index"></span>' +
      '<canvas id="hangar-canvas" aria-hidden="true"></canvas></div>' +
      '<div class="hangar-controls"><button type="button" id="hangar-spin" aria-pressed="false">' +
      t('hangarSpin') + '</button><input id="hangar-turn" aria-label="' + t('hangarRotate') +
      '" type="range" min="0" max="360" step="1"><button type="button" id="hangar-reset">' +
      t('hangarReset') + '</button></div></div>' +
      '<div class="hangar-catalog"><div class="hangar-switch">' +
      '<button type="button" id="hangar-fleet" aria-pressed="true">' + t('hangarFleet') + ' · ' + ships.length + '</button>' +
      '<button type="button" id="hangar-mounts" aria-pressed="false">' + t('buildWeapons') + ' · ' + mounts.length + '</button></div>' +
      '<div id="hangar-grid"></div><div class="hangar-copy" aria-live="polite" aria-atomic="true">' +
      '<h3 id="hangar-name"></h3><p id="hangar-tip"></p></div>' +
      '<p class="hangar-help">' + t('hangarHelp') + '</p></div></div></details>';
  }

  function connect(root, reduced, tick) {
    const get = key => root.querySelector('#hangar-' + key);
    const canvas = get('canvas'), spin = get('spin'), turn = get('turn'), grid = get('grid');
    const fleet = get('fleet'), guns = get('mounts');
    let view, drag, frame = 0, last = 0, spinning = false, disposed = false;
    let yaw, pitch, group = ships, selected = 'drifter';
    const name = id => group === ships ? (guardians[id]?.name || I18n.enemy(id)) : I18n.weapon(id).name;
    function reset() { yaw = -.47; pitch = .49; }
    function setSpin(on) {
      spinning = on;
      last = 0;
      spin.setAttribute('aria-pressed', String(on));
    }
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0; drag = null;
      setSpin(false);
    }
    function request() {
      if (!frame && !disposed && root.open) frame = requestAnimationFrame(draw);
    }
    function draw(stamp) {
      frame = 0;
      if (disposed || !root.open) return;
      if (spinning) {
        request();
        if (last && stamp-last < 1000/24 - .5) return;
        if (last) yaw += Math.min(.08,(stamp-last)/1000)*.68;
        last = stamp;
      }
      view.draw(yaw,pitch);
      turn.value = yaw === tau ? 360 : Math.round(((yaw/tau)%1+1)%1*360);
    }
    function select(id) {
      if (!group.includes(id)) return;
      selected = id;
      view.select(id);
      const enemy = group === ships, weapon = enemy ? null : I18n.weapon(id);
      const color = HullMesh.colorOf(id);
      root.style.setProperty('--model-color',color);
      for (const button of grid.querySelectorAll('[data-model]')) {
        button.setAttribute('aria-pressed', String(button.dataset.model===id));
      }
      get('index').textContent = String(group.indexOf(id)+1).padStart(2,'0') + ' / ' + group.length;
      get('name').textContent = name(id);
      get('tip').textContent = enemy ? (guardians[id]?.detail || I18n.t('hangarTactics')[id]) :
        weapon.description + ' ' + weapon.evo + ' · ' + weapon.evolved;
      request();
    }
    function switchGroup(list) {
      group = list;
      fleet.setAttribute('aria-pressed',String(list===ships));
      guns.setAttribute('aria-pressed',String(list===mounts));
      grid.innerHTML = list.map(id => {
        if (guardians[id]) return '<button type="button" data-model="' + id + '" title="' + name(id) +
          '" aria-label="' + name(id) + '"><canvas width="96" height="96" data-plate="'+id+'" aria-hidden="true"></canvas></button>';
        const i = Shipyard.order.indexOf(id), columns = Shipyard.columns;
        const rows = Shipyard.normalRow / Shipyard.cell + .5;
        const x = 100 * (i%columns)/(columns-1), y = 100 * Math.floor(i/columns)/(rows-1);
        return '<button type="button" aria-label="' + name(id) + '" title="' + name(id) +
          '" data-model="' + id + '"><span style="background-size:' + columns*100 + '% ' + rows*100 +
          '%;background-position:' + x + '% ' + y + '%"></span></button>';
      }).join('');
      for (const tile of grid.querySelectorAll('[data-plate]')) {
        tile.getContext('2d').drawImage(portrait(tile.dataset.plate),0,0,96,96);
      }
      select(list===ships ? 'drifter' : list[0]);
    }
    root.addEventListener('toggle', () => {
      if (disposed || !root.open) { stop(); return; }
      spin.hidden = reduced;
      if (view) { request(); return; }
      reset();
      view = new Turntable(canvas);
      switchGroup(ships);
    });
    fleet.addEventListener('click', () => { if (group!==ships) { tick(); switchGroup(ships); } });
    guns.addEventListener('click', () => { if (group!==mounts) { tick(); switchGroup(mounts); } });
    grid.addEventListener('click', e => {
      const id = e.target.closest('[data-model]')?.dataset.model;
      if (id && id!==selected) { tick(); select(id); }
    });
    spin.addEventListener('click', () => { setSpin(!spinning && !reduced); request(); });
    get('reset').addEventListener('click', () => { stop(); reset(); request(); });
    turn.addEventListener('input', () => { setSpin(false); yaw = Number(turn.value)*tau/360; request(); });
    canvas.addEventListener('pointerdown', e => {
      if (drag || e.button!==0) return;
      setSpin(false);
      drag = { id:e.pointerId, x:e.clientX, y:e.clientY, yaw, pitch };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      yaw = drag.yaw + (e.clientX-drag.x)*.016;
      pitch = Math.max(-.62, Math.min(.68, drag.pitch + (drag.y-e.clientY)*.009));
      request();
    });
    function release(e) { if (drag?.id===e.pointerId) drag = null; }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,release);
    return {
      setReducedMotion(value) {
        spin.hidden = reduced = value;
        if (value) setSpin(false);
      },
      dispose() { disposed = true; stop(); view = null; }
    };
  }

  return { panel, connect, Turntable, portrait };
})();
