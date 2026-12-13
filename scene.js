const Space = (() => {
  const tau = Math.PI * 2;
  const coreArtSize = { singularity:7.1, pulsar:6.4, quasar:6.8, wormhole:4.2, magnetar:5.7, binary:5.4, whitehole:5.2, neutron:3.7 };
  const fxLevels = [
    { particles:48, flares:6, debris:.42, trails:2, sparks:0, dust:6, collapseArcs:7, labels:4 },
    { particles:112, flares:14, debris:.7, trails:4, sparks:1, dust:11, collapseArcs:14, labels:10 },
    { particles:224, flares:28, debris:1, trails:8, sparks:3, dust:17, collapseArcs:24, labels:18 }
  ];
  const reducedFx = { particles:20, flares:0, debris:.35, trails:0, sparks:0, dust:5, collapseArcs:5, labels:6 };
  const manualFxLevels = { low:0, medium:1, high:2 };
  const noDash = [], pullDash = [4, 7], buffDash = [7, 7], threatDash = [8, 6], beaconDash = [8, 5], fieldDash = [5, 5], mineDash = [4, 6];
  const tideDash = [12, 5, 2, 5];
  const mounts = {
    spark: [7,0, -4,3.6, -2,0, -4,-3.6],
    shard: [7,0, 0,2.2, -5,5, -3,0, -5,-5, 0,-2.2],
    lance: [10,0, -2,2.4, -6,0, -2,-2.4],
    arc: [6,-4.5, 3,.3, -5,4.5, -2,-.3],
    pulse: [5,0, 2.5,4.3, -2.5,4.3, -5,0, -2.5,-4.3, 2.5,-4.3],
    nova: [6,0, 2,2, 0,6, -2,2, -6,0, -2,-2, 0,-6, 2,-2],
    comet: [6,0, 2,4, -7,2.5, -4,0, -7,-2.5, 2,-4],
    tether: [6,4, -2,3.5, -5,0, -2,-3.5, 6,-4, 2,0],
    mine: [5,0, 3,2, 4,5, 0,3, -4,5, -3,2, -5,0, -3,-2, -4,-5, 0,-3, 4,-5, 3,-2]
  };
  const drifterPath = [1.17, 0, -.82, .78, -.37, 0, -.82, -.78];
  const chargerPath = [1.55, 0, -.8, .83, -.35, .19, -1.13, 0, -.35, -.19, -.8, -.83];
  const anchorHull = [.98, -.34, .55, -.52, .67, -.91, -.68, -.91, -.98, -.61, -.98, .61, -.68, .91, .67, .91, .55, .52, .98, .34];
  const volatileHull = [1.18, 0, .48, .25, .24, .96, -.14, .52, -.91, .58, -.6, 0, -.91, -.58, -.14, -.52, .24, -.96, .48, -.25];
  const hullFill = { anchor: '#39332c', volatile: '#5c203a' };
  const rockDetail = [-.62, -.43, -.2, -.05, -.35, .28, .1, .65];
  const mirrorDetail = [-.75, 0, 0, -.6, .4, 0, -.05, .33, -.75, 0];
  const flarePath = [0, -1, .2, -.2, 1, 0, .2, .2, 0, 1, -.2, .2, -1, 0, -.2, -.2];
  const bountyArrow = [10, 0, -5, 6, -2, 0, -5, -6], anomalyArrow = [9, 0, 0, 6, -6, 0, 0, -6];
  const enemyArrow = [6, 0, -5, 4, -2, 0, -5, -4];
  const bossArrow = [11, 0, -6, 8, -2, 0, -6, -8];
  const anomalyColors = { overdrive:'#ffbd66', siphon:'#7cf5d6', frenzy:'#e0a8ff' };
  function circle(c, x, y, r, fill = true) { c.beginPath(); c.arc(x, y, r, 0, tau); fill ? c.fill() : c.stroke(); }
  function ellipse(c, x, y, rx, ry, angle, start = 0, end = tau) { c.beginPath(); c.ellipse(x, y, rx, ry, angle, start, end); c.stroke(); }
  function path(c, coords, close = false) {
    c.beginPath(); c.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
    if (close) c.closePath();
  }
  function line(c, x, y, x2, y2) { c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); }
  function polygon(c, n, outer, inner = outer) {
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = i * tau / n, r = i % 2 ? inner : outer;
      if (!i) c.moveTo(r, 0); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  }
  function surface(w, h) { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return canvas; }
  function screenScale(w, h, preferred) {
    return Math.min(preferred, 8192 / Math.max(w, h), Math.sqrt(16_777_216 / (w * h)));
  }
  function sizeScreen(canvas, w, h, scale) {
    const width = w ? Math.max(1, Math.floor(w * scale)) : 0;
    const height = h ? Math.max(1, Math.floor(h * scale)) : 0;
    // Shrink before growing so a change of aspect ratio also stays within the cap.
    if (height < canvas.height) canvas.height = height;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }
  function randomSource(seed) {
    return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function glow(c, x, y, r, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + alpha); g.addColorStop(1, color + '00');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function halo(color, alpha = 'ff', size = 96) {
    const image = surface(size, size), r = size / 2;
    glow(image.getContext('2d'), r, r, r, color, alpha);
    return image;
  }

  class EffectBudget {
    constructor(reduced) {
      this.reduced = reduced; this.level = fxLevels.length - 1;
      this.quality = 'auto';
      this.work = 0; this.pressure = 0; this.headroom = 0;
    }
    get detail() { return this.reduced ? reducedFx : fxLevels[manualFxLevels[this.quality] ?? this.level]; }
    setQuality(quality) {
      if (this.quality === quality) return;
      this.quality = quality;
      this.work = 0; this.pressure = 0; this.headroom = 0;
    }
    sample(workMs, frameMs) {
      if (this.reduced || this.quality !== 'auto') return false;
      this.work += (workMs - this.work) * .15;
      // Use rAF spacing as well as JS time so late presentation can lower the load.
      const late = frameMs >= 20 || this.work >= 13;
      this.pressure = late ? this.pressure + 2 : Math.max(0, this.pressure - 1);
      this.headroom = !late && this.work < 8 && frameMs > 0 && frameMs < 18.5 ? this.headroom + 1 : 0;
      if (this.pressure >= 12 && this.level > 0) {
        this.level--; this.pressure = 0; this.headroom = 0;
        return true;
      }
      if (this.headroom >= 120 && this.level < fxLevels.length - 1) {
        this.level++; this.headroom = 0;
        return true;
      }
      this.pressure = Math.min(12, this.pressure);
      return false;
    }
  }

  class VisualPool {
    constructor(capacity) {
      this.items = Array.from({ length: capacity }, () => ({}));
      this.count = 0;
    }
    take(limit) { return this.count < limit ? this.items[this.count++] : null; }
    remove(index) {
      const expired = this.items[index];
      this.items[index] = this.items[--this.count];
      this.items[this.count] = expired;
    }
  }

  function mutationMark(c, id) {
    switch (id) {
      case 'blades':
        circle(c, 0, 0, .18);
        for (let i = 0; i < 2; i++) {
          path(c, [-.88, .25, -.57, -.55, .19, -.86, -.28, -.34], true); c.fill(); c.rotate(Math.PI);
        }
        break;
      case 'startrail':
        c.rotate(-.55);
        for (const row of [-1, 0, 1]) {
          const x = row ? .41 : .81, y = row * .39;
          line(c, x - 1.18, y, x - .53, y);
          path(c, [x, y, x - .45, y - .13, x - .36, y, x - .45, y + .13], true); c.fill();
        }
        break;
      case 'echo':
        polygon(c, 8, .37, .16); c.fill();
        for (let i = 0; i < 2; i++) {
          for (const r of [.57, .88]) ellipse(c, 0, 0, r, r, 0, -.98, .98);
          c.rotate(Math.PI);
        }
        break;
      case 'dynamo':
        polygon(c, 6, .94); c.stroke();
        path(c, [.15, -.67, -.48, .12, -.08, .12, -.2, .64, .48, -.12, .07, -.12], true); c.fill();
        break;
      case 'polaris':
        circle(c, 0, 0, .62, false); polygon(c, 8, .98, .17); c.fill(); break;
      case 'shell':
        c.rotate(Math.PI / 6); polygon(c, 6, .9); c.stroke(); polygon(c, 6, .55); c.stroke();
        for (let i = 0; i < 3; i++) { line(c, .55, 0, .9, 0); c.rotate(tau / 3); }
        break;
    }
  }

  function icon(canvas, id, color) {
    canvas.width = 72; canvas.height = 72;
    const c = canvas.getContext('2d');
    c.translate(36, 36); c.scale(29, 29); c.strokeStyle = color; c.fillStyle = color;
    c.lineWidth = .108; c.lineCap = 'round'; c.lineJoin = 'round';
    if (Catalog.mutations[id]) return mutationMark(c, id);
    switch (id) {
      case 'singularity': case 'quasar': case 'horizon':
        circle(c, 0, 0, .45, false); ellipse(c, 0, 0, .93, .20, -.38); ellipse(c, 0, 0, .64, .62, 0, 3.44, 5.82);
        if (id === 'quasar') ellipse(c, 0, 0, 1, .34, -.4, .3, 2.9);
        break;
      case 'efficiency':
        polygon(c, 6, .72); c.stroke(); circle(c, 0, 0, .22);
        for (let i = 0; i < 3; i++) { c.rotate(tau / 3); circle(c, 0, -.92, .1); } break;
      case 'pulsar': case 'nova':
        c.rotate(-.28); polygon(c, 12, .95, .33); c.stroke(); circle(c, 0, 0, .21); break;
      case 'rotation':
        circle(c, 0, 0, .2);
        for (let i = 0; i < 2; i++) {
          c.rotate(Math.PI); ellipse(c, 0, 0, .72, .72, 0, .22, 2.92);
          path(c, [-.87, -.16, -.71, .18, -.44, -.07]); c.stroke();
        } break;
      case 'speed':
        for (const x of [-.68, -.07]) { path(c, [x, -.59, x + .57, 0, x, .59]); c.stroke(); } break;
      case 'comet':
        c.rotate(-.55); circle(c, .4, 0, .36, false); circle(c, .4, 0, .14);
        for (const y of [-.24, 0, .24]) line(c, y ? -.68 : -.95, y, -.08, y); break;
      case 'spark':
        path(c, [-.82, .76, -.34, -.02, .88, -.77, .44, .07, -.3, .46, -.82, .76]); c.stroke();
        path(c, [-.62, .44, .35, -.32]); c.stroke(); break;
      case 'mine':
        circle(c, 0, 0, .54, false); circle(c, 0, 0, .18);
        for (let i = 0; i < 8; i++) { c.rotate(tau / 8); line(c, .54, 0, .86, 0); } break;
      case 'shard':
        polygon(c, 4, .66, .42); c.stroke(); c.rotate(.65); polygon(c, 4, .87, .23); c.stroke(); break;
      case 'tether':
        c.rotate(-.55); circle(c, -.72, 0, .2, false); circle(c, .72, 0, .2, false);
        line(c, -.52, 0, .52, 0); circle(c, 0, 0, .12); break;
      case 'magnet':
        c.rotate(.44);
        for (const r of [.34, .74]) ellipse(c, 0, .08, r, r, 0, 0, Math.PI);
        for (const sign of [-1, 1]) {
          path(c, [.34 * sign, .08, .34 * sign, -.67, .74 * sign, -.67, .74 * sign, .08]); c.stroke();
          line(c, .34 * sign, -.42, .74 * sign, -.42);
        } break;
      case 'lance':
        for (const d of [-.28, 0, .28]) { path(c, [-.68, .48 + d, .65, -.48 + d]); c.stroke(); }
        circle(c, -.45, .3, .21, false); circle(c, .46, -.32, .18, false); break;
      case 'grip':
        circle(c, 0, 0, .19);
        for (let i = 0; i < 4; i++) {
          c.rotate(Math.PI / 2); line(c, 0, -.92, 0, -.38);
          path(c, [-.22, -.6, 0, -.38, .22, -.6]); c.stroke();
        } break;
      case 'arc':
        path(c, [-.75, .55, -.3, -.12, .02, .16, .65, -.68, .28, .05, .02, -.1]); c.stroke();
        circle(c, -.75, .55, .13); circle(c, .66, -.68, .13); break;
      case 'shield':
        path(c, [0, -.87, .71, -.6, .61, .38, 0, .9, -.61, .38, -.71, -.6], true); c.stroke();
        path(c, [-.33, -.09, -.08, .2, .34, -.27]); c.stroke(); break;
      case 'pulse':
        for (const r of [.25, .55, .86]) ellipse(c, 0, 0, r, r * .73, -.35, .2, 5.85); break;
      case 'regen': case 'repair':
        path(c, [-.7, 0, .7, 0]); c.stroke(); path(c, [0, -.7, 0, .7]); c.stroke(); circle(c, 0, 0, .84, false); break;
      case 'collapseAmplifier':
        circle(c, 0, 0, .82, false); polygon(c, 8, .51, .19); c.fill(); break;
      case 'chainKeeper':
        ellipse(c, -.29, .16, .51, .26, -.54); ellipse(c, .29, -.16, .51, .26, -.54); break;
      case 'horizonEdge':
        ellipse(c, 0, 0, .75, .75, 0, .3, 5.2); path(c, [.92, -.63, .53, .22, -.26, .52, .31, -.08], true); c.fill(); break;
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
    if (Catalog.mutations[id]) {
      c.translate(cx, cy);
      c.lineWidth = 1.3;
      for (let i = 0; i < 2; i++) {
        ellipse(c, 0, 0, 36, 36, 0, -.61, .61);
        path(c, [48, -5, 56, 0, 48, 5, 51, 0], true); c.fill();
        for (const x of [64, 75, 86]) circle(c, x, 0, (96 - x) / 17);
        c.rotate(Math.PI);
      }
      c.shadowColor = color; c.shadowBlur = 16;
      c.scale(28, 28); c.lineWidth = .075;
      mutationMark(c, id);
      return;
    }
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
      case 'regen':
        c.lineWidth = 1.8;
        ellipse(c, cx, cy, 29, 29, 0, -.72, 4.94);
        path(c, [cx - 3, cy - 34, cx + 8, cy - 28, cx + 2, cy - 18]); c.stroke();
        path(c, [cx - 36, cy, cx - 14, cy, cx - 6, cy - 11, cx + 3, cy + 14, cx + 10, cy, cx + 36, cy]); c.stroke();
        break;
      case 'snack':
        c.lineWidth = 1.7;
        circle(c, cx + 24, cy, 17, false); circle(c, cx + 24, cy, 8);
        for (let i = -1; i <= 1; i++) {
          const y = cy + i * 23;
          circle(c, cx - 48, y, 3);
          path(c, [cx - 39, y, cx - 26, y, cx - 5, cy + i * 9]); c.stroke();
        }
        break;
      case 'repair':
        c.lineWidth = 1.6; circle(c, cx, cy, 26, false);
        c.strokeStyle = color + '55'; circle(c, cx, cy, 34, false);
        c.strokeStyle = color; c.lineWidth = 2.4;
        path(c, [cx - 12, cy, cx + 12, cy]); c.stroke();
        path(c, [cx, cy - 12, cx, cy + 12]); c.stroke();
        break;
      case 'collapseAmplifier':
        c.save(); c.translate(cx, cy);
        c.lineWidth = 1.6; circle(c, 0, 0, 32, false);
        c.strokeStyle = color + '66'; circle(c, 0, 0, 23, false);
        polygon(c, 12, 16, 5); c.fill(); c.restore(); break;
      case 'chainKeeper':
        c.lineWidth = 2;
        ellipse(c, cx - 22, cy + 10, 24, 13, -.48);
        ellipse(c, cx + 22, cy - 10, 24, 13, -.48);
        line(c, cx - 13, cy + 6, cx + 13, cy - 6); break;
      case 'horizonEdge':
        c.lineWidth = 1.6; ellipse(c, cx, cy, 28, 28, 0, .3, 5.2);
        path(c, [cx + 39, cy - 28, cx + 21, cy + 8, cx - 12, cy + 21, cx + 11, cy - 4], true); c.fill(); break;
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
    constructor(canvas, dialog) {
      this.canvas = canvas;
      this.dialog = dialog;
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
    }
    resize() {
      if (!this.active) return;
      this.w = window.innerWidth; this.h = window.innerHeight;
      this.dpr = screenScale(this.w, this.h, Math.min(devicePixelRatio || 1, 2));
      sizeScreen(this.canvas, this.w, this.h, this.dpr);
      if (this.reduced) this.render(0);
    }
    setReducedMotion(reduced) {
      if (this.reduced === reduced) return;
      const active = this.active;
      this.stop();
      this.reduced = reduced;
      if (active) this.start();
    }
    setAccent(color) { this.accent = color || '#f4b563'; if (this.reduced) this.render(0); }
    setPointer(nx, ny) { this.mouseX = nx; this.mouseY = ny; }
    start() {
      if (this.active) return;
      this.active = true;
      this.resize();
      if (this.reduced) return;
      let last = -Infinity;
      const loop = stamp => {
        if (!this.active) return;
        if (!this.dialog.open && !document.hidden && stamp - last >= 1000 / 30 - .5) {
          this.render(stamp * .001, Math.min(.1, (stamp - last) * .001));
          last = stamp;
        }
        this.frameId = requestAnimationFrame(loop);
      };
      this.frameId = requestAnimationFrame(loop);
    }
    stop() {
      this.active = false;
      if (this.frameId) cancelAnimationFrame(this.frameId);
      this.frameId = 0;
      this.w = this.h = 0;
      sizeScreen(this.canvas, 0, 0, 1);
    }
    render(t, dt = 0) {
      const c = this.c, w = this.w, h = this.h;
      if (!w || !h) return;
      const ease = 1 - .955 ** (60 * dt);
      this.px += (this.mouseX - this.px) * ease;
      this.py += (this.mouseY - this.py) * ease;
      c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
      c.clearRect(0, 0, w, h);
      const mobile = w <= 780;
      const fx = w * (mobile ? .5 : .73) + this.px * 14;
      const fy = h * (mobile ? .22 : .47) + this.py * 10;
      const baseR = Math.min(w, h);
      for (const s of this.stars) {
        const sx = ((s.x * w + this.px * 18 * s.depth) % w + w) % w;
        const sy = ((s.y * h + this.py * 14 * s.depth) % h + h) % h;
        const twinkle = Math.max(0, .45 + .55 * Math.sin(t * s.speed + s.phase));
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
    constructor(canvas, reduced = false, cosmos = null, redraw = () => {}) {
      this.canvas = canvas; this.c = canvas.getContext('2d', { alpha: !!cosmos });
      this.cosmos = cosmos; this.redraw = redraw;
      this.layers = skyLayers(); this.well = blackHole();
      this.bolts = {}; this.sprites = {}; this.portraits = {};
      this.budget = new EffectBudget(reduced);
      this.damageNumbers = true;
      this.resetJuice();
      this.stats = {}; this.bounds = {};
      this.coronas = {};
      for (const [id, core] of Object.entries(Catalog.cores)) this.coronas[id] = halo(core.color);
      this.mounts = {};
      for (const [id, shape] of Object.entries(mounts)) {
        const tile = surface(96, 64), c = tile.getContext('2d'), tint = Catalog.weapons[id].color;
        c.translate(48, 32); c.scale(4, 4);
        const metal = c.createLinearGradient(-1, -4, 1, 4);
        metal.addColorStop(0, '#e2edff'); metal.addColorStop(.38, tint);
        metal.addColorStop(.48, '#263554'); metal.addColorStop(.8, '#0e1327'); metal.addColorStop(1, tint);
        path(c, shape, true);
        c.lineJoin = 'round'; c.lineWidth = 2.5; c.strokeStyle = '#080d20'; c.stroke();
        c.fillStyle = metal; c.fill(); c.lineWidth = .9; c.strokeStyle = tint; c.stroke();
        c.fillStyle = '#10182a'; circle(c, 0, 0, 2.05);
        c.fillStyle = '#fff9de'; circle(c, 0, 0, 1.23);
        this.mounts[id] = tile;
      }
      for (const kind of ['spark', 'shard', 'nova']) this.bolts[kind] = boltTexture(kind, Catalog.weapons[kind].color);
      this.auras = {};
      this.mote = surface(10, 10);
      const mote = this.mote.getContext('2d');
      mote.fillStyle = '#ffaa3648'; circle(mote, 5, 5, 4.2);
      mote.fillStyle = '#ffe099'; mote.fillRect(3.6, 3.6, 2.8, 2.8);
      this.hostileBolt = surface(20, 20);
      const bolt = this.hostileBolt.getContext('2d');
      bolt.fillStyle = '#ff3c4e45'; circle(bolt, 10, 10, 9);
      bolt.fillStyle = '#360f26'; circle(bolt, 10, 10, 6.1);
      bolt.fillStyle = '#ff4753'; circle(bolt, 10, 10, 4.7);
      bolt.fillStyle = '#fff5d9'; circle(bolt, 10, 10, 2.8);
      this.eliteHalo = surface(64, 64);
      const elite = this.eliteHalo.getContext('2d');
      elite.strokeStyle = '#ffcf80'; elite.lineWidth = 1.7;
      for (let i = 0; i < 3; i++) ellipse(elite, 32, 32, 27, 27, 0, i * tau / 3, i * tau / 3 + 1.22);
      this.warningBeam = surface(128, 4);
      const beam = this.warningBeam.getContext('2d'), gradient = beam.createLinearGradient(0, 0, 128, 0);
      gradient.addColorStop(0, '#fa735347'); gradient.addColorStop(1, '#fa73530a');
      beam.fillStyle = gradient; beam.fillRect(0, 0, 128, 4);
      this.fleetCharge = surface(4, 64);
      const charge = this.fleetCharge.getContext('2d'), chargeColor = charge.createLinearGradient(0, 0, 0, 64);
      chargeColor.addColorStop(0, '#eb4c3e57'); chargeColor.addColorStop(.5, '#eb4c3e1f'); chargeColor.addColorStop(1, '#eb4c3e57');
      charge.fillStyle = chargeColor; charge.fillRect(0, 0, 4, 64);
      this.fleetShot = surface(128, 4);
      const shot = this.fleetShot.getContext('2d'), shotColor = shot.createLinearGradient(0, 0, 128, 0);
      shotColor.addColorStop(0, '#ff5f3f00'); shotColor.addColorStop(.82, '#ff794dcc'); shotColor.addColorStop(1, '#fff6d8');
      shot.fillStyle = shotColor; shot.fillRect(0, 0, 128, 4);
      this.fleetGlow = halo('#ff7252', '88');
      this.anomalyGlows = {};
      for (const [kind, color] of Object.entries(anomalyColors)) this.anomalyGlows[kind] = halo(color, '38');
      for (const [type, stats] of Object.entries(Catalog.enemies)) {
        const halo = surface(64, 64);
        glow(halo.getContext('2d'), 32, 32, 32, stats[5], '3a'); this.auras[type] = halo;
      }
      this.loadFleet('fleet', ['asteroid', 'drifter', 'swarmer', 'splitter', 'spitter', 'husk', 'charger', 'wraith', 'knight']);
      this.loadFleet('abyss-fleet', ['anchor', 'volatile', 'courier', 'leech', 'mirror', 'dwarf']);
      this.loadCores();
      const galaxy = new Image();
      galaxy.onload = () => { this.galaxy = galaxy; this.textureLoaded(); };
      this.resizePending = true;
      galaxy.src = './assets/fractured-moon.webp';
    }

    textureLoaded() {
      if (this.useWebGL) this.gpu?.prepare(this);
      this.redraw();
    }

    loadFleet(name, order) {
      const fleet = new Image();
      fleet.onload = () => {
        order.forEach((type, i) => {
          const px = type === 'knight' || type === 'dwarf' ? 192 : 80, tex = surface(px, px), c = tex.getContext('2d');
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
        this.textureLoaded();
      };
      fleet.src = './assets/' + name + '.webp';
    }

    loadCores() {
      const roster = new Image();
      roster.onload = () => {
        const cell = roster.naturalWidth / 4;
        Object.keys(Catalog.cores).forEach((id, i) => {
          const tile = surface(192, 192);
          tile.getContext('2d').drawImage(roster, (i % 4) * cell, Math.floor(i / 4) * cell, cell, cell, 0, 0, 192, 192);
          this.portraits[id] = tile;
        });
        this.redraw();
      };
      roster.src = './assets/stellar-cores.webp';
    }

    resetJuice() {
      this.leadX = 0; this.leadY = 0;
      this.kickX = 0; this.kickY = 0;
      this.lastImpactKick = -Infinity;
      this.zoomBoost = 0;
      this.swallowPulse = 0;
      this.hurtFlash = 0;
      this.collapseFlash = 0;
      this.budget ??= new EffectBudget(false);
      const full = fxLevels[fxLevels.length - 1];
      this.particles ??= new VisualPool(full.particles);
      this.flares ??= new VisualPool(full.flares);
      this.particles.count = 0; this.flares.count = 0;
      this.random = randomSource(16867);
      this.summary = { hits: 0, maxDmg: 0, kills: 0, eliteKill: false, bossKill: false, collapseBoom: false };
      this.prevKills = 0; this.prevBossKills = 0; this.prevEliteKills = 0;
      this.prevIntake = -Infinity; this.prevDamage = -Infinity;
      this.lastCollapse = null; this.prevCollapseFired = false;
      this.intakeNumber = 0; this.intakeText = '';
    }

    resetCamera() { this.resetJuice(); }

    suspend() {
      this.resetCamera();
      this.dpr = 0;
      sizeScreen(this.canvas, 0, 0, 1);
      if (this.cosmos) sizeScreen(this.cosmos, 0, 0, 1);
      this.releaseSky();
    }

    fitBudget() {
      const detail = this.budget.detail;
      this.particles.count = Math.min(this.particles.count, detail.particles);
      this.flares.count = Math.min(this.flares.count, detail.flares);
    }

    sampleFrame(workMs, frameMs) {
      if (this.budget.sample(workMs, frameMs)) {
        this.fitBudget();
        this.resizePending = true;
      }
    }

    setReducedMotion(reduced) {
      this.budget.reduced = reduced;
      if (reduced) this.leadX = this.leadY = 0;
      this.fitBudget();
    }

    get renderer() { return this.gpuActive ? 'WebGL 2' : 'Canvas 2D'; }

    setPresentation(quality, damageNumbers, webgl = true) {
      if (webgl && !this.useWebGL && this.cosmos && !this.gpu && typeof GravityGL !== 'undefined') {
        this.gpu = GravityGL.create(this.cosmos, this.redraw);
      }
      if (this.useWebGL !== webgl) this.resizePending = true;
      this.useWebGL = webgl;
      if (webgl) this.gpu?.prepare(this);
      if (quality !== this.budget.quality) this.resizePending = true;
      this.budget.setQuality(quality);
      this.fitBudget();
      this.damageNumbers = damageNumbers;
    }

    spawnSparks(x, y, angle, spread, count, color, speedMin, speedMax, size, life) {
      const limit = Math.floor(this.budget.detail.particles * .72);
      const rng = this.random;
      for (let i = 0; i < count; i++) {
        const p = this.particles.take(limit);
        if (!p) break;
        const a = angle + (rng() - .5) * spread, speed = speedMin + rng() * (speedMax - speedMin);
        p.x = x; p.y = y; p.vx = Math.cos(a) * speed; p.vy = Math.sin(a) * speed;
        p.color = i % 3 === 0 ? '#fff6df' : color;
        p.size = size * (.7 + rng() * .65); p.life = life * (.7 + rng() * .5); p.age = 0;
        p.spin = 0; p.kind = 'spark';
      }
    }

    spawnShards(x, y, count, color, radius, direction, major = false) {
      const { particles, debris } = this.budget.detail;
      const limit = major ? particles : Math.floor(particles * .72), rng = this.random;
      count = Math.ceil(count * debris);
      for (let i = 0; i < count; i++) {
        const p = this.particles.take(limit);
        if (!p) break;
        const a = direction === undefined ? rng() * tau : direction + (rng() - .5) * 2.4;
        const speed = (55 + rng() * 125 + radius * 3) * (this.budget.reduced ? .55 : 1);
        p.x = x; p.y = y; p.vx = Math.cos(a) * speed; p.vy = Math.sin(a) * speed;
        p.rot = rng() * tau; p.spin = (rng() - .5) * 16;
        p.color = i % 4 === 0 ? '#fff5dc' : color;
        p.size = 1.5 + rng() * 2.3 + Math.min(2.5, radius * .06);
        p.life = .27 + rng() * .24; p.age = 0;
        p.kind = 'shard';
      }
    }

    spawnFlare(x, y, color, radius, life) {
      const f = this.flares.take(this.budget.detail.flares);
      if (!f) return;
      f.x = x; f.y = y; f.color = color; f.radius = radius;
      f.life = life; f.age = 0; f.angle = this.random() * Math.PI;
    }

    kickCamera(dx, dy, mag) {
      const d = Math.max(.001, Math.hypot(dx, dy));
      this.kickX += dx / d * mag;
      this.kickY += dy / d * mag;
    }

    presentDeath(f, run) {
      const e = f.victim, major = e.elite || e.boss;
      const size = Math.min(14, Math.round(3 + e.r * .55));
      const count = e.boss ? size + 22 : e.elite ? size + 9 : size;
      this.spawnShards(f.x, f.y, f.delayed ? Math.max(8, count) : count, f.color, e.r, major ? undefined : (f.angle ?? e.impact?.angle), major);
      if (f.delayed && !major) this.spawnFlare(f.x, f.y, '#fff3d6', e.r * 1.45 + 10, .16);
      if (major) {
        this.spawnFlare(f.x, f.y, '#fff3d6', e.r * 1.3 + 10, e.boss ? .25 : .16);
        this.kickCamera(run.x - f.x, run.y - f.y, e.boss ? 12 : 4);
        this.zoomBoost = Math.min(this.zoomBoost, e.boss ? -.033 : -.012);
      }
    }

    // Present one batch of feedback after the fixed simulation steps.
    sync(run, dt) {
      if (!this.budget.reduced) {
        const follow = 1 - Math.exp(-3.7 * dt);
        this.leadX += (run.facingX * 14 - this.leadX) * follow;
        this.leadY += (run.facingY * 14 - this.leadY) * follow;
      }
      const summary = this.summary;
      summary.hits = run.impactCount; summary.maxDmg = run.impactDamage;
      run.impactCount = 0; run.impactDamage = 0;
      summary.pan = 0;
      if (summary.hits) {
        const p = run.impactPoint, heavy = summary.maxDmg >= 24;
        summary.pan = MAW.clamp((p.x - run.x) / 330, -.72, .72);
        const sparks = this.budget.detail.sparks;
        if (sparks && summary.maxDmg >= 3 && (p.x - run.x) ** 2 + (p.y - run.y) ** 2 < 600 ** 2) {
          this.spawnSparks(p.x, p.y, p.angle + Math.PI, 2.4, sparks * (heavy ? 2 : 1), p.color, 72, heavy ? 245 : 148, heavy ? 2 : 1.3, .14);
          if (heavy) this.spawnFlare(p.x, p.y, '#fff4cc', 17, .105);
        }
        if (heavy && !this.budget.reduced && run.time - this.lastImpactKick >= .14) {
          this.lastImpactKick = run.time;
          this.kickCamera(-Math.cos(p.angle), -Math.sin(p.angle), Math.min(2.4, summary.maxDmg / 22));
        }
      }
      summary.kills = run.kills - this.prevKills;
      summary.eliteKill = run.eliteKills > this.prevEliteKills;
      summary.bossKill = run.bossKills > this.prevBossKills;
      summary.collapseBoom = false;
      this.prevKills = run.kills; this.prevEliteKills = run.eliteKills; this.prevBossKills = run.bossKills;

      for (const f of run.effects) {
        if ((f.kind !== 'burst' && f.kind !== 'volatileBlast') || f.age < 0 || f.presented) continue;
        f.presented = true;
        if ((f.x - run.x) ** 2 + (f.y - run.y) ** 2 > 760 ** 2) continue;
        if (f.kind === 'burst') this.presentDeath(f, run);
        else this.spawnShards(f.x, f.y, 10, f.color, 14);
      }

      for (const w of run.weapons) {
        if (w.fired > (w.shownFires || 0)) {
          w.shownFires = w.fired; w.recoil = 1;
          const detail = this.budget.detail, def = Catalog.weapons[w.id];
          const a = (def.outer ? run.outerAngle : run.angle) + w.slot * tau / 6;
          const r = run.coreRadius + (def.outer ? 37 : 12);
          const x = run.x + Math.cos(a) * r, y = run.y + Math.sin(a) * r;
          this.spawnFlare(x, y, def.color, def.outer ? 12 : 9, .1);
          if (detail.sparks) {
            this.spawnSparks(x, y, w.id === 'lance' ? a + Math.PI / 2 : a, .7, detail.sparks, def.color, 70, 165, 1.5, .16);
          }
        }
        if (w.recoil > 0) w.recoil = Math.max(0, w.recoil - dt * 7.5);
      }

      if (run.intakeAt !== this.prevIntake) {
        this.prevIntake = run.intakeAt;
        this.swallowPulse = 1;
      }

      const damage = run.damageFx;
      if (damage.time !== this.prevDamage) {
        this.prevDamage = damage.time;
        this.hurtFlash = damage.strength;
        const a = damage.directed ? damage.angle : this.random() * tau;
        this.kickCamera(-Math.cos(a), -Math.sin(a), 2 + damage.strength * 7);
      }

      const collapse = run.collapse;
      if (collapse !== this.lastCollapse) {
        this.lastCollapse = collapse;
        this.prevCollapseFired = false;
        if (collapse) {
          this.collapseFlash = Math.max(this.collapseFlash, .36);
          this.kickCamera(-run.facingX, -run.facingY, 2.6);
        }
      }
      if (collapse && !collapse.fired) {
        const p = MAW.clamp(collapse.age / MAW.CHAIN.charge, 0, 1);
        this.zoomBoost += (p * .023 - this.zoomBoost) * Math.min(1, dt * 10);
        if (this.budget.detail.sparks && dt > 0 && this.random() < dt * 38) {
          const a = this.random() * tau, r = collapse.radius * (.75 + this.random() * .3);
          this.spawnSparks(collapse.x + Math.cos(a) * r, collapse.y + Math.sin(a) * r, a + Math.PI, .3, 1, run.core.color, 210, 340, 2, .22);
        }
      }
      if (collapse?.fired && !this.prevCollapseFired) {
        this.prevCollapseFired = true;
        summary.collapseBoom = true;
        this.collapseFlash = 1;
        this.zoomBoost = -.026;
        this.spawnShards(collapse.x, collapse.y, 26, run.core.color, 22, undefined, true);
        this.spawnFlare(collapse.x, collapse.y, '#fff6e0', 64, .19);
      }

      this.stepFx(dt, collapse);
      return summary;
    }

    stepFx(dt, collapse) {
      if (!dt) return;
      const kDecay = Math.exp(-14 * dt);
      this.kickX *= kDecay; this.kickY *= kDecay;
      this.zoomBoost *= Math.exp(-7 * dt);
      this.swallowPulse = Math.max(0, this.swallowPulse - dt * 4.3);
      this.hurtFlash *= Math.exp(-11 * dt);
      if (this.hurtFlash < .025) this.hurtFlash = 0;
      this.collapseFlash = Math.max(0, this.collapseFlash - dt * 5);

      const pull = collapse && !collapse.fired ? 1 - Math.exp(-18 * dt) : 0;
      const sparkDrag = Math.exp(-4.5 * dt), shardDrag = Math.exp(-3.4 * dt);
      const particles = this.particles;
      for (let i = 0; i < particles.count;) {
        const p = particles.items[i];
        p.age += dt;
        if (p.age >= p.life) { particles.remove(i); continue; }
        const drag = p.kind === 'spark' ? sparkDrag : shardDrag;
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
        i++;
      }

      const flares = this.flares;
      for (let i = 0; i < flares.count;) {
        const f = flares.items[i];
        f.age += dt;
        if (f.age >= f.life) flares.remove(i);
        else i++;
      }
    }

    resize() {
      this.resizePending = false;
      const w = window.innerWidth, h = window.innerHeight;
      const level = manualFxLevels[this.budget.quality] ?? this.budget.level;
      const dpr = screenScale(w, h, Math.min(devicePixelRatio || 1, 1 + level * .5));
      const changedSize = w !== this.width || h !== this.height;
      if (!changedSize && dpr === this.dpr) return;
      this.width = w; this.height = h; this.dpr = dpr;
      sizeScreen(this.canvas, w, h, dpr);
      this.scale = MAW.clamp(Math.min(this.width / 880, this.height / 560), .82, 1.6);
      if (w && h) {
        const edge = Math.hypot(w, h) * .52;
        this.c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
        this.damageVignette = this.c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .29, w / 2, h / 2, edge);
        this.damageVignette.addColorStop(0, '#ef374900');
        this.damageVignette.addColorStop(.72, '#ef374955');
        this.damageVignette.addColorStop(1, '#ef3749');
        this.massVignette = this.c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .22, w / 2, h / 2, edge);
        this.massVignette.addColorStop(0, '#6d42bd00');
        this.massVignette.addColorStop(1, '#6d42bd40');
      }
      if (changedSize && this.backplate) this.prepareSky();
    }
    releaseSky() {
      if (!this.backplate) return;
      this.backplate.width = 0;
      this.backplate = null;
    }
    prepareSky() {
      const w = this.width + 64, h = this.height + 64;
      const tex = this.backplate ??= surface(0, 0);
      sizeScreen(tex, w, h, screenScale(w, h, 1));
      const c = tex.getContext('2d');
      c.setTransform(tex.width / w, 0, 0, tex.height / h, 0, 0);
      const factor = Math.max(w / this.galaxy.width, h / this.galaxy.height);
      const dw = this.galaxy.width * factor, dh = this.galaxy.height * factor;
      c.drawImage(this.galaxy, (w - dw) * (w < h ? .93 : .56), (h - dh) * .35, dw, dh);
    }
    background(cx, cy) {
      const c = this.c;
      if (this.galaxy && !this.backplate) this.prepareSky();
      if (this.backplate) c.drawImage(this.backplate, -8 - 48 * cx / MAW.WIDTH, -8 - 48 * cy / MAW.HEIGHT, this.width + 64, this.height + 64);
      for (let i = this.backplate ? 2 : 0; i < this.layers.length; i++) {
        const layer = this.layers[i];
        const tile = layer.image, size = tile.width;
        const ox = ((cx * layer.factor % size) + size) % size, oy = ((cy * layer.factor % size) + size) % size;
        for (let y = -oy; y < this.height; y += size) for (let x = -ox; x < this.width; x += size) c.drawImage(tile, x, y);
      }
    }
    enemy(c, e, x = e.x, y = e.y, scale = 1, spin = 0, opacity = 1) {
      const detail = this.budget.detail, infall = scale !== 1;
      const trailCount = Math.min(detail.trails, e.trailCount || 0);
      if (!infall && trailCount > 1) {
        c.beginPath(); c.moveTo(e.x, e.y);
        for (let i = 0; i < trailCount; i++) {
          const j = (e.trailHead - i * 2 + 16) & 15; c.lineTo(e.trail[j], e.trail[j + 1]);
        }
        c.strokeStyle = e.color;
        if (detail.trails > 2) { c.globalAlpha = .19; c.lineWidth = 4.5; c.stroke(); }
        c.globalAlpha = .65; c.lineWidth = 1.05; c.stroke(); c.globalAlpha = 1;
      }
      const sprite = this.sprites[e.type];
      let a = e.angle + spin;
      const motion = this.budget.reduced ? 0 : e.age;
      if (sprite && e.type === 'asteroid') a += e.seed + motion * .18;
      if (sprite && e.type === 'knight') a = motion * .35 + spin;
      if (sprite && e.type === 'dwarf') a = -motion * .22 + spin;
      if (sprite && e.type === 'volatile') a = motion * .85 + spin;
      let squash = 0;
      if (!infall && !this.budget.reduced && e.flash > 0 && e.impact) {
        squash = (e.flash / .12) * Math.min(1, .4 + e.impact.amount / 75);
        const kick = squash * (e.boss ? 2.6 : 4.4);
        x += Math.cos(e.impact.angle) * kick; y += Math.sin(e.impact.angle) * kick;
      }
      // The white flash stays above friendly fire. The afterglow can batch with the fleet.
      if (this.gpuActive && !infall && !e.elite && !trailCount && (!e.flash || (squash && e.flash <= .074)) &&
          this.gpu.ship(e, x, y, a, motion, squash)) return;
      const radius = e.r * scale;
      c.save(); c.translate(x, y); c.rotate(a);
      if (squash) {
        const axis = e.impact.angle - a;
        c.rotate(axis); c.scale(1 - squash * .16, 1 + squash * .13); c.rotate(-axis);
      }
      c.scale(radius, radius);
      c.globalAlpha = opacity * (e.phased ? .18 : 1);
      if (sprite) {
        const side = e.boss ? 4.1 : 3.48;
        const img = e.flash > .074 && !e.boss && !this.budget.reduced ? sprite.white : e.flash > 0 ? sprite.flash : sprite.tex;
        c.drawImage(img, -side / 2, -side / 2, side, side);
        if (e.type === 'dwarf') {
          c.rotate(motion * .68);
          c.strokeStyle = e.windup > 0 ? '#ff9475' : '#a1edffcc'; c.lineWidth = .04;
          for (let i = 0; i < 6; i++) {
            c.rotate(tau / 6); c.beginPath(); c.arc(0, 0, 1.46, -.33, .33); c.stroke();
            c.fillStyle = '#fff4cb'; circle(c, 1.46, 0, .055);
          }
        } else if (e.type === 'volatile' || e.type === 'mirror') {
          c.globalAlpha *= .57 + Math.sin(motion * 9 + e.seed) * .31;
          c.fillStyle = e.type === 'volatile' ? '#fff0a0' : '#aafaff';
          circle(c, 0, 0, e.type === 'volatile' ? .23 : .14);
        } else if (e.type === 'courier' || e.type === 'anchor') {
          const aft = e.type === 'courier' ? .12 : .32;
          const length = (e.type === 'courier' ? .68 : .33) * (1 + .17 * Math.sin(motion * 26));
          c.fillStyle = e.type === 'courier' ? '#9efff5' : '#ffbf68';
          for (let j = -1; j <= 1; j += 2) {
            c.beginPath(); c.moveTo(-1.07, j * aft - .055); c.lineTo(-1.07 - length, j * aft);
            c.lineTo(-1.07, j * aft + .055); c.fill();
          }
        }
      } else this.vectorEnemy(c, e, motion);
      if (e.elite) c.drawImage(this.eliteHalo, -1.84, -1.84, 3.68, 3.68);
      c.restore();
      if (!infall && e.elite && e.hp > 0 && e.hp < e.maxHp) {
        const w = Math.max(22, e.r * 2.2), top = y - e.r * 1.55 - 5;
        c.fillStyle = '#0c0e18e0'; c.fillRect(x - w / 2 - 1, top - 1, w + 2, 4.5);
        c.fillStyle = '#ffc970'; c.fillRect(x - w / 2, top, w * e.hp / e.maxHp, 2.5);
      }
    }
    vectorEnemy(c, e, motion) {
      c.drawImage(this.auras[e.type], -2, -2, 4, 4);
      const white = e.flash > .074 && !e.boss && !this.budget.reduced;
      c.fillStyle = white ? '#fff8ec' : e.flash > 0 ? '#fff3d3' : (hullFill[e.type] ?? e.color + '38');
      c.strokeStyle = white ? '#ffffff' : e.color; c.lineWidth = 1.45 / e.r; c.lineJoin = 'round';
      switch (e.type) {
        case 'asteroid': {
          c.rotate(e.seed + motion * .14); c.beginPath();
          for (let i = 0; i < 9; i++) {
            const a = i * tau / 9, r = .82 + Math.sin(e.seed + i * 7.1) * .19;
            if (!i) c.moveTo(r, 0); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          c.closePath(); c.fill(); c.stroke(); path(c, rockDetail); c.stroke(); break;
        }
        case 'drifter': case 'charger':
          path(c, e.type === 'drifter' ? drifterPath : chargerPath, true);
          c.fill(); c.stroke(); line(c, .73, 0, -.37, 0); break;
        case 'swarmer': polygon(c, 4, 1, .7); c.fill(); c.stroke(); c.fillStyle = e.color; circle(c, 0, 0, .24); break;
        case 'splitter': case 'mirror':
          c.rotate(motion * .5); polygon(c, 4, 1.18, e.type === 'mirror' ? .52 : .87); c.fill(); c.stroke();
          path(c, mirrorDetail); c.stroke(); break;
        case 'courier': case 'husk':
          polygon(c, 6, 1.08); c.fill(); c.stroke(); polygon(c, 6, .73); c.stroke(); c.fillStyle = e.color; circle(c, 0, 0, .18); break;
        case 'anchor':
          path(c, anchorHull, true); c.fill(); c.stroke();
          line(c, -.55, -.55, .33, -.55); line(c, -.55, .55, .33, .55);
          c.fillStyle = e.color; c.fillRect(-.5, -.11, .84, .22); break;
        case 'volatile':
          path(c, volatileHull, true); c.fill(); c.stroke();
          c.fillStyle = '#fff2c8'; circle(c, .16, 0, .26); break;
        case 'spitter':
          circle(c, 0, 0, .84); circle(c, 0, 0, .84, false); c.fillRect(.35, -.19, .89, .38); c.strokeRect(.35, -.19, .89, .38); break;
        case 'leech': case 'wraith':
          c.beginPath(); c.moveTo(1, 0); c.quadraticCurveTo(.35, -1.4, -1.55, .55); c.quadraticCurveTo(-.25, .02, -.22, .66); c.quadraticCurveTo(.52, 1.1, 1, 0); c.fill(); c.stroke(); break;
        case 'knight':
          polygon(c, 12, 1.18, .74); c.fill(); c.stroke(); polygon(c, 6, .74); c.stroke(); ellipse(c, 0, 0, .93, 1.32, e.age * .5); circle(c, 0, 0, .34, false); break;
        case 'dwarf':
          c.rotate(-e.angle + e.age * .15); polygon(c, 20, 1.26, .85); c.fill(); c.stroke();
          for (let i = 0; i < 3; i++) ellipse(c, 0, 0, 1.42, .62, i * Math.PI / 3);
          c.fillStyle = white ? '#ffffff' : '#e1f8ff'; circle(c, 0, 0, .62);
          break;
      }
    }
    skillAim(c, run, s) {
      const jump = run.coreId === 'wormhole', aim = run.bufferedActive;
      if ((!jump && run.coreId !== 'pulsar') || (run.activeRemaining && !aim)) return;
      const mx = aim?.mx ?? run.facingX, my = aim?.my ?? run.facingY;
      const tint = run.core.color, r = Math.max(s.core + 24, Math.min(s.pull - 9, s.core + 48));
      c.save();
      if (jump) {
        const target = run.blinkTarget(mx, my);
        if (target) {
          const x = target.x - run.x, y = target.y - run.y;
          const d = Math.hypot(x, y), start = (s.core + 12) / d;
          if (d > s.core + 24) {
            c.strokeStyle = tint + '95'; c.lineWidth = 1.5; c.setLineDash(pullDash);
            line(c, start * x, start * y, x * (1 - 11 / d), y * (1 - 11 / d)); c.setLineDash(noDash);
          }
          c.translate(x, y);
          path(c, [0, -10, 10, 0, 0, 10, -10, 0], true);
          c.lineWidth = 4; c.strokeStyle = '#07111b'; c.stroke();
          c.lineWidth = 2; c.strokeStyle = tint; c.stroke();
        } else {
          c.rotate(Math.atan2(my, mx)); c.strokeStyle = '#ffd3ab'; c.lineWidth = 2.5;
          line(c, r - 4, -4, r + 4, 4); line(c, r - 4, 4, r + 4, -4);
        }
      } else {
        const reach = run.core.active.reach;
        c.rotate(Math.atan2(my, mx));
        for (let i = 0; i < 2; i++) {
          c.strokeStyle = tint + '90'; c.lineWidth = 1.3; c.setLineDash(buffDash);
          line(c, r + 8, 0, reach, 0); c.setLineDash(noDash);
          c.strokeStyle = tint; c.lineWidth = 2; line(c, reach, -6, reach, 6);
          path(c, [r - 6, -5, r + 5, 0, r - 6, 5, r - 3, 0], true);
          c.fillStyle = tint; c.strokeStyle = '#07111b'; c.lineWidth = 2.5;
          c.stroke(); c.fill(); c.rotate(Math.PI);
        }
      }
      c.restore();
    }

    player(c, run, s) {
      c.save(); c.translate(run.x, run.y);
      const tint = run.core.color, goal = run.chainGoal || MAW.CHAIN.goal, heat = Math.min(1, run.chain / goal);
      const detail = this.budget.detail, reduced = this.budget.reduced;
      const pulse = this.swallowPulse;

      // Gravity well and tidal filaments.
      const tide = run.gravityTideActive, animateTide = tide && !reduced;
      c.strokeStyle = tide ? '#86f4e0cf' : tint + '32'; c.lineWidth = tide ? 2.3 : 1;
      c.setLineDash(tide ? tideDash : pullDash);
      if (animateTide) c.lineDashOffset = -run.time * 22;
      circle(c, 0, 0, s.pull, false);
      c.setLineDash(noDash);
      if (animateTide) c.lineDashOffset = 0;
      for (let i = 0; i < (detail.trails > 2 ? 3 : 1); i++) {
        const a = (reduced ? 0 : run.time * .14) + i * tau / 3;
        c.strokeStyle = tint + '1f'; c.lineWidth = 1; c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const phi = -a * 1.8 + i * tau / 3 + k * .105, r = s.pull * (.88 - .041 * k);
          if (!k) c.moveTo(Math.cos(phi) * r, Math.sin(phi) * r); else c.lineTo(Math.cos(phi) * r, Math.sin(phi) * r);
        }
        c.stroke();
      }

      // Chain gauge on the rim of the well: six segments, three during Frenzy.
      const segArc = tau / goal, gap = .16, baseAngle = -Math.PI / 2 + (reduced ? 0 : run.time * .06);
      const litCount = run.collapse ? goal : Math.min(goal, run.chain);
      const chainRadius = Math.max(0, s.pull - 2.5);
      const expiring = run.chainExpiring;
      const chainColor = run.collapse || pulse > .38 ? '#ffe8b8' : expiring ? '#ff7e6c' : goal === 3 ? '#e4b0ff' : tint;
      const chainAlpha = expiring && !reduced ? .76 + .24 * Math.cos(run.time * 18) : 1;
      for (let i = 0; i < goal; i++) {
        const a0 = baseAngle + i * segArc + gap * .5, a1 = baseAngle + (i + 1) * segArc - gap * .5;
        const lit = i < litCount;
        c.globalAlpha = lit ? chainAlpha : .18;
        c.strokeStyle = lit ? chainColor : tint;
        c.lineWidth = lit ? 2.6 + (reduced ? 0 : pulse * 1.75) : 1;
        c.beginPath(); c.arc(0, 0, chainRadius, a0, a1); c.stroke();
      }
      c.globalAlpha = 1;

      // Aura while a timed buff is running.
      const buffColor = run.activeAura;
      if (buffColor) {
        c.save();
        if (!reduced) c.rotate(-run.time * 1.4);
        c.strokeStyle = buffColor + '99'; c.lineWidth = 1.6; c.setLineDash(buffDash);
        circle(c, 0, 0, s.core + 16 + (reduced ? 0 : Math.sin(run.time * 8) * 2), false);
        c.restore();
      }

      // Corona behind the portrait. It pulses on each swallow.
      const corona = this.coronas?.[run.coreId];
      if (corona) {
        const r = s.core * (2.6 + heat * .6 + (reduced ? 0 : pulse * .55));
        c.globalAlpha = .14 + (run.collapse ? .1 : pulse * .12);
        c.drawImage(corona, -r, -r, r * 2, r * 2);
        c.globalAlpha = 1;
      }

      if (this.portraits[run.coreId]) {
        const swell = reduced ? 1 : 1 + Math.sin(run.time * 2.4) * .018 + (run.collapse ? .045 : 0) + pulse * .048;
        const side = s.core * coreArtSize[run.coreId] * swell;
        c.save();
        if (!reduced) c.rotate(run.coreId === 'binary' ? run.time * .48 : Math.sin(run.time * .55) * .047);
        c.drawImage(this.portraits[run.coreId], -side / 2, -side / 2, side, side); c.restore();
      } else {
        const size = s.core / 27 * (1 + (reduced ? 0 : pulse * .055));
        c.drawImage(this.well, -120 * size, -79 * size, 240 * size, 158 * size);
      }

      if (pulse > 0) {
        c.globalAlpha = pulse * .55; c.strokeStyle = '#ffe5b1'; c.lineWidth = 1.8;
        circle(c, 0, 0, s.core + 1.5, false);
        c.globalAlpha = 1;
      }
      for (let i = 0; i < detail.dust; i++) {
        const a = run.angle * (1 + (i % 3) * .14) + i * 2.39996, r = s.core * (1.5 + (i % 5) * .18);
        c.fillStyle = i % 3 ? tint : '#fff5ce'; c.globalAlpha = .46 + (i % 4) * .12;
        circle(c, Math.cos(a) * r, Math.sin(a) * r * .42 - Math.cos(a) * r * .2, 1 + (i % 3) * .35);
      }
      c.globalAlpha = 1;

      for (const w of run.weapons) {
        const def = Catalog.weapons[w.id], a = (def.outer ? run.outerAngle : run.angle) + w.slot * tau / 6;
        const rec = reduced ? 0 : w.recoil || 0;
        const r = s.core + (def.outer ? 37 : 12);
        c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r);
        c.rotate(w.id === 'lance' ? a + Math.PI / 2 : a); c.translate(-rec * 4.5, 0);
        const sc = (w.evolved ? 1.3 : 1.08) + rec * .25; c.scale(sc, sc);
        c.drawImage(this.mounts[w.id], -12, -8, 24, 16);
        if (w.evolved) {
          c.strokeStyle = def.color; c.lineWidth = 1;
          c.beginPath(); c.arc(0, 0, 6.5, .87, 2.28); c.stroke();
          c.beginPath(); c.arc(0, 0, 6.5, -.87, -2.28, true); c.stroke();
        }
        if (rec > .5) { c.fillStyle = '#fff8e8'; circle(c, 0, 0, rec * 2.65); }
        c.restore();
      }

      if (run.shielded) {
        c.save(); c.rotate(Math.PI / 6);
        polygon(c, 6, s.core + 17);
        c.lineWidth = 4; c.strokeStyle = '#18132bba'; c.stroke();
        c.lineWidth = 1.6; c.strokeStyle = '#ffda7b'; c.stroke(); c.restore();
      }
      if (run.echoAt) {
        c.strokeStyle = '#dfb8ffbf'; c.lineWidth = 1.6;
        c.setLineDash(buffDash); circle(c, 0, 0, 180, false); c.setLineDash(noDash);
      }
      if (run.bladeX !== undefined) {
        c.save(); c.rotate(Math.atan2(run.bladeY, run.bladeX));
        const r = Math.hypot(run.bladeX, run.bladeY);
        for (let i = 0; i < 2; i++) {
          if (!reduced) {
            c.lineWidth = 2; c.strokeStyle = '#6ae4ff80'; ellipse(c, 0, 0, r, r, 0, -.68, -.07);
            c.lineWidth = 6; c.strokeStyle = '#6ae4ff35'; ellipse(c, 0, 0, r, r, 0, -.35, -.06);
          }
          path(c, [r - 9, -9, r + 2, -3, r + 12, -12, r + 7, 6, r - 5, 13, r - 2, 4], true);
          c.lineWidth = 3; c.strokeStyle = '#101424'; c.stroke();
          c.fillStyle = '#7ceaff'; c.fill(); c.fillStyle = '#f6ffff'; circle(c, r + 3, 2, 2.7);
          c.rotate(Math.PI);
        }
        c.restore();
      }

      // Keep the recharge track above bright portraits and clear of the intake numbers below.
      const remaining = run.activeRemaining;
      const chargeRadius = Math.max(s.core + 25, s.core * 2.4);
      if (remaining > 0) {
        const r = chargeRadius, start = -Math.PI * .75, sweep = Math.PI * .5;
        const end = start + sweep * Math.max(0, 1 - remaining / run.core.active.cd);
        c.beginPath(); c.arc(0, 0, r, start, start + sweep);
        c.strokeStyle = '#080b15e6'; c.lineWidth = 5; c.stroke();
        c.strokeStyle = tint + '55'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = run.bufferedActive ? '#ffeaa9' : tint; c.lineWidth = 2.6;
        c.beginPath(); c.arc(0, 0, r, start, end); c.stroke();
        c.fillStyle = '#fff6e2'; circle(c, Math.cos(end) * r, Math.sin(end) * r, run.bufferedActive ? 3 : 1.8);
      } else if (!reduced && run.activeReady > 0 && run.time - run.activeReady < .28) {
        const progress = (run.time - run.activeReady) / .28;
        c.globalAlpha = 1 - progress;
        c.strokeStyle = tint; c.lineWidth = 2;
        circle(c, 0, 0, chargeRadius + progress * 16, false);
        c.globalAlpha = 1;
      }

      this.skillAim(c, run, s);

      if (run.invulnerable > .25) {
        c.strokeStyle = '#ffd6c0cc'; c.lineWidth = 1.8;
        circle(c, 0, 0, s.core + 4.5, false);
      }
      if (run.inPincer) {
        const r = s.core + 2;
        c.rotate(Math.PI / 4);
        for (let i = 0; i < 4; i++) {
          c.beginPath(); c.arc(0, 0, r, -.35, .35);
          c.moveTo(r + 9, -4); c.lineTo(r + 4, 0); c.lineTo(r + 9, 4);
          c.strokeStyle = '#230813'; c.lineWidth = 5; c.stroke();
          c.strokeStyle = '#ff7568'; c.lineWidth = 2.5; c.stroke();
          c.rotate(Math.PI / 2);
        }
      }
      c.restore();
    }

    damageCue(c, run, core) {
      const damage = run.damageFx, radius = core + 6;
      c.save(); c.translate(run.x, run.y);
      c.globalAlpha = (1 - (run.time - damage.time) / .42) * (.7 + damage.strength * .3);
      c.beginPath();
      if (damage.directed) {
        c.rotate(damage.angle);
        c.arc(0, 0, radius, -.92, .92);
        c.moveTo(radius + 5, -5); c.lineTo(radius + 10, 0); c.lineTo(radius + 5, 5);
      } else c.arc(0, 0, radius, 0, tau);
      c.strokeStyle = '#310d21'; c.lineWidth = 6; c.stroke();
      c.strokeStyle = '#ff554c'; c.lineWidth = 4; c.stroke();
      c.strokeStyle = '#ffe1d2'; c.lineWidth = 1.25; c.stroke();
      c.restore();
    }

    nova(c, x, y, r, opening, warning) {
      const { gap, reach, width } = MAW.NOVA;
      c.save(); c.translate(x, y);
      for (let i = 0; i < 2; i++) {
        const safe = opening + i * Math.PI, start = safe + gap, end = safe + Math.PI - gap;
        if (warning) {
          c.fillStyle = '#6affdf12'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, reach, safe - gap, safe + gap); c.closePath(); c.fill();
          for (let sign = -1; sign <= 1; sign += 2) {
            const a = safe + sign * gap;
            c.strokeStyle = '#83ffe29b'; c.lineWidth = 1.25;
            line(c, Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * reach, Math.sin(a) * reach);
          }
        }
        // Inward chevrons mark the gap even where the backdrop washes out the cyan fill.
        c.save(); c.rotate(safe);
        const distance = warning ? reach * .53 : r, offset = Math.min(distance * .22, 31);
        c.beginPath();
        for (const sign of [-1, 1]) {
          c.moveTo(distance - 6, sign * (offset + 6));
          c.lineTo(distance, sign * offset);
          c.lineTo(distance + 6, sign * (offset + 6));
        }
        c.lineWidth = 5; c.strokeStyle = '#031a20'; c.stroke();
        c.lineWidth = 2.5; c.strokeStyle = '#91ffe3'; c.stroke();
        c.restore();
        c.beginPath(); c.arc(0, 0, r, start, end);
        c.lineWidth = warning ? 4 : width * 2; c.strokeStyle = warning ? '#ff75784a' : '#ff5a744e'; c.stroke();
        c.lineWidth = warning ? 1.6 : 3.1; c.strokeStyle = warning ? '#ffaca1a8' : '#ffada3'; c.stroke();
        if (!warning) {
          c.lineWidth = 1; c.strokeStyle = '#fff3e6'; c.stroke();
          c.strokeStyle = '#83ffe2'; c.lineWidth = 2;
          for (let sign = -1; sign <= 1; sign += 2) {
            const a = safe + sign * gap;
            const co = Math.cos(a), si = Math.sin(a);
            line(c, co * (r - 7), si * (r - 7), co * (r + 7), si * (r + 7));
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
      if (e.type === 'spitter') {
        const x = e.r + 7, progress = 1 - e.shotTimer / MAW.SPITTER.warning;
        c.rotate(e.angle);
        if (e.fanAim != null) {
          c.strokeStyle = '#ff91b9'; c.lineWidth = 1.6; c.setLineDash(threatDash);
          c.beginPath();
          for (const a of MAW.SPITTER.fan) {
            const dx = Math.cos(a), dy = Math.sin(a);
            c.moveTo(26 * dx, 26 * dy); c.lineTo(122 * dx, 122 * dy);
          }
          c.stroke(); c.setLineDash(noDash);
        }
        c.strokeStyle = '#2c0a21'; c.lineWidth = 4;
        circle(c, x, 0, this.budget.reduced ? 7 : 11 - progress * 6, false);
        c.strokeStyle = '#ff748b'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#fff2d2'; circle(c, x, 0, 2 + progress * 2);
      } else if (e.windup > 0 && e.type === 'dwarf') {
        c.fillStyle = '#ff514514'; circle(c, 0, 0, MAW.SLAM_RADIUS);
        c.strokeStyle = '#ff9289c0'; c.lineWidth = 1.8; c.setLineDash(threatDash); circle(c, 0, 0, MAW.SLAM_RADIUS, false); c.setLineDash(noDash);
        c.strokeStyle = '#ffbfa8a0'; c.lineWidth = 1.2; circle(c, 0, 0, Math.max(e.r, MAW.SLAM_RADIUS * e.windup), false);
      } else if (e.windup > 0 || e.dash > 0) {
        const spec = MAW.DASH[e.type], len = spec.speed * (e.dash > 0 ? e.dash : spec.duration), half = s.core + e.r * .55;
        c.save(); c.rotate(e.locked);
        c.drawImage(this.warningBeam, 0, -half, len, half * 2);
        c.strokeStyle = '#ff9c83cc'; c.lineWidth = 1.15;
        c.beginPath(); c.moveTo(0, -half); c.lineTo(len, -half); c.moveTo(0, half); c.lineTo(len, half);
        for (let x = 28; x < len; x += 42) { c.moveTo(x - 5, -4); c.lineTo(x, 0); c.lineTo(x - 5, 4); }
        c.stroke();
        c.restore();
      }
      if (e.ringAim != null) {
        const progress = 1 - MAW.clamp(e.shotTimer / MAW.NOVA.warning, 0, 1);
        if (e.type === 'dwarf') this.nova(c, 0, 0, e.r + progress * 42, e.ringAim, true);
        else {
          c.strokeStyle = '#ffab838f'; c.lineWidth = 1.55;
          for (let i = 0; i < 12; i++) {
            const a = e.ringAim + i * tau / 12, co = Math.cos(a), si = Math.sin(a), end = e.r + 28 + progress * 41;
            line(c, co * (e.r + 4), si * (e.r + 4), co * end, si * end);
          }
        }
      }
      c.restore();
    }
    collapse(c, state, color) {
      const { x, y, radius, age } = state, charge = MAW.CHAIN.charge;
      const arcs = this.budget.detail.collapseArcs;
      c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
      if (!state.fired) {
        const p = Math.min(1, age / charge);
        for (let i = 0; i < arcs; i++) {
          const a = i * 2.39996 + p * 2.8, r = radius * (.4 + (i % 5) * .14) * (1 - .78 * p);
          c.strokeStyle = i % 3 ? color + 'aa' : '#fff0d2c0'; c.lineWidth = i % 3 ? 1.3 : 2.3;
          c.beginPath(); c.arc(0, 0, r, a, a + .18 + p * .4); c.stroke();
        }
        c.strokeStyle = color; c.lineWidth = 2.4; circle(c, 0, 0, radius * (1 - .86 * p), false);
        if (p < .36) {
          c.strokeStyle = '#fff3d5'; c.globalAlpha = (.36 - p) * 1.7;
          circle(c, 0, 0, 21 + p * 80, false);
        }
      } else {
        const p = Math.min(1, (age - charge) / .5), radiusNow = radius * (.12 + .88 * (1 - (1 - p) ** 2));
        c.globalAlpha = 1 - p;
        c.strokeStyle = color + '8c'; c.lineWidth = 8 * (1 - p) + 2; circle(c, 0, 0, radiusNow, false);
        c.strokeStyle = '#fff8e4'; c.lineWidth = 2.4; circle(c, 0, 0, radiusNow + 2, false);
        c.strokeStyle = color; c.lineWidth = 1.2; circle(c, 0, 0, radiusNow * .84, false);
        c.beginPath();
        for (let i = 0; i < arcs; i++) {
          const a = i * 2.39996, r = radiusNow * (.56 + (i % 4) * .12), end = r + 14 * (1 - p);
          const co = Math.cos(a), si = Math.sin(a);
          c.moveTo(co * r, si * r); c.lineTo(co * end, si * end);
        }
        c.stroke();
      }
      c.restore();
    }
    fleetLane(c, f, time) {
      const age = time - f.at, beam = MAW.FLEET;
      c.save(); c.translate(f.x, f.y); c.rotate(f.a + Math.PI);
      if (age < 0) {
        const charge = MAW.clamp(1 + age / beam.warning, 0, 1);
        const pulse = this.budget.reduced ? 1 : .65 + .35 * Math.sin(time * 24);
        c.globalAlpha = .47 + charge * .53;
        c.drawImage(this.fleetCharge, 0, -beam.width, beam.reach, beam.width * 2);

        const coreHalf = Math.max(1.2, beam.width * (1 - charge * .88));
        c.fillStyle = '#ffc49e'; c.globalAlpha = .1 + charge * .32 * pulse;
        c.fillRect(0, -coreHalf, beam.reach, coreHalf * 2);

        c.strokeStyle = '#ff9276'; c.globalAlpha = .45 + charge * .5;
        c.lineWidth = 1.25; line(c, 0, -beam.width, beam.reach, -beam.width); line(c, 0, beam.width, beam.reach, beam.width);

        c.strokeStyle = '#ffd6b2'; c.globalAlpha = .42 + charge * .5;
        c.lineWidth = 1.6;
        c.beginPath();
        for (let x = this.budget.reduced ? 0 : (charge * 120) % 64; x < beam.reach; x += 64) {
          c.moveTo(x - 6, -5); c.lineTo(x + 1, 0); c.lineTo(x - 6, 5);
        }
        c.stroke();
        const r = 22 + charge * 18;
        c.globalAlpha = 1; c.drawImage(this.fleetGlow, -r, -r, r * 2, r * 2);
      } else {
        const x = Math.min(beam.reach, age * beam.speed), tail = Math.max(0, x - 78);
        c.drawImage(this.fleetShot, tail, -beam.width, x - tail, beam.width * 2);
        c.fillStyle = '#fff8e3'; c.fillRect(Math.max(tail, x - 34), -beam.width * .32, Math.min(34, x - tail), beam.width * .64);
        c.strokeStyle = '#ffebb9'; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(x - 6, -beam.width); c.lineTo(x + 3, 0); c.lineTo(x - 6, beam.width); c.stroke();
      }
      c.restore();
    }
    relayMarkers(c, relay, time) {
      const { points, index, until } = relay, r = MAW.RELAY.radius;
      c.save();
      c.strokeStyle = '#ffd27592'; c.lineWidth = 1.6;
      c.setLineDash(beaconDash); c.lineDashOffset = this.budget.reduced ? 0 : -time * 18;
      c.beginPath(); c.moveTo(points[index].x, points[index].y);
      for (let i = index + 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
      c.stroke(); c.setLineDash(noDash);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 17px sans-serif';
      for (let i = points.length - 1; i >= index; i--) {
        const live = i === index;
        c.save(); c.translate(points[i].x, points[i].y);
        if (live) {
          c.fillStyle = '#f9ae4029'; circle(c, 0, 0, r);
          c.strokeStyle = '#120e17dd'; c.lineWidth = 5; circle(c, 0, 0, r, false);
          c.lineWidth = 2.5; c.strokeStyle = '#ffda7b';
          const left = MAW.clamp((until - time) / MAW.RELAY.duration, 0, 1);
          ellipse(c, 0, 0, r, r, -Math.PI / 2, 0, left * tau);
          for (let j = 0; j < 4; j++) {
            path(c, [r + 8, -6, r + 2, 0, r + 8, 6]); c.stroke(); c.rotate(Math.PI / 2);
          }
        } else c.globalAlpha = .64;
        c.fillStyle = '#23180f'; c.strokeStyle = live ? '#fff4c5' : '#ffdc95'; c.lineWidth = 1.5;
        polygon(c, 6, live ? 17 : 13); c.fill(); c.stroke();
        c.fillStyle = '#ffe597'; c.fillText(String(i + 1), 0, 1);
        c.restore();
      }
      c.restore();
    }
    bountyMarker(c, b, time) {
      const target = b.target, { x, y } = target || b;
      c.save(); c.translate(x, y); c.strokeStyle = '#8affdf'; c.lineWidth = 1.7;
      if (target) {
        const r = target.r + 10 + Math.sin(time * 4) * 2;
        for (let i = 0; i < 4; i++) {
          c.beginPath(); c.moveTo(r - 8, -r); c.lineTo(r, -r); c.lineTo(r, -r + 8); c.stroke(); c.rotate(Math.PI / 2);
        }
        c.fillStyle = '#082324cc'; c.fillRect(-22, r + 4, 44, 4);
        c.fillStyle = '#8affdf'; c.fillRect(-22, r + 4, 44 * target.hp / target.maxHp, 4);
      } else {
        const r = MAW.BEACON_RADIUS;
        c.fillStyle = '#0c514b66'; circle(c, 0, 0, r);
        c.setLineDash(beaconDash); c.lineDashOffset = -time * 16; circle(c, 0, 0, r, false); c.setLineDash(noDash);
        c.rotate(Math.PI / 4 + time * .4); c.fillStyle = '#92fbe1'; c.fillRect(-4.5, -4.5, 9, 9);
        c.lineWidth = 1.2; c.strokeRect(-10, -10, 20, 20);
      }
      c.restore();
    }
    anomalyMarker(c, a, time) {
      const col = anomalyColors[a.kind];
      const r = MAW.BEACON_RADIUS;
      c.save(); c.translate(a.x, a.y);
      const haloRadius = r * 1.45;
      c.drawImage(this.anomalyGlows[a.kind], -haloRadius, -haloRadius, haloRadius * 2, haloRadius * 2);
      c.fillStyle = col + '18'; circle(c, 0, 0, r);
      c.strokeStyle = col + 'cc'; c.lineWidth = 1.5;
      c.setLineDash(fieldDash); c.lineDashOffset = time * 18; circle(c, 0, 0, r, false); c.setLineDash(noDash);
      c.rotate(time * 1.1);
      c.strokeStyle = '#fff5dc'; c.lineWidth = 1.6;
      polygon(c, 8, 12, 6); c.fillStyle = col + '88'; c.fill(); c.stroke();
      c.restore();
    }
    zone(c, z, time) {
      c.save(); c.strokeStyle = z.color; c.fillStyle = z.color + '1c'; c.lineWidth = 1.2;
      if (z.kind === 'burn') {
        c.globalAlpha = Math.min(.65, z.life);
        c.strokeStyle = z.color + '55'; c.lineWidth = 5.5;
        line(c, z.x, z.y, z.x + z.dx * z.length, z.y + z.dy * z.length);
        c.strokeStyle = '#f5eaff'; c.lineWidth = 1.4; c.stroke();
      } else if (z.kind === 'retaliation') {
        c.translate(z.x, z.y);
        const arm = 50 + (1 - z.life) * 40, tail = arm - 7;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = z.angle + i * tau / 8, dx = Math.cos(a), dy = Math.sin(a);
          c.moveTo(dx * 13, dy * 13); c.lineTo(dx * arm, dy * arm);
          c.moveTo(dx * tail + dy * 4, dy * tail - dx * 4);
          c.lineTo(dx * arm, dy * arm);
          c.lineTo(dx * tail - dy * 4, dy * tail + dx * 4);
        }
        c.strokeStyle = '#190609de'; c.lineWidth = 5; c.stroke();
        c.strokeStyle = z.color; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#330e16de'; circle(c, 0, 0, 12);
        c.strokeStyle = '#ffdfbc'; circle(c, 0, 0, 8 + 25 * z.life, false);
        c.fillStyle = z.color; circle(c, 0, 0, 6 - 4 * z.life);
      } else if (z.kind === 'mine') {
        c.translate(z.x, z.y);
        if (z.pull && z.arm <= 0) {
          c.save(); c.rotate(-time * 1.3);
          c.strokeStyle = z.color + '44'; c.lineWidth = 1; c.setLineDash(mineDash);
          circle(c, 0, 0, z.radius * .65, false);
          c.restore();
        }
        polygon(c, 6, 6.5); c.fill(); c.stroke();
        circle(c, 0, 0, z.arm > 0 ? 2 : 3.5, false);
      } else {
        const maxLife = z.kind === 'comet' ? .8 : 1.2;
        const frac = MAW.clamp(z.life / maxLife, 0, 1);
        if (z.kind === 'comet' || z.kind === 'meteor') {
          const x = z.x + frac * 105, y = z.y - frac * 164;
          c.strokeStyle = z.color + '82'; c.lineWidth = 4.6;
          line(c, x + 18, y - 27, x, y);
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
        line(c, z.x - 5, z.y, z.x + 5, z.y);
        line(c, z.x, z.y - 5, z.x, z.y + 5);
      }
      c.restore();
    }
    infall(c, f, run, core) {
      const p = f.age / f.life, center = f.anchor || run;
      const motion = this.budget.reduced ? 0 : 1;
      const a = f.angle + p * 1.9 * motion, r = f.distance * (1 - p) ** 1.45;
      const x = center.x + Math.cos(a) * r, y = center.y + Math.sin(a) * r;
      const opacity = (1 - p) * Math.min(1, .42 + r / core);
      if (motion && r > 3) {
        c.save(); c.strokeStyle = f.color; c.lineWidth = 2 * (1 - p) + .6;
        c.globalAlpha = opacity * .68;
        c.beginPath(); c.arc(center.x, center.y, r + 1, a - .24 - .85 * p, a); c.stroke();
        c.restore();
      }
      this.enemy(c, f.victim, x, y, .96 * (1 - p) ** 1.6, p * 1.7 * motion, opacity);
    }

    intake(c, run, core) {
      const age = run.time - run.intakeUntil + MAW.INTAKE_MERGE;
      if (!run.intakeGain || age >= .65) return;
      const gain = Math.round(run.intakeGain * 10) / 10;
      if (gain !== this.intakeNumber) {
        this.intakeNumber = gain;
        this.intakeText = I18n.t('intakeNumber', { n: gain });
      }
      const x = run.x + core * .72 + 14;
      const y = run.y + core + 31 - (this.budget.reduced ? 0 : age * 31);
      c.save(); c.globalCompositeOperation = 'source-over';
      c.globalAlpha = Math.min(1, (.65 - age) / .25);
      c.textAlign = 'center'; c.font = '700 14px "Bahnschrift", "DIN Alternate", sans-serif';
      c.lineWidth = 3; c.strokeStyle = '#080911'; c.fillStyle = '#ffe09d';
      c.strokeText(this.intakeText, x, y); c.fillText(this.intakeText, x, y);
      c.restore();
    }

    deathBurst(c, f, p) {
      const e = f.victim, major = e.boss || e.elite, size = e.r;
      const extent = size * (e.boss ? 3.8 : e.elite ? 3 : 2.2);
      const radiating = size * .45 + extent * (1 - (1 - p) ** 2);
      const rays = e.boss ? 14 : e.elite ? 9 : this.budget.detail.trails > 2 ? 5 : 3;
      c.lineWidth = major ? 2.3 : 1.45;
      c.beginPath();
      for (let k = 0; k < rays; k++) {
        const a = e.seed + k * tau / rays, r = radiating * (.8 + (k % 3) * .11), co = Math.cos(a), si = Math.sin(a);
        c.moveTo(f.x + co * r * .68, f.y + si * r * .68); c.lineTo(f.x + co * r, f.y + si * r);
      }
      c.stroke();
      if (!major && f.delayed && f.age < .28) {
        c.lineWidth = 2.6 * (1 - f.age / .28);
        circle(c, f.x, f.y, (e.r * 2.1) * f.age / .28, false);
      }
      if (major) {
        c.lineWidth = e.boss ? 4.2 : 2.6; circle(c, f.x, f.y, radiating, false);
        c.strokeStyle = e.boss ? '#e9faff' : '#fff1ba'; c.lineWidth = 1.35;
        circle(c, f.x, f.y, radiating * (e.boss ? .78 : .86), false);
      }
    }

    volatileWarning(c, fuse, time) {
      const radius = MAW.VOLATILE.radius;
      c.save(); c.strokeStyle = '#ff776f'; c.lineWidth = 1.8;
      c.setLineDash(threatDash); circle(c, fuse.x, fuse.y, radius, false); c.setLineDash(noDash);
      if (!this.budget.reduced) {
        const remaining = MAW.clamp((fuse.until - time) / MAW.VOLATILE.fuse, 0, 1);
        c.strokeStyle = '#ffd394'; c.lineWidth = 2.4; c.globalAlpha = .58 + .42 * (1 - remaining);
        circle(c, fuse.x, fuse.y, 8 + (radius - 8) * remaining, false);
      }
      c.fillStyle = '#fff0be'; circle(c, fuse.x, fuse.y, 3.5);
      c.restore();
    }

    effect(c, f) {
      if (f.age < 0) return;
      const p = f.age / f.life;
      c.save(); c.globalAlpha = Math.max(0, 1 - p); c.strokeStyle = f.color; c.fillStyle = f.color;
      if (f.kind === 'label') {
        c.globalCompositeOperation = 'source-over';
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
      } else if (f.kind === 'volley' || f.kind === 'evade') {
        c.globalCompositeOperation = 'source-over';
        const scale = p < .18 ? .75 + p * 2.2 : 1.15 - p * .14;
        c.translate(f.x, f.y + (f.kind === 'evade' ? 32 : -32) * p); c.scale(scale, scale);
        c.font = '700 20px "Bahnschrift", "PingFang SC", "Microsoft YaHei UI", sans-serif';
        c.textAlign = 'center'; c.lineWidth = 4.5;
        c.strokeStyle = '#140c1ce8'; c.strokeText(f.text, 0, 0);
        c.fillStyle = f.kind === 'evade' ? f.color : '#ffe59c'; c.fillText(f.text, 0, 0);
      } else if (f.kind === 'starburst') {
        c.lineWidth = 2.2; circle(c, f.x, f.y, f.radius, false);
        if (!this.budget.reduced) {
          const r = f.radius * (1 - .9 * (1 - p) ** 3);
          c.strokeStyle = '#ffbd493d'; c.lineWidth = 10 + 12 * (1 - p); circle(c, f.x, f.y, r, false);
          c.strokeStyle = '#fff2c5'; c.lineWidth = 1.4 + 3 * (1 - p); circle(c, f.x, f.y, r, false);
          c.beginPath();
          for (let i = 0; i < 20; i++) {
            const a = i * tau / 20, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
            const tail = 1 - (i % 2 ? .28 : .64) * (1 - p);
            c.moveTo(f.x + dx * tail, f.y + dy * tail); c.lineTo(f.x + dx, f.y + dy);
          }
          c.strokeStyle = '#ffdc89ac'; c.lineWidth = 1.6; c.stroke();
        }
      } else if (f.kind === 'volatileBlast') {
        c.lineWidth = 3.1;
        circle(c, f.x, f.y, f.radius, false);
        if (!this.budget.reduced) {
          c.strokeStyle = '#fff1ba'; c.lineWidth = 1.6;
          circle(c, f.x, f.y, f.radius * (.3 + .7 * p), false);
        }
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
      } else if (f.kind === 'burst') {
        this.deathBurst(c, f, p);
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

    drawJuice(c, cx, cy, halfW, halfH) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      // Four-point flares for impacts and muzzle flashes.
      for (let i = 0; i < this.flares.count; i++) {
        const f = this.flares.items[i];
        if (Math.abs(f.x - cx) > halfW + f.radius || Math.abs(f.y - cy) > halfH + f.radius) continue;
        const p = f.age / f.life;
        const rad = f.radius * (1 - p * .65);
        if (this.gpuActive) this.gpu.flare(f, rad, 1 - p);
        c.save(); c.translate(f.x, f.y); c.rotate(f.angle); c.scale(rad, rad);
        c.globalAlpha = 1 - p;
        c.fillStyle = f.color;
        path(c, flarePath, true);
        c.fill();
        c.fillStyle = '#ffffff';
        circle(c, 0, 0, .24);
        c.restore();
      }
      // Hit sparks and hull debris.
      const simple = this.budget.detail.trails <= 2;
      for (let i = 0; i < this.particles.count; i++) {
        const pt = this.particles.items[i];
        if (Math.abs(pt.x - cx) > halfW + 12 || Math.abs(pt.y - cy) > halfH + 12) continue;
        const p = pt.age / pt.life;
        if (this.gpuActive) { this.gpu.particle(pt, p); continue; }
        c.globalAlpha = Math.max(0, 1 - p * p);
        c.fillStyle = pt.color;
        if (pt.kind === 'spark') {
          c.strokeStyle = pt.color;
          c.lineWidth = pt.size * (1 - p * .5);
          line(c, pt.x, pt.y, pt.x - pt.vx * .035, pt.y - pt.vy * .035);
        } else {
          const sz = pt.size * (1 - p * .4);
          if (simple) c.fillRect(pt.x - sz * .5, pt.y - sz * .5, sz, sz);
          else {
            const dx = Math.cos(pt.rot) * sz, dy = Math.sin(pt.rot) * sz;
            c.beginPath(); c.moveTo(pt.x + dx, pt.y + dy); c.lineTo(pt.x - dy * .55, pt.y + dx * .55);
            c.lineTo(pt.x - dx, pt.y - dy); c.lineTo(pt.x + dy * .55, pt.y - dx * .55);
            c.closePath(); c.fill();
          }
        }
      }
      c.restore();
    }

    edgeMarker(c, dx, dy, edgeX, edgeY, arrow, fill, outline) {
      const ratio = Math.max(Math.abs(dx) / edgeX, Math.abs(dy) / edgeY);
      if (ratio <= 1) return;
      c.save(); c.translate(this.width / 2 + dx / ratio, this.height / 2 + dy / ratio);
      c.rotate(Math.atan2(dy, dx));
      c.fillStyle = fill; c.strokeStyle = outline; c.lineWidth = 1.6;
      path(c, arrow, true); c.fill(); c.stroke(); c.restore();
    }

    draw(run, stick, shake) {
      // Resize only before a fresh draw, never just after presenting a frame.
      if (this.resizePending) this.resize();
      const c = this.c, w = this.width, h = this.height;
      if (!w || !h) return;
      const reduced = this.budget.reduced;
      shake = shake && !reduced;
      const scale = this.scale * (shake ? 1 + this.zoomBoost : 1);
      const t = run.time, halfW = w / (2 * scale), halfH = h / (2 * scale);
      const cx = run.x + this.leadX, cy = run.y + this.leadY;
      c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
      const sx = shake ? MAW.clamp(Math.sin(t * 124) * run.shake * 13 + this.kickX, -14, 14) : 0;
      const sy = shake ? MAW.clamp(Math.cos(t * 107) * run.shake * 11 + this.kickY, -14, 14) : 0;
      const b = run.bounds(this.bounds), s = run.stats(this.stats);
      this.gpuActive = Boolean(this.useWebGL && this.gpu?.prepare(this));
      if (this.gpu) {
        if (this.gpuActive) sizeScreen(this.cosmos, w, h, this.dpr);
        else sizeScreen(this.cosmos, 1, 1, 1);
      }
      if (this.cosmos && this.cosmos.hidden !== !this.gpuActive) this.cosmos.hidden = !this.gpuActive;
      if (this.gpuActive) {
        this.gpu.begin(this, run, s, cx, cy, scale, sx, sy);
        this.releaseSky();
        c.clearRect(0, 0, w, h);
      } else this.background(cx, cy);
      c.save(); c.translate(w / 2, h / 2);
      if (sx || sy) c.translate(sx, sy);
      c.scale(scale, scale); c.translate(-cx, -cy);
      const shrinking = run.waveTime >= 540;
      if (shrinking) {
        c.strokeStyle = '#9c84e422'; c.lineWidth = .65;
        c.beginPath();
        for (let x = b.left; x < b.right; x += 70) {
          if (Math.abs(x - cx) < halfW + 20) { c.moveTo(x, b.top); c.lineTo(x, b.bottom); }
        }
        for (let y = b.top; y < b.bottom; y += 70) {
          if (Math.abs(y - cy) < halfH + 20) { c.moveTo(b.left, y); c.lineTo(b.right, y); }
        }
        c.stroke();
      }
      c.fillStyle = '#060714b8'; const pad = 2200;
      c.fillRect(b.left - pad, b.top - pad, pad, MAW.HEIGHT + 2 * pad); c.fillRect(b.right, b.top - pad, pad, MAW.HEIGHT + 2 * pad);
      c.fillRect(b.left, b.top - pad, b.right - b.left, pad); c.fillRect(b.left, b.bottom, b.right - b.left, pad);
      c.strokeStyle = shrinking ? '#e396ff' : '#9e7ee56e'; c.lineWidth = shrinking ? 2.4 : 1.8;
      c.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
      for (const z of run.zones) {
        if (z.kind === 'retaliation') continue;
        const margin = z.kind === 'burn' ? z.length + 24 : z.kind === 'mine' ? z.radius + 20 : 212;
        if (Math.abs(z.x - cx) < halfW + margin && Math.abs(z.y - cy) < halfH + margin) this.zone(c, z, reduced ? 0 : t);
      }
      for (const f of run.fronts) this.fleetLane(c, f, t);
      for (const e of run.enemies) {
        if (e.dead || !(e.windup > 0 || e.dash > 0 || e.ringAim != null)) continue;
        if (Math.abs(e.x - cx) < halfW + 410 && Math.abs(e.y - cy) < halfH + 410) this.warning(c, e, s);
      }
      c.globalCompositeOperation = 'lighter';
      for (const m of run.motes) {
        if (Math.abs(m.x - cx) > halfW + 24 || Math.abs(m.y - cy) > halfH + 24) continue;
        const r = m.value >= 30 ? 10 : m.value >= 10 ? 7 : 5;
        if (this.gpuActive) this.gpu.mote(m, r);
        else c.drawImage(this.mote, m.x - r, m.y - r, 2 * r, 2 * r);
      }
      c.globalCompositeOperation = 'source-over';
      for (const e of run.enemies) {
        const margin = Math.max(70, e.r * 2.1 + 20);
        if (!e.dead && Math.abs(e.x - cx) < halfW + margin && Math.abs(e.y - cy) < halfH + margin) this.enemy(c, e);
      }
      // Keep a destroyed ship visible until its lightning contact arrives.
      for (const f of run.effects) {
        if (f.kind === 'burst' && f.age < 0 && !f.victim.boss && !f.victim.elite &&
            Math.abs(f.x - cx) < halfW + 70 && Math.abs(f.y - cy) < halfH + 70) this.enemy(c, f.victim);
      }
      this.player(c, run, s);
      for (const f of run.effects) if (f.kind === 'infall') this.infall(c, f, run, s.core);
      c.globalCompositeOperation = 'lighter';
      for (const p of run.shots) {
        if (p.life <= 0 || Math.abs(p.x - cx) > halfW + 42 || Math.abs(p.y - cy) > halfH + 42) continue;
        if (this.gpuActive) { this.gpu.shot(p); continue; }
        c.save(); c.translate(p.x, p.y); c.rotate(p.angle);
        c.drawImage(this.bolts[p.kind] || this.bolts.spark, -22, -5.2, 26, 10.4); c.restore();
      }
      this.drawJuice(c, cx, cy, halfW, halfH);
      if (this.gpuActive) this.gpu.flush();
      const blastMargin = MAW.VOLATILE.radius + 8;
      let labels = this.budget.detail.labels;
      for (const f of run.effects) {
        if (f.kind === 'infall' || f.age < 0) continue;
        if (this.damageNumbers === false && f.kind === 'label') continue;
        if (f.budget === 'hitLabel') {
          if (!labels || Math.abs(f.x - cx) > halfW + 32 || Math.abs(f.y - cy) > halfH + 32) continue;
          labels--;
        }
        if (f.kind === 'burst') {
          const r = f.victim.r * 5 + 28;
          if (Math.abs(f.x - cx) > halfW + r || Math.abs(f.y - cy) > halfH + r) continue;
        }
        if (f.kind === 'volatileBlast' && (Math.abs(f.x - cx) > halfW + blastMargin || Math.abs(f.y - cy) > halfH + blastMargin)) continue;
        this.effect(c, f);
      }
      if (run.collapse) this.collapse(c, run.collapse, run.core.color);
      for (const wave of run.bossWaves) this.nova(c, wave.x, wave.y, wave.radius, wave.opening, false);
      this.intake(c, run, s.core);
      // Threats keep their dark edges even over a bright collapse or a beam.
      c.globalCompositeOperation = 'source-over';
      for (const e of run.enemies) {
        if (e.dead) continue;
        if (e.type === 'spitter' && e.shotTimer < MAW.SPITTER.warning) this.warning(c, e, s);
        if (e.phased && e.phaseLeft <= .55) {
          const close = (e.x - run.x) ** 2 + (e.y - run.y) ** 2 < (s.core + 110) ** 2;
          if (!close && e.phaseLeft > .35) continue;
          const radius = e.r + 6 + (reduced ? 0 : 32 * e.phaseLeft);
          c.strokeStyle = '#241831'; c.lineWidth = 4.5; circle(c, e.x, e.y, radius, false);
          c.strokeStyle = '#ebbcff'; c.lineWidth = 1.8; c.stroke();
          if (close) {
            c.fillStyle = '#271134'; circle(c, e.x, e.y, 8);
            c.fillStyle = '#ffdbff'; c.fillRect(e.x - 1.5, e.y - 5.5, 3, 6.5);
            circle(c, e.x, e.y + 4, 1.6);
          }
        }
        if (!e.attached) continue;
        const a = Math.atan2(e.y - run.y, e.x - run.x);
        c.beginPath(); c.arc(run.x, run.y, s.core + 10, a - .23, a + .23);
        c.strokeStyle = '#240f1b'; c.lineWidth = 4; c.stroke();
        c.strokeStyle = '#ffa16e'; c.lineWidth = 2; c.stroke();
      }
      for (let i = 0; i < run.volatileFuses.length; i++) {
        const f = run.volatileFuses[i];
        if (Math.abs(f.x - cx) < halfW + blastMargin && Math.abs(f.y - cy) < halfH + blastMargin) this.volatileWarning(c, f, t);
      }
      if (run.relay) this.relayMarkers(c, run.relay, t);
      if (run.overrun) for (const z of run.zones) {
        if (z.kind === 'retaliation' && Math.abs(z.x - cx) < halfW + 95 && Math.abs(z.y - cy) < halfH + 95) this.zone(c, z, t);
      }
      if (t - run.damageFx.time < .42) this.damageCue(c, run, s.core);
      if (!reduced && run.hostile.length) {
        c.beginPath();
        for (const p of run.hostile) {
          if (p.life <= 0 || Math.abs(p.x - cx) > halfW + 40 || Math.abs(p.y - cy) > halfH + 40) continue;
          c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .105, p.y - p.vy * .105);
        }
        c.strokeStyle = '#ff596ca3'; c.lineWidth = 2.6; c.stroke();
      }
      for (const p of run.hostile) {
        if (p.life <= 0 || Math.abs(p.x - cx) > halfW + 26 || Math.abs(p.y - cy) > halfH + 26) continue;
        c.drawImage(this.hostileBolt, p.x - 10, p.y - 10);
      }
      if (run.breach) {
        this.bountyMarker(c, run.breach, t);
      }
      if (run.anomaly) {
        this.anomalyMarker(c, run.anomaly, t);
      }
      c.restore();

      // Screen flash on collapse.
      if (this.collapseFlash > 0 && !reduced) {
        c.save(); c.fillStyle = run.core.color; c.globalAlpha = this.collapseFlash * .10;
        c.fillRect(0, 0, w, h); c.restore();
      }

      // Damage and critical hull share an edge-only vignette.
      if (run.lowHull || this.hurtFlash > 0) {
        c.fillStyle = this.damageVignette;
        c.globalAlpha = (run.lowHull ? .27 : 0) + this.hurtFlash * (reduced ? .19 : .48);
        c.fillRect(0, 0, w, h); c.globalAlpha = 1;
      } else if (run.mass < 70) {
        c.fillStyle = this.massVignette; c.fillRect(0, 0, w, h);
      }

      const edgeX = Math.max(1, w / 2 - 32), edgeY = Math.max(1, h * .29);
      const bounty = run.breach?.target || run.breach, anomaly = run.anomaly;
      if (run.relay) {
        const gate = run.relay.points[run.relay.index];
        this.edgeMarker(c, (gate.x - cx) * scale + sx, (gate.y - cy) * scale + sy,
          edgeX, edgeY, bountyArrow, '#2a1c0d', '#ffda7b');
      }
      if (bounty) this.edgeMarker(c, (bounty.x - cx) * scale + sx, (bounty.y - cy) * scale + sy,
        edgeX, edgeY, bountyArrow, '#092c2c', '#8affdf');
      if (anomaly) this.edgeMarker(c, (anomaly.x - cx) * scale + sx, (anomaly.y - cy) * scale + sy,
        edgeX, edgeY, anomalyArrow, '#1b1128', anomalyColors[anomaly.kind]);
      for (const e of run.enemies) {
        if (e.dead || (!e.boss && !e.elite)) continue;
        const dx = (e.x - cx) * scale + sx, dy = (e.y - cy) * scale + sy;
        if (Math.abs(dx) <= w / 2 && Math.abs(dy) <= h / 2) continue;
        this.edgeMarker(c, dx, dy, edgeX, edgeY, e.boss ? bossArrow : enemyArrow,
          e.boss ? '#ff807a' : '#ffcf83', '#161013');
      }
      if (stick) {
        c.strokeStyle = '#ffffff58'; c.lineWidth = 1.4; circle(c, stick.x, stick.y, stick.radius, false);
        c.fillStyle = '#f4b56396'; circle(c, stick.x + stick.mx * stick.radius * .8, stick.y + stick.my * stick.radius * .8, 10);
      }
    }
  }
  return { Scene, MenuBackdrop, icon, weaponSketch, passiveSketch, guideDiagram };
})();
