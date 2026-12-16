// Original hard-surface models. Build each from plates, tapered spines, rings
// and cut glass. Faces retain their material and vertex depth until rasterized.
const HullMesh = ((catalog,book) => {
  const tau = Math.PI * 2;
  const mat = (hex, spec = .86, emit = 0, grain = .17) => {
    const color = parseInt(hex.replace('#', ''), 16);
    return { rgb: [color >> 16, color >> 8 & 255, color & 255], spec, emit, grain };
  };
  const shell = mat('242c42'), black = mat('091123', .48), nickel = mat('9faec6'), ice = mat('d9eff9');
  const brass = mat('d69851'), copper = mat('90472c'), carbon = mat('3f4c64');
  const white = mat('fff7ed', .45, 1.5);
  const hand = [-1, 1];
  const colorOf = id => catalog.enemies[id]?.[5] || catalog.weapons[id]?.color ||
    book.guardians[id]?.color || book.parts[id]?.[5] || (id.startsWith('knight') ? '#ff4237' : '#6de9ff');
  function build(id) {
    const mesh = [];
    const tint = colorOf(id);
    const coat = mat(tint), light = mat(tint, .28, 1.18);
    const paint = mat(tint);
    paint.rgb = paint.rgb.map(x => x * x / 255 * .91);
    const glow = mat(tint, .31, 1.21);
    glow.rgb = paint.rgb.map((x, i) => x * .78 + coat.rgb[i] * .22);
    let angle = 0, flip = 1, offset = [0, 0, 0];
    function point([x, y, z]) {
      const c = Math.cos(angle), s = Math.sin(angle);
      return [offset[0] + x * c - flip * y * s, offset[1] + x * s + flip * y * c, offset[2] + z];
    }
    const tri = (a, b, c, m) => mesh.push([point(a), point(b), point(c), m]);
    const quad = (a, b, c, d, m) => { tri(a, b, c, m); tri(a, c, d, m); };
    function pair(fn) {
      const old = flip;
      for (const s of hand) { flip = old * s; fn(); }
      flip = old;
    }
    function repeat(count, fn, phase = 0) {
      const old = angle;
      for (let i = 0; i < count; i++) { angle = old + phase + tau * i / count; fn(i); }
      angle = old;
    }
    // Convex armour strips with a tapered bevel. Optional z offsets give swept
    // wings and angled guards a different surface normal from the main keel.
    function plate(m, z, lip, coords, inset = .76, ridge = 0) {
      const n = coords.length / 2;
      let x = 0, y = 0;
      for (let i = 0; i < coords.length; i += 2) { x += coords[i] / n; y += coords[i + 1] / n; }
      const rim = [], face = [];
      for (let i = 0; i < coords.length; i += 2) {
        const dx = coords[i] - x, dy = coords[i + 1] - y;
        rim.push([x + dx, y + dy, z]);
        face.push([x + dx * inset, y + dy * inset, z + lip]);
      }
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        quad(rim[i], rim[k], face[k], face[i], m);
        tri(face[i], face[k], [x, y, z + lip + ridge], m);
      }
    }
    // Cross sections are x, half-width, ridge height and shoulder height.
    function spine(m, sections, y = 0, edge = .64) {
      let old;
      for (const [x, w, h, base] of sections) {
        const row = [[x,y-w,base],[x,y-w*edge,base+(h-base)*.61],[x,y,h],
          [x,y+w*edge,base+(h-base)*.61],[x,y+w,base]];
        if (old) for (let i = 0; i < 4; i++) quad(old[i], old[i+1], row[i+1], row[i], m);
        old = row;
      }
    }
    function bar(m, x1, y1, x2, y2, width, z, lip = 1.8) {
      const k = width * .5 / Math.hypot(x2 - x1, y2 - y1), dx = (y1 - y2) * k, dy = (x2 - x1) * k;
      plate(m, z, lip, [x1+dx,y1+dy,x2+dx,y2+dy,x2-dx,y2-dy,x1-dx,y1-dy], .87);
    }
    function ring(m, x, y, z, inner, outer, rise, n = 36, start = 0, arc = tau) {
      const vertex = (i, radius, h) => [x + Math.cos(start + i * arc / n) * radius,
        y + Math.sin(start + i * arc / n) * radius, z + h];
      const peak = inner + .56 * (outer - inner);
      for (let i = 0; i < n; i++) {
        quad(vertex(i,outer,0), vertex(i+1,outer,0), vertex(i+1,peak,rise), vertex(i,peak,rise), m);
        if (inner) quad(vertex(i,peak,rise),vertex(i+1,peak,rise),vertex(i+1,inner,0),vertex(i,inner,0),m);
        else tri(vertex(i,peak,rise),vertex(i+1,peak,rise),vertex(i,0,rise*1.22),m);
      }
    }
    function gem(x, y, z, r, n = 12) {
      ring(black, x,y,z,0,r*1.12,5,n);
      ring(nickel,x,y,z+4,r*.71,r,4,n);
      ring(paint,x,y,z+6,0,r*.75,6,n);
      ring(black,x,y,z+8,0,r*.65,5,n);
      ring(glow,x,y,z+11,0,r*.56,5,n);
      ring(light,x,y,z+14,0,r*.35,5,n);
      ring(white,x-r*.043,y-r*.073,z+19,0,r*.16,2,n);
    }
    function pod(x, y, z, w, length) {
      spine(shell, [[x-6,w*.76,z+4,z],[x+6,w,z+13,z],[x+length*.71,w*.84,z+15,z],[x+length,w*.26,z+3,z]], y);
      spine(nickel,[[x+10,w*.91,z+15,z+3],[x+17,w*.93,z+16,z+4],[x+length,w*.24,z+6,z+1]], y);
      bar(glow,x-4,y-w*.67,x-4,y+w*.67,8,z+7);
      bar(white,x-5,y-w*.47,x-5,y+w*.47,3,z+10);
      bar(brass,x+4,y-w*.86,x+4,y+w*.86,4,z+12);
      for (let i = 0; i < 3; i++) {
        const a = x + 12 + i * 6;
        bar(black,a,y-w*.63,a,y+w*.63,3,z+17);
      }
    }
    function viewport(x, z, h, w, l) {
      spine(black,[[x-w,w*.74,z+h,z],[x,w+4,z+h+3,z],[x+l,2,z,z]]);
      spine(glow,[[x-w*.7,w*.6,z+h+5,z+3],[x,w,z+h+8,z+1],[x+l-5,1,z+4,z]]);
      spine(white,[[x-w*.3,w*.29,z+h+9,z+h+7],[x+w*.76,w*.13,z+h+6,z+h+4]]);
    }
    function cruiser(courier) {
      const blade = courier ? mat('259f85') : mat('3660b7');
      pair(() => {
        plate(shell,1,11,[-106,108,-56,21,57,7,107,14,-21,79],.84,8);
        plate(blade,11,11,[-113,114,-48,35,18,39,-26,78],.81,6);
        plate(nickel,16,8,[-83,91,-22,35,72,12,21,51],.82,9);
        plate(ice,25,6,[-62,77,-19,50,28,35,-16,59],.43,2);
        bar(light,-102,105,-45,49,4,21);
        bar(blade,-25,24,66,14,18,19);
        bar(glow,-21,36,43,22,4,31);
        plate(shell,29,5,[-68,80,-47,50,8,34,-28,60],.82,3);
        bar(nickel,-62,76,-14,43,4,38);
        for (let j = 0; j < 3; j++) bar(black,-38+j*6,56-j*4,-35+j*6,62-j*4,3,43);
        if (!courier) pod(-75,36,18,13,55);
        else {
          plate(coat,21,7,[-65,73,-25,42,61,16,15,47],.79,3);
          bar(glow,-56,68,26,28,6,32);
        }
      });
      spine(shell,[[-99,23,20,2],[-52,37,41,1],[38,32,42,1],[137,1,7,1]]);
      spine(blade,[[-50,29,44,12],[24,32,45,16],[140,1,9,4]]);
      spine(ice,[[12,22,48,23],[48,22,43,19],[135,1,11,4]]);
      pair(() => {
        bar(blade,22,18,110,5,8,41);
        bar(light,36,19,111,5,3,43);
      });
      if (courier) {
        pair(() => pod(-97,14,25,13,57));
        gem(-23,0,47,30,8);
        pair(()=>bar(carbon,29,8,73,2,6,49));
      } else {
        pod(-97,0,21,19,58);
        viewport(-8,29,21,20,60);
        bar(shell,34,0,105,0,11,48);
        bar(glow,55,0,94,0,4,51);
      }
    }
    function rock() {
      let state = 822;
      const random = () => (state = Math.imul(1664525,state) + 1013904223 >>> 0) / 4294967296;
      const layers = [[[9,-15,104]]];
      const n = 11, colors = ['836054','a08169','73574f','967560','766060','c4a486','65515a','ac8770'];
      for (let k = 1; k <= 4; k++) {
        const row = [];
        for (let j = 0; j < n; j++) {
          const a = (j + (k % 2) * .45 + random() * .25) * tau / n;
          const r = (36 * k - k * k) * (.82 + random() * .26);
          row.push([Math.cos(a) * r, Math.sin(a) * r * .92, 104 - 6.4 * k * k + random() * 19]);
        }
        layers.push(row);
        const last = layers[k - 1];
        for (let j = 0; j < n; j++) {
          const m = () => mat(colors[Math.floor(random()*colors.length)],.48,0,.46);
          const a = row[j], b = row[(j+1)%n], c = last[(j+k%2)%last.length];
          tri(a,b,c,m());
          if (k > 1) tri(c,b,last[(j+1+k%2)%n],m());
        }
      }
      const terrain = raster(mesh,160,320), surfaceFaces = mesh.length;
      for (const path of [[[3,7],[2,7],[1,7],[1,8],[2,9],[3,9]],[[4,3],[3,3],[2,2],[2,1],[3,1],[4,1]],[[2,2],[1,3],[1,4]]]) {
        for (let i = 1; i < path.length; i++) {
          const [k,a] = path[i-1], [l,b] = path[i], [x,y] = layers[k][a], [u,v] = layers[l][b];
          const hot = mat('ffa137',.1,1.49);
          let px=x, py=y;
          for (let j=1; j<=7; j++) {
            const q = j/7, bx=x+(u-x)*q+(j===7 ? 0 : (random()-.5)*10);
            const by=y+(v-y)*q+(j===7 ? 0 : (random()-.5)*10);
            bar(black,px,py,bx,by,12,125);bar(copper,px,py,bx,by,7,128);
            bar(hot,px,py,bx,by,1+random()*4,131);
            if (j%3===0) bar(hot,px,py,bx+random()*20-10,by+random()*20-10,1.8,130);
            px=bx;py=by;
          }
        }
      }
      // Project the fracture ribbons onto the actual facets. A constant
      // height works overhead but detaches the seams when the rock turns.
      for (let i = surfaceFaces; i < mesh.length; i++) {
        for (let j = 0; j < 3; j++) {
          const v = mesh[i][j];
          v[0] *= .88; v[1] *= .88;
          const h = terrain.z[Math.floor(v[0]+160)+320*Math.floor(v[1]+160)];
          v[2] = (Number.isFinite(h) ? h : 0) + .6 + (v[2]-125)*.61;
        }
      }
    }
    function insect(leech) {
      const lacquer = mat(leech?'929529':'559f2d');
      pair(() => {
        plate(shell,2,9,[-78,50,-4,21,50,16,30,84,-22,98],.73,5);
        const blade = leech ? [8,77,52,66,125,26,93,71,3,112,-56,92] : [-102,97,-51,54,10,47,45,76,-24,75];
        plate(lacquer,13,12,blade,.76,7);
        if (leech) {
          bar(shell,3,27,27,87,21,11,6);
          bar(brass,3,35,21,78,6,18,4);
          plate(coat,22,10,[14,94,58,68,130,21,92,75,4,112],.71,4);
          bar(light,34,84,103,48,6,31);
          plate(carbon,17,9,[-91,53,-70,13,-8,30,7,78,-40,68],.73,8);
          bar(glow,-57,34,-16,62,6,35);
        } else {
          plate(coat,22,10,[-127,116,-50,64,12,51,32,70,-51,81],.79,5);
          bar(glow,-101,101,-25,68,6,32);
          plate(nickel,15,12,[-73,29,-39,9,30,17,4,50],.69,5);
          plate(lacquer,27,11,[0,36,39,15,83,49,24,53],.64,8);
        }
      });
      spine(shell,[[-117,1,3,0],[-55,34,39,0],[37,33,43,0],[leech?86:125,1,7,0]]);
      for (let i = 0; i < 3; i++) {
        const x = -94+i*24, w = 19+i*6;
        spine(lacquer,[[x,w,35,6],[x+17,w+5,43,5]]);
        spine(glow,[[x,w*.89,42,15],[x+7,w,46,12]]);
      }
      spine(lacquer,[[-12,33,45,3],[20,40,54,8],[leech?94:132,1,11,3]]);
      if (leech) {
        gem(27,0,51,26,8);pair(()=>bar(nickel,63,19,104,7,6,27));
      } else viewport(34,42,10,17,46);
    }
    function lattice(split) {
      for (const x of split ? [-54,58] : [0]) {
        offset=[x,0,0];
        const k = split ? .75 : 1;
        repeat(4, () => {
          plate(shell,0,9,[0,-61,131,0,0,61,-20,0].map(v=>v*k),.82,4);
          plate(paint,11,10,[26,-52,138,0,24,53,47,0].map(v=>v*k),.85,9);
          tri([129*k,0,23],[32*k,-44*k,22],[48*k,0,47],ice);
          tri([129*k,0,23],[32*k,44*k,22],[48*k,0,47],coat);
          bar(light,56*k,-3,115*k,-1,4,38);
          pair(()=>{
            bar(shell,42*k,38*k,100*k,7*k,5,43);
            bar(coat,42*k,32*k,100*k,6*k,3,46);
          });
        });
        ring(black,0,0,30,0,55*k,9,4);
        ring(coat,0,0,43,39*k,62*k,13,4);
        gem(0,0,48,36*k,4);
      }
    }
    function reactor(mine, shooter) {
      const n = mine ? 6 : shooter ? 5 : 7;
      ring(shell,0,0,0,0,93,16,24);
      ring(nickel,0,0,9,48,90,9,24);
      repeat(n, i => {
        const armor = mine ? mat('bd2547') : shooter ? mat('b83b70') : mat('cb6733');
        const rad = mine ? 142 : 114;
        if (!shooter || i) {
          if (mine) {
            spine(shell, [[27,27,25,3],[77,31,31,6],[rad,1,11,1]]);
            spine(armor,[[58,24,34,14],[91,21,39,7],[rad,1,14,1]]);
            bar(glow,72,0,132,0,7,39);
            bar(ice,84,-15,130,-6,4,27);
          } else {
            plate(black,11,10,[46,-23,79,-39,rad,-26,rad,26,79,39,46,23],.78);
            plate(armor,18,11,[52,-18,80,-34,rad,-25,rad,24,80,33,52,18],.79,9);
            plate(coat,29,6,[56,-16,75,-25,83,-21,66,20,56,16],.76);
            bar(brass,96,-26,94,25,8,34);
            bar(glow,104,-15,104,16,4,32);
            bar(carbon,78,-10,91,-9,4,38);
            bar(carbon,78,-2,91,-1,4,38);
          }
        }
      }, shooter ? 0 : Math.PI/n);
      if (shooter) {
        spine(shell,[[27,34,32,11],[79,24,43,8],[139,19,37,4]]);
        pair(()=>bar(nickel,49,24,143,15,10,29));
        bar(glow,57,0,145,0,6,45);
        for (let i = 0; i < 3; i++) bar(paint,77+i*19,-18,77+i*19,18,11,46);
        bar(light,139,-14,139,14,10,44);
      }
      ring(black,0,0,18,0,66,18,12);
      ring(mine ? brass : carbon,0,0,33,38,62,13,12);
      gem(0,0,46,mine ? 38 : 31);
    }
    function rapier(ghost) {
      const alloy = ghost ? mat('7655af') : mat('bb2638');
      pair(() => {
        plate(shell,1,9,[-38,8,24,8,10,58,-36,66],.77,5);
        plate(shell,2,10,[-106,91,-23,17,87,9,-1,63],.86,5);
        plate(alloy,9,10,[-121,98,-47,45,86,9,-13,67],.72,7);
        plate(coat,21,6,[-99,86,-19,43,93,12,-31,67],.68,4);
        if (ghost) {
          plate(coat,2,6,[-5,67,-35,38,52,57,94,94],.68,6);
          bar(light,-57,73,15,48,6,29);
          spine(alloy,[[-122,1,3,0],[-46,10,21,4],[33,10,18,2]],39);
          bar(glow,-114,40,-14,34,5,19);
        } else {
          plate(alloy,5,7,[-84,61,-13,37,-25,95,-83,117],.71,5);
          bar(glow,-55,55,-9,32,6,31);
          pod(-84,26,17,11,57);
        }
      });
      spine(shell,[[-110,2,8,1],[-38,30,32,3],[25,34,45,9],[145,1,12,1]]);
      spine(alloy,[[-54,20,33,6],[23,32,48,12],[150,1,16,2]]);
      spine(nickel,[[32,20,49,25],[62,21,47,20],[149,1,19,7]]);
      pair(()=>bar(shell,48,13,110,6,5,51));
      bar(glow,28,0,124,0,5,49);
      if (ghost) gem(-5,0,48,28,6);
      else { pod(-108,0,18,13,49);viewport(-13,42,9,17,56); }
    }
    function anchor() {
      ring(shell,0,0,1,0,104,11,8);
      pair(()=>{
        pod(-105,37,15,21,85);
        plate(carbon,2,13,[-70,57,48,51,96,83,71,99,-67,99,-93,82],.86,4);
        for (let i = 0; i < 3; i++) {
          const x = i*55-84;
          plate(i===1 ? nickel : brass,13,13,[x,61,x+39,47,x+61,82,x+42,99,x+10,96],.73,7);
          bar(light,x+15,90,x+41,87,4,29);
        }
        plate(brass,19,14,[-33,9,88,11,122,32,99,63,4,57],.81,7);
        bar(black,17,40,107,41,12,42);
        bar(light,37,40,99,41,6,45);
      });
      spine(shell,[[-119,4,9,0],[-60,29,46,3],[81,32,54,5],[116,1,16,3]]);
      for (let i=0;i<4;i++) {
        const x=-102+i*49;
        spine(i===2 ? coat : brass,[[x,24,52,31],[x+13,33,59,30],[x+43,26,54,30]]);
        pair(()=>{
          bar(carbon,x+5,17,x+18,25,5,56);
          bar(black,x+6,0,x+11,18,3,61);
        });
      }
      gem(21,0,56,21,8);
    }
    function citadel(dwarf) {
      const enamel = dwarf ? mat('6688a9') : copper;
      const frame = dwarf ? ice : brass, core = dwarf ? mat('48cfff',.15,1.1) : mat('ff2812',.1,1.18);
      ring(black,0,0,0,0,129,9,36);
      ring(carbon,0,0,8,61,132,14,36);
      ring(frame,0,0,17,115,129,9,36);
      ring(core,0,0,24,87,94,3,48);
      repeat(dwarf ? 8 : 6, () => {
        plate(enamel,20,11,[67,-14,98,-30,131,-22,142,0,131,22,98,30,67,14],.8,4);
        plate(frame,31,6,[81,-13,108,-23,129,0,108,23,81,13],.68,11);
        bar(shell,96,-16,96,16,7,46);
        gem(105,0,45,10,6);
        for(const s of hand)bar(core,79,16*s,119,27*s,4,40);
        ring(nickel,0,0,18,97,109,9,5,.21,.32);
      },dwarf?tau/16:tau/12);
      ring(black,0,0,24,0,78,21,24);
      ring(frame,0,0,37,53,76,15,24);
      ring(core,0,0,43,48,59,7,36);
      repeat(12,()=>{
        bar(black,51,0,74,0,10,53);
        bar(nickel,56,0,69,0,3,56);
      });
      ring(enamel,0,0,49,33,48,9,24);
      ring(black,0,0,55,0,41,7,32);
      ring(core,0,0,60,0,36,8,32);
      ring(dwarf?white:light,0,0,64,0,19,11,28);
      ring(white,0,0,71,0,10,8,20);
    }
    function vane(dwarf) {
      const frame = dwarf ? ice : brass;
      plate(black,1,13,[-91,0,-42,-32,26,-42,96,0,26,42,-42,32],.84,4);
      pair(()=>{
        plate(frame,13,12,[-77,0,-18,18,23,17,93,0,23,43,-29,34],.82,9);
        plate(dwarf ? nickel : copper,29,6,[-12,26,71,8,19,37,-38,29],.59,4);
        bar(white,11,37,57,17,3,37);
      });
      spine(dwarf?nickel:brass,[[-62,1,13,2],[-7,17,37,13],[39,16,32,13],[98,1,8,1]]);
      spine(glow,[[-68,1,14,5],[-2,9,39,29],[41,6,34,19],[78,1,18,8]]);
      bar(white,-14,0,48,0,4,41);
      gem(-30,0,28,13,6);
    }
    function turret() {
      // Each new mount has a recognisable silhouette at disk scale. Keep
      // the glass raised above the plate work for the rotating gallery view.
      switch (id) {
        case 'sickle':
          ring(shell,-32,0,0,68,111,24,32,-1.54,3.08);
          ring(ice,-32,0,12,93,114,18,32,-1.49,2.98);
          ring(light,-32,0,28,80,93,6,32,-1.52,3.04);
          pair(()=>{
            plate(coat,6,12,[-114,92,-32,68,-9,95,-50,115],.8,6);
            bar(brass,-44,2,28,56,13,27,5);
            bar(nickel,-46,6,-84,46,11,16,6);
          });
          gem(-42,0,27,33,8);
          return;
        case 'corona':
          ring(carbon,0,0,1,20,86,21,12);
          repeat(9,()=>{
            plate(coat,9,16,[39,-7,70,-39,115,-22,73,5],.82,8);
            plate(brass,22,6,[59,-13,114,-21,72,1],.76,4);
            bar(light,64,-12,95,-18,5,32);
          });
          ring(black,0,0,24,38,69,12,18);
          ring(glow,0,0,38,48,58,5,18);
          gem(0,0,39,40);
          return;
        case 'aegis':
          pair(()=>{
            plate(carbon,1,20,[-85,13,-11,-1,86,27,35,84,-75,63],.87,8);
            plate(nickel,15,13,[46,-1,109,3,69,72,-8,114,-40,79],.86,7);
            plate(paint,28,14,[48,2,87,9,53,65,-18,96,-22,74],.84,6);
            bar(light,86,8,54,68,8,45);
            bar(light,54,68,-5,92,8,45);
            for (let k=0;k<3;k++) bar(brass,-77+k*21,25,-61+k*21,52,9,23);
          });
          spine(shell,[[-105,5,10,1],[-26,37,43,9],[83,21,54,2],[123,1,28,1]]);
          gem(15,0,48,28,6);
          return;
        case 'needle':
          spine(copper,[[-125,3,8,1],[-52,32,35,4],[74,8,26,2],[144,1,16,2]]);
          pair(()=>{
            plate(brass,6,18,[-115,77,-61,19,53,9,7,34],.83,6);
            bar(ice,-87,57,-18,28,9,28);
            bar(light,0,14,127,1,7,33);
          });
          ring(coat,-27,0,10,37,56,15,12);
          gem(-27,0,35,33,8);
          bar(white,10,0,136,0,4,38);
          return;
        case 'rime':
          repeat(6,()=>{
            plate(coat,2,16,[13,-5,61,-17,119,0,59,17],.8,15);
            bar(light,21,0,105,0,7,33);
            pair(()=>bar(ice,51,0,76,21,10,25,6));
          });
          gem(0,0,31,29,6);
          return;
        case 'prism':
          repeat(3,()=>{
            plate(shell,5,21,[4,-24,87,-23,123,0,86,23,4,24],.77,9);
            bar(ice,83,2,-40,71,17,11,5);
            bar(light,83,2,-40,71,7,18);
            gem(87,0,30,23,5);
          });
          ring(coat,0,0,28,18,41,12,3);
          gem(0,0,40,27,3);
          return;
        case 'sentry':
          repeat(3,()=>{
            spine(shell,[[3,20,19,4],[79,10,24,0],[105,5,11,3]]);
            ring(nickel,80,0,6,17,34,13,8);
            gem(80,0,26,18);
          },Math.PI);
          ring(paint,0,0,15,0,56,12,8);
          ring(brass,0,0,32,28,48,10,10);
          pair(()=>bar(ice,13,18,113,10,17,48,6));
          bar(glow,22,0,118,0,11,54);
          gem(0,0,55,32,10);
          return;
        case 'seed':
          repeat(4,()=>{
            plate(paint,1,15,[12,-31,83,-42,105,5,60,36,13,24],.79,7);
            bar(brass,47,-29,85,-37,11,23);
            bar(glow,85,-37,101,8,6,28);
          },.43);
          ring(black,0,0,18,25,79,16);
          ring(coat,0,0,32,39,68,16);
          ring(light,0,0,48,40,48,7);
          ring(black,0,0,48,0,31,6);
          return;
        case 'wake':
          pair(()=>{
            plate(ice,5,17,[-133,21,-47,6,97,12,54,72,-23,47],.78,9);
            plate(paint,20,12,[-128,20,-39,7,63,13,46,46,-32,39],.78,5);
            bar(glow,-103,23,42,25,8,38);
            ring(brass,52,48,12,13,35,13,8);
            gem(52,48,26,22,8);
          });
          spine(carbon,[[-74,4,14,3],[35,31,36,9],[120,3,19,4]]);
          gem(18,0,42,21,4);
          return;
      }
      const radial = { pulse:6, nova:4, mine:8 }[id];
      if (radial) {
        ring(black,0,0,1,0,83,12,radial);
        repeat(radial,i=>{
          const len = id==='nova'?113:id==='mine'&&i%2?65:90;
          spine(paint,[[17,27,23,2],[50,33,32,9],[len,3,16,0]]);
          bar(black,31,0,len-7,0,18,32,4);
          bar(light,35,0,len-6,0,7,38);
          if (id==='pulse') {
            plate(shell,17,8,[44,-18,71,-35,87,-21,87,21,71,35,44,18],.82,6);
            bar(ice,71,-30,71,30,13,33,6);
            bar(paint,72,-24,72,24,6,40);
            bar(glow,74,-19,74,19,3,43);
          }
          if (id==='nova') {
            pair(()=>plate(coat,16,6,[41,8,109,2,59,22,36,20],.76,7));
            bar(white,68,0,91,0,3,41);
          }
          if (id==='mine' && !(i%2)) gem(71,0,24,14,6);
        },id==='mine'?tau/16:0);
      } else {
        const l = id==='lance' ? 144 : id==='tether' ? 68 : 107;
        const wing = ({spark:49,shard:83,arc:56,lance:32,tether:66,comet:56})[id];
        const k = id==='arc' ? .55 : 0;
        angle=k;
        pair(()=>{
          const fore=id==='tether'||id==='shard'||id==='arc';
          plate(shell,0,8,[-102,wing,-62,3,34,2,l*.62,wing*.66],.87,6);
          if (fore) {
            plate(ice,11,15,[-67,14,28,9,102,wing,6,wing*.75,-67,39],.76,7);
            bar(shell,-12,21,98,wing-5,16,28,6);
            bar(glow,-12,21,98,wing-5,8,36);
            if (id==='shard') {
              plate(coat,14,9,[-49,35,22,48,64,95,-19,65],.78,4);
              bar(ice,-5,54,48,85,6,28);
            } else {
              ring(black,58,wing*.75,30,0,16,6,8);
              ring(nickel,58,wing*.75,35,7,16,6,8);
              ring(light,58,wing*.75,38,0,8,6,8);
            }
          } else {
            plate(coat,14,12,[-113,wing,-43,8,68,3,19,wing*.77],.86,5);
            bar(shell,-98,wing*.91,-5,22,14,29,5);
            bar(light,-95,wing*.91,-5,22,8,36);
          }
          if (id==='comet')pod(-86,34,17,19,66);
        });
        if(id!=='tether'){
          spine(nickel,[[-92,4,6,0],[-43,36,33,2],[38,29,45,3],[l,2,15,1]]);
          const width = id==='lance'?9:14;
          bar(carbon,7,0,l-7,0,width+10,39,6);
          bar(light,7,0,l-7,0,width,47);
          bar(white,42,0,l-19,0,3,50);
          if (id==='lance') pair(()=>{
            spine(shell,[[24,9,31,6],[51,9,42,11],[123,5,24,6]],16);
            bar(ice,30,16,115,12,9,43);
            for (const x of [46,57,68]) bar(brass,x,10,x+3,23,5,46);
          });
          if (id==='spark' || id==='comet') {
            for (const x of [31,47,63]) {
              bar(shell,x,-19,x,19,11,42,6);
              bar(nickel,x,-16,x,16,5,51);
            }
          }
        }
        if(id==='arc')bar(ice,-117,0,-64,0,13,42);
      }
      ring(shell,-9,0,29,12,radial?48:39,17,radial||8);
      gem(-9,0,47,radial?42:33,radial||8);
    }
    // Each detachable part is a separate mesh and has its own collision body.
    function drake(tail) {
      const oxide = mat('783318'), sun = mat('ff721a',.4,1.4);
      if (tail) {
        spine(carbon,[[-116,52,25,2],[-56,77,53,9],[19,84,58,4],[97,49,17,3]]);
        pair(()=>{
          plate(copper,14,20,[-103,111,-68,47,35,35,71,83],.72,13);
          plate(brass,33,14,[-95,106,-42,63,61,53,64,70],.76,8);
          bar(sun,-79,87,51,56,8,53);
          bar(ice,35,9,78,69,15,41,9);
        });
        plate(oxide,39,16,[-119,0,-8,-69,91,0,-8,69],.73,12);
        plate(brass,57,13,[-103,0,-14,-43,62,0,-14,43],.74,10);
        gem(9,0,72,25,8);
        return;
      }
      spine(black,[[-137,16,18,0],[-72,76,39,4],[-17,89,53,0],[54,52,46,5],[103,28,14,1]]);
      pair(()=>{
        // Swept horns, layered cheek guards, heated outer jaws and teeth.
        plate(oxide,12,12,[-151,122,-74,29,11,42,-17,82],.74,23);
        plate(brass,23,9,[-154,123,-86,47,-27,45,-65,88],.66,18);
        bar(ice,-141,112,-82,56,6,43,3);
        for (let i=0;i<3;i++) {
          const x=-90+i*37;
          plate(i===2?brass:copper,23+i*4,18,[x-27,46,x+15,22,x+58,44,x-6,92],.78,13);
          bar(light,x-4,80,x+32,48,5,54+i*4);
        }
        plate(nickel,35,11,[29,35,47,71,115,52,151,12,92,35],.85,9);
        plate(brass,48,8,[24,52,51,78,112,50,154,12,93,47],.79,6);
        for (const x of [57,79,101]) plate(ice,32,8,[x,45,x+19,42,x+15,18],.73,7);
        bar(sun,22,37,90,32,12,59);
        bar(white,27,36,69,33,4,62);
      });
      spine(brass,[[-118,2,27,24],[-51,46,65,25],[0,39,79,27],[65,23,61,31],[113,5,36,18]]);
      spine(oxide,[[-82,1,75,57],[-21,27,83,56],[46,6,68,54]]);
      gem(-22,0,79,24,7);
    }
    function drydock(bay) {
      const enamel=mat('4b7293'), neon=mat('47c8ff',.4,1.43);
      if (bay) {
        plate(enamel,4,23,[-110,-54,-46,-95,74,-84,108,-42,108,42,74,84,-46,95,-110,54],.8,9);
        plate(black,23,9,[-91,-51,91,-51,114,0,91,51,-91,51],.9,3);
        pair(()=>{
          pod(-91,74,20,28,175);
          bar(ice,-72,45,96,44,11,51);
          bar(neon,-65,32,106,31,7,49);
        });
        for (const x of [-78,-50,-22,6,34,62]) bar(x<0?neon:ice,x,-17,x,17,9,40,2);
        return;
      }
      plate(shell,0,13,[-124,-71,-58,-103,104,-68,149,0,104,68,-58,103,-124,71],.86,12);
      spine(carbon,[[-135,23,30,2],[-66,64,45,5],[47,57,41,3],[144,31,22,2]]);
      pair(()=>{
        pod(-134,40,16,25,65);
        plate(enamel,9,18,[-123,47,103,43,65,93,-67,118,-118,97],.92,4);
        plate(ice,26,5,[-90,95,49,82,60,93,-53,111],.86,4);
        for (const x of [-90,-48,-6,36]) {
          plate(nickel,32,9,[x,47,x+37,39,x+23,82,x-5,88],.8,4);
          bar(shell,x+1,76,x+18,53,11,47);
          bar(neon,x+2,76,x+18,53,4,51);
        }
        bar(black,-111,31,122,31,22,48,3);
        bar(light,-113,31,126,31,6,52);
        for (let x=-96;x<100;x+=22) bar(ice,x,14,x+4,27,4,51);
        plate(enamel,24,24,[64,49,142,21,137,49,77,65],.86,4);
        gem(93,47,51,12,8);
      });
      plate(ice,52,7,[-72,-22,31,-13,117,0,31,13,-72,22],.87,9);
      plate(carbon,60,12,[-94,-31,-23,-29,14,0,-23,29,-94,31],.7,5);
      ring(nickel,-50,0,64,16,31,12,10);
      gem(-50,0,75,24,10);
      bar(neon,8,0,124,0,8,65);
      bar(white,44,0,103,0,3,68);
    }
    function binary() {
      ring(black,0,0,0,0,99,9,32);
      ring(paint,0,0,9,66,102,12,32);
      ring(light,0,0,16,66,79,9,44);
      repeat(3,()=>{
        ring(carbon,0,0,12,84,116,20,14,.1,1.95);
        ring(ice,0,0,31,94,105,6,14,.16,1.84);
        plate(nickel,26,12,[71,22,106,-12,129,14,134,91,101,51],.64,11);
        bar(glow,115,13,129,75,9,45);
        gem(99,15,41,18,8);
      });
      repeat(9,()=>bar(glow,82,0,108,0,7,37),.4);
      ring(light,0,0,24,52,68,17,48);
      ring(white,0,0,39,51,57,7,48);
      ring(mat('03020b',.05),0,0,34,0,52,12,48);
    }
    function devourer() {
      const flesh=mat('73202e'), tooth=mat('ffdbad'), lava=mat('ff431d',.25,1.38);
      ring(flesh,0,0,0,0,114,14,28);
      ring(lava,0,0,15,41,100,11,28);
      repeat(11,i=>{
        plate(i%2 ? paint:copper,6,15,[54,-11,93,-33,137,-31,109,17,73,22],.75,12);
        plate(flesh,14,22,[75,0,116,-5,146,34,116,25,84,28],.72,14);
        bar(lava,85,18,125,25,6,51);
        gem(97,-11,33,12,6);
      });
      ring(black,0,0,24,0,64,5,28);
      ring(lava,0,0,30,13,28,14,18);
      repeat(14,()=>{
        plate(copper,26,12,[33,-4,73,-19,84,10,61,14],.83,14);
        plate(tooth,39,15,[29,-6,66,-13,82,4,55,11],.67,9);
        plate(ice,49,9,[23,-6,61,-4,50,8],.65,5);
      });
    }
    function lookingGlass() {
      const glass=mat('30bea6',1.3,.04,.03);
      ring(shell,0,0,1,0,85,19,6);
      repeat(6,()=>{
        plate(glass,10,17,[36,-19,79,-47,149,0,79,47,36,19],.78,20);
        plate(ice,26,14,[56,4,77,-19,148,0,92,13],.58,8);
        bar(black,65,16,116,11,13,50);
        bar(glow,66,16,114,11,6,53);
        plate(nickel,26,8,[49,31,75,19,93,57,68,46],.64,5);
      });
      ring(nickel,0,0,36,41,64,11,6);
      ring(black,0,0,45,0,53,9,6);
      ring(glow,0,0,50,39,46,8,6);
      gem(0,0,54,36,6);
    }
    switch (id) {
      case 'serpent': case 'segment': drake(id==='segment');break;
      case 'carrier': case 'dock': drydock(id==='dock');break;
      case 'twins': case 'satellite': binary();break;
      case 'ravager': devourer();break;
      case 'echo': lookingGlass();break;
      case 'asteroid': rock();break;
      case 'drifter': case 'courier': cruiser(id==='courier');break;
      case 'swarmer': case 'leech': insect(id==='leech');break;
      case 'mirror': case 'splitter': lattice(id==='splitter');break;
      case 'husk': case 'spitter': case 'volatile': reactor(id==='volatile',id==='spitter');break;
      case 'charger': case 'wraith': rapier(id==='wraith');break;
      case 'anchor': anchor();break;
      case 'knight': case 'dwarf': citadel(id==='dwarf');break;
      case 'knightVane': case 'dwarfVane': vane(id==='dwarfVane');break;
      default:
        if (!Object.hasOwn(catalog.weapons,id)) throw Error('No model for ' + id);
        turret();
    }
    return mesh;
  }

  // Reuse depth and face buffers while the pilot turns an exhibit. The same
  // projection is used at higher resolution to bake the in-flight atlas.
  function raster(mesh, extent, size, target = {}) {
    const count = size * size;
    if (target.z?.length !== count) {
      target.z = new Float32Array(count);
      target.id = new Int32Array(count);
    }
    const z = target.z.fill(-Infinity), id = target.id.fill(-1);
    const normals = target.normals ??= [];
    const scale = target.scale = size / (extent * 2);
    for (let i = 0; i < mesh.length; i++) {
      const face = mesh[i], a = face[0], b = face[1], c = face[2];
      const normal = normals[i] ??= [0,0,0];
      const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2];
      const x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
      const dx = y1*z2 - z1*y2, dy = z1*x2 - x1*z2, dz = x1*y2 - y1*x2;
      const length = Math.hypot(dx, dy, dz) * (dz < 0 ? -1 : 1) || 1;
      normal[0] = dx/length; normal[1] = dy/length; normal[2] = dz/length;
      const ax = a[0] * scale + size / 2 - .5, ay = a[1] * scale + size / 2 - .5;
      const bx = (b[0] - a[0]) * scale, by = (b[1] - a[1]) * scale;
      const cx = (c[0] - a[0]) * scale, cy = (c[1] - a[1]) * scale;
      const det = bx * cy - by * cx;
      if (Math.abs(det) < 1e-8) continue;
      const x0 = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx))), right = Math.min(size - 1, ax + Math.max(0, bx, cx));
      const y0 = Math.max(0, Math.ceil(ay + Math.min(0, by, cy))), bottom = Math.min(size - 1, ay + Math.max(0, by, cy));
      for (let y = y0; y <= bottom; y++) for (let x = x0; x <= right; x++) {
        const u = ((x - ax) * cy - (y - ay) * cx) / det;
        const v = ((y - ay) * bx - (x - ax) * by) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
        const j = y * size + x, depth = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
        if (depth > z[j]) { z[j] = depth; id[j] = i; }
      }
    }
    return target;
  }

  return { build, raster, colorOf };
})(typeof module !== 'undefined' ? require('./catalog.js') : Catalog,
   typeof module !== 'undefined' ? require('./frontier.js') : Frontier);
if (typeof module !== 'undefined') module.exports = HullMesh;
