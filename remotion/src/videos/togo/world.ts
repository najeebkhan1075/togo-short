// Togo the Sled Dog (1925 serum run to Nome): Alaska snow trail, sled
// teams, Norton Sound sea ice, Nome cabins, serum crate, relay-baton
// analogy, Balto's Central Park statue, Togo's Seward Park statue (2001).
// update(id,f,camera) poses all (pure). Bridge look values unchanged:
// day az75/el48, golden az6/el7 (lights.ts presets, no per-shot override).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

type Dog = { g: THREE.Group; legs: THREE.Group[]; tail: THREE.Group; head: THREE.Group };
export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private snowSet = new THREE.Group(); private iceSet = new THREE.Group(); private parkSet = new THREE.Group();
  private statue = new THREE.Group(); private statueDog: any = null; private bunting = new THREE.Group();
  private bigCrate = new THREE.Group(); private baton = new THREE.Group();
  private pressCam = new THREE.Group(); private lantern = new THREE.Group(); private thermo = new THREE.Group();
  private flashBulb: THREE.Mesh | null = null;
  private team: any = null; private team2: any = null; private hero: any = null;
  private snow: THREE.Mesh[] = []; private confetti: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const snowM = M("snow", "#eef3fa"), snowShade = M("snowShade", "#d7e4f2"), trailM = M("trail", "#c9d9ec");
    const iceM = M("seaIce", "#bcd9ea"), iceDeep = M("iceDeep", "#7fb2d4"), crackM = M("crack", "#2e5a7d");
    const pineM = M("pine", "#2e5a44"), pine2 = M("pine2", "#38684e"), trunkM = M("trunk", "#5a4230");
    const bronze = M("bronze", "#6b5636"), bronzeD = M("bronzeD", "#54432a");
    const grassM = M("parkGrass", "#6a9a4e"), pathM = M("parkPath", "#d8c9a8");
    const glowWin = new THREE.MeshBasicMaterial({ color: "#ffd98a" });

    // ---------- dog builder (facing +x, origin at paws) ----------
    const makeDog = (furCol: string, creamCol: string, harnessCol: string, greyMuzzle = false) => {
      const G = new THREE.Group();
      const fur = M("fur" + furCol, furCol), cr = M("furC" + creamCol, creamCol);
      const dark = M("furD" + furCol, "#2e2a26"), pink = M("dogPink", "#d98a96");
      const legs: THREE.Group[] = [];
      G.add(sph(fur, 0.52, -0.1, 0.72, 0, 1.5, 0.92, 0.92)); // body
      G.add(sph(cr, 0.42, 0.34, 0.58, 0.1, 1.0, 0.85, 0.85)); // cream chest
      G.add(sph(fur, 0.4, -0.72, 0.78, 0, 1.0, 0.9, 0.95)); // rump
      const saddle = sph(dark, 0.5, -0.18, 0.86, 0, 1.35, 0.72, 0.9); G.add(saddle); // dark saddle marking
      for (const [lx, lz] of [[0.48, 0.28], [0.48, -0.28], [-0.62, 0.3], [-0.62, -0.3]] as const) {
        const leg = new THREE.Group(); leg.position.set(lx, 0.62, lz);
        leg.add(cyl(fur, 0.11, 0.13, 0.58, 0, -0.28, 0, 10));
        leg.add(sph(cr, 0.14, 0.07, -0.56, 0, 1.3, 0.55, 1)); // paw
        G.add(leg); legs.push(leg);
      }
      const head = new THREE.Group(); head.position.set(0.72, 1.08, 0);
      head.add(sph(fur, 0.44, 0, 0, 0, 1, 0.95, 0.94));
      head.add(sph(cr, 0.3, 0.22, -0.16, 0, 1.05, 0.75, 0.9)); // muzzle base
      const muzzle = mesh(new THREE.ConeGeometry(0.22, 0.72, 12), greyMuzzle ? M("greyMuzzle", "#b8b4ac") : cr, 0.56, -0.14, 0);
      muzzle.rotation.z = -Math.PI / 2 + 0.1; head.add(muzzle);
      head.add(sph(black, 0.09, 0.9, -0.1, 0, 0.8, 0.75, 1)); // nose
      for (const ez of [-0.17, 0.17]) head.add(sph(black, 0.065, 0.38, 0.12, ez, 0.6, 1.2, 1)); // eyes
      for (const ez of [-0.26, 0.26]) { // upright husky ears
        const ear = mesh(new THREE.ConeGeometry(0.14, 0.36, 9), fur, -0.1, 0.46, ez);
        ear.rotation.x = ez > 0 ? -0.18 : 0.18; head.add(ear);
        const inner = mesh(new THREE.ConeGeometry(0.07, 0.22, 8), pink, -0.02, 0.43, ez * 1.05);
        inner.rotation.x = ez > 0 ? -0.18 : 0.18; head.add(inner);
      }
      G.add(head);
      const tail = new THREE.Group(); tail.position.set(-0.92, 0.88, 0);
      let px = 0, py = 0;
      for (let i = 0; i < 4; i++) { // thick husky tail curling over the back
        const a = 0.2 + i * 0.48, nx = px - Math.cos(a) * 0.25, ny = py + Math.sin(a) * 0.25;
        tail.add(cableBetween(fur, V(px, py, 0), V(nx, ny, 0), 0.16 - i * 0.02));
        tail.add(sph(i === 3 ? cr : fur, 0.15 - i * 0.015, nx, ny, 0, 1, 1, 0.9));
        px = nx; py = ny;
      }
      G.add(tail);
      // harness: chest band + back strap
      const band = mesh(new THREE.TorusGeometry(0.46, 0.07, 9, 20), M("harness" + harnessCol, harnessCol), 0.42, 0.72, 0);
      band.rotation.y = Math.PI / 2; band.scale.set(1, 1, 0.95); G.add(band);
      G.add(bx(M("harnessB" + harnessCol, harnessCol), -0.55, 1.08, -0.09, 0.45, 1.2, 0.09));
      G.traverse((o) => { o.frustumCulled = false; });
      return { g: G, legs, tail, head };
    };

    // ---------- sled + team builder (lead dog at +x front) ----------
    const makeTeam = (lead: Dog, mateCols: [string, string][], crateOnSled = true) => {
      const G = new THREE.Group(); const dogs: Dog[] = [lead];
      // sled at back (-x): runners, slats, handlebar, serum crate
      const sled = new THREE.Group(); sled.position.set(-4.6, 0, 0);
      for (const rz of [-0.55, 0.55]) {
        sled.add(bx(wood, -1.7, 0.06, rz - 0.07, 1.7, 0.2, rz + 0.07)); // runner
        const tip = bx(wood, 1.55, 0.14, rz - 0.07, 2.05, 0.5, rz + 0.07); tip.rotation.z = 0.5; sled.add(tip);
        for (const sx of [-1.3, -0.4, 0.5, 1.3]) sled.add(bx(wood, sx - 0.07, 0.2, rz - 0.06, sx + 0.07, 0.62, rz + 0.06));
      }
      for (let i = 0; i < 7; i++) sled.add(bx(planks, -1.55 + i * 0.48, 0.62, -0.68, -1.15 + i * 0.48, 0.76, 0.68));
      for (const hz of [-0.55, 0.55]) {
        const post = cyl(wood, 0.06, 0.07, 1.35, -1.75, 1.1, hz, 8); post.rotation.z = 0.32; sled.add(post);
      }
      const bar = cyl(wood, 0.06, 0.06, 1.3, -1.98, 1.72, 0, 8); bar.rotation.x = Math.PI / 2; sled.add(bar);
      if (crateOnSled) {
        const crate = new THREE.Group(); crate.position.set(0.15, 0.76, 0);
        crate.add(bx(planks, -0.95, 0, -0.62, 0.95, 1.05, 0.62));
        crate.add(bx(wood, -1.0, 1.05, -0.67, 1.0, 1.2, 0.67)); // lid
        for (const cx of [-0.95, 0.82]) crate.add(bx(wood, cx, 0, -0.66, cx + 0.13, 1.2, 0.66));
        crate.add(bx(red, -0.14, 0.28, 0.62, 0.14, 0.82, 0.7)); // red cross, front
        crate.add(bx(red, -0.34, 0.44, 0.62, 0.34, 0.66, 0.7));
        crate.add(bx(cream, -0.62, 0.3, 0.6, -0.4, 0.8, 0.66)); // blank label, no text
        sled.add(crate);
      }
      const blanket = bx(M("sledBlanket", "#8c3b4a"), -1.5, 0.76, -0.6, -0.85, 1.05, 0.6); sled.add(blanket);
      G.add(sled);
      // dogs: lead alone at front, then pairs
      lead.g.position.set(3.6, 0, 0); lead.g.scale.setScalar(1.05); G.add(lead.g);
      const spots: [number, number][] = [[1.7, 0.62], [1.7, -0.62], [-0.1, 0.66], [-0.1, -0.66], [-1.9, 0.7], [-1.9, -0.7]];
      mateCols.forEach(([fc, cc], i) => {
        const d = makeDog(fc, cc, "#3a5a7d");
        d.g.position.set(spots[i][0], 0, spots[i][1]); d.g.scale.setScalar(0.92);
        G.add(d.g); dogs.push(d);
      });
      // gangline + tug lines
      const lineM = M("gangline", "#4a3426");
      G.add(cableBetween(lineM, V(-2.9, 0.85, 0), V(3.1, 0.95, 0), 0.035));
      for (const [sx, sz] of spots) G.add(cableBetween(lineM, V(sx - 0.9, 0.9, sz * 0.4), V(sx - 0.2, 0.95, sz), 0.025));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
      return { g: G, dogs, sled };
    };
    const mateCols: [string, string][] = [["#6e6257", "#e8ddc8"], ["#4a4038", "#f2e6d2"], ["#8a7a68", "#e8ddc8"],
      ["#5a5148", "#f0e4ce"], ["#7a6a58", "#e8ddc8"], ["#453c34", "#eadfc6"]];
    this.team = makeTeam(makeDog("#3d3833", "#f2e6d2", "#c0353a", true), mateCols); // Togo, grey-muzzled veteran
    this.team2 = makeTeam(makeDog("#2e2c30", "#f7f2e4", "#2c4a7c"), mateCols.slice().reverse()); // Balto / relay team
    this.hero = makeDog("#3d3833", "#f2e6d2", "#c0353a", true); this.hero.g.scale.setScalar(1.25); R.add(this.hero.g);

    // ---------- Alaska snow set: trail, pines, mountains, cabins ----------
    {
      const G = this.snowSet;
      const ground = mesh(new THREE.PlaneGeometry(360, 200), snowM, 0, -0.02, -40);
      ground.rotation.x = -Math.PI / 2; ground.castShadow = false; G.add(ground);
      G.add(bx(trailM, -60, 0.0, -1.9, 60, 0.07, 2.6)); // packed sled trail
      for (let i = 0; i < 26; i++) { // paw prints along the trail
        const paw = sph(snowShade, 0.16, -24 + i * 1.9, 0.09, 0.4 + ((i % 2) ? 0.55 : -0.55), 1.25, 0.3, 1);
        paw.castShadow = false; G.add(paw);
      }
      for (let i = 0; i < 18; i++) { // snow drifts
        const d = sph(i % 2 ? snowM : snowShade, 1.6 + ((i * 37) % 10) / 5, -34 + ((i * 61) % 680) / 10, -0.5, -6 - ((i * 43) % 16), 1.7, 0.42, 1);
        d.castShadow = false; G.add(d);
      }
      for (let i = 0; i < 6; i++) { // snowy mountains
        const mt = mesh(new THREE.ConeGeometry(17 + (i % 3) * 5, 15 + (i % 3) * 4, 7),
          M("mount" + (i % 3), ["#8fa8c4", "#7d9ab8", "#9db4cc"][i % 3]), -55 + i * 22, 5.5, -52 - (i % 2) * 10);
        mt.castShadow = false; G.add(mt);
        const cap = mesh(new THREE.ConeGeometry(6.5 + (i % 3) * 2, 6 + (i % 3) * 1.6, 7), snowM, -55 + i * 22, 12.6 + (i % 3) * 2.6, -52 - (i % 2) * 10);
        cap.castShadow = false; G.add(cap);
      }
      const pine = (x: number, z: number, h: number) => {
        const p = new THREE.Group(); p.position.set(x, 0, z);
        p.add(cyl(trunkM, 0.16, 0.24, h * 0.3, 0, h * 0.15, 0, 8));
        for (let k = 0; k < 3; k++) {
          const cone = mesh(new THREE.ConeGeometry(h * (0.34 - k * 0.08), h * 0.42, 10), k % 2 ? pine2 : pineM, 0, h * (0.42 + k * 0.24), 0);
          p.add(cone);
          const sn = mesh(new THREE.ConeGeometry(h * (0.3 - k * 0.08), h * 0.2, 10), snowM, 0, h * (0.52 + k * 0.24), 0);
          sn.castShadow = false; p.add(sn);
        }
        G.add(p);
      };
      for (let i = 0; i < 16; i++) pine(-36 + i * 4.8 + ((i * 29) % 10) / 6, -11 - ((i * 37) % 12), 5.5 + (i % 4) * 1.3);
      for (let i = 0; i < 9; i++) { // foreground drifts so the lower frame is not empty snow
        const d = sph(i % 2 ? snowShade : snowM, 1.5 + ((i * 41) % 10) / 6, -20 + i * 5.1, -0.55, 6.2 + ((i * 29) % 30) / 10, 1.8, 0.4, 1);
        d.castShadow = false; G.add(d);
      }
      pine(-13.5, 5.5, 7.5); pine(14, 6, 8.5); // foreground framing pines
      // cabins (Nome / Nenana): log walls, snow roofs, glowing windows, chimneys
      const cabinCols = ["#8a6a4a", "#7d5f42", "#96754e", "#6e7d8c", "#a87a52", "#7d6a8c"];
      for (let i = 0; i < 6; i++) {
        const x = -21 + i * 8.4, h = 4.2 + ((i * 41) % 3) * 0.8;
        const hg = new THREE.Group(); hg.position.set(x, 0, -15.5 - (i % 2) * 2.5);
        hg.add(bx(M("cabin" + i, cabinCols[i]), -3.0, 0, -2.4, 3.0, h, 2.4));
        for (let ly = 0.7; ly < h; ly += 0.75) hg.add(bx(M("logLine", "#5a4230"), -3.05, ly, 2.38, 3.05, ly + 0.12, 2.46));
        const rf = mesh(new THREE.ConeGeometry(4.5, 2.4, 4), M("cabinRoof" + (i % 2), i % 2 ? "#6b4a3a" : "#8c3b2e"), 0, h + 1.2, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.15, 1, 0.9); hg.add(rf);
        const rfSnow = mesh(new THREE.ConeGeometry(4.65, 1.5, 4), snowM, 0, h + 1.75, 0);
        rfSnow.rotation.y = Math.PI / 4; rfSnow.scale.set(1.15, 1, 0.9); rfSnow.castShadow = false; hg.add(rfSnow);
        hg.add(bx(wood, -0.65, 0, 2.4, 0.65, 2.7, 2.58)); // door
        for (const wx of [-1.9, 1.9]) {
          const win = bx(glowWin, wx - 0.55, h * 0.45, 2.4, wx + 0.55, h * 0.45 + 1.25, 2.54);
          win.castShadow = false; hg.add(win);
          hg.add(bx(wood, wx - 0.07, h * 0.45, 2.54, wx + 0.07, h * 0.45 + 1.25, 2.6));
        }
        hg.add(bx(stone, 1.7, h + 1.4, -0.4, 2.4, h + 3.1, 0.3)); // chimney
        G.add(hg);
      }
      // blank wooden signpost (no labels) + lantern post
      const sign = new THREE.Group(); sign.position.set(7.6, 0, 3.4);
      sign.add(cyl(wood, 0.11, 0.14, 3.6, 0, 1.8, 0, 8));
      const arm1 = bx(planks, -1.5, 2.9, -0.09, 1.3, 3.45, 0.09); sign.add(arm1);
      const arm2 = bx(planks, -1.1, 2.25, -0.09, 1.6, 2.78, 0.09); sign.add(arm2);
      sign.add(sph(snowM, 0.5, 0, 3.7, 0, 1.6, 0.4, 1));
      G.add(sign);
      R.add(G);
    }

    // ---------- Norton Sound sea-ice set ----------
    {
      const G = this.iceSet;
      const ice = mesh(new THREE.PlaneGeometry(380, 220), iceM, 0, -0.02, -45);
      ice.rotation.x = -Math.PI / 2; ice.castShadow = false; G.add(ice);
      for (let i = 0; i < 22; i++) { // pale ice pans
        const pan = sph(i % 2 ? snowM : M("panBlue", "#d4e8f4"), 2.2 + ((i * 41) % 10) / 4,
          -40 + ((i * 67) % 800) / 10, -0.32, -5 - ((i * 47) % 30), 1.6, 0.22, 1);
        pan.castShadow = false; G.add(pan);
      }
      for (let i = 0; i < 14; i++) { // dark cracks zig-zagging across
        const cr = bx(crackM, -1.6, 0.02, -0.14, 1.6, 0.09, 0.14);
        cr.position.set(-26 + i * 4.1, 0, 3.6 - ((i * 37) % 90) / 10);
        cr.rotation.y = ((i * 53) % 10) / 6 - 0.8; cr.castShadow = false; G.add(cr);
      }
      for (let i = 0; i < 16; i++) { // pressure ridges: tilted ice slabs
        const slab = bx(i % 3 ? snowM : iceM, -1.2, 0, -0.32, 1.2, 0.85 + (i % 3) * 0.3, 0.32);
        slab.position.set(-32 + i * 4.3, -0.05, -11 - ((i * 31) % 70) / 10);
        slab.rotation.set(((i * 29) % 10) / 14 - 0.3, i * 0.7, ((i * 43) % 10) / 12 - 0.4);
        G.add(slab);
      }
      for (let i = 0; i < 5; i++) { // far shore hills
        const hill = sph(M("shoreHill" + (i % 2), i % 2 ? "#a8bfd4" : "#93aec6"), 16, -48 + i * 24, -5, -48 - (i % 2) * 8, 1.4, 0.4, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      for (let i = 0; i < 8; i++) { // foreground ice pans + cracks
        const pan = sph(i % 2 ? snowM : M("panBlue2", "#d4e8f4"), 2.0 + ((i * 37) % 10) / 5, -18 + i * 5.3, -0.34, 6.4 + ((i * 31) % 28) / 10, 1.6, 0.2, 1);
        pan.castShadow = false; G.add(pan);
        const cr = bx(crackM, -1.5, 0.02, -0.12, 1.5, 0.08, 0.12);
        cr.position.set(-15 + i * 4.6, 0, 5.2 + ((i * 43) % 24) / 10); cr.rotation.y = i * 0.6; cr.castShadow = false; G.add(cr);
      }
      // big thermometer prop (minus thirty)
      const TH = this.thermo; TH.position.set(5.6, 0, 2.2); TH.scale.setScalar(0.92); TH.rotation.z = 0.06;
      TH.add(bx(wood, -0.55, 0, -0.16, 0.55, 5.4, 0.16));
      TH.add(cyl(white, 0.3, 0.3, 4.3, 0, 2.85, 0.22, 14));
      TH.add(cyl(red, 0.17, 0.17, 1.15, 0, 1.3, 0.24, 12)); // mercury sunk low
      TH.add(sph(red, 0.44, 0, 0.62, 0.24));
      for (let i = 0; i < 6; i++) TH.add(bx(black, 0.34, 1.1 + i * 0.72, 0.2, 0.52, 1.18 + i * 0.72, 0.26));
      TH.traverse((o) => { o.frustumCulled = false; });
      G.add(TH);
      R.add(G);
    }

    // ---------- New York park set: grass, skyline, pedestal + bronze statue ----------
    {
      const G = this.parkSet;
      const grass = mesh(new THREE.PlaneGeometry(360, 200), grassM, 0, -0.02, -40);
      grass.rotation.x = -Math.PI / 2; grass.castShadow = false; G.add(grass);
      G.add(bx(pathM, -50, 0.0, 2.2, 50, 0.07, 6.4)); // park path
      for (let i = 0; i < 14; i++) { // skyline towers
        const h = 13 + ((i * 53) % 16), x = -52 + i * 8;
        const tw = bx(M("tower" + (i % 4), ["#8c9bab", "#a8b4c2", "#7d8c9a", "#b8a894"][i % 4]), x - 2.6, 0, -46 - (i % 3) * 5, x + 2.6, h, -40 - (i % 3) * 5);
        tw.castShadow = false; G.add(tw);
        for (let wy = 2.4; wy < h - 1; wy += 2.6) for (const wx of [-1.4, 0.2, 1.6]) {
          const win = bx(i % 3 ? glassSolid : glowWin, x + wx - 0.42, wy, -39.9 - (i % 3) * 5, x + wx + 0.42, wy + 1.3, -39.8 - (i % 3) * 5);
          win.castShadow = false; G.add(win);
        }
      }
      const leafTree = (x: number, z: number, h: number, col: string) => {
        const p = new THREE.Group(); p.position.set(x, 0, z);
        p.add(cyl(trunkM, 0.2, 0.32, h * 0.45, 0, h * 0.22, 0, 9));
        p.add(sph(M("leaf" + col, col), h * 0.34, 0, h * 0.78, 0, 1, 0.92, 1));
        p.add(sph(M("leafB" + col, col), h * 0.26, h * 0.24, h * 0.62, 0.3, 1, 0.9, 1));
        p.add(sph(M("leafC" + col, col), h * 0.24, -h * 0.26, h * 0.66, -0.2, 1, 0.9, 1));
        G.add(p);
      };
      const leafCols = ["#4a7d3a", "#5d8c42", "#3e6d34", "#6a9a4e"];
      for (let i = 0; i < 12; i++) leafTree(-34 + i * 6.2 + ((i * 29) % 10) / 7, -12 - ((i * 37) % 11), 6 + (i % 4) * 1.4, leafCols[i % 4]);
      leafTree(-13, 6.5, 8.5, leafCols[1]); leafTree(13.5, 7, 9.5, leafCols[0]);
      for (const bxPos of [-7.5, 7.5]) { // benches + lamps
        const bench = new THREE.Group(); bench.position.set(bxPos, 0, 4.6);
        bench.add(bx(wood, -1.7, 0.62, -0.45, 1.7, 0.78, 0.45));
        bench.add(bx(wood, -1.7, 1.15, -0.55, 1.7, 1.62, -0.38));
        for (const lx of [-1.4, 1.4]) bench.add(bx(steelD, lx - 0.1, 0, -0.4, lx + 0.1, 0.62, 0.4));
        G.add(bench);
        const lamp = new THREE.Group(); lamp.position.set(bxPos * 1.45, 0, 2.6);
        lamp.add(cyl(steelD, 0.09, 0.13, 4.6, 0, 2.3, 0, 9));
        const bulb = sph(glowWin, 0.42, 0, 4.85, 0); bulb.castShadow = false; lamp.add(bulb);
        lamp.add(mesh(new THREE.ConeGeometry(0.62, 0.55, 12), steelD, 0, 5.35, 0));
        G.add(lamp);
      }
      // pedestal + bronze sled-dog statue (Balto in Central Park / Togo in Seward Park)
      const ST = this.statue;
      ST.add(bx(stone, -3.6, 0, -2.6, 3.6, 0.7, 2.6));
      ST.add(bx(M("pedestal", "#a89a82"), -2.9, 0.7, -2.0, 2.9, 2.5, 2.0));
      ST.add(bx(cream, -3.2, 2.5, -2.3, 3.2, 2.85, 2.3));
      ST.add(bx(bronze, -1.3, 1.15, 2.0, 1.3, 1.95, 2.14)); // blank bronze plaque, no text
      const sd = makeDog("#6b5636", "#7d6844", "#54432a");
      sd.g.position.set(0, 2.85, 0); sd.g.scale.setScalar(1.75); sd.g.rotation.y = -0.32;
      ST.add(sd.g); this.statueDog = sd;
      // bunting for the unveiling
      const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
      for (const bz of [-6.5, 5.5]) for (let i = 0; i < 22; i++) {
        const bxPos = -15 + i * 1.42, sag = Math.sin((i / 21) * Math.PI) * -0.85;
        const tri = mesh(new THREE.ConeGeometry(0.3, 0.68, 3), M("bunt" + (i % 4), buntCols[i % 4]), bxPos, 8.6 + sag, bz);
        tri.rotation.x = Math.PI; tri.scale.z = 0.18; this.bunting.add(tri);
      }
      for (const px of [-15.5, 15.5]) for (const pz of [-6.5, 5.5]) this.bunting.add(cyl(steelD, 0.09, 0.11, 8.7, px, 4.35, pz));
      this.bunting.traverse((o) => { o.frustumCulled = false; }); R.add(this.bunting);
      ST.traverse((o) => { o.frustumCulled = false; });
      R.add(ST);
      R.add(G);
    }

    // ---------- props: big serum crate, relay baton, press camera, lantern ----------
    {
      const CR = this.bigCrate;
      CR.add(bx(planks, -1.35, 0, -0.95, 1.35, 1.6, 0.95));
      CR.add(bx(wood, -1.45, 1.6, -1.05, 1.45, 1.85, 1.05));
      for (const cx of [-1.35, 1.18]) CR.add(bx(wood, cx, 0, -1.0, cx + 0.17, 1.85, 1.0));
      CR.add(bx(red, -0.2, 0.42, 0.95, 0.2, 1.28, 1.06));
      CR.add(bx(red, -0.5, 0.68, 0.95, 0.5, 1.02, 1.06));
      CR.add(bx(cream, -1.05, 0.5, 0.93, -0.68, 1.2, 1.0)); // blank label
      for (let i = 0; i < 3; i++) { // serum bottles peeking from a second open crate
        const bot = cyl(glassSolid, 0.24, 0.28, 0.85, -0.7 + i * 0.7, 2.15, 0, 12); CR.add(bot);
        CR.add(cyl(red, 0.13, 0.13, 0.22, -0.7 + i * 0.7, 2.66, 0, 10));
      }
      CR.traverse((o) => { o.frustumCulled = false; }); R.add(CR);
      const BA = this.baton;
      const bat = cyl(red, 0.3, 0.3, 2.6, 0, 0, 0, 16); bat.rotation.z = Math.PI / 2; BA.add(bat);
      for (const ex of [-1.15, 1.15]) { const cap = cyl(white, 0.33, 0.33, 0.4, ex, 0, 0, 16); cap.rotation.z = Math.PI / 2; BA.add(cap); }
      BA.add(bx(red, -0.14, -0.55, 0.26, 0.14, 0.05, 0.36)); // little cross tag
      BA.add(bx(red, -0.32, -0.36, 0.26, 0.32, -0.14, 0.36));
      BA.traverse((o) => { o.frustumCulled = false; }); R.add(BA);
      const CAM = this.pressCam;
      CAM.add(bx(black, -0.95, 1.55, -0.7, 0.95, 3.1, 0.7)); // bellows camera body
      CAM.add(bx(M("camWood", "#6b4a2e"), -1.05, 1.45, -0.78, 1.05, 1.62, 0.78));
      const lens = cyl(steelD, 0.42, 0.52, 0.8, 0, 2.35, 1.05, 16); lens.rotation.x = Math.PI / 2; CAM.add(lens);
      CAM.add(sph(glassSolid, 0.34, 0, 2.35, 1.42, 1, 1, 0.4));
      const flashDish = mesh(new THREE.ConeGeometry(0.62, 0.5, 14), M("flashDish", "#d8dde2"), 1.15, 3.45, 0.4);
      flashDish.rotation.x = -Math.PI / 2.4; CAM.add(flashDish);
      const flashBulb = sph(new THREE.MeshBasicMaterial({ color: "#ffffff" }), 0.3, 1.15, 3.45, 0.75);
      flashBulb.castShadow = false; CAM.add(flashBulb); this.flashBulb = flashBulb;
      for (const [lx, lz] of [[-0.8, -0.5], [0.8, -0.5], [0, 0.85]] as const) {
        const leg = cyl(wood, 0.07, 0.09, 1.9, lx * 0.8, 0.8, lz * 0.8, 8);
        leg.rotation.z = lx * 0.35; leg.rotation.x = -lz * 0.3; CAM.add(leg);
      }
      CAM.traverse((o) => { o.frustumCulled = false; }); R.add(CAM);
      const LN = this.lantern;
      LN.add(cyl(steelD, 0.34, 0.42, 0.18, 0, 0.09, 0, 14));
      const glowBall = sph(glowWin, 0.34, 0, 0.52, 0); glowBall.castShadow = false; LN.add(glowBall);
      LN.add(mesh(new THREE.ConeGeometry(0.5, 0.42, 14), steelD, 0, 0.98, 0));
      const handle = mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 18, Math.PI), steelD, 0, 1.16, 0); LN.add(handle);
      LN.traverse((o) => { o.frustumCulled = false; }); R.add(LN);
      // snowfall
      for (let i = 0; i < 70; i++) {
        const fl = sph(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85 }),
          0.07 + ((i * 37) % 10) / 90, 0, 0, 0);
        fl.castShadow = false; fl.layers.set(NOINK); this.snow.push(fl); R.add(fl);
      }
      // confetti for the statue unveiling
      const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
      for (let i = 0; i < 30; i++) {
        const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22),
          new THREE.MeshBasicMaterial({ color: buntCols[i % 4], side: THREE.DoubleSide }));
        cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK);
        this.confetti.push(cf); R.add(cf);
      }
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el); // locked presets: day 75/48, golden 6/7
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = true;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    const parkSecondHalf = id === 12 && tau >= 48.6;
    this.snowSet.visible = [1, 2, 3, 4, 5, 6, 9, 10, 11, 13].includes(id) || (id === 12 && !parkSecondHalf);
    this.iceSet.visible = id === 7 || id === 8;
    this.parkSet.visible = [14, 15].includes(id) || parkSecondHalf || (id === 9 && tau >= 35.129);
    if (id === 9 && tau >= 35.129) this.snowSet.visible = false;
    this.statue.visible = [1, 13, 14, 15].includes(id) || parkSecondHalf || (id === 9 && tau >= 35.129);
    this.bunting.visible = [14, 15].includes(id) || parkSecondHalf;
    this.team.g.visible = false; this.team2.g.visible = false; this.hero.g.visible = false;
    this.bigCrate.visible = false; this.baton.visible = false;
    this.pressCam.visible = false; this.lantern.visible = false;
    this.thermo.visible = id === 7;

    // ---- dog / team animation helpers ----
    const runDog = (d: Dog, speed: number, amp = 0.55) => {
      d.legs.forEach((leg, i) => { leg.rotation.z = Math.sin(t * speed + (i % 2) * Math.PI + (i > 1 ? 0.7 : 0)) * amp; });
      d.tail.rotation.z = Math.sin(t * 3.4) * 0.16;
      d.head.rotation.y = Math.sin(t * 1.3) * 0.14;
      d.head.rotation.z = Math.sin(t * speed) * 0.05;
    };
    const idleDog = (d: Dog) => {
      d.legs.forEach((leg) => { leg.rotation.z *= 0.2; });
      d.tail.rotation.z = Math.sin(t * 4.2) * 0.3;
      d.head.rotation.y = Math.sin(t * 1.1) * 0.24;
    };
    const teamAt = (tm: { g: THREE.Group; dogs: Dog[] }, x: number, z: number, yaw: number, running: boolean, speed = 9) => {
      tm.g.visible = true;
      tm.g.position.set(x, running ? Math.abs(Math.sin(t * speed)) * 0.09 : 0, z);
      tm.g.rotation.set(0, yaw, 0);
      tm.dogs.forEach((d, i) => {
        if (running) { runDog(d, speed + i * 0.35); d.g.position.y = Math.abs(Math.sin(t * speed + i * 1.3)) * 0.14; }
        else { idleDog(d); d.g.position.y = 0; }
      });
    };
    const heroAt = (x: number, y: number, z: number, yaw: number, running: boolean, sc = 1.25) => {
      this.hero.g.visible = true;
      this.hero.g.position.set(x, y + (running ? Math.abs(Math.sin(t * 9)) * 0.16 : 0), z);
      this.hero.g.rotation.set(0, yaw, 0);
      this.hero.g.scale.setScalar(sc);
      if (running) runDog(this.hero, 9); else idleDog(this.hero);
    };

    if (id === 1) { // hook: Togo's team charges past; bronze statue waits behind (another dog got it)
      const run = smooth((tau - 0.2) / 3.6);
      teamAt(this.team, -4.4 + run * 4.8, 0.6, -0.06, true, 10);
      this.statue.visible = true; this.parkSet.visible = false;
      this.statue.position.set(7.2, 0, -8.5); this.statue.scale.setScalar(0.75);
    } else if (id === 2) { // Nome, January 1925: worried town, Togo watches
      heroAt(0.2, 0, 2.2, -0.5, false, 1.2);
      this.lantern.visible = true; this.lantern.position.set(-5.4, 0, 1.6); this.lantern.scale.setScalar(1.0);
    } else if (id === 3) { // Nenana: the serum crate, 674 miles from Nome
      this.bigCrate.visible = true;
      const lift = smooth((tau - 11.4) / 1.4);
      this.bigCrate.position.set(-0.4, lift * 0.55, 0.6);
      this.bigCrate.rotation.y = -0.18 + lift * 0.1;
      teamAt(this.team, 4.6, -2.6, 0.12, false);
    } else if (id === 4) { // relay: team after team, crate handed over
      const pass = smooth((tau - 15.2) / 1.6);
      teamAt(this.team, -6.4 + pass * 1.2, -1.6, -0.05, pass < 0.4, 8);
      teamAt(this.team2, 6.6 - pass * 1.2, 1.9, Math.PI + 0.05, pass > 0.75, 8);
      this.bigCrate.visible = true;
      this.bigCrate.scale.setScalar(0.78);
      this.bigCrate.position.set(-1.6 + pass * 3.2, 0.25 + Math.sin(pass * Math.PI) * 0.85, 1.15);
      this.bigCrate.rotation.y = pass * 0.5;
    } else if (id === 5) { // Seppala trusts Togo with the longest leg
      teamAt(this.team, -0.6, 0.4, -0.08, true, 9);
      this.lantern.visible = true; this.lantern.position.set(6.4, 0, 3.4); this.lantern.scale.setScalar(1.3);
    } else if (id === 6) { // twelve years old, a trail veteran (grey muzzle close-up)
      heroAt(-0.7, 0, 1.0, -0.42, false, 1.35);
      teamAt(this.team, -5.8, -3.4, 0.15, false);
      this.lantern.visible = true; this.lantern.position.set(3.9, 0, 2.9); this.lantern.scale.setScalar(1.5);
    } else if (id === 7) { // Norton Sound: twenty exposed miles over sea ice
      const cross = smooth((tau - 24.7) / 4.6);
      teamAt(this.team, -5.5 + cross * 8.5, 0.2, -0.04, true, 10);
    } else if (id === 8) { // one wrong turn in the dark (golden dusk, crack kick)
      const veer = smooth((tau - 30.6) / 2.2);
      teamAt(this.team, -2.5 + veer * 3.4, 0.8 - veer * 1.6, -0.1 - veer * 0.5, true, 9);
      this.lantern.visible = true;
      this.lantern.position.set(-6.2 + veer * 3.4, 1.15, 2.6 - veer * 1.6);
      this.lantern.scale.setScalar(1.45);
    } else if (id === 9) { // luckily ashore / unluckily, cameras for a different dog
      if (tau < 35.129) {
        teamAt(this.team, -1.2, 0.5, -0.06, true, 9);
      } else {
        this.statue.position.set(-1.2, 0, -6.5); this.statue.scale.setScalar(0.8);
        teamAt(this.team2, -0.4, 2.6, -0.35, false);
        this.pressCam.visible = true;
        this.pressCam.position.set(6.6, 0, 3.4); this.pressCam.rotation.y = -0.7; this.pressCam.scale.setScalar(0.78);
        const fl = Math.max(0, 1 - Math.abs(tau - 35.6) * 6);
        if (this.flashBulb) this.flashBulb.scale.setScalar(1 + fl * 2.6);
      }
    } else if (id === 10) { // analogy: relay race, baton of medicine, runners with paws
      const pass = smooth((tau - 39.6) / 1.5);
      heroAt(-2.3 + pass * 1.0, 0, 0.9, -0.25, pass < 0.45, 1.2);
      teamAt(this.team2, 5.9, -2.4, Math.PI - 0.1, pass > 0.7, 8);
      this.baton.visible = true;
      this.baton.scale.setScalar(0.5);
      this.baton.position.set(-0.9 + pass * 3.0, 1.65 + Math.sin(pass * Math.PI) * 0.6, 1.35);
      this.baton.rotation.z = Math.sin(pass * Math.PI) * 0.5;
      this.bigCrate.visible = true; this.bigCrate.scale.setScalar(0.62);
      this.bigCrate.position.set(-5.6, 0, 3.1); this.bigCrate.rotation.y = 0.3;
    } else if (id === 11) { // Balto leads the final miles into Nome
      const arrive = smooth((tau - 42.2) / 3.6);
      teamAt(this.team2, -5.6 + arrive * 6.8, 0.5, -0.05, true, 10);
    } else if (id === 12) { // serum arrives; Balto's Central Park statue
      if (!parkSecondHalf) {
        this.bigCrate.visible = true; this.bigCrate.scale.setScalar(1.0);
        const hand = smooth((tau - 46.8) / 1.4);
        this.bigCrate.position.set(0.6, 0.2 + Math.sin(hand * Math.PI) * 0.5, 1.0);
        this.bigCrate.rotation.y = -0.15;
        teamAt(this.team2, -4.8, -2.8, 0.1, false);
      } else {
        this.statue.position.set(-1.2, 0, -6.0); this.statue.scale.setScalar(0.85);
        this.pressCam.visible = true;
        this.pressCam.position.set(-6.4, 0, 3.2); this.pressCam.rotation.y = 0.65; this.pressCam.scale.setScalar(0.78);
        if (this.flashBulb) this.flashBulb.scale.setScalar(1 + Math.max(0, 1 - Math.abs(tau - 49.4) * 5) * 2.2);
      }
    } else if (id === 13) { // Togo waited seventy-six more years
      heroAt(-0.5, 0, 1.4, -0.45, false, 1.25);
      this.statue.visible = true; this.parkSet.visible = false;
      this.statue.position.set(6.4, 0, -8.5); this.statue.scale.setScalar(0.7);
      this.lantern.visible = true; this.lantern.position.set(-4.2, 0, 3.2); this.lantern.scale.setScalar(1.35);
    } else if (id === 14) { // 2001: Seward Park statue, golden unveiling
      this.statue.position.set(-1.9, 0, -6.2); this.statue.scale.setScalar(0.88);
      heroAt(-4.9, 0, 3.4, -0.7, false, 1.1);
    } else if (id === 15) { // callback: hardest miles done, statue caught up
      this.statue.position.set(1.6, 0, -6.4); this.statue.scale.setScalar(0.85);
      const run = smooth((tau - 58.4) / 3.8);
      teamAt(this.team, -6.5 + run * 7.5, 2.9, -0.04, true, 9);
    }
    this.bigCrate.scale.setScalar(id === 4 ? 0.78 : id === 10 ? 0.62 : 1.0);

    // ---- snowfall / confetti ----
    const snowing = this.snowSet.visible || this.iceSet.visible;
    this.snow.forEach((fl, i) => {
      fl.visible = snowing;
      if (!fl.visible) return;
      const cyc = ((t * 0.09 + i / 70) % 1);
      fl.position.set(-16 + ((i * 61) % 320) / 10 + Math.sin(t * 1.7 + i * 2.1) * 0.7,
        9.5 - cyc * 9.5, -6 + ((i * 37) % 110) / 10);
    });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 14 || id === 15;
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 30) % 1);
      cf.position.set(-9 + ((i * 61) % 180) / 10, 8.2 - cyc * 7.6, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
