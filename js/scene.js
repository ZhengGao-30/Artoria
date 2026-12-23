// The round table: one set, one camera, seven acrylic standees. Everything is drawn in display colour
// (no tone mapping) so the transparent canvas sits exactly on the page's own ground colour.
import * as THREE from '../lib/three.module.min.js'

const V3 = THREE.Vector3,
  D = Math.PI / 180
export const KNIGHTS = ['gpt', 'claude', 'gemini', 'grok', 'deepseek', 'kimi'] // clockwise from the visitor's own seat
export const ORDER = ['claude', 'gemini', 'grok', 'deepseek', 'kimi', 'gpt'] // the order they come to the front
/** The chapters, in page order: 0 hero, 1 the order, 2 the knights, 3 the app itself, 4 the accounts, 5 the phone, 6 the close. */
export const CH = { hero: 0, say: 1, knights: 2, app: 3, accounts: 4, phone: 5, get: 6 }
export const COLOR = {
  claude: '#F08A24',
  gpt: '#C9B6F2',
  gemini: '#8B5CF6',
  grok: '#E0B04A',
  deepseek: '#2F6BFF',
  kimi: '#C9D1DC',
  artoria: '#F3E3B0'
} // taste-skill-ignore: #8B5CF6 is Gemini's colour in the product
/** A copy in reverse order; `toReversed` is missing in browsers that can still draw the table. */
export const backwards = (list) => list.map((_, i) => list[list.length - 1 - i])
const SEAT = { gpt: 30, claude: 90, gemini: 150, grok: 210, deepseek: 270, kimi: 330, artoria: 180 }
const RING = 2.25,
  TABLE = 3.3,
  FACE_AT = -63 // the stop: seven o'clock-ish, so the ground beside her stays free
const SUN = new V3(-0.62, 0.86, -0.5).normalize()

const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const wrap = (a) => {
  while (a > Math.PI) {
    a -= 2 * Math.PI
  }
  while (a < -Math.PI) {
    a += 2 * Math.PI
  }
  return a
}

const COMMON = /* glsl */ `
precision highp float;
uniform vec3 uGround, uTable, uCam; uniform float uTime;
const vec3 SUN = vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)});
float sbox(float x, float c, float h, float s){ return smoothstep(-h-s,-h+s,x-c)*(1.-smoothstep(h-s,h+s,x-c)); }
// daylight through a tall window: two leaves, three panes each, soft at the edges
float gobo(vec3 p){
  vec2 q = p.xz - SUN.xz*(p.y/SUN.y);
  vec2 a = normalize(vec2(.62,.5)); vec2 r = vec2(dot(q,vec2(a.y,-a.x)), dot(q,a));
  float leaves = sbox(r.x,-.98,.82,.13) + sbox(r.x,.98,.82,.13);
  float v = r.y + .3; float panes = sbox(v,-2.2,1.0,.13)+sbox(v,.05,1.0,.13)+sbox(v,2.3,1.0,.13);
  return leaves*panes;
}
// what the acrylic sees: the green room, a window behind on the left, a white card on the right
vec3 studio(vec3 d){
  float up = smoothstep(-.35,.75,d.y);
  vec3 c = mix(uTable*.80, mix(uGround,vec3(1.),.35), up);
  float az = atan(d.x, d.z);
  float el = d.y;
  float w = (sbox(az,-1.02,.17,.03)+sbox(az,-.62,.17,.03)) * (sbox(el,.34,.13,.02)+sbox(el,.64,.13,.02));
  w += (sbox(az,-2.5,.3,.06))*sbox(el,.45,.4,.06);
  float card = sbox(az,1.15,.2,.09)*sbox(el,.35,.5,.12);
  float dark = sbox(az,2.2,.35,.1)*sbox(el,.1,.4,.1);
  c = mix(c, uGround*.42, dark*.7);
  return c + vec3(1.)*w*.95 + vec3(1.)*card*.5;
}`

const VERT_W = /* glsl */ `varying vec3 vP, vN; varying vec2 vUv; varying vec3 vL;
void main(){ vec4 w = modelMatrix*vec4(position,1.); vP=w.xyz; vL=position; vN=normalize(mat3(modelMatrix)*normal); vUv=uv; gl_Position=projectionMatrix*viewMatrix*w; }`

const PREMUL = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor
}

/** A thick plate from a traced outline: two faces, two bevels, one cut edge. aE says how much edge a point is. */
function plateGeometry(pts, T = 0.052, B = 0.013) {
  const n = pts.length,
    pos = [],
    nor = [],
    s = [],
    e = [],
    idx = []
  const nm = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n],
      b = pts[(i + 1) % n]
    let x = b[1] - a[1],
      y = -(b[0] - a[0])
    const l = Math.hypot(x, y) || 1
    return [x / l, y / l]
  })
  let area = 0
  for (let i = 0; i < n; i++) {
    const a = pts[i],
      b = pts[(i + 1) % n]
    area += a[0] * b[1] - b[0] * a[1]
  }
  const sg = area > 0 ? 1 : -1
  const loop = (off, z, nz, ev) => {
    const st = pos.length / 3
    for (let i = 0; i < n; i++) {
      const p = pts[i],
        q = nm[i]
      pos.push(p[0] + q[0] * sg * off, p[1] + q[1] * sg * off, z)
      const k = Math.sqrt(1 - nz * nz)
      nor.push(q[0] * sg * k, q[1] * sg * k, nz)
      s.push(i / n)
      e.push(ev)
    }
    return st
  }
  const strip = (a, b) => {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      if (sg > 0) {
        idx.push(a + i, b + i, b + j, a + i, b + j, a + j)
      } else {
        idx.push(a + i, b + j, b + i, a + i, a + j, b + j)
      }
    }
  }
  const h = T / 2
  const f = loop(-B, h, 1, 0),
    f1 = loop(-B, h, 0.82, 0.55),
    f2 = loop(0, h - B, 0.5, 0.8),
    s1 = loop(0, h - B, 0, 1),
    s2 = loop(0, -h + B, 0, 1),
    b2 = loop(0, -h + B, -0.5, 0.8),
    b1 = loop(-B, -h, -0.82, 0.55),
    b = loop(-B, -h, -1, 0)
  const cont = pts.map((p, i) => new THREE.Vector2(pos[(f + i) * 3], pos[(f + i) * 3 + 1]))
  for (const t of THREE.ShapeUtils.triangulateShape(cont, [])) {
    idx.push(f + t[0], f + t[sg > 0 ? 1 : 2], f + t[sg > 0 ? 2 : 1])
    idx.push(b + t[0], b + t[sg > 0 ? 2 : 1], b + t[sg > 0 ? 1 : 2])
  }
  const faces = idx.length
  strip(f2, f1)
  strip(s2, s1)
  strip(b1, b2)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1))
  g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1))
  g.setIndex(idx)
  g.addGroup(0, faces, 0)
  g.addGroup(faces, idx.length - faces, 1)
  return g
}

