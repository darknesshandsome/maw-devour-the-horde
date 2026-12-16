const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { inflateSync } = require('node:zlib');
const { runInNewContext } = require('node:vm');
const Catalog = require('../catalog.js');
const MAW = require('../engine.js');
const { build } = require('../hulls.js');
const { bake, downsample } = require('../tools/bake.cjs');
const { hulls, parts, mounts, cell, columns, jets } = require('../models.js');
const all = [...hulls, ...parts, ...mounts];

test('every enemy and mount has a distinct non-degenerate 3D mesh inside its frame', () => {
  assert.deepEqual([...hulls, ...parts.slice(0,2)].sort(), Object.keys(Catalog.enemies).sort());
  assert.deepEqual([...mounts].sort(), Object.keys(Catalog.weapons).sort());
  assert.equal(new Set(all).size,all.length);
  assert.ok(hulls.length <= columns * 2, 'the half-size normal maps share one row');
  for (const id of Object.keys(jets)) assert.ok(hulls.includes(id));
  for (const id of all) {
    const mesh = build(id), extent = parts.includes(id) ? 205 : 174;
    const depths = new Set();
    for (const [a,b,c,material] of mesh) {
      for (const [x,y,z] of [a,b,c]) {
        assert.ok(Math.abs(x) < extent && Math.abs(y) < extent && Number.isFinite(z), id);
        depths.add(z);
      }
      const [u,v,w] = b.map((n,i)=>n-a[i]), [x,y,z] = c.map((n,i)=>n-a[i]);
      assert.ok(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-6,id);
      assert.ok(material.rgb.every(n=>n>=0 && n<=255),id);
    }
    assert.ok(depths.size >= 3,id);
  }
});

test('the guide frames every vertex through a full rotation, including assembled boss fins', () => {
  const { Turntable } = runInNewContext(readFileSync(require.resolve('../hangar.js'),'utf8')+'\nHangar', {
    Shipyard:require('../models.js'), HullMesh:require('../hulls.js'), Catalog
  });
  const view = new Turntable({ getContext:()=>({ createImageData:()=>({}) }) });
  for (const id of [...hulls,'knight','dwarf',...mounts]) {
    view.select(id);
    // A sphere bounds every yaw and pitch, including orientations between samples.
    let radius = 0;
    for (const face of view.mesh) {
      for (let i=0; i<3; i++) {
        const [x,y,z] = face[i];
        radius = Math.max(radius,Math.hypot(x,y,z-view.center));
      }
    }
    assert.ok(radius < view.extent && radius > .7*view.extent, id);
  }
});

// The offline baker writes one RGBA IDAT with unfiltered scanlines.
function readSheet() {
  const sheet = readFileSync(require.resolve('../assets/shipyard.png'));
  assert.equal(sheet.toString('hex',0,8),'89504e470d0a1a0a');
  const width=sheet.readUInt32BE(16), height=sheet.readUInt32BE(20), stride=4*width+1;
  assert.equal(width,columns*cell);
  assert.equal(height,(Math.ceil(all.length/columns)+.5)*cell);
  assert.equal(sheet.toString('ascii',37,41),'IDAT');
  const raw = inflateSync(sheet.subarray(41,41+sheet.readUInt32BE(33)));
  assert.equal(raw.length,height*stride);
  for (let y=0; y<height; y++) assert.equal(raw[y*stride],0);
  return (x,y,n)=>{
    const tile=Buffer.alloc(4*n*n);
    for (let j=0; j<n; j++) {
      const pos=(y+j)*stride+x*4+1;
      raw.copy(tile,j*n*4,pos,pos+4*n);
    }
    return tile;
  };
}

test('shipped color and material tiles follow the exact in-game atlas order', () => {
  const tile = readSheet(), images = new Set(), lit = new Set();
  all.forEach((id,i)=>{
    const color = tile(i%columns*cell,Math.floor(i/columns)*cell,cell);
    let opaque=0;
    for (let j=3; j<color.length; j+=4) if (color[j]>=230) opaque++;
    assert.ok(opaque>cell && opaque<cell*cell*.85,id);
    images.add(color.toString('base64'));
    if (i>=hulls.length) return;
    const relief = tile(i*cell/2,Math.ceil(all.length/columns)*cell,cell/2);
    let tilted=0;
    for (let j=0; j<relief.length; j+=4) {
      assert.equal(relief[j+3],255);
      if (relief[j+2]>30 && Math.abs(relief[j]-128)+Math.abs(relief[j+1]-128)>20) tilted++;
    }
    assert.ok(tilted>30,id);
    lit.add(relief.toString('base64'));
  });
  assert.equal(images.size,all.length);
  assert.equal(lit.size,hulls.length);
  // A checked-in image can be re-baked without a graphics driver.
  const i=hulls.indexOf('drifter'), {pixels,data}=bake(build('drifter'),174);
  const expected=tile(i*cell,0,cell), material=tile(i*cell/2,Math.ceil(all.length/columns)*cell,cell/2);
  // Permit sub-byte lighting differences across JS runtimes.
  const close=(a,b)=>a.reduce((sum,n,k)=>sum+Math.abs(n-b[k]),0)/a.length < .05;
  assert.ok(close(pixels,expected));
  assert.ok(close(downsample(data,cell),material));
});

test('the stellar pass maps all eight core ids and never consumes gameplay randomness', () => {
  const math = Object.create(Math);
  math.random = () => assert.fail('the star field must not affect the next roll');
  const stars = runInNewContext(readFileSync(require.resolve('../stellar.js'),'utf8')+'\nStellar', {Math:math});
  assert.deepEqual([...stars.ids].sort(),Object.keys(Catalog.cores).sort());
  const a=stars.noise(), b=stars.noise();
  assert.equal(a.byteLength,128*128*4);
  assert.ok(a.every((n,i)=>i%4===3 ? n===255 : n===b[i]));
  assert.ok(new Set(a).size>200);
});

test('capital ship fins telegraph windup before exposing damaged rails with reduced motion', () => {
  const ship = runInNewContext(readFileSync(require.resolve('../models.js'),'utf8')+'\nShipyard', {MAW});
  for (const id of ['dwarf','knight']) {
    const calls=[], plate={}, vanes={ [id+'Vane']:plate };
    const c = new Proxy({ globalAlpha:1, drawImage(img,x) { calls.push([img,x,this.globalAlpha]); } },
      { get: (target,key)=>target[key] ?? (()=>{}) });
    const enemy = { type:id, hp:100, maxHp:100, windup:0, ringAim:null };
    const pose = reduced=>{
      calls.length=0;
      ship.boss(c,vanes,enemy,0,reduced);
      assert.equal(calls.length,id==='knight'?6:8);
      assert.ok(calls.every(row=>row[0]===plate));
      assert.equal(c.globalAlpha,1);
      return calls[0][1];
    };
    const idle=pose(false);
    enemy.windup=.01;
    assert.ok(pose(false)>idle+.2);
    assert.equal(pose(true),idle);
    enemy.hp=3;
    pose(true);
    assert.ok(calls.some(row=>row[2]<1));
  }
});
