// Layout shared by the mesh baker and the two renderers.
const Shipyard = (() => {
  const hulls = ['asteroid', 'drifter', 'swarmer', 'splitter', 'spitter', 'husk', 'charger',
    'wraith', 'leech', 'volatile', 'mirror', 'anchor', 'courier'];
  const parts = ['knight', 'dwarf', 'knightVane', 'dwarfVane'];
  const mounts = ['spark', 'shard', 'lance', 'arc', 'pulse', 'nova', 'comet', 'tether', 'mine',
    'sickle','corona','aegis','needle','rime','prism','sentry','seed','wake'];
  const cell = 192, columns = 7;
  const order = [...hulls, ...parts, ...mounts];
  const normalRow = Math.ceil(order.length / columns) * cell;
  // Nozzle position, half-spacing (zero for one engine), length and half-width.
  const jets = {
    drifter: [.99, 0, .63, .14], charger: [1.1, 0, .6, .14],
    courier: [.99, .15, .75, .096], anchor: [1.07, .37, .42, .13],
    swarmer: [.95, 0, .44, .11], wraith: [1.11, .4, .58, .078]
  };

  function load(scene, surface) {
    const sheet = new Image();
    sheet.onload = () => {
      const crop = (ctx, id, size, y = 0) => {
        const i = order.indexOf(id);
        ctx.drawImage(sheet, i % columns * cell, Math.floor(i / columns) * cell, cell, cell, 0, y, size, size);
      };
      // Pre-filter for small displays. Scaling the full atlas on every
      // draw is especially expensive on the Canvas fallback in a late wave.
      const shrink = (image, size) => {
        const tile = surface(size,size), ctx = tile.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image,0,0,size,size);
        return tile;
      };
      scene.vanes = {}; scene.smallVanes = {};
      for (const id of parts.slice(2)) {
        const tex = surface(cell, cell);
        crop(tex.getContext('2d'), id, cell);
        scene.vanes[id] = tex;
        scene.smallVanes[id] = shrink(tex,96);
      }
      for (const id of mounts) {
        const tile = surface(120, 80);
        crop(tile.getContext('2d'), id, 120, -20);
        scene.mounts[id] = tile;
      }
      for (const id of [...hulls, ...parts.slice(0, 2)]) {
        const i = hulls.indexOf(id), px = i < 0 ? cell : 128;
        const tex = surface(px, px), c = tex.getContext('2d');
        c.drawImage(scene.auras[id], 0, 0, px, px);
        crop(c, id, px);
        const flash = surface(px, px), fc = flash.getContext('2d');
        fc.filter = 'brightness(1.52) saturate(.86)'; fc.drawImage(tex, 0, 0);
        // Keep the material and silhouette visible even when a whole
        // formation takes a hit together. Bake the highlight just once.
        const white = surface(px, px), wc = white.getContext('2d');
        wc.filter = 'brightness(1.48) saturate(.72)';
        crop(wc, id, px);
        wc.filter = 'none'; wc.globalCompositeOperation = 'source-atop';
        const rim = wc.createRadialGradient(px*.44, px*.45, 0, px*.5, px*.5, px*.36);
        rim.addColorStop(0, '#fff4ddba'); rim.addColorStop(.52, '#ffce955c'); rim.addColorStop(1, '#fff7e5d6');
        wc.fillStyle = rim; wc.fillRect(0, 0, px, px);
        const relief = i >= 0 ? surface(cell / 2, cell / 2) : null;
        if (relief) relief.getContext('2d').drawImage(sheet, i * cell / 2, normalRow, cell / 2, cell / 2, 0, 0, cell / 2, cell / 2);
        const flight = jets[id] ? [.81, 1.02].map(power => {
          const frame = surface(px, px), ctx = frame.getContext('2d');
          ctx.drawImage(tex, 0, 0);
          ctx.translate(px / 2, px / 2); ctx.scale(px / 3.48, px / 3.48);
          thrust(ctx, id, power);
          return frame;
        }) : null;
        const size = i < 0 ? 144 : 64;
        const small = { size, tex:shrink(tex,size), flash:shrink(flash,size),
          white:i < 0 ? null : shrink(white,size), flight:flight?.map(frame => shrink(frame,size)) };
        scene.sprites[id] = { tex, flash, white, relief, flight, small };
      }
      scene.textureLoaded();
    };
    sheet.src = './assets/shipyard.png';
  }

  // The central assembly turns with the body. Each arm telescopes on its
  // own rail, exposing a hot inner ring as the actual attack timer runs down.
  function boss(c, vanes, e, t, reduced) {
    const dwarf = e.type === 'dwarf', count = dwarf ? 8 : 6;
    const plate = vanes[e.type + 'Vane'];
    const warning = e.ringAim != null ? 1 - e.shotTimer / MAW.NOVA.warning :
      e.windup > 0 ? 1 - e.windup / (dwarf ? .95 : MAW.DASH.knight.warning) : 0;
    const charge = Math.max(0, Math.min(1, warning)), health = Math.max(0, e.hp / e.maxHp);
    const hot = e.windup > 0 || e.ringAim != null;
    const radius = 1.03 + (reduced ? 0 : .24 * charge + .043 * Math.sin(t * 2.4));
    const cold = dwarf ? '#8aeaff' : '#ffac55', edge = hot ? '#ff6550' : cold;
    const length = dwarf ? 1.85 : 2.17;
    const angle = Math.PI * 2 / count;
    c.save();
    c.rotate((dwarf ? .51 : -.62) * t);
    for (let i = 0; i < count; i++) {
      c.rotate(angle);
      const exposed = (i * 5 % count + .45) / count > .54 + health * .46;
      c.strokeStyle = exposed ? '#fc703e' : edge; c.lineWidth = .038;
      c.beginPath(); c.arc(0, 0, 1.46, .13, angle - .13); c.stroke();
      c.fillStyle = '#10101c'; c.fillRect(.58, -.065, radius - .32, .13);
      c.fillStyle = exposed ? '#f96233' : edge; c.fillRect(.55, -.025, radius - .25, .05);
      const rail = exposed ? radius - .25 : radius;
      if (exposed) c.globalAlpha *= .54;
      c.drawImage(plate, rail - length / 2, -length / 2, length, length);
      if (exposed) c.globalAlpha /= .54;
      if (hot) {
        c.fillStyle = '#fff4e3';
        c.beginPath(); c.arc(rail + .43, 0, .052 + charge * .048, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
    c.strokeStyle = edge; c.lineWidth = .037;
    c.beginPath(); c.arc(0, 0, .4 + charge * .14, 0, Math.PI * 2); c.stroke();
    if (hot) {
      c.strokeStyle = '#ffeab0'; c.lineWidth = .074;
      c.beginPath(); c.arc(0, 0, .58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge); c.stroke();
    }
  }

  function thrust(c, id, power) {
    const [x, gap, len, half] = jets[id], l = len * power;
    const fill = c.createLinearGradient(-x, 0, -x - l, 0);
    fill.addColorStop(0, '#ffffff'); fill.addColorStop(.37, Catalog.enemies[id][5]);
    fill.addColorStop(1, Catalog.enemies[id][5] + '00');
    c.fillStyle = fill;
    for (let j = gap ? -1 : 1; j <= 1; j += 2) {
      c.beginPath();
      c.moveTo(-x, j * gap - half); c.lineTo(-x - l, j * gap); c.lineTo(-x, j * gap + half);
      c.fill();
    }
  }

  return { hulls, parts, mounts, order, normalRow, cell, columns, jets, load, boss };
})();
if (typeof module !== 'undefined') module.exports = Shipyard;