const ACRYLIC_V = /* glsl */ `attribute float aS, aE; varying vec3 vP, vN; varying float vS, vE; varying vec3 vL;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vL=position; vN=normalize(mat3(modelMatrix)*normal); vS=aS; vE=aE; gl_Position=projectionMatrix*viewMatrix*w; }`
const ACRYLIC_F = `${COMMON /* glsl */}
uniform vec3 uTint; uniform float uRun, uRunAt, uH; varying vec3 vP, vN; varying float vS, vE; varying vec3 vL;
void main(){
  vec3 V = normalize(uCam - vP), N = normalize(vN);
  float nv = dot(N,V); float back = step(nv,0.); N = mix(N,-N,back); nv = abs(nv);
  float F = .045 + .955*pow(1.-nv,5.);
  vec3 R = reflect(-V,N), env = studio(R);
  // faces: almost nothing but what they mirror
  float lum = dot(env,vec3(.333));
  float hl = smoothstep(.86,1.5,lum);
  float aFace = clamp(F*.55 + hl*.17 + .035, 0., .8);
  vec3 cFace = mix(mix(uGround,vec3(1.),.65), vec3(1.), hl);
  // cut edges: light piped through the sheet, broken into bright and dark bands
  vec3 T = refract(-V,N,1./1.49); vec3 I = reflect(T, vec3(-N.z,0.,N.x)*.3+N*.95); 
  vec3 e1 = studio(normalize(mix(T,I,.5)+N*.25));
  float band = .5+.5*sin(vS*37.+ dot(N,vec3(3.1,5.3,1.7))*2.2 + dot(V,vec3(4.,2.,0.))*3.);
  float lit = clamp(dot(N,SUN)*.6+.45,0.,1.);
  vec3 pipe = mix(uTint, vec3(1.), .55);
  vec3 cEdge = mix(e1*mix(uTint,vec3(1.),.62), vec3(1.), lit*.55*smoothstep(.25,.95,band));
  cEdge = mix(cEdge, uGround*.42*mix(uTint,vec3(1.),.4)*1.5, (1.-smoothstep(.0,.34,band))*.62);
  cEdge = mix(cEdge, env, F*.7);
  float aEdge = .82;
  float k = smoothstep(.25,.7,vE);
  vec3 c = mix(cFace,cEdge,k); float a = mix(aFace,aEdge,k) * mix(1.,.55,back*(1.-k));
  // a push sends light round the cut edge, both ways from where it was touched
  float d = abs(fract(vS-uRunAt+.5)-.5); float head = uRun*.56;
  float g = exp(-pow((d-head)*26.,2.)) * step(.001,uRun) * (1.-smoothstep(.8,1.,uRun));
  c = mix(c, mix(vec3(1.),uTint,.18), g*k); a = max(a, g*k); c += g*.25*(1.-k); a = max(a, g*.22);
  gl_FragColor = vec4(c*a, a);
}`

