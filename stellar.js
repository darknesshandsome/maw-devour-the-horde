// Local, premultiplied light pass. Only a quad around the star is shaded.
// World coordinates, collision radii and attack geometry stay in the simulation.
const Stellar = (() => {
  const ids = ['singularity', 'pulsar', 'quasar', 'wormhole', 'magnetar', 'binary', 'whitehole', 'neutron'];
  const vertex = `#version 300 es
    uniform vec4 frame;
    out vec2 p;
    void main() {
      vec2 corner = vec2((gl_VertexID & 1) == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0);
      gl_Position = vec4(frame.xy + corner * frame.zw, 0.0, 1.0);
      p = corner * 4.0;
    }`;

  const fragment = `#version 300 es
    precision highp float;
    in vec2 p;
    uniform sampler2D grain;
    uniform int body;
    uniform vec4 state;
    uniform vec3 tint;
    out vec4 pixel;
    const float pi = 3.14159265;
    float t, energy, px, surge;
    float sq(float x) { return x*x; }
    float soft(float x, float width) { return 1.0 / (1.0 + sq(x / width)); }
    mat2 spin(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
    vec2 tex(vec2 q) { return texture(grain, q / 128.0).rg; }
    float gas(vec2 q) {
      mat2 turn = mat2(1.64,1.23,-1.23,1.64);
      vec2 f = tex(q);
      vec2 g = tex(turn * q + 17.4 + f*.65);
      float h = tex(turn * turn * q + 23.2 + g).r;
      return .54*f.x + .31*g.y + .15*h;
    }
    float polar(vec2 q) { return atan(q.y, q.x + 0.00001); }
    float disc(float d, float r) { return 1.0 - smoothstep(r-px*.77, r+px*.77, d); }
    vec3 hot(vec3 c, float f) {
      return c*c * f + c * .35 * f + vec3(.38,.45,.58) * max(0.0, f - .96);
    }

    // Two currents pass each other. Bound the radial shear so the
    // filaments don't wind into subpixel rings in a long Endless run.
    float filaments(vec2 q, float r, float speed) {
      float twist = 2.45*r + .64*sin(r*1.8 - speed*.37);
      vec2 flow = spin(twist - speed*.54) * q / max(r,.001);
      float n = gas(flow * 3.1 + vec2(1.72,6.52) * r);
      vec2 fine = spin(speed*.23 - .9*r) * flow;
      float f = tex(fine * 5.2 + vec2(2.0, 31.0) * r + n).g;
      return .17 + n*n*1.54 + mix(sq(f),.31,smoothstep(.015,.09,px))*.67;
    }

    // Lensed far side of the disc, dark photon capture region, then the
    // approaching ribbon crossing in front of it. The two sides radiate
    // at different intensities, so the well remains readable at small sizes.
    vec4 singularity(vec2 q) {
      float d = length(q);
      vec3 amber = vec3(1.0,.56,.19), fire = vec3(1.0,.83,.51);
      float slope = .11 + .031*sin(.39*t);
      q = spin(slope)*q;
      float horizon = 1.0 + .025*surge;
      float outside = 1.0-disc(d,horizon);
      float asym = clamp(.6 - .23*q.x,.0,1.);
      float r = length(q*vec2(1.,1.15)) - .10*q.y;
      float light = filaments(q,max(.75,r),t*2.1);
      float farR = length((q+vec2(.03,.22))*vec2(.90,1.0));
      float ring = soft(farR-1.045, .073+px*.30) * light * (.70-.32*q.y);
      float ridge = soft(d-horizon-.024,.018+px*.34);
      float bloom = soft(d-horizon-.12,.33);
      vec3 rgb = amber*amber * (.29*bloom + .08*soft(d-1.3,.75)) * light;
      rgb += hot(fire, (.46 + asym*.72) * ring);
      rgb *= outside;
      rgb += mix(amber,fire,asym)*ridge*(.93 + energy*.36);
      rgb += fire * (soft(d-.935,.011+px*.13)*.2 + soft(d-1.045,.025)*.3);
      rgb += vec3(.28,.49,1.) * soft(d-.965,.009+px*.22) * asym * .42;
      rgb += vec3(.008,.006,.015) * (1.0-outside);
      // Foreshortened, flared plasma with a narrow, very hot central spine.
      float x = abs(q.x);
      float mid = q.y - .19 + .023*x*x + .014*sin(q.x*1.7+t);
      float w = .086 + x*.033 + surge*.034;
      float v = mid / w;
      float co = gas(vec2(q.x*2.4-3.9*t,v*2.8+sin(1.6*q.x+t)*.32));
      float fade = 1.0-smoothstep(1.04,3.72,x);
      float plasma = (.43+.94*asym)*(.41+co*co*1.81)*fade;
      float bright = soft(v+.32,.20+px*1.25)*1.56+soft(v-.35,.58)*.56;
      rgb += hot(fire,bright*plasma) + amber*amber*soft(v,1.87)*plasma*.32;
      rgb += amber * .063 * soft(mid,.24) * fade;
      float alpha = max(1.0-outside,fade*soft(v,1.0)*.81);
      return vec4(rgb,alpha);
    }

    // Sample a rotating 3D sphere in two overlapping charts. Projected
    // texture speeds approach zero at the limb rather than sliding off it.
    vec3 sphere(vec2 q, vec3 col, float phase, bool crust) {
      float d2 = dot(q,q), d = sqrt(d2);
      vec3 n = vec3(q,sqrt(max(0.0,1.0-d2)));
      vec3 axis = n;
      axis.xz = spin(phase) * axis.xz;
      axis.xy = spin(.31) * axis.xy;
      vec2 a = axis.xy + axis.zz*vec2(.27,-.2);
      vec2 b = axis.zy + axis.xx*vec2(-.24,.15);
      float cell = mix(gas(b*6.2),gas(a*6.2),smoothstep(.1,.72,abs(axis.z)));
      float fine = tex(a*17. + tex(b*8.)).g;
      float fresnel = 1.0 - n.z;
      float incidence = max(0.0,dot(n, vec3(-.48,-.68,.55)));
      float band = soft(d-1., .026+px*.24);
      if (crust) {
        // Spherical fracture pattern. Compare the two closest fault planes.
        vec3 v = axis + .062*(vec3(cell,fine,cell)-.5);
        vec3 m = abs(v);
        float first = max(max(m.x,m.y),m.z), last = min(min(m.x,m.y),m.z);
        float edge = first - (m.x+m.y+m.z-first-last);
        float split = min(abs(edge),abs(dot(v,vec3(.56,-.73,.41))-.63));
        float cracks = soft(split,.014 + px*.15);
        vec3 basalt = mix(vec3(.048,.017,.028),vec3(.52,.33,.31),incidence*cell);
        vec3 lava = vec3(1.,.29,.08);
        return basalt*(.62+fine*.67) + lava*(.28*soft(split,.086)+.47*fresnel)
          + hot(vec3(1.,.59,.21),cracks*(1.65+surge)) + lava*band*1.45;
      }
      // Hot convective ridges move with the body. Keep the night side
      // dark enough that the limb and the exposed pole stay distinct.
      float ridges = soft(cell-.49,.043+px*.24) * fine;
      float conv = .12 + 1.48 * sq(cell) + .29 * sq(fine) + .40*ridges;
      float power = conv*(.21+.92*incidence) + .32*sq(fresnel) + band*.68;
      return hot(col,power) + col*.058 + vec3(.32,.37,.45)*band;
    }
    vec3 eject(vec2 q, vec3 col, float width, float base) {
      float h = abs(q.y), f = q.x / (width*(.82+.18*h));
      float streak = tex(vec2(f*2.5,h*3.-t*4.)).g;
      float fall = smoothstep(base*.72,base,h)*(1.-smoothstep(base,3.95,h));
      return hot(col,(soft(f,.32)*1.35 + soft(f,1.14)*(.54+streak*.64))*fall)
        + col*col*.29*soft(f,2.9)*fall;
    }
    vec3 fieldLines(vec2 q, float r, float frequency) {
      // Project dipole field lines with different depths about the pole.
      float d = length(q), a = polar(q);
      float shell = r + .045*sin(frequency*t + 3.*a);
      vec3 result = vec3(0.);
      float thread = tex(q * 5.2 + vec2(-t*.46,0.)).r;
      for (int i=0;i<3;i++) {
        float k = float(i);
        float tilt = .25+.21*k+.075*cos(t*.87 + 1.8*k);
        vec2 u = vec2((abs(q.x)-tilt*shell)/(.64+k*.19), q.y);
        float line = length(u)-(.9+.16*k)*shell;
        line += .021*(thread-.5);
        float flow = .48+.52*sq(sin(a*4.+t*2.2+k));
        result += tint * (.68*soft(line,.023+px*.42)+.095*soft(line,.17)) * flow;
      }
      return result*(1.-smoothstep(1.15,2.82,d));
    }
    vec4 star(vec2 q) {
      float d=length(q), radius=body==4 ? .89 : 1.;
      vec2 tilted = spin(body==1 ? .28*sin(t*.94) : -.22+.14*sin(t*.6))*q;
      vec3 col = body==1 ? vec3(.21,.73,1.) : body==4 ? vec3(.22,1.,.52) : vec3(1.,.32,.11);
      float mask=disc(d,radius);
      vec3 light = col*col*(.12*soft(d-radius,.49)+.31*soft(d-radius,.096));
      if (body==1) light += eject(tilted,vec3(.31,.78,1.),.13,.93) + .43*fieldLines(tilted,.9,1.);
      if (body==4) light += fieldLines(tilted,1.04,1.7);
      if (body==7 && d<2.34) {
        vec2 uv = spin(.24*t)*q / max(d,.04);
        float f = gas(uv*7.2 + vec2(d*1.27-t*.58,0.));
        float rays = soft(d-1.0, .058+f*f*f*.45) * (.58+f);
        light += hot(col,rays) * (1.0-smoothstep(1.22,2.34,d));
      }
      if (d<radius+px) light = mix(light,sphere(tilted/radius,col,t*.47,body==7),mask);
      if (body!=7) {
        vec2 pole=vec2(tilted.x,abs(tilted.y)-radius);
        light += hot(col,soft(length(pole),.145));
        // A short plasma loop rooted on the surface, in front of the disc.
        vec2 u = vec2(abs(tilted.x)-.47,abs(tilted.y)-.69);
        float arc = length(u*vec2(1.24,.9))-.31-.031*sin(7.*u.x+t*1.9);
        light += col*soft(arc,.009+px*.22)*.58*smoothstep(.78,1.01,d);
      }
      return vec4(light,mask);
    }

    vec4 quasar(vec2 q) {
      vec2 s=spin(.38+.05*sin(t*.7))*q;
      s.y *= 2.5;
      float d=length(s),r=length(q);
      float n=filaments(s,d,t*2.45);
      float spirals=.65+.35*sin(3.*polar(s)+4.8*d-t*1.53+n);
      vec3 col=vec3(.75,.37,1.);
      float halo=(.11+.68*spirals)*n*(1.-smoothstep(.33,3.21,d));
      vec3 rgb=hot(col,halo)+col*.165*soft(d,1.47);
      rgb+=eject(spin(-.39)*q,col,.079,.34);
      rgb+=hot(vec3(1.,.74,.68),soft(d,.51)*1.78);
      rgb+=col*.26*soft(r,.64);
      return vec4(rgb,disc(r,.86));
    }

    vec4 portal(vec2 q) {
      float d=length(q);
      vec3 aqua=vec3(.16,.98,.88);
      float noise=filaments(q,d,t*2.8);
      vec3 col=vec3(.019,.046,.092) * disc(d,1.);
      col+=aqua*soft(d-.83,.019+px*.15)*.44;
      for(int i=0;i<3;i++){
        float j=float(i);
        vec2 v=spin(t*(.43-j*.07)+j*2.1+.57*d)*q;
        float loop=length(v*vec2(.79,1.01))-.97+.09*v.y;
        col+=hot(aqua,noise*soft(loop,.026+px*.17)*(.51-.31*v.x));
        col+=aqua*aqua*.12*soft(loop,.17);
      }
      vec2 tunnel=spin(.34*t+1.7*d)*q;
      float points=tex(tunnel*15. / (.33+d)).x;
      float depth=soft(d-.56-.09*sin(t*1.7+polar(q)*2.),.029+px*.31);
      col+=aqua*.14*depth + vec3(.44,.88,1.)*pow(points,16.)*disc(d,.73);
      return vec4(col,disc(d,1.025));
    }

    vec4 binary(vec2 q) {
      float phase=t*1.05+.28;
      vec2 center=spin(-.28)*vec2(1.08*cos(phase),.50*sin(phase));
      vec2 plane=spin(.28)*q / vec2(1.08,.5);
      float swirl=gas(plane*3.2+vec2(t*.57,.0));
      vec3 ice=vec3(.27,.69,1.), fire=vec3(1.,.56,.19);
      vec3 light=vec3(0.);
      float mask=0.;
      for(int i=0;i<2;i++) {
        float side=(sin(phase)>0. ? 1. : -1.)*(i==0 ? -1. : 1.);
        vec3 col=side<0.?ice:fire;
        vec2 v=q-center*side;
        float r=side<0.?.51:.585, d=length(v);
        float arc=mod(phase-polar(plane*side)+4.*pi,2.*pi);
        float ribbon=length(plane)-1.0+.042*sin(arc*3.+phase)+.041*(swirl-.5);
        float trail=1.-smoothstep(.15,3.36,arc);
        light+=col*(.18+.87*swirl)*trail*(soft(ribbon,.052+px*.31)+.32*soft(ribbon,.20));
        float eclipse=disc(d,r);
        light+=col*col*(.47*soft(d-r,.138)+.15*soft(d-r,.32));
        if(d<r+px) light=mix(light,sphere(v/r,col,t*side*.65,false),eclipse);
        mask=max(mask,eclipse);
      }
      return vec4(light,mask);
    }

    vec4 fountain(vec2 q) {
      float d=length(q), a=polar(q), s=t*.32;
      float twist=a-s-.56*log(d+.25);
      float rays=abs(sin(5.*twist+.89*sin(a*3.+t*.84)));
      float n=gas(spin(-s)*q*3.4 + vec2(d*2.7-t*1.04,0.));
      float flow=soft(rays,.13)*(.26+n*n)*soft(d-.71,.72);
      vec3 gold=vec3(1.,.84,.67);
      vec3 light=hot(gold,1.88*soft(d,.38)+flow*1.43);
      light+=vec3(1.,.94,.88)*soft(d,.29);
      light+=gold*(.54*soft(d-.82,.028+px*.35)+.12*soft(d,.77));
      return vec4(light,disc(d,.82));
    }

    void main() {
      t=state.x;energy=state.y;px=state.z;surge=state.w;
      vec2 q=p/(1.0+.048*surge);
      float r=length(q);
      if (r>3.96) discard;
      vec4 color;
      if(body==0) color=singularity(q);
      else if(body==2) color=quasar(q);
      else if(body==3) color=portal(q);
      else if(body==5) color=binary(q);
      else if(body==6) color=fountain(q);
      else color=star(q);
      color.rgb*=1.0 + energy*.087 + surge*.15;
      color.rgb+=tint*tint*(.053+.09*energy)*soft(r-1.1,.65)*smoothstep(.69,1.,r);
      // Roll off the brightest channels gradually, retaining the filament
      // colour when plasma intersects the underlying accretion glow.
      vec3 high=max(vec3(0.),color.rgb-.64);
      color.rgb=min(color.rgb,vec3(.64))+.44*high/(high+.44);
      pixel=vec4(max(vec3(0.),color.rgb),color.a)*(1.-smoothstep(2.84,3.95,r));
    }`;

  // Deterministic, tileable random channels. No readback, dependencies or
  // shared randomness with the director, drafts, or audio.
  function noise() {
    const data = new Uint8Array(128 * 128 * 4);
    let seed = 624021;
    for (let i = 0; i < data.length; i += 4) {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      data[i] = seed >>> 24; data[i + 1] = seed >>> 16 & 255;
      data[i + 2] = seed >>> 8 & 255; data[i + 3] = 255;
    }
    return data;
  }

  return { ids, vertex, fragment, noise };
})();
