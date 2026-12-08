const Space = (() => {
  const tau = Math.PI * 2;
  const coreArtSize = { singularity:7.1, pulsar:6.4, quasar:6.8, wormhole:4.2, magnetar:5.7, binary:5.4, whitehole:5.2, neutron:3.7 };
  function circle(c, x, y, r, fill = true) { c.beginPath(); c.arc(x, y, r, 0, tau); fill ? c.fill() : c.stroke(); }
  function ellipse(c, x, y, rx, ry, angle, start = 0, end = tau) { c.beginPath(); c.ellipse(x, y, rx, ry, angle, start, end); c.stroke(); }
  function path(c, coords, close = false) {
    c.beginPath(); c.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
    if (close) c.closePath();
  }
  function polygon(c, n, outer, inner = outer) {
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = i * tau / n, r = i % 2 ? inner : outer;
      if (!i) c.moveTo(r, 0); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  }
  function surface(w, h) { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return canvas; }
  function randomSource(seed) {
    return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function glow(c, x, y, r, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + alpha); g.addColorStop(1, color + '00');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  function icon(canvas, id, color) {
    canvas.width = 72; canvas.height = 72;
    const c = canvas.getContext('2d');
    c.translate(36, 36); c.scale(29, 29); c.strokeStyle = color; c.fillStyle = color;
    c.lineWidth = .078; c.lineCap = 'round'; c.lineJoin = 'round';
    switch (id) {
      case 'singularity': case 'quasar': case 'horizon': case 'efficiency':
        circle(c, 0, 0, .45, false); ellipse(c, 0, 0, .93, .20, -.38); ellipse(c, 0, 0, .64, .62, 0, 3.44, 5.82);
        if (id === 'quasar' || id === 'efficiency') ellipse(c, 0, 0, 1, .34, -.4, .3, 2.9);
        break;
      case 'pulsar': case 'nova': case 'rotation':
        c.rotate(-.28); polygon(c, 12, .95, .33); c.stroke(); circle(c, 0, 0, .21); break;
      case 'spark': case 'comet': case 'speed':
        path(c, [-.82, .76, -.34, -.02, .88, -.77, .44, .07, -.3, .46, -.82, .76]); c.stroke();
        path(c, [-.62, .44, .35, -.32]); c.stroke(); break;
      case 'shard': case 'mine':
        polygon(c, 4, .66, .42); c.stroke(); c.rotate(.65); polygon(c, 4, .87, .23); c.stroke(); break;
      case 'lance': case 'tether': case 'magnet':
        for (const d of [-.28, 0, .28]) { path(c, [-.68, .48 + d, .65, -.48 + d]); c.stroke(); }
        circle(c, -.45, .3, .21, false); circle(c, .46, -.32, .18, false); break;
      case 'arc': case 'grip':
        path(c, [-.75, .55, -.3, -.12, .02, .16, .65, -.68, .28, .05, .02, -.1]); c.stroke();
        circle(c, -.75, .55, .13); circle(c, .66, -.68, .13); break;
      case 'pulse': case 'shield':
        for (const r of [.25, .55, .86]) ellipse(c, 0, 0, r, r * .73, -.35, .2, 5.85); break;
      case 'regen': case 'repair':
        path(c, [-.7, 0, .7, 0]); c.stroke(); path(c, [0, -.7, 0, .7]); c.stroke(); circle(c, 0, 0, .84, false); break;
      default: polygon(c, 6, .77); c.stroke(); circle(c, 0, 0, .27);
    }
  }

  function sketchBackdrop(c, w, h, color) {
    const cx = w * .5, cy = h * .5;
    glow(c, cx, cy, 92, color, '26');
    c.strokeStyle = color + '1a';
    c.lineWidth = 1;
    circle(c, cx, cy, 36, false);
    c.setLineDash([2, 6]);
    circle(c, cx, cy, 56, false);
    c.setLineDash([]);
    c.strokeStyle = 'rgba(255,244,224,0.06)';
    path(c, [14, cy, w - 14, cy]); c.stroke();
  }

  function weaponSketch(canvas, id, color) {
    canvas.width = 520; canvas.height = 176;
    const c = canvas.getContext('2d'); c.scale(2, 2); c.lineCap = 'round'; c.lineJoin = 'round';
    sketchBackdrop(c, 260, 88, color);
    const x = id === 'nova' || id === 'pulse' ? 124 : 46, y = 44;
    c.strokeStyle = color + '44'; c.setLineDash([2, 4]); circle(c, x, y, 25, false); c.setLineDash([]);
    c.fillStyle = '#06070f'; circle(c, x, y, 8.5); c.strokeStyle = color; c.lineWidth = 1.5; circle(c, x, y, 8.5, false);
    ellipse(c, x, y, 16, 3.2, -.28);
    function line(points, width = 1.6) { c.lineWidth = width; path(c, points); c.stroke(); }
    function target(px, py) {
      c.save(); c.translate(px, py); c.fillStyle = color + '36'; c.strokeStyle = color; c.lineWidth = 1.3;
      polygon(c, 4, 4.6); c.fill(); c.stroke(); c.restore();
    }
    if (id === 'pulse' || id === 'nova') {
      if (id === 'pulse') {
        for (const [r, a] of [[19, 'cc'], [30, '88'], [40, '48']]) { c.strokeStyle = color + a; c.lineWidth = 1.5; ellipse(c, x, y, r * 1.72, r * .92, 0); }
      } else {
        for (let i = 0; i < 10; i++) {
          const a = i * tau / 10, dx = Math.cos(a), dy = Math.sin(a);
          c.strokeStyle = color + 'aa'; line([x + dx * 22, y + dy * 17, x + dx * 52, y + dy * 31], 1.4);
          c.fillStyle = '#fff3de'; circle(c, x + dx * 52, y + dy * 31, 2.4);
        }
      }
    } else if (id === 'arc' || id === 'tether') {
      const points = id === 'arc' ? [x + 8, y, 82, 30, 92, 42, 108, 26, 132, 34, 152, 54, 164, 44, 186, 56, 212, 24] : [x + 9, y, 206, 34];
      c.strokeStyle = color + '44'; line(points, 5);
      c.strokeStyle = color; line(points, 1.9);
      target(id === 'arc' ? 212 : 206, id === 'arc' ? 24 : 34);
      if (id === 'arc') { target(108, 26); target(186, 56); }
      else { c.fillStyle = '#eafffa'; for (let i = 1; i < 5; i++) circle(c, x + 9 + i * 38, y - i * 2, 2.5); }
    } else if (id === 'mine' || id === 'comet') {
      if (id === 'mine') {
        for (let i = 0; i < 4; i++) {
          const px = x + 36 + i * 40, py = y + Math.sin(i * 1.7) * 14;
          target(px, py); c.strokeStyle = color + '66'; c.setLineDash([3, 3]); circle(c, px, py, 10, false); c.setLineDash([]);
        }
      } else {
        c.strokeStyle = color + '44'; line([212, 8, 164, 52], 7);
        c.strokeStyle = '#ffefd2'; line([212, 8, 164, 52], 2.2);
        c.strokeStyle = color; c.lineWidth = 1.4;
        ellipse(c, 158, 57, 32, 10, 0); ellipse(c, 158, 57, 17, 5.2, 0);
      }
    } else if (id === 'shard') {
      for (const n of [-1, 0, 1]) {
        c.strokeStyle = color + 'aa'; line([x + 14, y, 114, y + n * 11, 188, y + n * 24], 1.5);
        target(194, y + n * 25);
      }
    } else {
      const py = id === 'lance' ? y - 14 : y;
      c.strokeStyle = color + '42'; line([x + 8, py, 218, py], id === 'lance' ? 8 : 4);
      c.strokeStyle = id === 'lance' ? '#f4e7ff' : color; line([x + 8, py, 218, py], id === 'lance' ? 2.4 : 1.5);
      target(142, py);
      if (id === 'lance') target(188, py);
      else { c.fillStyle = '#ffe5ad'; path(c, [165, py, 182, py - 3.6, 193, py, 182, py + 3.6], true); c.fill(); }
    }
  }

  function passiveSketch(canvas, id, color) {
    canvas.width = 520; canvas.height = 176;
    const c = canvas.getContext('2d'); c.scale(2, 2); c.lineCap = 'round'; c.lineJoin = 'round';
    sketchBackdrop(c, 260, 88, color);
    const cx = 130, cy = 44;
    c.strokeStyle = color + '33'; c.lineWidth = 1;
    path(c, [24, cy, 236, cy]); c.stroke();
    c.strokeStyle = color; c.fillStyle = color;
    switch (id) {
      case 'horizon':
        c.setLineDash([4, 4]); c.strokeStyle = color + '66'; circle(c, cx, cy, 18, false);
        c.setLineDash([]); c.strokeStyle = color; c.lineWidth = 1.6; circle(c, cx, cy, 31, false);
        for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          const dx = Math.cos(a), dy = Math.sin(a);
          path(c, [cx + dx * 21, cy + dy * 21, cx + dx * 28, cy + dy * 28]); c.stroke();
        }
        c.fillStyle = '#07080f'; circle(c, cx, cy, 7); circle(c, cx, cy, 7, false);
        break;
      case 'grip':
        circle(c, cx, cy, 8, false);
        for (let i = 0; i < 6; i++) {
          const a = i * tau / 6;
          const x1 = cx + Math.cos(a) * 34, y1 = cy + Math.sin(a) * 28;
          const x2 = cx + Math.cos(a) * 14, y2 = cy + Math.sin(a) * 12;
          c.strokeStyle = color + 'aa'; c.lineWidth = 1.4; path(c, [x1, y1, x2, y2]); c.stroke();
          circle(c, x2, y2, 2);
        }
        break;
      case 'speed':
        for (const [dy, len] of [[-14, 52], [0, 74], [14, 52]]) {
          c.strokeStyle = color + (dy ? '77' : 'dd'); c.lineWidth = dy ? 1.4 : 2;
          path(c, [cx - len, cy + dy, cx + 16 - Math.abs(dy), cy + dy]); c.stroke();
        }
        c.strokeStyle = color; c.lineWidth = 1.8;
        path(c, [cx + 22, cy - 16, cx + 44, cy, cx + 22, cy + 16]); c.stroke();
        path(c, [cx + 34, cy - 12, cx + 52, cy, cx + 34, cy + 12]); c.stroke();
        break;
      case 'shield':
        c.save(); c.translate(cx, cy); c.lineWidth = 1.6;
        polygon(c, 6, 30); c.fillStyle = color + '18'; c.fill(); c.stroke();
        polygon(c, 6, 20); c.strokeStyle = color + '88'; c.stroke();
        circle(c, 0, 0, 7, false); c.restore();
        break;
      case 'rotation':
        c.lineWidth = 1.6;
        ellipse(c, cx, cy, 46, 18, -.18, .2, Math.PI * 1.65);
        ellipse(c, cx, cy, 30, 12, -.18, Math.PI * .35, Math.PI * 1.9);
        circle(c, cx, cy, 6);
        break;
      case 'magnet':
        c.lineWidth = 1.5;
        for (const r of [18, 30]) { ellipse(c, cx - 26, cy, r, r * .75, 0); ellipse(c, cx + 26, cy, r, r * .75, 0); }
        c.fillStyle = '#07080f'; circle(c, cx, cy, 9); c.stroke();
        break;
      case 'regen': case 'repair':
        c.lineWidth = 1.6; circle(c, cx, cy, 26, false);
        c.strokeStyle = color + '55'; circle(c, cx, cy, 34, false);
        c.strokeStyle = color; c.lineWidth = 2.4;
        path(c, [cx - 12, cy, cx + 12, cy]); c.stroke();
        path(c, [cx, cy - 12, cx, cy + 12]); c.stroke();
        break;
      default:
        c.lineWidth = 1.6;
        ellipse(c, cx, cy, 38, 12, -.22);
        c.fillStyle = color + '28'; circle(c, cx, cy, 16); c.stroke();
        for (let i = 0; i < 6; i++) {
          const a = i * tau / 6 + .3;
          circle(c, cx + Math.cos(a) * 32, cy + Math.sin(a) * 18, 2.2);
        }
    }
  }

  function guideDiagram(canvas, kind) {
    canvas.width = 480; canvas.height = 192;
    const c = canvas.getContext('2d'); c.scale(2, 2);
    const tr = k => (typeof I18n !== 'undefined' ? I18n.t(k) : k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const cx = 120, cy = 48;

    if (kind === 'swallow') {
      // Gravity well + spiral asteroid infall + hostile contact warning
      c.strokeStyle = '#f4b86a55'; c.setLineDash([3, 5]); circle(c, cx - 18, cy, 34, false); c.setLineDash([]);
      c.fillStyle = '#05060d'; circle(c, cx - 18, cy, 11);
      c.strokeStyle = '#f4b86a'; c.lineWidth = 1.8; circle(c, cx - 18, cy, 11, false);
      ellipse(c, cx - 18, cy, 21, 4.5, -.25);
      // Spiraling golden asteroid path
      c.strokeStyle = '#ffd789aa'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(cx + 42, cy - 22); c.quadraticCurveTo(cx + 18, cy - 30, cx - 4, cy - 11); c.stroke();
      c.fillStyle = '#e2b272'; c.save(); c.translate(cx + 42, cy - 22); polygon(c, 7, 7, 5.6); c.fill(); c.strokeStyle = '#ffe5ad'; c.lineWidth = 1; c.stroke(); c.restore();
      // +MASS tag
      c.fillStyle = '#f2d399'; c.font = '700 10px "Bahnschrift", "Consolas", sans-serif'; c.fillText(tr('diagPlusMass'), cx + 52, cy - 18);
      // Red danger ship outside
      c.save(); c.translate(cx + 48, cy + 20); c.rotate(Math.PI);
      c.fillStyle = '#d9524844'; c.strokeStyle = '#e86f66'; c.lineWidth = 1.3;
      path(c, [8, 0, -6, 6, -3, 0, -6, -6], true); c.fill(); c.stroke(); c.restore();
      c.fillStyle = '#ef8f88'; c.font = '700 10px "Bahnschrift", "Consolas", sans-serif'; c.fillText(tr('diagAvoid'), cx + 60, cy + 24);
    } else if (kind === 'disk') {
      // Inner + Outer orbiting weapon rings + evolved star
      c.strokeStyle = '#8cecff40'; c.setLineDash([2, 4]); circle(c, cx - 22, cy, 22, false);
      c.strokeStyle = '#d2adff45'; circle(c, cx - 22, cy, 37, false); c.setLineDash([]);
      c.fillStyle = '#05060d'; circle(c, cx - 22, cy, 9);
      c.strokeStyle = '#f4b86a'; c.lineWidth = 1.5; circle(c, cx - 22, cy, 9, false);
      // Orbiting weapon mounts firing right
      for (const [r, a, col] of [[22, -.4, '#ffc570'], [22, 1.8, '#8cecff'], [37, .25, '#d2adff']]) {
        const wx = cx - 22 + Math.cos(a) * r, wy = cy + Math.sin(a) * r;
        c.fillStyle = col; circle(c, wx, wy, 3.2);
      }
      // Shot line + motes
      c.strokeStyle = '#8cecffcc'; c.lineWidth = 2; path(c, [cx + 2, cy - 8, cx + 56, cy - 18]); c.stroke();
      c.fillStyle = '#ffe4a6';
      for (const [mx, my] of [[cx + 66, cy - 22], [cx + 74, cy - 12], [cx + 62, cy - 8]]) circle(c, mx, my, 2.3);
      // Evolution star callout
      c.fillStyle = '#f2d399'; c.font = '700 10.5px "Bahnschrift", "Consolas", sans-serif'; c.fillText(tr('diagEvolve'), cx + 30, cy + 28);
    } else if (kind === 'collapse') {
      // 6 lit chain segments + shockwave clearing red bullets
      const ox = cx - 28;
      for (let i = 0; i < 6; i++) {
        const a0 = -Math.PI / 2 + i * tau / 6 + .1, a1 = -Math.PI / 2 + (i + 1) * tau / 6 - .1;
        c.strokeStyle = '#ffe6a8'; c.lineWidth = 2.8;
        c.beginPath(); c.arc(ox, cy, 29, a0, a1); c.stroke();
      }
      c.strokeStyle = '#f4b86a55'; c.lineWidth = 6.5; circle(c, ox, cy, 38, false);
      c.strokeStyle = '#fff5dc'; c.lineWidth = 1.3; circle(c, ox, cy, 38, false);
      c.fillStyle = '#05060d'; circle(c, ox, cy, 9.5); c.strokeStyle = '#ffe6a8'; c.lineWidth = 1.6; circle(c, ox, cy, 9.5, false);
      // Cleared enemy bullets (X marks)
      for (const [bx, by] of [[ox - 48, cy - 16], [ox + 48, cy - 22], [ox + 50, cy + 20]]) {
        c.strokeStyle = '#ff7b7499'; c.lineWidth = 1.3; circle(c, bx, by, 4, false);
        path(c, [bx - 4, by - 4, bx + 4, by + 4]); c.stroke();
        path(c, [bx + 4, by - 4, bx - 4, by + 4]); c.stroke();
      }
      c.fillStyle = '#f2d399'; c.font = '700 10px "Bahnschrift", "Consolas", sans-serif';
      c.fillText(tr('diagCollapse6'), ox + 56, cy - 2);
      c.fillStyle = '#ef9a92'; c.font = '700 9.5px "Bahnschrift", "Consolas", sans-serif';
      c.fillText(tr('diagClearOrbs'), ox + 56, cy + 12);
    } else {
      // Red pincer lane + cyan beacon + boss nova safe gap
      // Red lane on left
      c.fillStyle = 'rgba(217,82,72,0.22)'; c.fillRect(16, 20, 62, 16);
      c.strokeStyle = '#e8786d'; c.lineWidth = 1.2;
      path(c, [16, 20, 78, 20]); c.stroke(); path(c, [16, 36, 78, 36]); c.stroke();
      c.fillStyle = '#ef9f96'; c.font = '700 9.5px "Bahnschrift", "Consolas", sans-serif'; c.fillText(tr('diagDodgeLane'), 16, 50);
      // Cyan beacon bottom-left
      c.save(); c.translate(46, 72); c.strokeStyle = '#6cc9c0'; c.lineWidth = 1.3;
      c.setLineDash([4, 3]); circle(c, 0, 0, 13, false); c.setLineDash([]);
      c.rotate(Math.PI / 4); c.fillStyle = '#8be0d6'; c.fillRect(-3.5, -3.5, 7, 7); c.restore();
      c.fillStyle = '#8be0d6'; c.fillText(tr('diagBounty'), 66, 76);
      // White dwarf nova wave with cyan safe gap on right
      const nx = 178, ny = 48;
      c.fillStyle = '#6cc9c018'; c.beginPath(); c.moveTo(nx, ny); c.arc(nx, ny, 38, -.42, .42); c.closePath(); c.fill();
      c.strokeStyle = '#8be0d6cc'; c.lineWidth = 1.4;
      for (const a of [-.42, .42]) { path(c, [nx + Math.cos(a) * 14, ny + Math.sin(a) * 14, nx + Math.cos(a) * 38, ny + Math.sin(a) * 38]); c.stroke(); }
      c.strokeStyle = '#e87f74'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(nx, ny, 30, .46, Math.PI - .46); c.stroke();
      c.beginPath(); c.arc(nx, ny, 30, Math.PI + .46, tau - .46); c.stroke();
      c.fillStyle = '#e8f4f8'; circle(c, nx, ny, 8);
      c.fillStyle = '#9be8df'; c.fillText(tr('diagSafeGap'), nx + 16, ny + 3);
    }
  }

  class MenuBackdrop {
    constructor(canvas) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.accent = '#f4b563';
      this.mouseX = 0; this.mouseY = 0;
      this.px = 0; this.py = 0;
      this.frameId = 0; this.active = false;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rng = randomSource(91731);
      this.stars = Array.from({ length: 120 }, () => ({
        x: rng(), y: rng(), r: .45 + rng() * 1.4, depth: .2 + rng() * .8,
        phase: rng() * tau, speed: .4 + rng() * 1.3
      }));
      this.motes = Array.from({ length: 56 }, () => ({
        angle: rng() * tau, dist: .13 + rng() * .44, speed: (.06 + rng() * .15) * (rng() < .82 ? 1 : -1),
        tilt: .34 + rng() * .34, r: .7 + rng() * 1.7, alpha: .22 + rng() * .56
      }));
      this.resize();
    }
    resize() {
      this.w = window.innerWidth; this.h = window.innerHeight;
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      if (this.reduced) this.render(0);
    }
    setAccent(color) { this.accent = color || '#f4b563'; if (this.reduced) this.render(0); }
    setPointer(nx, ny) { this.mouseX = nx; this.mouseY = ny; }
    start() {
      if (this.active) return;
      this.active = true;
      if (this.reduced) { this.render(0); return; }
      const loop = stamp => {
        if (!this.active) return;
        this.render(stamp * .001);
        this.frameId = requestAnimationFrame(loop);
      };
      this.frameId = requestAnimationFrame(loop);
    }
    stop() {
      this.active = false;
      if (this.frameId) cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
    render(t) {
      const c = this.c, w = this.w, h = this.h;
      this.px += (this.mouseX - this.px) * .045;
      this.py += (this.mouseY - this.py) * .045;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      const mobile = w <= 780;
      const fx = w * (mobile ? .5 : .73) + this.px * 14;
      const fy = h * (mobile ? .22 : .47) + this.py * 10;
      const baseR = Math.min(w, h);
      for (const s of this.stars) {
        const sx = ((s.x * w + this.px * 18 * s.depth) % w + w) % w;
        const sy = ((s.y * h + this.py * 14 * s.depth) % h + h) % h;
        const twinkle = .45 + .55 * Math.sin(t * s.speed + s.phase);
        c.fillStyle = s.depth > .65 ? '#e6eefc' : '#c6c9dc';
        c.globalAlpha = (.18 + s.depth * .45) * twinkle;
        circle(c, sx, sy, s.r);
      }
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const m of this.motes) {
        const a = m.angle + t * m.speed;
        const rx = baseR * m.dist, ry = rx * m.tilt;
        const rot = -.32;
        const lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
        const x = fx + lx * Math.cos(rot) - ly * Math.sin(rot);
        const y = fy + lx * Math.sin(rot) + ly * Math.cos(rot);
        c.globalAlpha = m.alpha * (.55 + .45 * Math.sin(a * 2 + t));
        c.fillStyle = m.r > 1.55 ? '#fff2d2' : this.accent;
        circle(c, x, y, m.r);
      }
      c.restore();
      c.globalAlpha = 1;
    }
  }

  function skyLayers() {
    const rng = randomSource(426973), tiles = [];
    const fog = surface(1024, 1024), f = fog.getContext('2d');
    f.fillStyle = '#080a16'; f.fillRect(0, 0, 1024, 1024);
    for (let n = 0; n < 36; n++) {
      const x = rng() * 1024, y = rng() * 1024, r = 45 + rng() * 180, tint = n % 3 ? '#563581' : '#265876';
      for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) {
        if (x + ox + r > 0 && y + oy + r > 0 && x + ox - r < 1024 && y + oy - r < 1024) glow(f, x + ox, y + oy, r, tint, '1f');
      }
    }
    tiles.push({ image: fog, factor: .09 });
    for (let layer = 0; layer < 3; layer++) {
      const size = [780, 670, 590][layer], tile = surface(size, size), c = tile.getContext('2d');
      const count = [245, 82, 27][layer];
      for (let n = 0; n < count; n++) {
        const x = rng() * size, y = rng() * size, alpha = .2 + rng() * .65;
        c.fillStyle = ['#c0c6dc', '#d4bad6', '#c6deef'][n % 3]; c.globalAlpha = alpha;
        const r = .35 + layer * .16 + rng() * .5;
        circle(c, x, y, r);
        if (layer === 2 && n % 6 === 0) {
          c.globalAlpha = .38; c.fillRect(x - 3, y - .4, 6, .8); c.fillRect(x - .4, y - 3, .8, 6);
          glow(c, x, y, 7, '#b9dfff', '7c');
        }
      }
      tiles.push({ image: tile, factor: [.17, .36, .65][layer] });
    }
    return tiles;
  }

  function blackHole() {
    const tex = surface(240, 158), c = tex.getContext('2d'), rng = randomSource(231);
    c.translate(120, 79); c.rotate(-.25);
    glow(c, 0, 0, 69, '#f3882f', '67');
    c.save(); c.scale(1, .30); glow(c, 0, 0, 112, '#f1a355', '9e'); c.restore();
    for (let n = 0; n < 75; n++) {
      const radius = 32 + rng() * 70, s = rng() * tau;
      c.lineWidth = .35 + rng(); c.strokeStyle = ['#ffad616b', '#ffe3b593', '#d47f4a81'][n % 3];
      ellipse(c, 0, 0, radius, radius * (.17 + rng() * .13), 0, s, s + .7 + rng() * 3);
    }
    c.fillStyle = '#010105'; circle(c, 0, 0, 27);
    c.lineWidth = 5; c.strokeStyle = '#e98b3f40'; circle(c, 0, 0, 28, false);
    c.lineWidth = 2.6; c.strokeStyle = '#ffb262'; circle(c, 0, 0, 27, false);
    c.lineWidth = 1.2; c.strokeStyle = '#fff0bd'; ellipse(c, 0, 0, 27, 27, 0, 2.7, 5.8);
    for (let n = 0; n < 24; n++) {
      const r = 28 + rng() * 10;
      c.strokeStyle = n % 4 ? '#ffb66d73' : '#ffeed29d'; c.lineWidth = .5 + rng() * .7;
      ellipse(c, 0, 0, r, r * .96, 0, Math.PI + rng() * .55, tau - rng() * .65);
    }
    for (let n = 0; n < 35; n++) {
      const r = 31 + rng() * 58, s = rng() * 1.4;
      c.lineWidth = .5 + rng() * 1.4; c.strokeStyle = n % 3 ? '#ffba7189' : '#ffecd9b3';
      ellipse(c, 0, -2, r, r * (.12 + rng() * .14), 0, s, Math.PI - rng() * .5);
    }
    return tex;
  }

  function boltTexture(kind, color) {
    const image = surface(80, 36), c = image.getContext('2d');
    const burn = c.createLinearGradient(0, 0, 64, 0);
    burn.addColorStop(0, color + '00'); burn.addColorStop(.68, color + 'bb'); burn.addColorStop(1, '#fff9e6');
    c.fillStyle = burn;
    path(c, [0, 18, 54, kind === 'nova' ? 12 : 10, 70, 18, 52, 25], true); c.fill();
    glow(c, 59, 18, 17, color, 'bc');
    if (kind === 'shard') {
      c.fillStyle = color; path(c, [43, 18, 56, 7, 76, 16, 62, 25], true); c.fill();
      c.fillStyle = '#effdff'; path(c, [56, 7, 76, 16, 56, 17], true); c.fill();
    } else if (kind === 'nova') {
      c.strokeStyle = color; c.lineWidth = 2.2; circle(c, 59, 18, 9.5, false);
      c.fillStyle = '#fff5f0'; circle(c, 59, 18, 5);
    } else {
      c.fillStyle = '#fff9ea'; path(c, [16, 18, 64, 15, 76, 18, 62, 21], true); c.fill();
    }
    return image;
  }

  class Scene {
    constructor(canvas) {
      this.canvas = canvas; this.c = canvas.getContext('2d', { alpha: false });
      this.layers = skyLayers(); this.well = blackHole();
      this.bolts = {}; this.sprites = {}; this.portraits = {};
      this.resetJuice();
      for (const kind of ['spark', 'shard', 'nova']) this.bolts[kind] = boltTexture(kind, Catalog.weapons[kind].color);
      this.auras = {};
      this.mote = surface(10, 10);
      const mote = this.mote.getContext('2d');
      mote.fillStyle = '#ffaa3648'; circle(mote, 5, 5, 4.2);
      mote.fillStyle = '#ffe099'; mote.fillRect(3.6, 3.6, 2.8, 2.8);
      for (const [type, stats] of Object.entries(Catalog.enemies)) {
        const halo = surface(64, 64);
        glow(halo.getContext('2d'), 32, 32, 32, stats[5], '3a'); this.auras[type] = halo;
      }
      const portrait = new Image();
      portrait.onload = () => {
        const sprite = surface(160, 160), c = sprite.getContext('2d'), box = portrait.naturalHeight * .61;
        c.drawImage(portrait, portrait.naturalWidth * .737 - box / 2, portrait.naturalHeight * .475 - box / 2, box, box, 0, 0, 160, 160);
        c.globalCompositeOperation = 'destination-in';
        const fade = c.createRadialGradient(80, 80, 49, 80, 80, 80);
        fade.addColorStop(0, '#fff'); fade.addColorStop(1, 'transparent'); c.fillStyle = fade; c.fillRect(0, 0, 160, 160);
        this.dwarfSprite = sprite;
        const dw = surface(160, 160), dwc = dw.getContext('2d');
        dwc.drawImage(sprite, 0, 0);
        dwc.globalCompositeOperation = 'source-in';
        dwc.fillStyle = '#ffffff';
        dwc.fillRect(0, 0, 160, 160);
        this.dwarfWhite = dw;
      };
      portrait.src = './assets/white-dwarf.webp';
      const fleet = new Image();
      fleet.onload = () => {
        const order = ['asteroid', 'drifter', 'swarmer', 'splitter', 'spitter', 'husk', 'charger', 'wraith', 'knight'];
        order.forEach((type, i) => {
          const px = type === 'knight' ? 192 : 80, tex = surface(px, px), c = tex.getContext('2d');
          c.drawImage(this.auras[type], 0, 0, px, px);
          c.drawImage(fleet, (i % 3) * 256, Math.floor(i / 3) * 256, 256, 256, px * .09, px * .09, px * .82, px * .82);
          const flash = surface(px, px), fc = flash.getContext('2d');
          fc.filter = 'brightness(1.9) saturate(.6)'; fc.drawImage(tex, 0, 0);
          // White silhouette used for the hit flash.
          const white = surface(px, px), wc = white.getContext('2d');
          wc.drawImage(fleet, (i % 3) * 256, Math.floor(i / 3) * 256, 256, 256, px * .09, px * .09, px * .82, px * .82);
          wc.globalCompositeOperation = 'source-in';
          wc.fillStyle = '#fff8ea';
          wc.fillRect(0, 0, px, px);
          this.sprites[type] = { tex, flash, white };
        });
      };
      fleet.src = './assets/fleet.webp';
      const roster = new Image();
      roster.onload = () => {
        const cell = roster.naturalWidth / 4;
        Object.keys(Catalog.cores).forEach((id, i) => {
          const tile = surface(192, 192);
          tile.getContext('2d').drawImage(roster, (i % 4) * cell, Math.floor(i / 4) * cell, cell, cell, 0, 0, 192, 192);
          this.portraits[id] = tile;
        });
      };
      roster.src = './assets/stellar-cores.webp';
      const galaxy = new Image();
      galaxy.onload = () => { this.galaxy = galaxy; this.prepareSky(); };
      galaxy.src = './assets/fractured-moon.webp';
      this.resize();
    }

    resetJuice() {
      this.leadX = 0; this.leadY = 0;
      this.kickX = 0; this.kickY = 0;
      this.zoomBoost = 0;
      this.swallowPulse = 0;
      this.hurtFlash = 0;
      this.collapseFlash = 0;
      this.particles = [];
      this.flares = [];
      this.rings = [];
      this.enemyFx = new WeakMap();
      this.prevEnemies = new Map();
      this.prevWeaponCd = new Map();
      this.mountRecoil = new Map();
      this.prevKills = 0;
      this.prevBossKills = 0;
      this.prevHp = 100;
      this.prevCollapseFired = false;
    }

    resetCamera() { this.resetJuice(); }

    spawnSparks(x, y, angle, spread, count, color, speedMin, speedMax, size = 2.2, life = .28) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= 340) this.particles.shift();
        const a = angle + (Math.random() - .5) * spread;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          color: i % 3 === 0 ? '#fff6df' : color,
          size: size * (.7 + Math.random() * .65),
          life: life * (.7 + Math.random() * .5), age: 0,
          drag: 4.5 + Math.random() * 2.5, kind: 'spark'
        });
      }
    }

    spawnShards(x, y, count, color, radius, direction) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= 340) this.particles.shift();
        const a = direction === undefined ? Math.random() * tau : direction + (Math.random() - .5) * 2.4;
        const spd = 75 + Math.random() * 195 + radius * 3;
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          rot: Math.random() * tau, spin: (Math.random() - .5) * 16,
          color: i % 4 === 0 ? '#fff5dc' : color,
          size: 2.2 + Math.random() * 2.6 + (radius > 16 ? 1.5 : 0),
          life: .34 + Math.random() * .28, age: 0,
          drag: 3.4, kind: 'shard'
        });
      }
    }

    spawnFlare(x, y, color, radius, life = .14) {
      if (this.flares.length >= 64) this.flares.shift();
      this.flares.push({ x, y, color, radius, life, age: 0, angle: Math.random() * Math.PI });
    }

    spawnRing(x, y, color, radius, width = 3, life = .32) {
      if (this.rings.length >= 36) this.rings.shift();
      this.rings.push({ x, y, color, radius, width, life, age: 0 });
    }

    kickCamera(dx, dy, mag) {
      const d = Math.max(.001, Math.hypot(dx, dy));
      this.kickX += dx / d * mag;
      this.kickY += dy / d * mag;
    }

    // Each hit is presented once, even when several simulation steps fit in a frame.
    sync(run, dt) {
      const s = run.stats();
      const summary = { hits: 0, maxDmg: 0, kills: 0, eliteKill: false, bossKill: run.bossKills > this.prevBossKills, collapseBoom: false };
      this.prevBossKills = run.bossKills;
      const nextMap = new Map();

      // Hits on enemies that survived.
      for (const e of run.enemies) {
        const prev = this.prevEnemies.get(e.id);
        nextMap.set(e.id, { enemy: e, impact: e.impact });
        if (e.impact && e.impact !== prev?.impact) {
          const { amount, angle } = e.impact;
          summary.hits++;
          summary.maxDmg = Math.max(summary.maxDmg, amount);
          const push = e.boss ? 2.6 : e.type === 'husk' ? 4.2 : 6.8;
          this.enemyFx.set(e, { kx: Math.cos(angle) * push, ky: Math.sin(angle) * push, sq: Math.min(1, .55 + amount / 60) });
          this.spawnSparks(e.x, e.y, angle, 1.5, amount >= 25 ? 6 : 3, e.color, 110, 260, amount >= 25 ? 2.6 : 1.9, .24);
          this.spawnFlare(e.x, e.y, amount >= 25 ? '#ffe3a3' : e.color, e.r * .85 + 7, .12);
        }
        // Decay visual hit-kick & squash
        const fx = this.enemyFx.get(e);
        if (fx) {
          const decay = Math.exp(-16 * dt);
          fx.kx *= decay; fx.ky *= decay; fx.sq *= Math.exp(-14 * dt);
        }
      }

      // Deaths and swallows.
      const killDelta = run.kills - this.prevKills;
      if (killDelta > 0) {
        summary.kills = killDelta;
        for (const [id, { enemy: prev }] of this.prevEnemies) {
          if (nextMap.has(id) || prev.wasSwallowed === undefined) continue;
          if ((prev.x - run.x) ** 2 + (prev.y - run.y) ** 2 > 760 ** 2) continue;
          const isBig = prev.boss || prev.elite;
          if (prev.elite) summary.eliteKill = true;
          if (prev.wasSwallowed) {
            this.swallowPulse = Math.min(1, this.swallowPulse + .65);
            this.spawnSparks(prev.x, prev.y, Math.atan2(run.y - prev.y, run.x - prev.x), .9, 7, '#ffcf76', 90, 210, 2.2, .26);
          } else if (!prev.deathDelay || isBig) {
            this.spawnShards(prev.x, prev.y, prev.boss ? 30 : prev.elite ? 18 : 8, prev.color, prev.r, prev.impact?.angle);
            this.spawnFlare(prev.x, prev.y, '#fff3d6', prev.r * 1.45 + 10, prev.boss ? .32 : .16);
            this.spawnRing(prev.x, prev.y, prev.color, prev.r * (prev.boss ? 4.8 : prev.elite ? 3.2 : 2.1), prev.boss ? 6 : 2.6, prev.boss ? .55 : .28);
          }
          if (isBig) {
            this.spawnRing(prev.x, prev.y, '#fff2d0', prev.r * (prev.boss ? 6.4 : 4.2), prev.boss ? 4 : 2.2, .45);
            this.kickCamera(run.x - prev.x, run.y - prev.y, prev.boss ? 14 : 6);
            this.zoomBoost = Math.min(this.zoomBoost, prev.boss ? -.04 : -.018);
          }
        }
      }
      this.prevEnemies = nextMap;
      this.prevKills = run.kills;

      // Weapon fire: muzzle flash and slot recoil.
      for (const w of run.weapons) {
        const key = w.id + ':' + w.slot;
        const prevCd = this.prevWeaponCd.get(key);
        if (prevCd !== undefined && w.cooldown > prevCd + .08) {
          const def = Catalog.weapons[w.id];
          const a = (def.outer ? run.outerAngle : run.angle) + w.slot * tau / 6;
          const r = s.core + (def.outer ? 37 : 12);
          const mx = run.x + Math.cos(a) * r, my = run.y + Math.sin(a) * r;
          this.mountRecoil.set(key, 1);
          this.spawnFlare(mx, my, def.color, def.outer ? 12 : 9, .1);
          this.spawnSparks(mx, my, w.id === 'lance' ? a + Math.PI / 2 : a, .7, 3, def.color, 70, 165, 1.5, .16);
        }
        this.prevWeaponCd.set(key, w.cooldown);
        const rec = this.mountRecoil.get(key) || 0;
        if (rec > 0) this.mountRecoil.set(key, Math.max(0, rec - dt * 7.5));
      }

      // Player damage.
      if (run.hp < this.prevHp - .01) {
        this.hurtFlash = 1;
        this.kickCamera(Math.random() - .5, Math.random() - .5, 11);
        this.spawnRing(run.x, run.y, '#ff6961', s.core * 3.8, 3.5, .34);
      }
      this.prevHp = run.hp;

      // Collapse charge-up and detonation.
      if (run.collapse) {
        if (!run.collapse.fired) {
          const p = MAW.clamp(run.collapse.age / MAW.CHAIN.charge, 0, 1);
          this.zoomBoost += (p * .038 - this.zoomBoost) * Math.min(1, dt * 10);
          // Vacuum wind particles pulling inward
          if (Math.random() < .85) {
            const a = Math.random() * tau, r = run.collapse.radius * (.75 + Math.random() * .3);
            this.spawnSparks(run.collapse.x + Math.cos(a) * r, run.collapse.y + Math.sin(a) * r, a + Math.PI, .3, 1, run.core.color, 210, 340, 2, .22);
          }
        } else if (!this.prevCollapseFired) {
          summary.collapseBoom = true;
          this.collapseFlash = 1;
          this.zoomBoost = -.036;
          this.spawnShards(run.collapse.x, run.collapse.y, 26, run.core.color, 22);
          this.spawnRing(run.collapse.x, run.collapse.y, '#fff5dc', run.collapse.radius * 1.05, 6, .48);
          this.spawnFlare(run.collapse.x, run.collapse.y, '#fff6e0', 76, .24);
        }
        this.prevCollapseFired = run.collapse.fired;
      } else {
        this.prevCollapseFired = false;
      }

      this.stepFx(dt, run.collapse);
      return summary;
    }

    stepFx(dt, collapse) {
      const kDecay = Math.exp(-14 * dt);
      this.kickX *= kDecay; this.kickY *= kDecay;
      this.zoomBoost *= Math.exp(-7 * dt);
      this.swallowPulse = Math.max(0, this.swallowPulse - dt * 3.8);
      this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3.2);
      this.collapseFlash = Math.max(0, this.collapseFlash - dt * 4.5);

      const pull = collapse && !collapse.fired ? 1 - Math.exp(-18 * dt) : 0;
      for (const p of this.particles) {
        p.age += dt;
        const drag = Math.exp(-p.drag * dt);
        p.vx *= drag; p.vy *= drag;
        if (pull) {
          const dx = collapse.x - p.x, dy = collapse.y - p.y, distance = Math.hypot(dx, dy);
          if (distance < collapse.radius) {
            const speed = Math.min(15, 520 / Math.max(1, distance));
            p.vx += (dx * speed - p.vx) * pull;
            p.vy += (dy * speed - p.vy) * pull;
          }
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.spin) p.rot += p.spin * dt;
      }
      if (this.particles.length) this.particles = this.particles.filter(p => p.age < p.life);

      for (const f of this.flares) f.age += dt;
      if (this.flares.length) this.flares = this.flares.filter(f => f.age < f.life);

      for (const r of this.rings) r.age += dt;
      if (this.rings.length) this.rings = this.rings.filter(r => r.age < r.life);
    }

    resize() {
      this.width = window.innerWidth; this.height = window.innerHeight;
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr); this.canvas.height = Math.round(this.height * this.dpr);
      this.scale = MAW.clamp(Math.min(this.width / 880, this.height / 560), .82, 1.6);
      if (this.galaxy) this.prepareSky();
    }
    prepareSky() {
      const w = this.width + 64, h = this.height + 64, tex = surface(w, h), c = tex.getContext('2d');
      const factor = Math.max(w / this.galaxy.width, h / this.galaxy.height);
      const dw = this.galaxy.width * factor, dh = this.galaxy.height * factor;
      c.drawImage(this.galaxy, (w - dw) * (w < h ? .93 : .56), (h - dh) * .35, dw, dh);
      this.backplate = tex;
    }
    background(cx, cy) {
      const c = this.c;
      if (this.backplate) c.drawImage(this.backplate, -8 - 48 * cx / MAW.WIDTH, -8 - 48 * cy / MAW.HEIGHT);
      for (let i = this.backplate ? 2 : 0; i < this.layers.length; i++) {
        const layer = this.layers[i];
        const tile = layer.image, size = tile.width;
        const ox = ((cx * layer.factor % size) + size) % size, oy = ((cy * layer.factor % size) + size) % size;
        for (let y = -oy; y < this.height; y += size) for (let x = -ox; x < this.width; x += size) c.drawImage(tile, x, y);
      }
    }
    enemy(c, e) {
      if (e.trailCount > 1) {
        c.beginPath(); c.moveTo(e.x, e.y);
        for (let i = 0; i < e.trailCount; i++) {
          const j = (e.trailHead - i * 2 + 16) % 16; c.lineTo(e.trail[j], e.trail[j + 1]);
        }
        c.strokeStyle = e.color + '30'; c.lineWidth = 4.5; c.stroke();
        c.strokeStyle = e.color + 'b0'; c.lineWidth = 1.05; c.stroke();
      }
      const fx = this.enemyFx.get(e);
      const kx = fx ? fx.kx : 0, ky = fx ? fx.ky : 0, sq = fx ? fx.sq : 0;
      c.save(); c.translate(e.x + kx, e.y + ky); c.rotate(e.angle);
      c.scale(e.r * (1 + sq * .18), e.r * (1 - sq * .14));
      c.globalAlpha = e.phased ? .18 : 1;
      const sprite = this.sprites[e.type === 'courier' ? 'husk' : e.type];
      if (sprite) {
        c.save();
        if (e.type === 'asteroid') c.rotate(e.seed + e.age * .18);
        if (e.type === 'knight') c.rotate(e.age * .35 - e.angle);
        const side = e.boss ? 4.1 : 3.48;
        const img = e.flash > .065 ? sprite.white : e.flash > 0 ? sprite.flash : sprite.tex;
        c.drawImage(img, -side / 2, -side / 2, side, side);
        c.restore();
      } else this.vectorEnemy(c, e);
      if (e.elite) {
        c.strokeStyle = '#ffcf80'; c.lineWidth = .09;
        for (let i = 0; i < 3; i++) ellipse(c, 0, 0, 1.55, 1.55, 0, i * tau / 3, i * tau / 3 + 1.22);
      }
      c.restore();
    }
    vectorEnemy(c, e) {
      c.drawImage(this.auras[e.type], -2, -2, 4, 4);
      c.fillStyle = e.flash > .06 ? '#fff8ec' : e.flash > 0 ? '#fff3d3' : e.color + '38';
      c.strokeStyle = e.flash > .06 ? '#ffffff' : e.color; c.lineWidth = 1.45 / e.r; c.lineJoin = 'round';
      switch (e.type) {
        case 'asteroid': {
          c.rotate(e.seed + e.age * .14); c.beginPath();
          for (let i = 0; i < 9; i++) {
            const a = i * tau / 9, r = .82 + Math.sin(e.seed + i * 7.1) * .19;
            if (!i) c.moveTo(r, 0); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          c.closePath(); c.fill(); c.stroke(); path(c, [-.62, -.43, -.2, -.05, -.35, .28, .1, .65]); c.stroke(); break;
        }
        case 'drifter': case 'charger':
          path(c, e.type === 'drifter' ? [1.17, 0, -.82, .78, -.37, 0, -.82, -.78] : [1.55, 0, -.8, .83, -.35, .19, -1.13, 0, -.35, -.19, -.8, -.83], true);
          c.fill(); c.stroke(); path(c, [.73, 0, -.37, 0]); c.stroke(); break;
        case 'swarmer': polygon(c, 4, 1, .7); c.fill(); c.stroke(); c.fillStyle = e.color; circle(c, 0, 0, .24); break;
        case 'splitter': case 'mirror':
          c.rotate(e.age * .5); polygon(c, 4, 1.18, e.type === 'mirror' ? .52 : .87); c.fill(); c.stroke();
          path(c, [-.75, 0, 0, -.6, .4, 0, -.05, .33, -.75, 0]); c.stroke(); break;
        case 'courier': case 'husk':
          polygon(c, 6, 1.08); c.fill(); c.stroke(); polygon(c, 6, .73); c.stroke(); c.fillStyle = e.color; circle(c, 0, 0, .18); break;
        case 'spitter':
          circle(c, 0, 0, .84); circle(c, 0, 0, .84, false); c.fillRect(.35, -.19, .89, .38); c.strokeRect(.35, -.19, .89, .38); break;
        case 'leech': case 'wraith':
          c.beginPath(); c.moveTo(1, 0); c.quadraticCurveTo(.35, -1.4, -1.55, .55); c.quadraticCurveTo(-.25, .02, -.22, .66); c.quadraticCurveTo(.52, 1.1, 1, 0); c.fill(); c.stroke(); break;
        case 'knight':
          polygon(c, 12, 1.18, .74); c.fill(); c.stroke(); polygon(c, 6, .74); c.stroke(); ellipse(c, 0, 0, .93, 1.32, e.age * .5); circle(c, 0, 0, .34, false); break;
        case 'dwarf':
          c.rotate(-e.angle + e.age * .15); polygon(c, 20, 1.26, .85); c.fill(); c.stroke();
          for (let i = 0; i < 3; i++) ellipse(c, 0, 0, 1.42, .62, i * Math.PI / 3);
          if (this.dwarfSprite) {
            c.drawImage(e.flash > .065 && this.dwarfWhite ? this.dwarfWhite : this.dwarfSprite, -1.23, -1.23, 2.46, 2.46);
          } else { c.fillStyle = e.flash > .065 ? '#ffffff' : '#e1f8ff'; circle(c, 0, 0, .62); }
          break;
      }
    }
    player(c, run, s) {
      c.save(); c.translate(run.x, run.y);
      const tint = run.core.color, goal = run.chainGoal || MAW.CHAIN.goal, heat = Math.min(1, run.chain / goal);

      // Gravity well and tidal filaments.
      c.strokeStyle = tint + '32'; c.lineWidth = 1; c.setLineDash([4, 7]); circle(c, 0, 0, s.pull, false); c.setLineDash([]);
      for (let i = 0; i < 3; i++) {
        const a = run.time * .14 + i * tau / 3;
        c.strokeStyle = tint + '1f'; c.lineWidth = 1; c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const phi = -a * 1.8 + i * tau / 3 + k * .105, r = s.pull * (.88 - .041 * k);
          if (!k) c.moveTo(Math.cos(phi) * r, Math.sin(phi) * r); else c.lineTo(Math.cos(phi) * r, Math.sin(phi) * r);
        }
        c.stroke();
      }

      // Chain gauge on the rim of the well: six segments, three during Frenzy.
      const segArc = tau / goal, gap = .16, baseAngle = -Math.PI / 2 + run.time * .06;
      const litCount = run.collapse ? goal : Math.min(goal, run.chain);
      for (let i = 0; i < goal; i++) {
        const a0 = baseAngle + i * segArc + gap * .5, a1 = baseAngle + (i + 1) * segArc - gap * .5;
        const lit = i < litCount;
        c.strokeStyle = run.collapse ? '#ffe8b8' : lit ? (goal === 3 ? '#e4b0ff' : tint) : tint + '2e';
        c.lineWidth = lit ? 2.8 : 1;
        c.beginPath(); c.arc(0, 0, s.pull - 2.5, a0, a1); c.stroke();
      }

      // Recharge arc for the active skill.
      const act = run.activeStatus ? run.activeStatus() : null;
      if (act && act.remaining > 0) {
        const frac = 1 - act.remaining / act.max;
        c.strokeStyle = tint + '38'; c.lineWidth = 1.6; circle(c, 0, 0, s.core + 8, false);
        c.strokeStyle = tint; c.lineWidth = 2.1;
        c.beginPath(); c.arc(0, 0, s.core + 8, -Math.PI / 2, -Math.PI / 2 + tau * frac); c.stroke();
      }

      // Aura while a timed buff is running.
      const activeBuffs = run.activeBuff ? run.activeBuff() : [];
      if (activeBuffs.length) {
        const bCol = activeBuffs[0].color;
        c.save(); c.rotate(-run.time * 1.4);
        c.strokeStyle = bCol + '99'; c.lineWidth = 1.6; c.setLineDash([7, 7]);
        circle(c, 0, 0, s.core + 16 + Math.sin(run.time * 8) * 2, false);
        c.setLineDash([]); c.restore();
      }

      // Corona behind the portrait. It pulses on each swallow.
      glow(c, 0, 0, s.core * (2.6 + heat * .6 + this.swallowPulse * .9), tint, run.collapse || this.swallowPulse > .3 ? '46' : '24');

      if (this.portraits[run.coreId]) {
        const pulse = 1 + Math.sin(run.time * 2.4) * .018 + (run.collapse ? .06 : 0) + this.swallowPulse * .07;
        const side = s.core * coreArtSize[run.coreId] * pulse;
        c.save();
        if (run.coreId === 'binary') c.rotate(run.time * .48);
        else c.rotate(Math.sin(run.time * .55) * .047);
        c.drawImage(this.portraits[run.coreId], -side / 2, -side / 2, side, side); c.restore();
      } else {
        const size = s.core / 27 * (1 + this.swallowPulse * .08);
        c.drawImage(this.well, -120 * size, -79 * size, 240 * size, 158 * size);
      }

      for (let i = 0; i < 17; i++) {
        const a = run.angle * (1 + (i % 3) * .14) + i * 2.39996, r = s.core * (1.5 + (i % 5) * .18);
        c.fillStyle = i % 3 ? tint : '#fff5ce'; c.globalAlpha = .46 + (i % 4) * .12;
        circle(c, Math.cos(a) * r, Math.sin(a) * r * .42 - Math.cos(a) * r * .2, 1 + (i % 3) * .35);
      }
      c.globalAlpha = 1;

      for (const w of run.weapons) {
        const def = Catalog.weapons[w.id], a = (def.outer ? run.outerAngle : run.angle) + w.slot * tau / 6;
        const rec = this.mountRecoil.get(w.id + ':' + w.slot) || 0;
        const r = s.core + (def.outer ? 37 : 12);
        c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r);
        c.rotate(w.id === 'lance' ? a + Math.PI / 2 : a); c.translate(-rec * 4.5, 0);
        c.fillStyle = rec > .5 ? '#fff8e8' : def.color;
        const sc = 1 + rec * .35; c.scale(sc, sc);
        path(c, [5.8, 0, -3, 2.8, -1, 0, -3, -2.8], true); c.fill(); c.restore();
      }

      if (run.invulnerable > .25) {
        c.strokeStyle = '#ffd6c0cc'; c.lineWidth = 1.8;
        circle(c, 0, 0, s.core + 4.5, false);
      }
      c.restore();
    }

    nova(c, x, y, r, opening, warning) {
      const { gap, reach, width } = MAW.NOVA;
      c.save(); c.translate(x, y);
      for (let i = 0; i < 2; i++) {
        const safe = opening + i * Math.PI, start = safe + gap, end = safe + Math.PI - gap;
        if (warning) {
          c.fillStyle = '#6affdf12'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, reach, safe - gap, safe + gap); c.closePath(); c.fill();
          for (const a of [safe - gap, safe + gap]) {
            c.strokeStyle = '#83ffe29b'; c.lineWidth = 1.25;
            path(c, [Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * reach, Math.sin(a) * reach]); c.stroke();
          }
        }
        c.beginPath(); c.arc(0, 0, r, start, end);
        c.lineWidth = warning ? 4 : width * 2; c.strokeStyle = warning ? '#ff75784a' : '#ff5a744e'; c.stroke();
        c.lineWidth = warning ? 1.6 : 3.1; c.strokeStyle = warning ? '#ffaca1a8' : '#ffada3'; c.stroke();
        if (!warning) {
          c.lineWidth = 1; c.strokeStyle = '#fff3e6'; c.stroke();
          c.strokeStyle = '#83ffe2'; c.lineWidth = 2;
          for (const a of [safe - gap, safe + gap]) {
            const co = Math.cos(a), si = Math.sin(a);
            path(c, [co * (r - 7), si * (r - 7), co * (r + 7), si * (r + 7)]); c.stroke();
          }
          for (let n = 0; n <= 12; n++) {
            const a = start + (end - start) * n / 12; c.fillStyle = '#ffe0cb'; circle(c, Math.cos(a) * r, Math.sin(a) * r, 1.8);
          }
        }
      }
      c.restore();
    }
    warning(c, e, s) {
      c.save(); c.translate(e.x, e.y);
      if (e.windup > 0 && e.type === 'dwarf') {
        c.fillStyle = '#ff514514'; circle(c, 0, 0, MAW.SLAM_RADIUS);
        c.strokeStyle = '#ff9289c0'; c.lineWidth = 1.8; c.setLineDash([8, 6]); circle(c, 0, 0, MAW.SLAM_RADIUS, false); c.setLineDash([]);
        c.strokeStyle = '#ffbfa8a0'; c.lineWidth = 1.2; circle(c, 0, 0, Math.max(e.r, MAW.SLAM_RADIUS * e.windup), false);
      } else if (e.windup > 0 || e.dash > 0) {
        const spec = MAW.DASH[e.type], len = spec.speed * (e.dash > 0 ? e.dash : spec.duration), half = s.core + e.r * .55;
        c.save(); c.rotate(e.locked);
        const grad = c.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, 'rgba(250,115,83,0.28)'); grad.addColorStop(1, 'rgba(250,115,83,0.04)');
        c.fillStyle = grad; c.fillRect(0, -half, len, half * 2);
        c.strokeStyle = '#ff9c83cc'; c.lineWidth = 1.15;
        for (const sign of [-1, 1]) { path(c, [0, sign * half, len, sign * half]); c.stroke(); }
        for (let x = 28; x < len; x += 42) { path(c, [x - 5, -4, x, 0, x - 5, 4]); c.stroke(); }
        c.restore();
      }
      if (e.ringAim != null) {
        const progress = 1 - MAW.clamp(e.shotTimer / MAW.NOVA.warning, 0, 1);
        if (e.type === 'dwarf') this.nova(c, 0, 0, e.r + progress * 42, e.ringAim, true);
        else {
          c.strokeStyle = '#ffab838f'; c.lineWidth = 1.55;
          for (let i = 0; i < 12; i++) {
            const a = e.ringAim + i * tau / 12, co = Math.cos(a), si = Math.sin(a), end = e.r + 28 + progress * 41;
            path(c, [co * (e.r + 4), si * (e.r + 4), co * end, si * end]); c.stroke();
          }
        }
      }
      c.restore();
    }
    collapse(c, state, color) {
      const { x, y, radius, age } = state, charge = MAW.CHAIN.charge;
      c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
      if (age < charge) {
        const p = age / charge;
        for (let i = 0; i < 24; i++) {
          const a = i * 2.39996 + p * 2.8, r = radius * (.4 + (i % 5) * .14) * (1 - .78 * p);
          c.strokeStyle = i % 3 ? color + 'aa' : '#fff0d2c0'; c.lineWidth = i % 3 ? 1.3 : 2.3;
          c.beginPath(); c.arc(0, 0, r, a, a + .18 + p * .4); c.stroke();
        }
        c.strokeStyle = color; c.lineWidth = 2.4; circle(c, 0, 0, radius * (1 - .86 * p), false);
      } else {
        const p = Math.min(1, (age - charge) / .5), radiusNow = radius * (.12 + .88 * (1 - (1 - p) ** 2));
        c.globalAlpha = 1 - p;
        glow(c, 0, 0, radiusNow * .62, color, '58');
        c.strokeStyle = color + '99'; c.lineWidth = 13 * (1 - p) + 2; circle(c, 0, 0, radiusNow, false);
        c.strokeStyle = '#fff8e4'; c.lineWidth = 2.4; circle(c, 0, 0, radiusNow + 2, false);
        for (let i = 0; i < 28; i++) {
          const a = i * 2.39996, r = radiusNow * (.56 + (i % 4) * .12);
          path(c, [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * (r + 14 * (1 - p)), Math.sin(a) * (r + 14 * (1 - p))]); c.stroke();
        }
      }
      c.restore();
    }
    fleetLane(c, f, time) {
      const age = time - f.at, beam = MAW.FLEET;
      c.save(); c.translate(f.x, f.y); c.rotate(f.a + Math.PI);
      if (age < 0) {
        const charge = MAW.clamp(1 + age / beam.warning, 0, 1);
        const pulse = .65 + .35 * Math.sin(time * 24);
        const bg = c.createLinearGradient(0, -beam.width, 0, beam.width);
        bg.addColorStop(0, 'rgba(235,76,62,' + (.16 + charge * .18) + ')');
        bg.addColorStop(.5, 'rgba(235,76,62,' + (.04 + charge * .08) + ')');
        bg.addColorStop(1, 'rgba(235,76,62,' + (.16 + charge * .18) + ')');
        c.fillStyle = bg; c.fillRect(0, -beam.width, beam.reach, beam.width * 2);

        const coreHalf = Math.max(1.2, beam.width * (1 - charge * .88));
        c.fillStyle = 'rgba(255,196,158,' + (.1 + charge * .32 * pulse) + ')';
        c.fillRect(0, -coreHalf, beam.reach, coreHalf * 2);

        c.strokeStyle = 'rgba(255,146,118,' + (.45 + charge * .5) + ')';
        c.lineWidth = 1.25;
        for (const sign of [-1, 1]) { path(c, [0, sign * beam.width, beam.reach, sign * beam.width]); c.stroke(); }

        c.strokeStyle = 'rgba(255,214,178,' + (.42 + charge * .5) + ')';
        c.lineWidth = 1.6;
        for (let x = (charge * 120) % 64; x < beam.reach; x += 64) {
          path(c, [x - 6, -5, x + 1, 0, x - 6, 5]); c.stroke();
        }
        glow(c, 0, 0, 22 + charge * 18, '#ff7252', '88');
      } else {
        const x = Math.min(beam.reach, age * beam.speed), tail = Math.max(0, x - 78);
        const g = c.createLinearGradient(tail - 1, 0, x + 1, 0);
        g.addColorStop(0, '#ff5f3f00'); g.addColorStop(.82, '#ff794dcc'); g.addColorStop(1, '#fff6d8');
        c.fillStyle = g; c.fillRect(tail, -beam.width, x - tail, beam.width * 2);
        c.fillStyle = '#fff8e3'; c.fillRect(Math.max(tail, x - 34), -beam.width * .32, Math.min(34, x - tail), beam.width * .64);
        c.strokeStyle = '#ffebb9'; c.lineWidth = 2.4; path(c, [x - 6, -beam.width, x + 3, 0, x - 6, beam.width]); c.stroke();
      }
      c.restore();
    }
    bountyMarker(c, b, time) {
      const target = b.target, { x, y } = target || b;
      c.save(); c.translate(x, y); c.strokeStyle = '#8affdf'; c.lineWidth = 1.7;
      if (target) {
        const r = target.r + 10 + Math.sin(time * 4) * 2;
        for (let i = 0; i < 4; i++) {
          path(c, [r - 8, -r, r, -r, r, -r + 8]); c.stroke(); c.rotate(Math.PI / 2);
        }
        c.fillStyle = '#082324cc'; c.fillRect(-22, r + 4, 44, 4);
        c.fillStyle = '#8affdf'; c.fillRect(-22, r + 4, 44 * target.hp / target.maxHp, 4);
      } else {
        const r = MAW.BEACON_RADIUS;
        c.fillStyle = '#0c514b66'; circle(c, 0, 0, r);
        c.setLineDash([8, 5]); c.lineDashOffset = -time * 16; circle(c, 0, 0, r, false); c.setLineDash([]);
        c.rotate(Math.PI / 4 + time * .4); c.fillStyle = '#92fbe1'; c.fillRect(-4.5, -4.5, 9, 9);
        c.lineWidth = 1.2; c.strokeRect(-10, -10, 20, 20);
      }
      c.restore();
    }
    anomalyMarker(c, a, time) {
      const col = a.kind === 'overdrive' ? '#ffbd66' : a.kind === 'siphon' ? '#7cf5d6' : '#e0a8ff';
      const r = MAW.BEACON_RADIUS;
      c.save(); c.translate(a.x, a.y);
      glow(c, 0, 0, r * 1.45, col, '38');
      c.fillStyle = col + '18'; circle(c, 0, 0, r);
      c.strokeStyle = col + 'cc'; c.lineWidth = 1.5;
      c.setLineDash([5, 5]); c.lineDashOffset = time * 18; circle(c, 0, 0, r, false); c.setLineDash([]);
      c.rotate(time * 1.1);
      c.strokeStyle = '#fff5dc'; c.lineWidth = 1.6;
      polygon(c, 8, 12, 6); c.fillStyle = col + '88'; c.fill(); c.stroke();
      c.restore();
    }
    zone(c, z, time) {
      c.save(); c.strokeStyle = z.color; c.fillStyle = z.color + '1c'; c.lineWidth = 1.2;
      if (z.kind === 'burn') {
        c.globalAlpha = Math.min(.65, z.life);
        c.strokeStyle = z.color + '55'; c.lineWidth = 5.5; path(c, [z.x, z.y, z.x + z.dx * z.length, z.y + z.dy * z.length]); c.stroke();
        c.strokeStyle = '#f5eaff'; c.lineWidth = 1.4; path(c, [z.x, z.y, z.x + z.dx * z.length, z.y + z.dy * z.length]); c.stroke();
      } else if (z.kind === 'mine') {
        c.translate(z.x, z.y);
        if (z.pull && z.arm <= 0) {
          c.save(); c.rotate(-time * 1.3);
          c.strokeStyle = z.color + '44'; c.lineWidth = 1; c.setLineDash([4, 6]);
          circle(c, 0, 0, z.radius * .65, false);
          c.setLineDash([]); c.restore();
        }
        polygon(c, 6, 6.5); c.fill(); c.stroke();
        circle(c, 0, 0, z.arm > 0 ? 2 : 3.5, false);
      } else {
        const maxLife = z.kind === 'comet' ? .8 : 1.2;
        const frac = MAW.clamp(z.life / maxLife, 0, 1);
        if (z.kind === 'comet' || z.kind === 'meteor') {
          const x = z.x + frac * 105, y = z.y - frac * 164;
          c.strokeStyle = z.color + '82'; c.lineWidth = 4.6;
          path(c, [x + 18, y - 27, x, y]); c.stroke();
          c.fillStyle = '#fff5dc'; circle(c, x, y, 3.1);
          c.fillStyle = z.color + '16'; c.strokeStyle = z.color; c.lineWidth = 1.2;
        }
        circle(c, z.x, z.y, z.radius);
        c.save(); c.translate(z.x, z.y); c.rotate(time * .8);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          c.beginPath(); c.arc(0, 0, z.radius, a + .18, a + Math.PI / 2 - .18); c.stroke();
        }
        c.restore();
        c.strokeStyle = z.color + 'aa';
        circle(c, z.x, z.y, Math.max(3, z.radius * frac), false);
        path(c, [z.x - 5, z.y, z.x + 5, z.y]); c.stroke();
        path(c, [z.x, z.y - 5, z.x, z.y + 5]); c.stroke();
      }
      c.restore();
    }
    effect(c, f, run) {
      if (f.age < 0) return;
      const p = f.age / f.life;
      c.save(); c.globalAlpha = Math.max(0, 1 - p); c.strokeStyle = f.color; c.fillStyle = f.color;
      if (f.kind === 'label') {
        const isHurt = f.text.startsWith('−') || f.text.startsWith('-');
        const val = Number(f.text);
        const heavy = !isHurt && Number.isFinite(val) && val >= 28;
        const size = isHurt ? 16 : heavy ? 15 : 12;
        const scale = p < .18 ? .78 + p * 2.1 : 1.16 - p * .22;
        c.translate(f.x, f.y - (heavy ? 30 : 24) * p); c.scale(scale, scale);
        c.font = '700 ' + size + 'px "Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif';
        c.textAlign = 'center'; c.lineWidth = heavy || isHurt ? 3.4 : 2.6;
        c.strokeStyle = '#07080fe0';
        c.fillStyle = isHurt ? '#ff7d78' : heavy ? '#ffe296' : f.color;
        c.strokeText(f.text, 0, 0); c.fillText(f.text, 0, 0);
      } else if (f.kind === 'volley') {
        const scale = p < .18 ? .75 + p * 2.2 : 1.15 - p * .14;
        c.translate(f.x, f.y - 32 * p); c.scale(scale, scale);
        c.font = '700 20px "Bahnschrift", "PingFang SC", "Microsoft YaHei UI", sans-serif';
        c.textAlign = 'center'; c.lineWidth = 4.5;
        c.strokeStyle = '#140c1ce8'; c.strokeText(f.text, 0, 0);
        c.fillStyle = '#ffe59c'; c.fillText(f.text, 0, 0);
      } else if (f.kind === 'ring' || f.kind === 'pulse') {
        const r = f.radius * (.16 + .84 * (1 - (1 - p) ** 2));
        if (f.kind === 'pulse') {
          c.strokeStyle = f.color + '54'; c.lineWidth = 12 * (1 - p) + 2; circle(c, f.x, f.y, r, false);
          c.strokeStyle = '#fff5e0a8'; c.lineWidth = 1.6 * (1 - p) + .4; circle(c, f.x, f.y, r * .92, false);
        }
        c.strokeStyle = f.color; c.lineWidth = 2.8 * (1 - p) + .5; circle(c, f.x, f.y, r, false);
      } else if (f.kind === 'warp') {
        c.lineWidth = 1.5; c.strokeStyle = f.color;
        for (let i = 0; i < 5; i++) {
          const k = i / 4, x = f.x + (f.x2 - f.x) * k, y = f.y + (f.y2 - f.y) * k;
          ellipse(c, x, y, 6 + p * 9, 14 + p * 9, Math.atan2(f.y2 - f.y, f.x2 - f.x));
        }
      } else if (f.kind === 'infall') {
        const center = f.anchor || run;
        const base = Math.max(25, Math.hypot(f.x - center.x, f.y - center.y));
        for (let i = 0; i < 5; i++) {
          const a = f.angle + i * .22 + p * 4.2, r = base * (1 - .84 * p) + i * 2;
          c.strokeStyle = i % 2 ? f.color : '#ffd693'; c.lineWidth = i % 2 ? 1.5 : 2.1;
          ellipse(c, center.x, center.y, r, r * .8, -.2, a, a + .32 + .55 * p);
        }
      } else if (f.kind === 'burst') {
        c.lineWidth = 1.8;
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = f.seed + k * tau / 8, r = 4 + (16 + (k % 3) * 5) * p;
          const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
          c.moveTo(f.x + dx * .55, f.y + dy * .55); c.lineTo(f.x + dx, f.y + dy);
        }
        c.stroke();
      } else {
        const dx = f.x2 - f.x, dy = f.y2 - f.y, d = Math.max(1, Math.hypot(dx, dy));
        c.beginPath(); c.moveTo(f.x, f.y);
        if (f.kind === 'bolt') {
          for (let k = 1; k < 7; k++) {
            const bend = Math.sin(k * 7.7 + f.x + Math.floor(p * 4)) * 9;
            c.lineTo(f.x + dx * k / 7 - dy / d * bend, f.y + dy * k / 7 + dx / d * bend);
          }
        }
        c.lineTo(f.x2, f.y2);
        c.strokeStyle = f.color + '72'; c.lineWidth = f.kind === 'lance' ? 14 * (1 - p) + 3.5 : 5.5; c.stroke();
        c.lineWidth = f.kind === 'lance' ? 3.2 : 1.7; c.strokeStyle = f.kind === 'tether' ? f.color : '#f2fdff'; c.stroke();
        if (f.kind === 'bolt') {
          c.fillStyle = '#d9ffff'; circle(c, f.x2, f.y2, 2 + 4 * (1 - p));
        }
        if (f.kind === 'tether') for (let i = 0; i < 3; i++) {
          const k = (i / 3 + 1 - p) % 1; circle(c, f.x + dx * k, f.y + dy * k, 2.3);
        }
      }
      c.restore();
    }

    drawJuice(c) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      // Shockwave rings
      for (const r of this.rings) {
        const p = r.age / r.life;
        const rad = r.radius * (.15 + .85 * (1 - (1 - p) ** 2.4));
        c.globalAlpha = (1 - p) * .85;
        c.strokeStyle = r.color;
        c.lineWidth = r.width * (1 - p) + .6;
        circle(c, r.x, r.y, rad, false);
      }
      // Four-point flares for impacts and muzzle flashes.
      for (const f of this.flares) {
        const p = f.age / f.life;
        const rad = f.radius * (1 - p * .65);
        c.save(); c.translate(f.x, f.y); c.rotate(f.angle);
        c.globalAlpha = 1 - p;
        c.fillStyle = f.color;
        path(c, [0, -rad, rad * .2, -rad * .2, rad, 0, rad * .2, rad * .2, 0, rad, -rad * .2, rad * .2, -rad, 0, -rad * .2, -rad * .2], true);
        c.fill();
        c.fillStyle = '#ffffff';
        circle(c, 0, 0, rad * .24);
        c.restore();
      }
      // Hit sparks and hull debris.
      for (const pt of this.particles) {
        const p = pt.age / pt.life;
        c.globalAlpha = Math.max(0, 1 - p * p);
        c.fillStyle = pt.color;
        if (pt.kind === 'spark') {
          c.strokeStyle = pt.color;
          c.lineWidth = pt.size * (1 - p * .5);
          c.beginPath();
          c.moveTo(pt.x, pt.y);
          c.lineTo(pt.x - pt.vx * .035, pt.y - pt.vy * .035);
          c.stroke();
        } else {
          c.save(); c.translate(pt.x, pt.y); c.rotate(pt.rot);
          const sz = pt.size * (1 - p * .4);
          path(c, [sz, 0, 0, sz * .55, -sz, 0, 0, -sz * .55], true);
          c.fill();
          c.restore();
        }
      }
      c.restore();
    }

    draw(run, stick, shake) {
      const c = this.c, w = this.width, h = this.height;
      const scale = this.scale * (1 + this.zoomBoost);
      const t = run.time;
      this.leadX += (run.facingX * 14 - this.leadX) * .06;
      this.leadY += (run.facingY * 14 - this.leadY) * .06;
      const cx = run.x + this.leadX, cy = run.y + this.leadY;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.background(cx, cy);
      c.save(); c.translate(w / 2, h / 2);
      const sx = (shake && run.shake > 0 ? Math.sin(t * 124) * run.shake * 13 : 0) + (shake ? this.kickX : 0);
      const sy = (shake && run.shake > 0 ? Math.cos(t * 107) * run.shake * 11 : 0) + (shake ? this.kickY : 0);
      if (sx || sy) c.translate(sx, sy);
      c.scale(scale, scale); c.translate(-cx, -cy);
      const b = run.bounds(), s = run.stats();
      if (run.waveTime >= 540) {
        c.strokeStyle = '#9c84e422'; c.lineWidth = .65;
        for (let x = b.left; x < b.right; x += 70) { path(c, [x, b.top, x, b.bottom]); c.stroke(); }
        for (let y = b.top; y < b.bottom; y += 70) { path(c, [b.left, y, b.right, y]); c.stroke(); }
      }
      c.fillStyle = '#060714b8'; const pad = 2200;
      c.fillRect(b.left - pad, b.top - pad, pad, MAW.HEIGHT + 2 * pad); c.fillRect(b.right, b.top - pad, pad, MAW.HEIGHT + 2 * pad);
      c.fillRect(b.left, b.top - pad, b.right - b.left, pad); c.fillRect(b.left, b.bottom, b.right - b.left, pad);
      c.strokeStyle = run.waveTime >= 540 ? '#e396ff' : '#9e7ee56e'; c.lineWidth = run.waveTime >= 540 ? 2.4 : 1.8;
      c.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
      for (const z of run.zones) this.zone(c, z, t);
      for (const f of run.fronts) this.fleetLane(c, f, t);
      for (const e of run.enemies) if (e.windup > 0 || e.dash > 0 || e.ringAim != null) this.warning(c, e, s);
      c.globalCompositeOperation = 'lighter';
      for (const m of run.motes) {
        if (Math.abs(m.x - cx) * scale < w / 2 + 8 && Math.abs(m.y - cy) * scale < h / 2 + 8) c.drawImage(this.mote, m.x - 5, m.y - 5);
      }
      c.globalCompositeOperation = 'source-over';
      for (const e of run.enemies) {
        if (Math.abs(e.x - cx) * scale < w / 2 + 85 && Math.abs(e.y - cy) * scale < h / 2 + 85) this.enemy(c, e);
      }
      // Keep a destroyed ship visible until its lightning contact arrives.
      for (const f of run.effects) if (f.age < 0 && f.victim) this.enemy(c, f.victim);
      this.player(c, run, s);
      c.globalCompositeOperation = 'lighter';
      for (const p of run.shots) {
        if (p.life <= 0) continue;
        c.save(); c.translate(p.x, p.y); c.rotate(p.angle);
        c.drawImage(this.bolts[p.kind] || this.bolts.spark, -22, -5.2, 26, 10.4); c.restore();
      }
      for (const p of run.hostile) {
        if (p.life <= 0) continue;
        c.fillStyle = '#ff514660'; circle(c, p.x, p.y, 7);
        c.strokeStyle = '#ff9c87'; c.lineWidth = 1; circle(c, p.x, p.y, 4.4, false);
        c.fillStyle = '#fff0d9'; circle(c, p.x, p.y, 2.4);
      }
      this.drawJuice(c);
      for (const f of run.effects) this.effect(c, f, run);
      if (run.collapse) this.collapse(c, run.collapse, run.core.color);
      for (const wave of run.bossWaves) this.nova(c, wave.x, wave.y, wave.radius, wave.opening, false);
      if (run.intakeMass && t < run.intakeUntil + .34) {
        const fade = Math.min(1, (run.intakeUntil + .34 - t) / .34);
        c.save(); c.globalAlpha = fade; c.fillStyle = '#ffe2a6';
        c.textAlign = 'center'; c.font = '700 13px "Bahnschrift", "DIN Alternate", sans-serif';
        c.lineWidth = 3; c.strokeStyle = '#080911cc';
        c.strokeText('+' + run.intakeMass, run.x, run.y + s.core + 19);
        c.fillText('+' + run.intakeMass, run.x, run.y + s.core + 19); c.restore();
      }
      if (run.breach) {
        c.globalCompositeOperation = 'source-over'; this.bountyMarker(c, run.breach, t);
      }
      if (run.anomaly) {
        c.globalCompositeOperation = 'source-over'; this.anomalyMarker(c, run.anomaly, t);
      }
      c.restore();

      // Screen flash on collapse.
      if (this.collapseFlash > 0) {
        c.save(); c.fillStyle = run.core.color; c.globalAlpha = this.collapseFlash * .16;
        c.fillRect(0, 0, w, h); c.restore();
      }

      // Red edge vignette when the player is hit.
      if (this.hurtFlash > 0) {
        const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .28, w / 2, h / 2, Math.hypot(w, h) * .54);
        g.addColorStop(0, 'rgba(220,40,48,0)');
        g.addColorStop(1, 'rgba(235,54,54,' + (this.hurtFlash * .42) + ')');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      }

      if (run.breach) {
        const mark = run.breach.target || run.breach, dx = (mark.x - cx) * scale, dy = (mark.y - cy) * scale;
        const ratio = Math.max(Math.abs(dx) / (w / 2 - 30), Math.abs(dy) / (h * .31));
        if (ratio > 1) {
          c.save(); c.translate(w / 2 + dx / ratio, h / 2 + dy / ratio); c.rotate(Math.atan2(dy, dx));
          c.fillStyle = '#092c2c'; c.strokeStyle = '#8affdf'; c.lineWidth = 1.6;
          path(c, [10, 0, -5, 6, -2, 0, -5, -6], true); c.fill(); c.stroke(); c.restore();
        }
      }
      if (run.anomaly) {
        const mark = run.anomaly, dx = (mark.x - cx) * scale, dy = (mark.y - cy) * scale;
        const ratio = Math.max(Math.abs(dx) / (w / 2 - 30), Math.abs(dy) / (h * .31));
        if (ratio > 1) {
          const col = mark.kind === 'overdrive' ? '#ffbd66' : mark.kind === 'siphon' ? '#7cf5d6' : '#e0a8ff';
          c.save(); c.translate(w / 2 + dx / ratio, h / 2 + dy / ratio); c.rotate(Math.atan2(dy, dx));
          c.fillStyle = '#1b1128'; c.strokeStyle = col; c.lineWidth = 1.6;
          path(c, [9, 0, 0, 6, -6, 0, 0, -6], true); c.fill(); c.stroke(); c.restore();
        }
      }
      for (const e of run.enemies) {
        if (!e.boss && !e.elite) continue;
        const dx = (e.x - cx) * scale, dy = (e.y - cy) * scale;
        const ratio = Math.max(Math.abs(dx) / (w / 2 - 21), Math.abs(dy) / (h / 2 - 21));
        if (ratio <= 1) continue;
        c.save(); c.translate(w / 2 + dx / ratio, h / 2 + dy / ratio); c.rotate(Math.atan2(dy, dx));
        c.fillStyle = e.boss ? '#ff807a' : '#ffcf83'; path(c, [6, 0, -5, 4, -2, 0, -5, -4], true); c.fill(); c.restore();
      }
      if (run.hp / run.maxHp < .3 || run.mass < 70) {
        const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .22, w / 2, h / 2, Math.hypot(w, h) * .5);
        g.addColorStop(0, '#00000000'); g.addColorStop(1, run.hp / run.maxHp < .3 ? '#a42b4a6b' : '#6d42bd40');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
      if (stick) {
        c.strokeStyle = '#ffffff58'; c.lineWidth = 1.4; circle(c, stick.x, stick.y, stick.radius, false);
        c.fillStyle = '#f4b56396'; circle(c, stick.x + stick.mx * stick.radius * .8, stick.y + stick.my * stick.radius * .8, 10);
      }
    }
  }
  return { Scene, MenuBackdrop, icon, weaponSketch, passiveSketch, guideDiagram };
})();