export class Table {
  constructor(canvas, { base = '', ground, table } = {}) {
    this.base = base
    this.canvas = canvas
    this.stand = {}
    this.boards = {}
    this.extra = []
    this.t = 0
    this.dirty = true
    this.running = false
    this.frames = []
    const r = (this.r = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    }))
    r.outputColorSpace = THREE.LinearSRGBColorSpace
    r.toneMapping = THREE.NoToneMapping
    r.setClearColor(0, 0)
    r.autoClear = true
    r.sortObjects = true
    THREE.ColorManagement.enabled = false
    this.scene = new THREE.Scene()
    this.cam = new THREE.PerspectiveCamera(24, 1.6, 1, 60)
    this.U = {
      uGround: { value: new THREE.Color(ground) },
      uTable: { value: new THREE.Color(table) },
      uCam: { value: new V3() },
      uTime: { value: 0 }
    }
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 1.5)
    this.dpr = this.maxDpr
    this.view = {
      az: 0,
      el: 14,
      dist: 12,
      x: 0,
      y: 0.7,
      z: 0,
      fov: 24,
      sx: 0,
      sy: 0,
      focus: 12,
      blur: 0
    }
    this.angle = 0
    this.lit = new Float32Array(6)
    this.litTo = new Float32Array(6)
    this.haloLit = new Float32Array(6).fill(1)
    this.post()
  }
  mat(frag, vert, uniforms, opt = {}) {
    return new THREE.ShaderMaterial({
      fragmentShader: COMMON + frag,
      vertexShader: vert,
      uniforms: { ...this.U, ...uniforms },
      ...PREMUL,
      depthWrite: false,
      ...opt
    })
  }
  tex(url) {
    return new Promise((ok, no) => {
      const im = new Image()
      im.decoding = 'async'
      im.onload = async () => {
        try {
          await im.decode()
        } catch {}
        const t = new THREE.Texture(im)
        t.premultiplyAlpha = true
        t.colorSpace = THREE.NoColorSpace
        t.generateMipmaps = true
        t.minFilter = THREE.LinearMipmapLinearFilter
        t.anisotropy = 4
        t.needsUpdate = true
        ok(t)
      }
      let tries = 0
      im.onerror = () => {
        if (++tries > 3) {
          no(new Error(`picture ${url}`))
        } else {
          setTimeout(() => {
            im.src = `${this.base}${url}?retry=${tries}`
          }, 400 * tries)
        }
      }
      im.src = this.base + url
    })
  }
  async load(progress) {
    const O = (this.O = await (async () => {
      for (let i = 1; ; i++) {
        try {
          const r = await fetch(`${this.base}assets/outlines.json`)
          if (!r.ok) {
            throw new Error(`outlines ${r.status}`)
          }
          return await r.json()
        } catch (e) {
          if (i > 3) {
            throw e
          }
          await new Promise((k) => setTimeout(k, 400 * i))
        }
      }
    })())
    this.buildTable()
    const ids = ['artoria', ...KNIGHTS]
    await Promise.all(
      ids.map(async (id) => {
        const [p, s] = await Promise.all([
          this.tex(`assets/print/${id}-s.webp`),
          this.tex(`assets/shadow/${id}.webp`)
        ])
        this.stand[id] = this.standee(id, O[id], p, s, COLOR[id])
        progress?.(id)
      })
    )
    this.buildHalo()
  }
  async loadClones() {
    if (this.clones) {
      return
    }
    this.clones = []
    const w = {}
    await Promise.all(
      ['working', 'happy', 'sleepy'].map(async (n) => {
        w[n] = await Promise.all([
          this.tex(`assets/print/c-${n}-s.webp`),
          this.tex(`assets/shadow/c-${n}.webp`)
        ])
      })
    )
    ;['working', 'working', 'happy', 'sleepy'].forEach((n, i) => {
      const s = this.standee(
        `c-${n}`,
        this.O[`c-${n}`],
        w[n][0],
        w[n][1],
        ['#F08A24', '#2F6BFF', '#0E7A55', '#D8335C'][i],
        0.5
      )
      s.clone = i
      s.enamel = ['#F08A24', '#2F6BFF', '#0E9A68', '#D8335C'][i]
      s.group.visible = false
      this.clones.push(s)
      this.addTag(s)
    })
    this.dirty = true
  }
  async sharpen() {
    // full-size prints, once the page is quiet
    for (const id of [...KNIGHTS, 'artoria']) {
      const t = await this.tex(`assets/print/${id}-l.webp`)
      const s = this.stand[id]
      this.r.initTexture(t)
      const old = s.print.material.uniforms.map.value
      s.print.material.uniforms.map.value = t
      s.refl.material.uniforms.map.value = t
      old.dispose()
      this.dirty = true
      await new Promise((k) => setTimeout(k, 120))
    }
  }
  buildTable() {
    const R = TABLE,
      H = 0.2,
      prof = []
    const V2 = THREE.Vector2
    prof.push(new V2(0, 0), new V2(R - 0.07, 0))
    for (let i = 1; i <= 8; i++) {
      const a = ((i / 8) * Math.PI) / 2
      prof.push(new V2(R - 0.07 + Math.sin(a) * 0.07, -0.07 + Math.cos(a) * 0.07))
    }
    prof.push(new V2(R, -H + 0.05))
    for (let i = 1; i <= 5; i++) {
      const a = ((i / 5) * Math.PI) / 2
      prof.push(new V2(R - 0.05 + Math.cos(a) * 0.05, -H + 0.05 - Math.sin(a) * 0.05))
    }
    prof.push(new V2(0, -H))
    const g = new THREE.LatheGeometry(backwards(prof), 160)
    this.seatU = {
      uAng: { value: 0 },
      uCol: { value: KNIGHTS.map((k) => new THREE.Color(COLOR[k])) },
      uLit: { value: this.lit },
      uSeat: { value: 1 },
      uInk: { value: new THREE.Color('#0B3D2E') }
    }
    const m = this.mat(
      /* glsl */ `
      varying vec3 vP, vN; uniform float uAng, uSeat; uniform vec3 uCol[6]; uniform float uLit[6]; uniform vec3 uInk;
      void main(){
        vec3 V=normalize(uCam-vP), N=normalize(vN); float r=length(vP.xz); float top=smoothstep(.9,.99,N.y);
        float g=gobo(vP); vec3 c=uTable*mix(vec3(.875,.915,.905),vec3(1.045,1.035,1.0),g);
        float nv=max(dot(N,V),0.); float F=.04+.96*pow(1.-nv,5.);
        vec3 R=reflect(-V,N); vec3 sky=mix(uGround,vec3(1.),.25);
        c=mix(c,sky,F*.55*top);
        // brass ring let into the top, six enamel seats on it
        float aa=fwidth(r)*1.2+.001; float ring=1.-smoothstep(.016,.016+aa,abs(r-${RING.toFixed(3)}));
        float th=atan(vP.x,vP.z);
        float sheen=.5+.5*sin(th*2.+dot(V.xz,vec2(3.,1.))+.6); vec3 brass=mix(vec3(.60,.47,.20),vec3(1.,.93,.68),pow(sheen,2.));
        for(int i=0;i<6;i++){
          float a=(30.+60.*float(i))*${D.toFixed(8)}+uAng; vec2 q=vP.xz-${RING.toFixed(3)}*vec2(sin(a),cos(a)); float d=length(q);
          float disc=(1.-smoothstep(.395,.395+aa,d))*uSeat, rim=(1.-smoothstep(.43,.43+aa,d))*uSeat;
          ring*=1.-rim; 
          c=mix(c,brass,(rim-disc)*top);
          vec3 en=mix(uCol[i]*.94, mix(uCol[i],vec3(1.),.62*(1.-smoothstep(0.,.42,d))), uLit[i]);
          en*=mix(.9,1.03,g); en=mix(en,sky,F*.5);
          c=mix(c,en,disc*top);
          c=mix(c,mix(uCol[i],vec3(1.),.25),exp(-max(d-.42,0.)*4.2)*.62*uLit[i]*(1.-rim)*top*uSeat);
        }
        { float a=uAng; vec2 q=vP.xz-${RING.toFixed(3)}*vec2(sin(a),cos(a)); float d=length(q); float rim=(1.-smoothstep(.43,.43+aa,d)); ring*=1.-rim; c=mix(c,brass,rim*smoothstep(.40,.40+aa,d)*top); }
        c=mix(c,brass,ring*top);
        // rim of the slab
        float side=1.-top; vec3 s=uTable*mix(vec3(.62,.76,.74),vec3(.97,.98,.96),smoothstep(-.4,.9,dot(N,normalize(vec3(-.5,.6,.6)))));
        s=mix(s,studio(R),F*.6+.05); s=mix(s,vec3(1.),smoothstep(.5,.95,N.y)*smoothstep(1.,.75,N.y)*.0);
        c=mix(c,s,side*.92);
        gl_FragColor=vec4(c,1.);
      }`,
      VERT_W,
      this.seatU,
      { depthWrite: true, transparent: false, blending: THREE.NoBlending }
    )
    const top = (this.top = new THREE.Mesh(g, m))
    top.renderOrder = 0
    this.scene.add(top)
    // foot and the floor under it
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.7, 1, 72, 1, true),
      this.mat(
        `varying vec3 vP,vN; void main(){ vec3 N=normalize(vN); float l=dot(N,normalize(vec3(-.6,.2,.7)))*.5+.5; vec3 c=mix(uGround*vec3(.46,.66,.64),mix(uGround,uTable,.55),l)*mix(.66,1.,smoothstep(-.2,-.75,vP.y)); gl_FragColor=vec4(c,1.);} `,
        VERT_W,
        {},
        { depthWrite: true, transparent: false, blending: THREE.NoBlending }
      )
    )
    drum.position.y = -0.7
    drum.renderOrder = -1
    this.scene.add(drum)
    const floor = (this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      this.mat(
        `varying vec3 vP; void main(){ vec2 q=vP.xz-vec2(.75,.65); float r=length(q); float a=.40*(1.-smoothstep(1.2,4.6,r))+.13*(1.-smoothstep(2.0,8.6,length(vP.xz-vec2(1.5,1.3)))); a+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; a=max(a,0.); gl_FragColor=vec4(uGround*vec3(.20,.50,.46)*a,a);} `,
        VERT_W,
        {}
      )
    ))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1.2
    floor.renderOrder = -3
    this.scene.add(floor)
  }
  standee(id, o, map, shadow, color, baseR = 0.43, { feet = [0], backMap = null } = {}) {
    const g = new THREE.Group(),
      body = new THREE.Group(),
      tint = new THREE.Color(color)
    g.add(body)
    this.scene.add(g)
    const baseH = 0.075
    body.position.y = baseH
    const [qx, qy, qw, qh] = o.quad
    const q = new THREE.PlaneGeometry(qw, qh, 1, 1)
    q.translate(qx + qw / 2, qy + qh / 2, 0)
    const print = new THREE.Mesh(
      q,
      this.mat(
        `uniform sampler2D map; uniform float uDim; varying vec2 vUv; varying vec3 vP,vN; void main(){ vec4 t=texture2D(map,vUv,-.6); if(t.a<.03) discard; float g=gobo(vP); t.rgb*=mix(.955,1.03,g); gl_FragColor=t; }`,
        VERT_W,
        { map: { value: map }, uDim: { value: 0 } },
        { side: backMap ? THREE.FrontSide : THREE.DoubleSide, depthWrite: true }
      )
    )
    const refl = new THREE.Mesh(
      q,
      this.mat(
        `uniform sampler2D map; varying vec2 vUv; varying vec3 vP,vL; void main(){ float h=-vP.y; float k=uCam.y/(uCam.y-vP.y); vec3 s=uCam+(vP-uCam)*k; if(length(s.xz)>${(TABLE - 0.06).toFixed(2)}) discard; vec4 t=texture2D(map,vUv,1.6+h*3.6); vec3 V=normalize(uCam-s); float F=pow(1.-max(V.y,0.),2.2); vec2 e=smoothstep(vec2(0.),vec2(.16,.02),vUv)*smoothstep(vec2(0.),vec2(.16,.05),1.-vUv); float a=(.07+.34*F)*(1.-smoothstep(.1,1.35,h))*e.x*e.y; gl_FragColor=t*a; }`,
        VERT_W,
        { map: { value: map } },
        { side: backMap ? THREE.FrontSide : THREE.DoubleSide, depthTest: false }
      )
    )
    const other = (m) => {
      const c = new THREE.Mesh(q, m.material.clone())
      Object.assign(c.material.uniforms, m.material.uniforms, { map: { value: backMap } })
      c.rotation.y = Math.PI
      return c
    }
    const prints = [print],
      refls = [refl]
    if (backMap) {
      prints.push(other(print))
      refls.push(other(refl))
    }
    const mirror = new THREE.Group()
    mirror.add(...refls)
    mirror.matrixAutoUpdate = false
    this.scene.add(mirror)
    const pg = plateGeometry(o.pts),
      AU = { uTint: { value: tint }, uRun: { value: 0 }, uRunAt: { value: 0 }, uH: { value: o.h } }
    const mk = (side) =>
      new THREE.ShaderMaterial({
        fragmentShader: ACRYLIC_F,
        vertexShader: ACRYLIC_V,
        uniforms: { ...this.U, ...AU },
        ...PREMUL,
        side,
        depthWrite: false
      })
    const back = new THREE.Mesh(pg, [mk(THREE.BackSide), mk(THREE.BackSide)]),
      front = new THREE.Mesh(pg, [mk(THREE.FrontSide), mk(THREE.FrontSide)])
    front.material[1].depthWrite = true
    body.add(back, ...prints, front)
    // the round clear base
    const prof = [],
      b = 0.022,
      V2 = THREE.Vector2
    prof.push(new V2(0, 0), new V2(baseR - b, 0))
    for (let i = 1; i <= 4; i++) {
      const a = ((i / 4) * Math.PI) / 2
      prof.push(new V2(baseR - b + Math.sin(a) * b, b - Math.cos(a) * b))
    }
    for (let i = 0; i <= 4; i++) {
      const a = ((i / 4) * Math.PI) / 2
      prof.push(new V2(baseR - b + Math.cos(a) * b, baseH - b + Math.sin(a) * b))
    }
    prof.push(new V2(0, baseH))
    const base = new THREE.Object3D(),
      puck = new THREE.LatheGeometry(prof, 64),
      baseMat = this.mat(
        /* glsl */ `
      uniform vec3 uTint; uniform float uLitB, uEn; uniform vec3 uEnamel; varying vec3 vP,vN,vL;
      void main(){ vec3 V=normalize(uCam-vP),N=normalize(vN); float nv=abs(dot(N,V)); float F=.045+.955*pow(1.-nv,5.); vec3 R=reflect(-V,N); vec3 env=studio(R);
        float r=length(vL.xz)/${baseR.toFixed(3)}; float top=smoothstep(.9,.99,N.y); float side=1.-top; float th=atan(N.x,N.z);
        float hl=smoothstep(.86,1.4,dot(env,vec3(.333)));
        // looking down into the puck: a bright caustic on the side away from the sun
        float ca=smoothstep(.60,.93,r)*(1.-smoothstep(.93,1.,r))*smoothstep(.1,1.,dot(normalize(vL.xz+1e-4),normalize(-SUN.xz)));
        vec3 ct=mix(vec3(1.),uEnamel,uEn*.75); float at=.05+F*.5+hl*.25+uEn*.62; float gl=uLitB*(1.-uEn); vec3 lamp=mix(uTint,vec3(1.),.80*(1.-smoothstep(.0,.62,r))); ct=mix(ct,lamp,gl); at=mix(at,.86,gl); ct=mix(ct,vec3(1.),clamp(hl*.6+ca*.8,0.,1.)*(1.-.45*gl)); at=clamp(at+ca*.55,0.,.96);
        float slot=(1.-smoothstep(.030,.036,abs(vL.z)))*(1.-smoothstep(.30,.306,abs(vL.x))); ct=mix(ct,uGround*.5,slot*.6); at=mix(at,.55,slot);
        float bn=.5+.5*sin(th*7.+dot(V.xz,vec2(5.,2.))*1.5); vec3 cs=mix(uGround*.55,vec3(1.),smoothstep(.2,.85,bn)); cs=mix(cs,mix(uTint,vec3(1.),.35),.30+uEn*.4+uLitB*.4); cs=mix(cs,env,F*.6);
        vec3 c=mix(ct,cs,side); float a=mix(at,.80,side); gl_FragColor=vec4(c*a,a); }`,
        VERT_W,
        {
          uTint: { value: tint },
          uLitB: { value: 0 },
          uEn: { value: 0 },
          uEnamel: { value: tint.clone() }
        },
        {}
      )
    for (const x of feet) {
      const m = new THREE.Mesh(puck, baseMat)
      m.position.x = x
      base.add(m)
    }
    g.add(base)
    // shadow: the standee's own silhouette laid down along the sunlight
    const [sx, sy, sw, sh] = o.sh
    const sq = new THREE.PlaneGeometry(sw, sh, 1, 1)
    sq.translate(sx + sw / 2, sy + sh / 2, 0)
    const shm = new THREE.Mesh(
      sq,
      this.mat(
        `uniform sampler2D map; uniform float uK; varying vec2 vUv; varying vec3 vP; void main(){ float r=length(vP.xz); if(r>${(TABLE - 0.05).toFixed(2)}) discard; float a=texture2D(map,vUv).r*uK*mix(.62,1.,gobo(vP)); gl_FragColor=vec4(uGround*vec3(.10,.30,.30)*a,a); }`,
        `varying vec2 vUv; varying vec3 vP; const vec3 S=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)}); void main(){ vec4 w=modelMatrix*vec4(position,1.); vec3 p=w.xyz-S*((w.y-.004)/S.y); vP=p; vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        { map: { value: shadow }, uK: { value: 0.5 } },
        { side: THREE.DoubleSide }
      )
    ) // taste-skill-ignore: the shadow a standee throws on the table
    shm.frustumCulled = false
    shm.renderOrder = 6
    body.add(shm)
    const con = new THREE.Object3D(),
      conMat = this.mat(
        `varying vec2 vUv; varying vec3 vP; void main(){ vec2 q=(vUv-.5)*1.7; if(length(vP.xz)>${(TABLE - 0.05).toFixed(2)}) discard; float r=length(q-vec2(.05,-.05)); float a=.46*exp(-pow(max(r-${(baseR - 0.06).toFixed(2)},0.)*7.,1.1)); gl_FragColor=vec4(uGround*vec3(.10,.30,.30)*a,a);} `,
        VERT_W,
        {}
      )
    for (const x of feet) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), conMat)
      m.rotation.x = -Math.PI / 2
      m.position.set(x, 0.003, 0)
      m.renderOrder = 5
      con.add(m)
    }
    g.add(con)
    refls.forEach((m) => {
      m.renderOrder = 4
    })
    return {
      id,
      o,
      group: g,
      body,
      print,
      prints,
      refl,
      mirror,
      back,
      front,
      base,
      baseMat,
      shadow: shm,
      contact: con,
      AU,
      baseH,
      baseR,
      pitch: 0,
      vp: 0,
      roll: 0,
      vr: 0,
      twist: 0,
      vt: 0,
      run: 0,
      lift: 0,
      x: 0,
      z: 0,
      yaw: 0,
      bow: 0,
      bowTo: 0
    }
  }
  /** The app itself, printed on both sides of one large sheet that stands on two round feet. `kind` is wide or tall; `files` are the front and the back. */
  async board(kind, files) {
    if (this.boards[kind] || this.boardWait === kind) {
      return
    }
    this.boardWait = kind
    const [front, back] = await Promise.all(files.map((f) => this.tex(f)))
    const [w, h, foot] = kind === 'tall' ? [1.5, 2.9, 0.5] : [3.3, 2.2, 1.12],
      m = 0.075,
      W = w + 2 * m,
      H = h + 2 * m,
      r = 0.1
    const pts = [],
      n = 200,
      sides = [W - 2 * r, H - 2 * r],
      arc = (r * Math.PI) / 2,
      around = 2 * (sides[0] + sides[1] + 2 * arc) // the outline, walked at an even pace
    for (let i = 0; i < n; i++) {
      let d = (i / n) * around,
        x = -W / 2 + r,
        y = 0,
        a = 0
      for (let k = 0; k < 4; k++) {
        const c = Math.cos(a),
          s = Math.sin(a),
          L = sides[k % 2]
        if (d < L) {
          x += c * d
          y += s * d
          break
        }
        d -= L
        x += c * L
        y += s * L
        if (d < arc) {
          const t = d / r
          x += r * (c * Math.sin(t) - s * (1 - Math.cos(t)))
          y += r * (s * Math.sin(t) + c * (1 - Math.cos(t)))
          break
        }
        d -= arc
        x += r * (c - s)
        y += r * (s + c)
        a += Math.PI / 2
      }
      pts.push([x, y])
    }
    const N = 96,
      pad = 0.32,
      soft = new Uint8Array(N * N * 4),
      box = (p, a, b) => clamp((p - a) / 0.14 + 0.5) * clamp((b - p) / 0.14 + 0.5) // its shadow: a soft rectangle
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v =
          255 *
          box(((i + 0.5) / N) * (W + 2 * pad) - pad, 0, W) *
          box(((j + 0.5) / N) * (H + 2 * pad) - pad, -0.1, H)
        soft.fill(v, (j * N + i) * 4, (j * N + i) * 4 + 4)
      }
    }
    const sh = new THREE.DataTexture(soft, N, N)
    sh.minFilter = sh.magFilter = THREE.LinearFilter
    sh.needsUpdate = true
    const s = this.standee(
      `board-${kind}`,
      {
        quad: [-w / 2, m, w, h],
        pts,
        h: H,
        x0: -W / 2,
        x1: W / 2,
        sh: [-W / 2 - pad, -pad, W + 2 * pad, H + 2 * pad]
      },
      front,
      sh,
      '#BFE9D6',
      0.36,
      { feet: [-foot, foot], backMap: back }
    )
    Object.assign(s, {
      w: W,
      lean: -0.09,
      turn: this.boardTurn || 0,
      vturn: 0,
      turnTo: this.boardTurn || 0
    })
    s.group.visible = false
    this.boards[kind] = s
    this.dirty = true
  }
  turnBoard(on) {
    this.boardTurn = on ? Math.PI : 0
    for (const s of Object.values(this.boards)) {
      s.turnTo = this.boardTurn
      s.run = 0.001
      s.AU.uRunAt.value = 0.3
    }
    this.kick?.()
  }
  addTag(s) {
    // a coloured acrylic tag hanging on the clone's base
    const c = new THREE.Color(s.enamel)
    s.baseMat.uniforms.uEnamel.value = c
    s.baseMat.uniforms.uEn.value = 1
  }
  buildHalo() {
    const g = (this.halo = new THREE.Group())
    const R = 0.36
    const m = this.mat(
      `varying vec3 vP,vN; void main(){ vec3 V=normalize(uCam-vP),N=normalize(vN); vec3 e=studio(reflect(-V,N)); float l=dot(e,vec3(.33)); vec3 c=mix(vec3(.62,.49,.22),vec3(1.,.95,.76),smoothstep(.35,1.05,l)); gl_FragColor=vec4(c,1.);} `,
      VERT_W,
      {},
      { depthWrite: true }
    )
    const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.0085, 10, 120), m)
    t.rotation.x = Math.PI / 2
    g.add(t)
    this.beads = KNIGHTS.map((k, i) => {
      const a = (30 + 60 * i) * D
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 24, 16),
        this.mat(
          `uniform vec3 uC; uniform float uL; varying vec3 vP,vN; void main(){ vec3 V=normalize(uCam-vP),N=normalize(vN); float nv=max(dot(N,V),0.); float F=.04+.96*pow(1.-nv,4.); vec3 e=studio(reflect(-V,N)); float s=pow(max(dot(reflect(-V,N),SUN),0.),60.); vec3 c=uC*mix(.62,1.1,nv); c=mix(c,mix(uC,vec3(1.),.75*nv),uL); c=mix(c,e,F*.5)+s; gl_FragColor=vec4(c,1.);} `,
          VERT_W,
          { uC: { value: new THREE.Color(COLOR[k]) }, uL: { value: 1 } },
          { depthWrite: true }
        )
      )
      b.position.set(Math.sin(a) * R, 0, Math.cos(a) * R)
      g.add(b)
      return b
    })
    const s = this.stand.artoria
    g.position.set(-0.02, 2.35, 0)
    g.rotation.set(0.17, 0, 0.07)
    s.body.add(g)
    this.haloMeshes = [t, ...this.beads]
  }
  post() {
    const mk = (s, depth) => {
      const rt = new THREE.WebGLRenderTarget(4, 4, {
        samples: s,
        depthBuffer: depth,
        type: THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        colorSpace: THREE.NoColorSpace
      })
      if (depth) {
        rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
      }
      return rt
    }
    this.rtA = mk(4, true)
    this.rtB = mk(0, false)
    this.rtC = mk(0, false)
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    this.quad.frustumCulled = false
    this.pScene = new THREE.Scene()
    this.pScene.add(this.quad)
    this.pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const v = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }'
    this.PU = {
      tC: { value: this.rtA.texture },
      tD: { value: this.rtA.depthTexture },
      tB: { value: this.rtC.texture },
      tG: { value: this.rtB.texture },
      uPx: { value: new THREE.Vector2() },
      uNF: { value: new THREE.Vector2(1, 60) },
      uFocus: { value: 12 },
      uBlur: { value: 0 },
      uMax: { value: 14 }
    }
    const coc = `precision highp float; varying vec2 u; uniform sampler2D tC,tD,tB,tG; uniform vec2 uPx,uNF; uniform float uFocus,uBlur,uMax;
      float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
      float coc(vec2 p){ float z=lin(texture2D(tD,p).r); float c=(z-uFocus)/z; return clamp(abs(c)*uBlur-.35,0.,uMax); }`
    this.mGather = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: this.PU,
      vertexShader: v,
      fragmentShader: `${coc}
      void main(){ float c0=coc(u); float Rm=clamp(c0*1.15+1.,2.,uMax); vec4 s=texture2D(tC,u); float w=1.; float ga=2.39996; float rot=6.2831*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); 
        for(int i=1;i<22;i++){ float r=sqrt(float(i)/21.)*Rm; float a=float(i)*ga+rot; vec2 q=u+vec2(cos(a),sin(a))*r*uPx; float cc=coc(q); float k=smoothstep(r-1.8,r+.6,max(cc,0.)); k*=step(r,max(c0,cc)+1.); s+=texture2D(tC,q)*k; w+=k; }
        gl_FragColor=s/w; }`
    })
    this.mFill = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: this.PU,
      vertexShader: v,
      fragmentShader: `${coc}
      void main(){ float c=max(coc(u),1.); vec4 s=texture2D(tG,u)*1.2; float w=1.2; for(int i=0;i<12;i++){ float a=float(i)*2.39996+.5; float r=sqrt((float(i)+.5)/12.)*min(c,uMax)*.42; s+=texture2D(tG,u+vec2(cos(a),sin(a))*r*uPx); w+=1.; } gl_FragColor=s/w; }`
    })
    this.mOut = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: this.PU,
      vertexShader: v,
      fragmentShader: `${coc}
      void main(){ vec4 a=texture2D(tC,u); if(uBlur>.01){ float c=coc(u); vec2 o=uPx*1.0; vec4 b=.25*(texture2D(tB,u+o*vec2(1.,.4))+texture2D(tB,u+o*vec2(-.4,1.))+texture2D(tB,u+o*vec2(-1.,-.4))+texture2D(tB,u+o*vec2(.4,-1.))); a=mix(a,b,smoothstep(.4,2.2,c)); }
        float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; a.rgb+=n*.008*a.a; gl_FragColor=a; }`
    })
  }
  resize(w, h) {
    this.w = w
    this.h = h
    const W = Math.round(w * this.dpr),
      H = Math.round(h * this.dpr)
    this.r.setPixelRatio(1)
    this.r.setSize(W, H, false)
    this.rtA.setSize(W, H)
    this.rtB.setSize(W >> 1, H >> 1)
    this.rtC.setSize(W >> 1, H >> 1)
    this.PU.uPx.value.set(1 / W, 1 / H)
    this.PU.uMax.value = 15 * this.dpr
    this.dirty = true
  }
  /** Ring seats turn with the table; `face` 0 looks at the visitor, 1 looks outward with the pinwheel offset. */
  seat(id, chapter) {
    const a = SEAT[id] * D + this.angle
    const r = RING + (id === 'artoria' ? 0.12 : 0)
    const P = { x: Math.sin(a) * r, z: Math.cos(a) * r }
    if (chapter === CH.hero) {
      return this.hero[id]
    }
    if (chapter === CH.say || chapter === CH.phone) {
      return { ...P, yaw: -0.34 * Math.sin(a) * 1, y: 0 }
    }
    if (chapter === CH.knights) {
      return id === 'artoria'
        ? { x: -0.58, z: -0.8, yaw: -0.1, y: 0 }
        : { ...P, yaw: a - FACE_AT * D, y: 0 }
    } // she stands at the axis while they turn
    if (chapter === CH.app) {
      return this.peek[id]
    }
    if (chapter === CH.accounts) {
      return this.backRow[id]
    }
    return { ...P, yaw: -0.3 * Math.sin(a), y: 0 } // the close: everyone at her own seat, turned to the visitor
  }
  place(T) {
    const c0 = Math.floor(clamp(T, 0, CH.get)),
      c1 = Math.min(CH.get, c0 + 1),
      f = clamp(T - c0)
    let n = 0
    for (const id of Object.keys(this.stand)) {
      const s = this.stand[id],
        a = this.seat(id, c0),
        b = this.seat(id, c1)
      const lag = id === 'artoria' ? 0 : 0.22 * ((n++ % 6) / 5)
      const k = smooth(clamp((f - lag) / (1 - 0.22)))
      s.x = lerp(a.x, b.x, k)
      s.z = lerp(a.z, b.z, k)
      s.yaw = a.yaw + wrap(b.yaw - a.yaw) * k
      s.y = lerp(a.y || 0, b.y || 0, k)
    }
    if (this.clones?.length) {
      const on = clamp(1 - Math.abs(T - CH.accounts) * 1)
      this.clones.forEach((s, i) => {
        const k = clamp((on - 0.28 - i * 0.09) / 0.36)
        const e = this.clonePos[i]
        s.x = e.x
        s.z = e.z
        s.yaw = e.yaw
        const dy = (1 - (1 - (1 - k)) ** 1) ** 2 * 3.4
        const was = s.y
        s.y = dy
        s.group.visible = k > 0.001
        if (was > 0.02 && dy <= 0.02 && !s.landed) {
          s.landed = true
          s.vp += 1.5
        }
        if (dy > 0.3) {
          s.landed = false
        }
      })
    }
    for (const s of Object.values(this.boards)) {
      // the board comes down turning, and lands facing you
      const mine = s === this.boards[this.boardKind],
        k = mine ? smooth(clamp((1 - Math.abs(T - CH.app) - 0.28) / 0.5)) : 0,
        e = this.boardPos
      s.x = e.x
      s.z = e.z
      s.y = (1 - k) ** 2 * 3.8
      s.yaw = e.yaw + (1 - k) * (T < CH.app ? -1.5 : 1.5)
      s.group.visible = k > 0.001
      if (s.y < 0.02 && !s.landed) {
        s.landed = true
        s.vp += 0.5
      }
      if (s.y > 0.3) {
        s.landed = false
      }
    }
  }
  all() {
    return [...Object.values(this.stand), ...(this.clones || []), ...Object.values(this.boards)]
  }
  poke(s, fx, fy, at) {
    s.vp += fy
    s.vt += fx * 0.9
    s.vr += fx * 0.35
    s.run = 0.001
    s.AU.uRunAt.value = at ?? 0.3
    this.kick?.()
  }
  step(dt) {
    // physics; returns true while anything still moves
    let live = false
    for (const s of this.all()) {
      const sub = 3,
        h = dt / sub
      for (let i = 0; i < sub; i++) {
        // a plate in a slot: stiff, lightly damped, heavier the further it leans
        s.vp += (-190 * (s.pitch - s.bow) - 3.7 * s.vp) * h
        s.pitch += s.vp * h
        s.vr += (-260 * s.roll - 5 * s.vr) * h
        s.roll += s.vr * h
        s.vt += (-95 * s.twist - 4.6 * s.vt) * h
        s.twist += s.vt * h
      }
      if (s.turn !== undefined) {
        for (let i = 0; i < 3; i++) {
          s.vturn += (38 * (s.turnTo - s.turn) - 9.4 * s.vturn) * h
          s.turn += s.vturn * h
        }
        if (Math.abs(s.turnTo - s.turn) > 1e-3 || Math.abs(s.vturn) > 0.01) {
          live = true
        } else {
          s.turn = s.turnTo
          s.vturn = 0
        }
      }
      s.pitch = clamp(s.pitch, -0.42, 0.42)
      s.bow += (s.bowTo - s.bow) * Math.min(1, dt * 7)
      if (s.run > 0) {
        s.run += dt * 1.15
        if (s.run >= 1) {
          s.run = 0
        }
        live = true
      }
      if (
        Math.abs(s.pitch - s.bow) > 8e-4 ||
        Math.abs(s.vp) > 0.011 ||
        Math.abs(s.roll) > 1e-3 ||
        Math.abs(s.twist) > 1e-3 ||
        Math.abs(s.vt) > 0.011 ||
        Math.abs(s.bow - s.bowTo) > 1.5e-3
      ) {
        live = true
      }
    }
    for (let i = 0; i < 6; i++) {
      const d = this.litTo[i] - this.lit[i]
      if (Math.abs(d) > 0.004) {
        this.lit[i] += d * Math.min(1, dt * 6)
        live = true
      }
    }
    return live
  }
  camera() {
    const v = this.view,
      c = this.cam,
      e = v.el * D,
      a = v.az * D
    const tgt = new V3(v.x, v.y, v.z)
    c.position.set(
      v.x + Math.sin(a) * Math.cos(e) * v.dist,
      v.y + Math.sin(e) * v.dist,
      v.z + Math.cos(a) * Math.cos(e) * v.dist
    )
    const roll = (v.el - 74) / 16
    c.up.set(0, 1, 0)
    if (v.el > 74) {
      c.up
        .set(-Math.sin(a) * clamp(roll), 1 - clamp(roll) * 0.999, -Math.cos(a) * clamp(roll))
        .normalize()
    }
    c.lookAt(tgt)
    c.fov = v.fov
    c.aspect = this.w / this.h
    c.near = Math.max(0.5, v.dist - 8)
    c.far = v.dist + 14
    c.updateProjectionMatrix()
    c.projectionMatrix.elements[8] -= v.sx * 2
    c.projectionMatrix.elements[9] -= v.sy * 2
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    this.VP = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    this.U.uCam.value.copy(c.position)
    this.PU.uNF.value.set(c.near, c.far)
    this.PU.uFocus.value = v.focus
    this.PU.uBlur.value = (v.blur * this.h * this.dpr) / 900
    if (this.halo) {
      this.halo.position.y = 2.35 + 0.2 * clamp((v.el - 20) / 34) * clamp((80 - v.el) / 20)
    }
    // screen px from world
    const vw = this.w / 2,
      vh = this.h / 2
    this.SM = new THREE.Matrix4()
      .set(vw, 0, 0, vw, 0, -vh, 0, vh, 0, 0, 0, 0, 0, 0, 0, 1)
      .multiply(this.VP)
  }
  screen(x, y, z) {
    const p = new THREE.Vector4(x, y, z, 1).applyMatrix4(this.SM)
    return [p.x / p.w, p.y / p.w, p.w]
  }
  /** A DOM sheet lying on the table: `k` world units per css px, origin at its centre. */
  /** The four corners, on screen, of a sheet lying on the table. */
  corners(w, h, x, z, yaw, k, y = 0.006) {
    const c = Math.cos(yaw),
      n = Math.sin(yaw),
      a = (w / 2) * k,
      b = (h / 2) * k
    return [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b]
    ].map(([p, q]) => this.screen(x + p * c + q * n, y, z - p * n + q * c))
  }
  sheet(w, h, x, z, yaw, k, y = 0.006, tilt = 0) {
    const m = new THREE.Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new THREE.Matrix4().makeRotationY(yaw))
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + tilt))
      .multiply(new THREE.Matrix4().makeScale(k, -k, k))
      .multiply(new THREE.Matrix4().makeTranslation(-w / 2, -h / 2, 0))
    const e = new THREE.Matrix4().multiplyMatrices(this.SM, m).elements
    const n = 1 / e[15]
    const r = [
      e[0] * n,
      e[1] * n,
      0,
      e[3] * n,
      e[4] * n,
      e[5] * n,
      0,
      e[7] * n,
      0,
      0,
      1,
      0,
      e[12] * n,
      e[13] * n,
      0,
      1
    ]
    return `matrix3d(${r.map((q) => (Math.abs(q) < 1e-9 ? 0 : +q.toPrecision(8))).join(',')})`
  }
  render() {
    const cp = this.cam.position
    const list = this.all().filter((s) => s.group.visible)
    for (const s of list) {
      s.group.position.set(s.x, s.y || 0, s.z)
      s.group.rotation.y = s.yaw + s.twist + (s.turn || 0)
      // it rocks on the edge of its base, so the foot lifts on the far side
      const p = s.pitch,
        br = s.baseR * 0.9
      const rock = p * 0.32
      s.body.rotation.set(p + (s.lean || 0) * Math.cos(s.turn || 0), 0, -s.roll * 0.5)
      s.body.position.set(0, s.baseH, 0)
      const pivot = Math.sign(rock) * br
      s.base.rotation.x = rock
      s.base.position.set(0, Math.abs(Math.sin(rock)) * br, pivot * (1 - Math.cos(rock)))
      s.body.position.y += Math.abs(Math.sin(rock)) * br
      s.AU.uRun.value = s.run
      s.group.updateMatrixWorld(true)
      s.mirror.matrix.copy(new THREE.Matrix4().makeScale(1, -1, 1)).multiply(s.body.matrixWorld)
      s.mirror.matrixWorldNeedsUpdate = true
      s.mirror.visible = true
      s.d = (s.x - cp.x) ** 2 + (s.z - cp.z) ** 2
      const up = clamp((s.y || 0) / 1.6)
      s.shadow.material.uniforms.uK.value = 0.5 * (1 - up)
      s.contact.visible = up < 0.5
    }
    for (const s of [...(this.clones || []), ...Object.values(this.boards)]) {
      s.mirror.visible = s.group.visible
    }
    list
      .sort((a, b) => b.d - a.d)
      .forEach((s, i) => {
        const o = 20 + i * 10
        s.base.children.forEach((m) => {
          m.renderOrder = o
        })
        s.back.renderOrder = o + 1
        s.prints.forEach((m) => {
          m.renderOrder = o + 2
        })
        s.front.renderOrder = o + 3
        if (s.id === 'artoria') {
          this.haloMeshes?.forEach((m) => {
            m.renderOrder = o + 4
          })
        }
      })
    this.seatU.uAng.value = this.angle
    KNIGHTS.forEach((k, i) => {
      this.stand[k].baseMat.uniforms.uLitB.value = this.lit[i]
      if (this.beads) {
        this.beads[i].material.uniforms.uL.value = this.haloLit[i]
      }
    })
    this.r.setRenderTarget(this.rtA)
    this.r.render(this.scene, this.cam)
    if (this.PU.uBlur.value > 0.01) {
      this.quad.material = this.mGather
      this.r.setRenderTarget(this.rtB)
      this.r.render(this.pScene, this.pCam)
      this.quad.material = this.mFill
      this.r.setRenderTarget(this.rtC)
      this.r.render(this.pScene, this.pCam)
    }
    this.quad.material = this.mOut
    this.r.setRenderTarget(null)
    this.r.render(this.pScene, this.pCam)
  }
}
