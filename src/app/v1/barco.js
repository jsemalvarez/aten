// ATEN · Landing v1: barco en 3D con estilo de plano que se desarma con el scroll.
// Lo arranca el componente Despiece (Despiece.tsx). iniciar() devuelve la función que lo desarma:
// saca los escuchas, frena el cuadro pendiente y libera el WebGL.
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

const INK = 0x1a1a1a;
const ORANGE = 0xff8929;
const DEG = Math.PI / 180;
const WL = -1.2; // línea de flotación
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const lerp = (a, b, t) => a + (b - a) * t;

export function iniciar() {
  const ctl = new AbortController();
  const { signal } = ctl;
  let vivo = true;
  const canvas = document.getElementById('ship3d');
  const overlay = document.getElementById('overlay');
  const track = document.getElementById('despiece');
  const steps = [...document.querySelectorAll('.step')];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (err) {
    document.documentElement.classList.add('no-webgl');
    return () => document.documentElement.classList.remove('no-webgl');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 2.45));
  const sun = new THREE.DirectionalLight(0xffffff, 1.25);
  sun.position.set(5, 10, 7);
  scene.add(sun);

  // ---------- Materiales ----------
  const lineMats = [];
  const lmat = (color, width, extra = {}) => {
    const m = new LineMaterial({ color, linewidth: width, transparent: true, ...extra });
    lineMats.push(m);
    return m;
  };
  const fmat = (color, extra = {}) => new THREE.MeshLambertMaterial({
    color, flatShading: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra,
  });
  const layer = (transparent = false) => ({
    white: fmat(0xffffff, { transparent }),
    gray: fmat(0xe4e3dd, { transparent }),
    dark: fmat(0x505052, { transparent }),
    win: fmat(0xcfcec8, { transparent }),
    edge: lmat(INK, 1.6),
    soft: lmat(0x8d8d91, 1.1),
  });
  const L = { hull: layer(true), deck: layer(), sup: layer(), prop: layer() };
  const E = {
    face: new THREE.MeshBasicMaterial({ color: 0xffe3c8, transparent: true, depthTest: false, side: THREE.DoubleSide }),
    edge: lmat(ORANGE, 2.2, { depthTest: false }),
    cable: lmat(ORANGE, 2.8, { depthTest: false }),
    tpFace: new THREE.MeshBasicMaterial({ color: 0xffcf9e, transparent: true, depthTest: false, side: THREE.DoubleSide }),
    tpEdge: lmat(ORANGE, 3, { depthTest: false }),
  };

  // ---------- Ayudas de modelado ----------
  function part(parent, geom, faceMat, edgeMat, threshold = 20, order = 0) {
    const mesh = new THREE.Mesh(geom, faceMat);
    const edges = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geom, threshold));
    const lines = new LineSegments2(edges, edgeMat);
    mesh.renderOrder = order;
    lines.renderOrder = order + 1;
    mesh.add(lines);
    parent.add(mesh);
    return mesh;
  }
  function boxGeom(x0, x1, y0, y1, z0, z1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return g;
  }
  const box = (parent, ly, x0, x1, y0, y1, z0, z1, tone = 'white') =>
    part(parent, boxGeom(x0, x1, y0, y1, z0, z1), ly[tone], ly.edge);
  function prism(parent, ly, pts, z0, z1, tone = 'white') {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, z0);
    return part(parent, g, ly[tone], ly.edge);
  }
  function cylGeom(r, len, [cx, cy, cz], axis, seg) {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    g.translate(cx, cy, cz);
    return g;
  }
  const cyl = (parent, ly, r, len, c, axis = 'y', seg = 10, tone = 'white') =>
    part(parent, cylGeom(r, len, c, axis, seg), ly[tone], ly.edge, 25);
  const ebox = (parent, x0, x1, y0, y1, z0, z1, tp = false) =>
    part(parent, boxGeom(x0, x1, y0, y1, z0, z1), tp ? E.tpFace : E.face, tp ? E.tpEdge : E.edge, 20, 20);
  const ecyl = (parent, r, len, c, axis = 'y') =>
    part(parent, cylGeom(r, len, c, axis, 10), E.face, E.edge, 25, 20);
  function polyline(parent, pts, mat, order = 0) {
    const flat = [];
    for (let i = 0; i < pts.length - 1; i++) flat.push(...pts[i], ...pts[i + 1]);
    const g = new LineSegmentsGeometry();
    g.setPositions(flat);
    const l = new LineSegments2(g, mat);
    l.renderOrder = order;
    parent.add(l);
    return l;
  }

  // ---------- Grupos (piezas del despiece) ----------
  const G = {
    hull: new THREE.Group(), deck: new THREE.Group(), sup: new THREE.Group(),
    mast: new THREE.Group(), prop: new THREE.Group(),
  };
  scene.add(G.hull, G.deck, G.sup, G.prop);
  G.sup.add(G.mast);

  // ---------- Casco (pantoque con quinas, como un plano de líneas) ----------
  const p01 = v => clamp(v, 0, 1);
  const sheer = x => 0.9 + 1.5 * Math.pow(p01((x - 6) / 9), 2);
  const deckY = x => 0.8 * Math.pow(p01((x - 6) / 9), 2);
  const keel = x => (x < -11 ? -3 + 1.6 * Math.pow((-11 - x) / 4, 1.6)
    : x <= 9 ? -3 : -3 + 4.0 * Math.pow((x - 9) / 6, 2.2));
  const hb = x => (x < -9 ? 4 - 0.5 * Math.pow((-9 - x) / 6, 2)
    : x <= 3 ? 4 : Math.max(0.03, 4 * Math.pow(Math.max(0, 1 - Math.pow((x - 3) / 12, 2.2)), 0.75)));
  function section(x) {
    const b = hb(x), s = sheer(x), k = keel(x), h = s - k;
    return [[b, s], [b, k + 0.45 * h], [0.78 * b, k + 0.12 * h], [0, k]];
  }
  function ring(x) {
    const p = section(x);
    return [
      [x, p[0][1], p[0][0]], [x, p[1][1], p[1][0]], [x, p[2][1], p[2][0]], [x, p[3][1], 0],
      [x, p[2][1], -p[2][0]], [x, p[1][1], -p[1][0]], [x, p[0][1], -p[0][0]],
    ];
  }
  {
    const N = 44, M = 7, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (const v of ring(-15 + 30 * i / N)) pos.push(...v);
    for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) {
      const a = i * M + j, b = (i + 1) * M + j, c = (i + 1) * M + j + 1, d = i * M + j + 1;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    part(G.hull, g, L.hull.white, L.hull.edge, 14);

    // Espejo de popa
    const r = ring(-15);
    const shape = new THREE.Shape(r.map(([, y, z]) => new THREE.Vector2(-z, y)));
    const tg = new THREE.ShapeGeometry(shape);
    tg.rotateY(Math.PI / 2);
    tg.translate(-15, 0, 0);
    part(G.hull, tg, L.hull.white, L.hull.edge, 14);

    // Cubierta principal
    const dp = [], di = [];
    const DN = 40;
    for (let i = 0; i <= DN; i++) {
      const x = -14.95 + 29.4 * i / DN, b = hb(x) * 0.965, y = deckY(x);
      dp.push(x, y, b, x, y, -b);
    }
    for (let i = 0; i < DN; i++) { const a = i * 2; di.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
    dg.setIndex(di);
    part(G.hull, dg, L.hull.gray, L.hull.soft, 14);

    // Línea de flotación y cuaderna maestra
    const wl = { s: [], p: [] };
    for (let i = 0; i <= 120; i++) {
      const x = -15 + 30 * i / 120, sec = section(x);
      for (let j = 0; j < 3; j++) {
        const [z0, y0] = sec[j], [z1, y1] = sec[j + 1];
        if ((y0 - WL) * (y1 - WL) <= 0 && y0 !== y1) {
          const t = (WL - y0) / (y1 - y0), z = lerp(z0, z1, t);
          wl.s.push([x, WL, z]); wl.p.push([x, WL, -z]);
          break;
        }
      }
    }
    polyline(G.hull, wl.s, L.hull.soft);
    polyline(G.hull, wl.p, L.hull.soft);
    const ms = ring(-3);
    polyline(G.hull, ms, L.hull.soft);
    polyline(G.hull, ring(7), L.hull.soft);
  }

  // ---------- Superestructura ----------
  {
    const S = L.sup;
    prism(G.sup, S, [[1, 0], [10, 0], [10.6, 2.4], [1, 2.4]], -3.2, 3.2);
    prism(G.sup, S, [[3, 2.4], [9.2, 2.4], [9.9, 4.4], [3, 4.4]], -2.8, 2.8);
    box(G.sup, S, 2.6, 10.3, 4.4, 4.62, -3.1, 3.1);
    for (let x = 3.5; x < 8.8; x += 1.25) {
      box(G.sup, S, x, x + 0.8, 3.15, 3.95, 2.8, 2.86, 'win');
      box(G.sup, S, x, x + 0.8, 3.15, 3.95, -2.86, -2.8, 'win');
    }
    for (let x = 2; x < 9; x += 1.6) {
      box(G.sup, S, x, x + 0.7, 1.2, 1.75, 3.2, 3.26, 'win');
      box(G.sup, S, x, x + 0.7, 1.2, 1.75, -3.26, -3.2, 'win');
    }
    const fw = new THREE.Mesh(boxGeom(-0.04, 0.04, -0.4, 0.4, -2.3, 2.3), S.win);
    fw.position.set(9.6, 3.55, 0);
    fw.rotation.z = -19.3 * DEG;
    G.sup.add(fw);
    // Chimenea
    prism(G.sup, S, [[-2.6, 0], [-0.6, 0], [-0.9, 3.6], [-2.8, 3.95]], -0.9, 0.9);
    box(G.sup, S, -2.75, -0.85, 3.0, 3.35, -0.95, 0.95, 'dark');
    // Balsas salvavidas
    cyl(G.sup, S, 0.35, 1.1, [1.8, 2.75, 2.6], 'x', 8);
    cyl(G.sup, S, 0.35, 1.1, [1.8, 2.75, -2.6], 'x', 8);
    // Mástil y radar
    const M = L.sup;
    box(G.mast, M, 6.35, 6.65, 4.62, 9.8, -0.15, 0.15);
    box(G.mast, M, 6.42, 6.58, 8.7, 8.86, -1.4, 1.4);
    box(G.mast, M, 5.2, 7.8, 7.3, 7.5, -0.18, 0.18, 'dark');
    box(G.mast, M, 6.4, 6.6, 6.9, 7.3, -0.2, 0.2);
  }

  // ---------- Equipos de cubierta ----------
  {
    const D = L.deck;
    // Pórtico de popa
    box(G.deck, D, -14.1, -13.6, 0, 6.4, 2.95, 3.45);
    box(G.deck, D, -14.1, -13.6, 0, 6.4, -3.45, -2.95);
    box(G.deck, D, -14.25, -13.45, 6.4, 6.95, -3.7, 3.7, 'dark');
    // Tambor de red
    cyl(G.deck, D, 1.25, 4.4, [-10.6, 1.55, 0], 'z', 12);
    box(G.deck, D, -11.0, -10.2, 0, 0.6, 2.3, 2.6, 'gray');
    box(G.deck, D, -11.0, -10.2, 0, 0.6, -2.6, -2.3, 'gray');
    // Guinches de arrastre
    box(G.deck, D, -7.6, -5.4, 0, 0.35, -2.7, 2.7, 'gray');
    cyl(G.deck, D, 0.75, 1.9, [-6.5, 1.1, 1.5], 'z', 10);
    cyl(G.deck, D, 0.75, 1.9, [-6.5, 1.1, -1.5], 'z', 10);
    // Escotilla de bodega
    box(G.deck, D, -3.6, -2.2, 0, 0.45, -1.0, 1.0, 'gray');
    box(G.deck, D, 11.0, 12.0, deckY(11.5), deckY(11.5) + 0.45, -0.8, 0.8, 'gray');
    // Palo de proa
    box(G.deck, D, 12.4, 12.65, deckY(12.5), 6.5, -0.12, 0.12);
    box(G.deck, D, 12.45, 12.6, 5.4, 5.52, -1.1, 1.1);
  }

  // ---------- Propulsión ----------
  {
    const P = L.prop;
    box(G.prop, P, -9.2, -4.4, -2.6, -0.95, -1.3, 1.3, 'gray');
    for (let x = -8.9; x < -4.7; x += 0.7) box(G.prop, P, x, x + 0.5, -0.95, -0.6, -0.5, 0.5);
    cyl(G.prop, P, 0.7, 0.35, [-9.4, -1.75, 0], 'x', 12);
    box(G.prop, P, -10.6, -9.6, -2.5, -1.2, -0.8, 0.8, 'gray');
    const shaft = new THREE.CylinderGeometry(0.16, 0.16, 4.2, 8);
    shaft.rotateZ(Math.PI / 2 + Math.atan2(0.55, 4.0));
    shaft.translate(-12.6, -2.2, 0);
    part(G.prop, shaft, P.white, P.edge, 25);
    cyl(G.prop, P, 0.32, 0.6, [-14.55, -2.48, 0], 'x', 10, 'dark');
    for (let k = 0; k < 4; k++) {
      const blade = boxGeom(-0.06, 0.06, 0, 1.15, -0.32, 0.32);
      blade.rotateX(k * Math.PI / 2 + 0.4);
      blade.translate(-14.55, -2.48, 0);
      part(G.prop, blade, P.white, P.edge);
    }
    box(G.prop, P, -15.7, -15.0, -3.5, -1.7, -0.11, 0.11);
    box(G.prop, P, -15.45, -15.3, -1.7, -1.2, -0.08, 0.08);
  }

  // ---------- Sistema eléctrico ----------
  ebox(G.hull, -3.8, -2.4, -2.6, -1.6, 1.15, 2.35);   // G1
  ebox(G.hull, -3.8, -2.4, -2.6, -1.6, -2.35, -1.15); // G2
  ebox(G.hull, -1.7, -0.9, -2.4, -0.6, 2.5, 3.1, true); // TP
  ebox(G.hull, -1.6, -0.3, -2.65, -2.25, -0.6, 0.6);  // baterías
  ecyl(G.hull, 0.35, 0.7, [9.5, -2.3, 0], 'y');       // bomba de achique de proa
  ebox(G.deck, -6.9, -6.1, 0, 0.9, 2.75, 3.35);       // motor de guinche
  ebox(G.deck, -14.0, -13.7, 6.95, 7.25, 3.0, 3.3);   // luz del pórtico
  ebox(G.deck, 12.38, 12.68, 6.5, 6.8, -0.15, 0.15);  // luz de tope
  ebox(G.sup, 2.2, 2.9, 0.9, 1.9, 2.55, 3.1);         // tablero seccional del puente

  // Recorridos de cable (h casco, d cubierta, s superestructura, m mástil)
  const CABLES = [
    [[-3.1, -1.6, 1.75, 'h'], [-3.1, -1.25, 1.75, 'h'], [-1.7, -1.25, 2.8, 'h']],
    [[-3.1, -1.6, -1.75, 'h'], [-3.1, -1.25, -1.75, 'h'], [-3.1, -1.25, 1.75, 'h']],
    [[-1.3, -2.4, 2.6, 'h'], [-1.0, -2.45, 0.6, 'h']],
    [[-1.3, -0.6, 2.8, 'h'], [-1.3, -0.15, 2.8, 'h'], [2.5, -0.15, 2.8, 'h'], [2.5, 0, 2.8, 'h'], [2.5, 0, 2.8, 's'], [2.5, 0.9, 2.8, 's']],
    [[2.6, 1.9, 2.8, 's'], [2.6, 4.4, 2.6, 's'], [6.5, 4.4, 0.3, 's'], [6.5, 4.62, 0.3, 'm'], [6.5, 7.3, 0.25, 'm']],
    [[-1.7, -0.35, 2.9, 'h'], [-6.5, -0.35, 2.9, 'h'], [-6.5, 0, 3.05, 'h'], [-6.5, 0, 3.05, 'd']],
    [[-6.5, -0.35, 2.9, 'h'], [-13.85, -0.35, 2.9, 'h'], [-13.85, 0, 3.2, 'h'], [-13.85, 0, 3.2, 'd'], [-13.85, 6.95, 3.15, 'd']],
    [[-0.9, -1.0, 2.8, 'h'], [9.5, -1.0, 2.0, 'h'], [9.5, -1.95, 2.0, 'h'], [9.5, -1.95, 0.35, 'h']],
    [[9.5, -1.0, 2.0, 'h'], [12.52, 0.2, 0.3, 'h'], [12.52, deckY(12.5), 0.3, 'h'], [12.52, deckY(12.5), 0.3, 'd'], [12.52, 6.5, 0.2, 'd']],
  ];
  const cableGeom = new LineSegmentsGeometry();
  const cableLine = new LineSegments2(cableGeom, E.cable);
  cableLine.renderOrder = 30;
  scene.add(cableLine);

  // Suelo de plano (cuadrícula) a la altura de la flotación
  const grid = new THREE.GridHelper(260, 130, 0x1a1a1a, 0x1a1a1a);
  grid.material.transparent = true;
  grid.material.opacity = 0.07;
  grid.material.depthWrite = false;
  grid.position.y = WL;
  scene.add(grid);

  // ---------- Etapas ----------
  // cam: az (giro alrededor del barco), el (altura), zoom, ox/oy (dónde cae el barco en pantalla), t (punto mirado)
  // m: encuadre en celular (por defecto el barco va en la mitad de arriba, oy 0.29)
  const STAGES = [
    // Portada: de costado y en transparencia, con el sistema eléctrico a la vista.
    // zoom, ox, oy y t los calcula fitHero() según el lugar libre
    { cam: { az: -10, el: 6, zoom: 0.65, ox: 0.226, oy: 0.70, tx: 0, ty: 0.6, tz: 0, fit: 0 }, m: { zoom: 1.15, oy: 0.56 },
      sup: 0, mast: 0, deck: 0, prop: 0, ghost: 1, mech: 0.5, elec: 1, draw: 1, elecDim: 1, cStruct: 0, cSys: 0, focus: 0, tags: 0 },
    // El legajo: la cámara sube, el barco se desarma y queda a la izquierda
    { cam: { az: -32, el: 55, zoom: 0.78, ox: 0.36, oy: 0.55, tx: 0, ty: 1, tz: 0 },
      sup: 6.5, mast: 2.5, deck: 3.2, prop: -6, ghost: 0, mech: 1, elec: 0, draw: 0, elecDim: 1, cStruct: 1, cSys: 0, focus: 0, tags: 0 },
    { cam: { az: 68, el: 16, zoom: 0.89, ox: 0.64, oy: 0.53, tx: 1, ty: 3.6, tz: 0 },
      sup: 7, mast: 2, deck: 3.6, prop: -6, ghost: 1, mech: 0.38, elec: 1, draw: 1, elecDim: 1, cStruct: 0, cSys: 1, focus: 0, tags: 1 },
    { cam: { az: 30, el: 20, zoom: 1.7, ox: 0.33, oy: 0.52, tx: -1.3, ty: -1.2, tz: 2.8 },
      sup: 7, mast: 2, deck: 3.6, prop: -6, ghost: 1, mech: 0.16, elec: 1, draw: 1, elecDim: 0.28, cStruct: 0, cSys: 0, focus: 1, tags: 0 },
    // Cierre: el barco armado, como lámina. zoom, ox, oy y t los calcula fitLaminas()
    { cam: { az: -20, el: 11, zoom: 1, ox: 0.64, oy: 0.56, tx: 0, ty: 0.6, tz: 0, fit: 0 },
      sup: 0, mast: 0, deck: 0, prop: 0, ghost: 0, mech: 1, elec: 1, draw: 1, elecDim: 0.85, cStruct: 0, cSys: 0, focus: 0, tags: 0 },
  ];
  const LAST = STAGES.length - 1;
  const KEYS = Object.keys(STAGES[0]).filter(k => k !== 'cam' && k !== 'm');
  const CKEYS = Object.keys(STAGES[0].cam);

  // ---------- Referencias numeradas (capa SVG sobre el canvas) ----------
  const CALLOUTS = [
    { key: 'cStruct', n: '1', label: 'Superestructura', at: [6, 4.6, 0], g: 's', d: [-150, -38], left: true },
    { key: 'cStruct', n: '2', label: 'Equipos de cubierta', at: [-13.8, 6.7, 0], g: 'd', d: [-70, -40], left: true },
    { key: 'cStruct', n: '3', label: 'Casco', at: [12, 1.5, 0], g: 'h', d: [70, 40] },
    { key: 'cStruct', n: '4', label: 'Propulsión', at: [-9.2, -1.8, 1.3], g: 'p', d: [-80, 50], left: true },
    { key: 'cSys', n: '5', label: 'Generación', at: [-3.1, -2.6, 1.75], g: 'h', d: [-150, 28], left: true, e: true },
    { key: 'cSys', n: '6', label: 'Tablero principal', at: [-1.3, -2.4, 2.8], g: 'h', d: [164, 145], e: true },
    { key: 'cSys', n: '7', label: 'Consumidores', at: [2.55, 1.4, 3.1], g: 's', d: [232, -52], e: true },
  ];
  const TAGS = [
    { key: 'tags', label: 'Por relevar', at: [-6.5, -2.6, 0], g: 'p', d: [-35, 49] },
    { key: 'tags', label: 'Por relevar', at: [6, 4.62, 0], g: 's', d: [186, 104] },
    { key: 'tags', label: 'Por relevar', at: [-10.6, 2.8, 0], g: 'd', d: [-32, -149] },
  ];
  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent = overlay) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.appendChild(n);
    return n;
  };
  for (const c of CALLOUTS) {
    c.g_ = el('g', { class: 'co' + (c.e ? ' co-e' : ' co-s') });
    c.line = el('line', { class: 'leader' }, c.g_);
    c.dot = el('circle', { class: 'anchor', r: 3.5 }, c.g_);
    c.badge = el('circle', { class: 'badge', r: 15 }, c.g_);
    c.num = el('text', { class: 'badge-n' }, c.g_);
    c.num.textContent = c.n;
    c.text = el('text', { class: 'co-label', 'text-anchor': c.left ? 'end' : 'start' }, c.g_);
    // Las partes de la estructura se nombran en el índice de la columna: en el dibujo va solo el número
    c.text.textContent = c.e ? c.label.toUpperCase() : '';
  }
  // Índice del legajo: al pasar por una fila se señala esa parte en el dibujo
  for (const row of document.querySelectorAll('.indice [data-parte]')) {
    const c = CALLOUTS.find(k => k.n === row.dataset.parte);
    const on = (v) => { c.g_.classList.toggle('is-on', v); row.classList.toggle('is-on', v); };
    row.addEventListener('mouseenter', () => on(true), { signal });
    row.addEventListener('mouseleave', () => on(false), { signal });
  }
  for (const t of TAGS) {
    t.g_ = el('g', { class: 'tag' });
    t.rect = el('rect', { x: -66, y: -14, width: 132, height: 28 }, t.g_);
    t.text = el('text', {}, t.g_);
    t.text.textContent = t.label.toUpperCase();
  }
  // Anotaciones de lámina: flotación y escala de eslora (y, en la portada, dos equipos señalados)
  function makeNotes(marks) {
    const N = { g_: el('g', { class: 'hero-ann' }) };
    N.wl = el('line', { class: 'ha-wl' }, N.g_);
    N.wlT = el('text', { class: 'ha-small' }, N.g_);
    N.wlT.textContent = 'FLOTACIÓN';
    N.bar = el('line', { class: 'ha-bar' }, N.g_);
    N.ticks = Array.from({ length: 11 }, () => el('line', { class: 'ha-bar' }, N.g_));
    N.popa = el('text', { class: 'ha-small', 'text-anchor': 'end' }, N.g_);
    N.popa.textContent = 'POPA';
    N.proa = el('text', { class: 'ha-small' }, N.g_);
    N.proa.textContent = 'PROA';
    N.marks = marks.map(m => {
      m.line = el('polyline', { class: 'ha-leader' }, N.g_);
      m.dot = el('circle', { class: 'ha-dot', r: 4.5 }, N.g_);
      m.text = el('text', { class: 'ha-label', 'text-anchor': m.side > 0 ? 'start' : 'end' }, N.g_);
      m.text.textContent = m.label;
      return m;
    });
    return N;
  }
  const HA = makeNotes([
    { at: [-1.3, -1.5, 2.8], side: 1, label: 'TABLERO PRINCIPAL' },
    { at: [-3.1, -2.1, 1.75], side: -1, label: 'GENERACIÓN' },
  ]);
  const HC = makeNotes([]);   // cierre

  const focus = { g_: el('g', { class: 'focus' }) };
  focus.pulse = el('circle', { class: 'pulse', r: 44 }, focus.g_);
  focus.ring = el('circle', { class: 'focus-ring', r: 44 }, focus.g_);
  focus.line = el('line', { class: 'leader focus-leader' }, focus.g_);
  focus.tagG = el('g', {}, focus.g_);
  el('rect', { width: 270, height: 36, class: 'focus-box' }, focus.tagG);
  const ft = el('text', { x: 14, y: 18, class: 'focus-text' }, focus.tagG);
  ft.textContent = 'TP-01 · TABLERO PRINCIPAL';

  // ---------- Cámara ----------
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  let W = 1, H = 1, mobile = false;
  const MARGIN = 56;                     // margen lateral de la página (--m en el CSS)
  const REF_TEXT = (96 + 430) / 1568;     // proporción con la que se ajustaron los encuadres
  const v3 = new THREE.Vector3();
  function applyCamera(c) {
    const az = c.az * DEG, el2 = c.el * DEG;
    const target = new THREE.Vector3(c.tx, c.ty, c.tz);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el2), Math.sin(el2), Math.cos(az) * Math.cos(el2));
    camera.position.copy(target).addScaledVector(dir, 250);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    const aspect = W / H;
    // Los encuadres están pensados para 1568 px de ancho. En pantallas más angostas la columna
    // de texto ocupa más proporción: el barco se corre hacia afuera y se achica un poco.
    let ox = 0.5, oy = c.oy, zoom = c.zoom;
    if (!mobile) {
      const f = (MARGIN + Math.min(430, 0.33 * W)) / W;
      ox = 0.5 + (c.ox - 0.5) * lerp(1, f / REF_TEXT, c.fit);
      zoom *= lerp(1, clamp((1 - f) / (1 - REF_TEXT), 0.75, 1.1), c.fit);
    }
    const fh = (mobile ? 44 : 60) / aspect / zoom;
    const fw = fh * aspect;
    camera.left = -ox * fw;
    camera.right = (1 - ox) * fw;
    camera.top = oy * fh;
    camera.bottom = -(1 - oy) * fh;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // ---------- Láminas (portada y cierre): el barco ocupa el lugar libre bajo el título (.hero-ship) ----------
  const heroStep = steps[0];
  const heroSlot = heroStep.querySelector('.hero-ship');
  const cierreStep = steps[LAST];
  const cierreSlot = cierreStep.querySelector('.hero-ship');
  const HERO_INSET = 84;   // a la izquierda del barco queda lugar para el rótulo de flotación
  const HERO_ANNOT = 44;   // debajo del barco: rótulos de equipos y escala
  const heroCam = new THREE.OrthographicCamera();
  const shipBox = new THREE.Box3();
  function fitLaminas() {
    fitSlot(STAGES[0], heroStep, heroSlot);
    fitSlot(STAGES[LAST], cierreStep, cierreSlot);
  }
  function fitSlot(st, step, slot) {
    const c = st.cam;
    // Contorno del barco armado, visto desde la cámara de la etapa
    for (const g of [G.deck, G.sup, G.mast, G.prop]) g.position.y = 0;
    shipBox.makeEmpty();
    for (const g of [G.hull, G.deck, G.sup, G.prop]) shipBox.expandByObject(g);
    const az = c.az * DEG, el2 = c.el * DEG;
    heroCam.position.set(Math.sin(az) * Math.cos(el2), Math.sin(el2), Math.cos(az) * Math.cos(el2));
    heroCam.up.set(0, 1, 0);
    heroCam.lookAt(0, 0, 0);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(heroCam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(heroCam.quaternion);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    const p = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? shipBox.max.x : shipBox.min.x, i & 2 ? shipBox.max.y : shipBox.min.y, i & 4 ? shipBox.max.z : shipBox.min.z);
      const u = p.dot(right), v = p.dot(up);
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    // Lugar disponible: lo más grande que entre, pegado a la izquierda bajo el nombre.
    // En escritorio se deja margen para las anotaciones de la lámina.
    const inset = mobile ? 0 : HERO_INSET, annot = mobile ? 0 : HERO_ANNOT;
    const sx = step.offsetLeft + slot.offsetLeft + inset, sy = step.offsetTop + slot.offsetTop;
    const sw = slot.offsetWidth - inset, sh = slot.offsetHeight - annot;
    const s = Math.max(1, Math.min(sw / (u1 - u0), sh / (v1 - v0)));   // px por unidad
    const bw = (u1 - u0) * s, bh = (v1 - v0) * s;
    const cx = mobile ? W / 2 : sx + bw / 2;
    const cy = sy + bh / 2 + (sh - bh) * 0.35;   // si sobra alto, queda más cerca del nombre
    const t = right.clone().multiplyScalar((u0 + u1) / 2).addScaledVector(up, (v0 + v1) / 2);
    c.tx = t.x; c.ty = t.y; c.tz = t.z;
    c.zoom = (mobile ? 44 : 60) * s / W;
    c.ox = cx / W; c.oy = cy / H;
    st.m = { zoom: c.zoom, oy: c.oy };
  }

  function toScreen([x, y, z], off) {
    v3.set(x, y + off, z).project(camera);
    return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H];
  }

  // ---------- Interpolación por scroll ----------
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOLD = 0.22, MOVE = 0.62;
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function stateAt(p) {
    const k = Math.min(Math.floor(p), LAST - 1);
    let t = clamp((p - k - HOLD) / MOVE, 0, 1);
    t = reduce ? (t >= 0.5 ? 1 : 0) : ease(t);
    const a = STAGES[k], b = STAGES[k + 1], s = { cam: {} };
    // fit: 1 = el encuadre se adapta a la columna de texto; la portada (0) sigue a la línea naranja
    const camOf = st => (mobile ? { fit: 1, ...st.cam, oy: 0.29, ...st.m } : { fit: 1, ...st.cam });
    const ca = camOf(a), cb = camOf(b);
    for (const key of KEYS) s[key] = lerp(a[key], b[key], t);
    for (const key of CKEYS) s.cam[key] = lerp(ca[key], cb[key], t);
    s.step = t >= 0.5 ? k + 1 : k;
    return s;
  }

  function partialPolyline(pts, f) {
    if (f >= 1) return pts;
    if (f <= 0) return [pts[0], pts[0]];
    let total = 0;
    const seg = [];
    for (let i = 0; i < pts.length - 1; i++) { const d = pts[i].distanceTo(pts[i + 1]); seg.push(d); total += d; }
    let left = total * f;
    const out = [pts[0]];
    for (let i = 0; i < seg.length; i++) {
      if (left >= seg[i]) { out.push(pts[i + 1]); left -= seg[i]; continue; }
      out.push(pts[i].clone().lerp(pts[i + 1], left / seg[i]));
      break;
    }
    return out;
  }

  let current = -1;
  const stageEl = canvas.parentElement;
  function render(p) {
    const s = stateAt(p);
    const off = paintScene(s);
    applyCamera(s.cam);
    renderer.render(scene, camera);
    drawOverlay(s, off, p);
    // Celdas rellenas de la etapa en pantalla
    if (s.step !== paperStep && papel.children.length) {
      paperStep = s.step;
      [...papel.children].forEach((g, i) => g.classList.toggle('on', i === paperStep));
    }
  }

  // Láminas: flotación, escala de eslora y equipos señalados, calculados sobre el barco
  const setA = (n, a) => { for (const k in a) n.setAttribute(k, a[k]); };
  function drawNotes(HA, step, slot) {
    const slotL = step.offsetLeft + slot.offsetLeft, slotR = slotL + slot.offsetWidth;
    const [x1, y1] = toScreen([-15, WL, 0], 0), [x2, y2] = toScreen([15, WL, 0], 0);
    const yAt = x => y1 + (x - x1) * (y2 - y1) / (x2 - x1);
    const xa = slotL - 32, xb = slotR + 24;
    setA(HA.wl, { x1: xa, y1: yAt(xa), x2: xb, y2: yAt(xb) });
    setA(HA.wlT, { x: slotL, y: yAt(slotL) - 10 });
    // Fila de rótulos bajo la quilla y, más abajo, la escala de popa a proa
    const keelY = toScreen([-2, -3, 0], 0)[1];
    // Sin rótulos de equipos, la escala sube y queda más cerca de la quilla
    const rowY = keelY + 26, barY = HA.marks.length ? rowY + 30 : keelY + 34;
    setA(HA.bar, { x1, y1: barY, x2, y2: barY });
    HA.ticks.forEach((t, i) => {
      const x = x1 + (x2 - x1) * i / 10, h = i % 5 ? 5 : 8;
      setA(t, { x1: x, y1: barY - h, x2: x, y2: barY + h });
    });
    setA(HA.popa, { x: x1 - 12, y: barY });
    setA(HA.proa, { x: x2 + 12, y: barY });
    for (const m of HA.marks) {
      const [ax, ay] = toScreen(m.at, 0);
      const ex = ax + m.side * (rowY - ay) * 0.8;
      setA(m.line, { points: `${ax},${ay} ${ex},${rowY} ${ex + m.side * 40},${rowY}` });
      setA(m.dot, { cx: ax, cy: ay });
      setA(m.text, { x: ex + m.side * 46, y: rowY });
    }
  }

  // Deja la escena (despiece, transparencias, sistema eléctrico, cables) como indica el estado s
  function paintScene(s) {
    const off = { h: 0, d: s.deck, s: s.sup, m: s.sup + s.mast, p: s.prop };
    G.deck.position.y = off.d;
    G.sup.position.y = off.s;
    G.mast.position.y = s.mast;
    G.prop.position.y = off.p;

    // Casco en transparencia
    const hullOp = 1 - 0.9 * s.ghost;
    for (const m of [L.hull.white, L.hull.gray]) { m.opacity = hullOp; m.depthWrite = s.ghost < 0.02; }
    // Piezas no relevadas: líneas más claras
    for (const k of ['hull', 'deck', 'sup', 'prop']) { L[k].edge.opacity = s.mech; L[k].soft.opacity = s.mech; }
    // Sistema eléctrico
    const eOp = s.elec * s.elecDim;
    E.face.opacity = 0.85 * eOp;
    E.edge.opacity = eOp;
    E.cable.opacity = eOp;
    E.tpFace.opacity = 0.9 * s.elec;
    E.tpEdge.opacity = s.elec;
    E.face.visible = E.edge.visible = E.cable.visible = eOp > 0.01;
    E.tpFace.visible = E.tpEdge.visible = s.elec > 0.01;

    const flat = [];
    for (const c of CABLES) {
      const pts = partialPolyline(c.map(([x, y, z, g]) => new THREE.Vector3(x, y + off[g], z)), s.draw);
      for (let i = 0; i < pts.length - 1; i++) flat.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
    }
    cableGeom.setPositions(flat);

    // La cuadrícula del suelo no se usa: el papel cuadriculado de fondo ya cumple ese papel
    grid.visible = false;
    return off;
  }

  function drawOverlay(s, off, p) {
    // Referencias: nunca sobre la columna de texto activa
    // (las láminas, portada y cierre, ocupan todo el ancho: no cuentan como columna)
    const col = steps[s.step], isHero = col.classList.contains('hero');
    const x0 = isHero ? -1e9 : col.offsetLeft - 20, x1 = isHero ? -1e9 : col.offsetLeft + col.offsetWidth + 20;
    const colRight = x0 > W / 2;
    for (const c of CALLOUTS) {
      const o = s[c.key];
      c.g_.style.opacity = o;
      if (o < 0.01) continue;
      const [ax, ay] = toScreen(c.at, off[c.g]);
      let bx = clamp(ax + c.d[0], 24, W - 24);
      const by = clamp(ay + c.d[1], 96, H - 28);
      if (bx + 15 > x0 && bx - 15 < x1) bx = colRight ? x0 - 15 : x1 + 15;
      const len = Math.hypot(bx - ax, by - ay) || 1;
      c.line.setAttribute('x1', ax); c.line.setAttribute('y1', ay);
      c.line.setAttribute('x2', bx - (bx - ax) / len * 15); c.line.setAttribute('y2', by - (by - ay) / len * 15);
      c.dot.setAttribute('cx', ax); c.dot.setAttribute('cy', ay);
      c.badge.setAttribute('cx', bx); c.badge.setAttribute('cy', by);
      c.num.setAttribute('x', bx); c.num.setAttribute('y', by);
      // Si la etiqueta se sale de la pantalla o pisa el texto, pasa al otro lado de la referencia
      const tw = c.text.getComputedTextLength();
      const span = l => (l ? [bx - 24 - tw, bx - 24] : [bx + 24, bx + 24 + tw]);
      const bad = ([a, b]) => a < 16 || b > W - 16 || (b > x0 && a < x1);
      let left = c.left;
      if (bad(span(left)) && !bad(span(!left))) left = !left;
      c.text.setAttribute('text-anchor', left ? 'end' : 'start');
      c.text.setAttribute('x', bx + (left ? -24 : 24)); c.text.setAttribute('y', by);
    }
    for (const t of TAGS) {
      const o = s[t.key];
      t.g_.style.opacity = o;
      if (o < 0.01) continue;
      const [ax, ay] = toScreen(t.at, off[t.g]);
      t.g_.setAttribute('transform', `translate(${clamp(ax + t.d[0], 80, W - 80)} ${clamp(ay + t.d[1], 100, H - 30)})`);
    }
    // La lámina de la portada se apaga apenas el barco empieza a moverse
    const ha = p < 1 ? clamp(1 - (p - HOLD) / (MOVE * 0.35), 0, 1) : 0;
    HA.g_.style.opacity = ha;
    if (ha > 0.01) drawNotes(HA, heroStep, heroSlot);
    // La del cierre aparece cuando el barco termina de armarse
    const hc = p > LAST - 1 ? clamp((p - (LAST - 1) - HOLD - MOVE * 0.65) / (MOVE * 0.35), 0, 1) : 0;
    HC.g_.style.opacity = hc;
    if (hc > 0.01) drawNotes(HC, cierreStep, cierreSlot);

    focus.g_.style.opacity = s.focus;
    if (s.focus > 0.01) {
      const [fx, fy] = toScreen([-1.3, -1.5, 2.8], 0);
      focus.ring.setAttribute('cx', fx); focus.ring.setAttribute('cy', fy);
      focus.pulse.setAttribute('cx', fx); focus.pulse.setAttribute('cy', fy);
      // El rótulo va arriba a la derecha del anillo; si así pisa el texto, va encima del anillo
      let tx = fx + 90, ty = fy - 110, lx = fx + 31, ly = fy - 31, ex = tx, ey = ty + 18;
      if (tx + 270 > x0 - 12 && tx < x1) {
        tx = clamp(fx - 135, 16, x0 - 12 - 270); ty = fy - 132;
        lx = fx; ly = fy - 44; ex = clamp(fx, tx + 12, tx + 258); ey = ty + 36;
      }
      focus.line.setAttribute('x1', lx); focus.line.setAttribute('y1', ly);
      focus.line.setAttribute('x2', ex); focus.line.setAttribute('y2', ey);
      focus.tagG.setAttribute('transform', `translate(${tx} ${ty})`);
    }

    if (!capturing && s.step !== current) {
      current = s.step;
      steps.forEach((st, i) => st.classList.toggle('is-active', i === current));
    }
  }

  function progress() {
    const max = track.offsetHeight - window.innerHeight;
    const y = clamp(window.scrollY - track.offsetTop, 0, max);
    return max > 0 ? (y / max) * LAST : 0;
  }

  // ---------- Papel cuadriculado: algunas celdas rellenas en naranja ----------
  // Para cada etapa se busca dónde hay lugar: lejos del texto, del barco y de sus referencias.
  // El barco se mide sobre lo que de verdad dibuja el canvas en esa etapa.
  const CELL = 32;
  const papel = document.createElementNS(SVGNS, 'svg');
  papel.id = 'papel';
  papel.setAttribute('aria-hidden', 'true');
  stageEl.insertBefore(papel, canvas);
  let capturing = false, paperStep = -1;
  const SHAPES = [
    [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0]],
  ];
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function occupied(i, cols, rows) {
    const occ = new Uint8Array(cols * rows);
    const mark = (x0, y0, x1, y1) => {
      const c0 = Math.max(0, Math.floor(x0 / CELL)), c1 = Math.min(cols - 1, Math.floor(x1 / CELL));
      const r0 = Math.max(0, Math.floor(y0 / CELL)), r1 = Math.min(rows - 1, Math.floor(y1 / CELL));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) occ[r * cols + c] = 1;
    };
    // El barco como queda en la etapa (sin la cuadrícula del suelo)
    const s = stateAt(i);
    const off = paintScene(s);
    grid.visible = false;
    applyCamera(s.cam);
    renderer.render(scene, camera);
    const gl = renderer.getContext();
    const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, k = bw / W;
    const px = new Uint8Array(bw * bh * 4);
    gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const colOf = new Int32Array(bw);
    for (let x = 0; x < bw; x++) colOf[x] = Math.min(cols - 1, Math.floor(x / k / CELL));
    for (let y = 0; y < bh; y++) {
      const r = Math.floor((bh - 1 - y) / k / CELL);
      if (r >= rows) continue;
      for (let x = 0, a = y * bw * 4 + 3; x < bw; x++, a += 4) if (px[a] > 6) occ[r * cols + colOf[x]] = 1;
    }
    // Referencias, rótulos y anotaciones sobre el dibujo
    drawOverlay(s, off, i);
    const o = stageEl.getBoundingClientRect();
    const markRect = (el) => {
      const b = el.getBoundingClientRect();
      if (b.width || b.height) mark(b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top);
    };
    for (const g of overlay.children) {
      if (!(parseFloat(g.style.opacity || '1') > 0.01)) continue;
      for (const el of g.querySelectorAll('*')) {
        if (el.tagName === 'g') continue;
        if (el.tagName === 'line' && !el.closest('[transform]')) {
          const x1 = +el.getAttribute('x1'), y1 = +el.getAttribute('y1');
          const x2 = +el.getAttribute('x2'), y2 = +el.getAttribute('y2');
          const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8) + 1;
          for (let j = 0; j <= n; j++) mark(x1 + (x2 - x1) * j / n, y1 + (y2 - y1) * j / n, x1 + (x2 - x1) * j / n, y1 + (y2 - y1) * j / n);
        } else markRect(el);
      }
    }
    // Texto de la etapa: la columna entera (en las láminas, solo lo que tiene contenido) y la barra de navegación
    const st = steps[i];
    for (const el of st.querySelectorAll('*')) {
      if (el.classList.contains('hero-ship')) continue;
      const leaf = !el.children.length || [...el.childNodes].some(nd => nd.nodeType === 3 && nd.textContent.trim());
      if (leaf) markRect(el);
    }
    if (!st.classList.contains('hero')) markRect(st);
    mark(0, 0, W, document.querySelector('.top').offsetHeight);
    // Un cuadro de aire alrededor de todo
    const out = occ.slice();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!occ[r * cols + c]) continue;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) out[rr * cols + cc] = 1;
      }
    }
    return out;
  }

  function pickCells(i, occ, cols, rows) {
    const rand = rng(1013 * (i + 1));
    const fullC = Math.floor(W / CELL), fullR = Math.floor(H / CELL);
    const taken = new Uint8Array(cols * rows);
    const free = (c, r) => c >= 0 && r >= 0 && c < fullC && r < fullR && !occ[r * cols + c] && !taken[r * cols + c];
    const want = mobile ? 3 : 5, cells = [], placed = [];
    for (let tries = 0; tries < 800 && placed.length < want; tries++) {
      const c = Math.floor(rand() * fullC), r = Math.floor(rand() * fullR);
      const pts = SHAPES[Math.floor(rand() * SHAPES.length)].map(([dc, dr]) => [c + dc, r + dr]);
      if (!pts.every(([cc, rr]) => free(cc, rr))) continue;
      if (placed.some(([pc, pr]) => Math.max(Math.abs(pc - c), Math.abs(pr - r)) < 5)) continue;
      placed.push([c, r]);
      for (const [cc, rr] of pts) {
        cells.push([cc, rr, 0]);
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const r2 = rr + dr, c2 = cc + dc;
          if (r2 >= 0 && r2 < rows && c2 >= 0 && c2 < cols) taken[r2 * cols + c2] = 1;
        }
      }
    }
    if (cells.length) cells[Math.floor(rand() * cells.length)][2] = 1;   // una sola celda llena
    return cells;
  }

  function layPaper() {
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    capturing = true;
    papel.textContent = '';
    papel.setAttribute('width', W);
    papel.setAttribute('height', H);
    for (let i = 0; i <= LAST; i++) {
      const g = document.createElementNS(SVGNS, 'g');
      for (const [c, r, solid] of pickCells(i, occupied(i, cols, rows), cols, rows)) {
        const rect = document.createElementNS(SVGNS, 'rect');
        setA(rect, { x: c * CELL, y: r * CELL, width: CELL - 1, height: CELL - 1, class: solid ? 'pc-o' : 'pc' });
        g.appendChild(rect);
      }
      papel.appendChild(g);
    }
    capturing = false;
    paperStep = -1;
    render(progress());
  }
  let paperT = 0;
  const relayPaper = () => { clearTimeout(paperT); paperT = setTimeout(layPaper, 250); };

  function resize() {
    const stage = canvas.parentElement;
    W = stage.clientWidth;
    H = stage.clientHeight;
    mobile = window.innerWidth <= 820;
    renderer.setSize(W, H, false);
    for (const m of lineMats) m.resolution.set(W, H);
    overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
    fitLaminas();
  }

  let queued = false, raf = 0;
  const tick = () => { queued = false; render(progress()); };
  const request = () => { if (!queued) { queued = true; raf = requestAnimationFrame(tick); } };
  window.addEventListener('scroll', request, { passive: true, signal });
  window.addEventListener('resize', () => { resize(); request(); relayPaper(); }, { signal });
  resize();
  render(progress());
  layPaper();
  document.documentElement.classList.add('is-ready');
  // Cuando terminan de cargar las tipografías cambia el alto del nombre: se vuelve a acomodar el barco
  if (document.fonts) document.fonts.ready.then(() => { if (vivo) { fitLaminas(); layPaper(); } });

  // Ir a una etapa: atenIr(0..4). También lo usan los enlaces con data-ir (por ejemplo "Cómo funciona")
  window.atenIr = (p, smooth = false) => {
    const max = track.offsetHeight - window.innerHeight;
    window.scrollTo({ top: track.offsetTop + max * clamp(p, 0, LAST) / LAST, behavior: smooth ? 'smooth' : 'auto' });
  };
  for (const a of document.querySelectorAll('[data-ir]')) {
    a.addEventListener('click', (e) => { e.preventDefault(); window.atenIr(Number(a.dataset.ir), !reduce); }, { signal });
  }

  // Desarmar: deja la página como estaba antes de iniciar()
  return () => {
    vivo = false;
    ctl.abort();
    cancelAnimationFrame(raf);
    clearTimeout(paperT);
    delete window.atenIr;
    overlay.replaceChildren();
    papel.remove();
    document.documentElement.classList.remove('is-ready');
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) x.dispose();
    });
    renderer.dispose();
  };
}

