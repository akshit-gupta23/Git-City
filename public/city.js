import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9cc7ee');
scene.fog = new THREE.FogExp2('#b7d3ea', 0.0011);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.5, 5000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.15, 0.3, 0.9));
composer.addPass(new OutputPass());

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.5;
scene.add(sun.target);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
scene.add(new THREE.HemisphereLight('#cfe6ff', '#6b5f4a', 1.4));
const sun = new THREE.DirectionalLight('#ffe2b0', 2.6);
sun.position.set(100, 200, 60);
scene.add(sun);

let city = new THREE.Group(), buildings = [], repo = '', flight = null;
let yaw = 0, pitch = -0.5;
camera.position.set(0, 60, 90);
scene.add(city);

const box = new THREE.BoxGeometry(1, 1, 1);
const colours = { js: '#ffd23f', jsx: '#ffd23f', ts: '#3fa9ff', tsx: '#3fa9ff', py: '#3dffa0', java: '#ff7a45', go: '#2ee6e6', css: '#c478ff', html: '#ff5c8a', md: '#e8f0ff' };
const cache = new Map();
const cached = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
const flat = colour => cached('f' + colour, () => new THREE.MeshLambertMaterial({ color: colour }));
const neon = colour => cached('n' + colour, () => new THREE.MeshBasicMaterial({ color: colour }));

function facade(colour, floors, recent) {
  return cached(`w${colour}${floors}${recent}`, () => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = floors * 16;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < floors; y++)
      for (let x = 0; x < 5; x++) {
        const on = Math.random() < (recent ? 0.8 : 0.45);
        g.fillStyle = on ? (Math.random() < 0.3 ? '#fff' : colour) : '#0b1426';
        g.fillRect(x * 12 + 4, y * 16 + 4, 8, 9);
      }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ color: '#5f7fa8', metalness: 0.6, roughness: 0.3,
      emissive: '#ffffff', emissiveMap: map, emissiveIntensity: recent ? 0.8 : 0.35 });
  });
}

function slab(w, h, d, x, y, z, material) {
  const mesh = new THREE.Mesh(box, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  city.add(mesh);
  return mesh;
}

function sign(text, x, y, z) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 36px monospace';
  g.textAlign = 'center';
  g.fillStyle = '#7ff6ff';
  g.fillText(text.slice(-24), 256, 44);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  sprite.position.set(x, y, z);
  sprite.scale.set(40, 5, 1);
  city.add(sprite);
}

let traffic = null, roads = [], half = 0;

const roofGeo = new THREE.ConeGeometry(6, 4, 4).rotateY(Math.PI / 4);
const trunkGeo = new THREE.CylinderGeometry(0.5, 0.7, 4, 6);
const crownGeo = new THREE.IcosahedronGeometry(2.7, 1);
const walls = ['#d9b38c', '#c9d6e3', '#e6a4a4', '#b8d8ba'];

function plant(spots) {
  for (const [geometry, colour, y] of [[trunkGeo, '#6b4a2f', 2], [crownGeo, '#3c8c45', 5.6]]) {
    const mesh = new THREE.InstancedMesh(geometry, flat(colour), spots.length);
    const place = new THREE.Matrix4();
    spots.forEach(([x, z], i) => mesh.setMatrixAt(i, place.makeTranslation(x, y, z)));
    city.add(mesh);
  }
}

function road(x, z, w, d) {
  slab(w, 0.3, d, x, -0.7, z, flat('#34373d'));
  const along = w > d;
  for (let t = -(along ? w : d) / 2 + 3; t < (along ? w : d) / 2; t += 8)
    slab(along ? 3.5 : 0.3, 0.1, along ? 0.3 : 3.5, along ? x + t : x, -0.5, along ? z : z + t, flat('#f4e9b0'));
}

const paints = ['#d93a3a', '#2f6fd6', '#f2c230', '#f4f4f4', '#2b2b2b', '#2fa56a'];
const carParts = [
  { size: [5, 1.2, 2.4], at: [[0, 0.7, 0]] },
  { size: [2.6, 1, 2.2], at: [[-0.3, 1.8, 0]], colour: '#a9d4ee' },
  { size: [1, 1, 2.7], at: [[-1.6, 0.1, 0], [1.6, 0.1, 0]], colour: '#111111' }
];
let cars = [];

function addCars() {
  cars = Array.from({ length: Math.min(150, roads.length * 8) }, (_, i) => ({
    x: (Math.random() * 2 - 1) * half, z: roads[i % roads.length] + (i % 2 ? 2 : -2),
    dir: i % 2 ? 1 : -1, speed: 0.25 + Math.random() * 0.25
  }));
  traffic = carParts.map(part => {
    const mesh = new THREE.InstancedMesh(box, flat(part.colour || '#ffffff'), cars.length * part.at.length);
    mesh.frustumCulled = false;
    if (!part.colour) cars.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(paints[i % paints.length])));
    city.add(mesh);
    return mesh;
  });
  drive(0);
}

const dummy = new THREE.Object3D();
function drive(step) {
  cars.forEach(car => {
    car.x += car.dir * car.speed * step;
    if (Math.abs(car.x) > half) car.x = -Math.sign(car.x) * half;
  });
  carParts.forEach((part, p) => {
    cars.forEach((car, i) => part.at.forEach(([dx, y, dz], j) => {
      dummy.position.set(car.x + dx * car.dir, y, car.z + dz);
      dummy.scale.set(...part.size);
      dummy.updateMatrix();
      traffic[p].setMatrixAt(i * part.at.length + j, dummy.matrix);
    }));
    traffic[p].instanceMatrix.needsUpdate = true;
  });
}

function draw(files) {
  city.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
  scene.remove(city);
  city = new THREE.Group();
  scene.add(city);
  buildings = [];
  roads = [];
  const detailed = files.length < 900;

  const districts = {};
  for (const f of files) {
    const parts = f.path.split('/').slice(0, -1);
    (districts[parts.slice(0, 2).join('/') || 'root'] ||= []).push(f);
  }
  const blocks = Object.entries(districts).map(([name, list]) => ({ name, list, side: Math.ceil(Math.sqrt(list.length)) * 13 }))
    .sort((a, b) => b.side - a.side);
  const rowWidth = Math.sqrt(blocks.reduce((s, b) => s + (b.side + 16) ** 2, 0)) * 1.2;

  let x = 0, z = 0, depth = 0, width = 0;
  for (const b of blocks) {
    if (x && x + b.side > rowWidth) { x = 0; z += depth + 16; depth = 0; }
    b.x = x; b.z = z;
    x += b.side + 16;
    width = Math.max(width, x);
    depth = Math.max(depth, b.side);
  }
  const total = z + depth;
  half = Math.max(width, total) / 2 + 40;

  slab(half * 2, 1, half * 2, 0, -1.5, 0, flat('#6f9a5b'));
  const trees = [];
  const newest = files.reduce((a, f) => Math.max(a, Date.parse(f.last) || 0), 0);
  for (const b of blocks) {
    const ox = b.x - width / 2, oz = b.z - total / 2, cx = ox + b.side / 2, cz = oz + b.side / 2;
    slab(b.side + 4, 1, b.side + 4, cx, -0.6, cz, flat('#b9b4aa'));
    for (const edge of [-1, 1]) {
      slab(b.side + 4, 0.3, 0.4, cx, 0, cz + edge * (b.side / 2 + 2), neon('#1fd8ff'));
      slab(0.4, 0.3, b.side + 4, cx + edge * (b.side / 2 + 2), 0, cz, neon('#1fd8ff'));
    }
    if (!roads.includes(oz - 8)) roads.push(oz - 8);
    road(ox + b.side + 8, cz, 8, b.side + 8);
    sign(b.name, cx, 5, oz + b.side + 6);
    const cols = b.side / 13;
    for (let t = -b.side / 2; t <= b.side / 2; t += 9)
      trees.push([cx + t, cz - b.side / 2 - 3], [cx - b.side / 2 - 3, cz + t]);
    for (let i = b.list.length; i < cols * cols; i++) {
      const gx = ox + (i % cols) * 13 + 6.5, gz = oz + Math.floor(i / cols) * 13 + 6.5;
      slab(11, 0.3, 11, gx, 0, gz, flat('#14452f'));
      trees.push([gx - 3, gz - 2], [gx + 3, gz - 3], [gx, gz + 3]);
    }
    b.list.forEach((f, i) => {
      const h = 8 + Math.sqrt(f.lines) * 2.6;
      const colour = colours[f.path.split('.').pop()] || '#8fa4ff';
      const recent = Boolean(f.last) && newest - Date.parse(f.last) < 30 * 864e5;
      const px = ox + (i % cols) * 13 + 6.5, pz = oz + Math.floor(i / cols) * 13 + 6.5;
      trees.push([px - 5.5, pz + 5.5]);
      if (f.lines < 60) {
        const home = slab(7, 5, 7, px, 2.5, pz, flat(walls[i % walls.length]));
        home.userData = f;
        buildings.push(home);
        const top = new THREE.Mesh(roofGeo, flat(colour));
        top.position.set(px, 7, pz);
        city.add(top);
        slab(1.6, 2.6, 0.2, px, 1.3, pz + 3.55, flat('#4a2f22'));
        for (const dx of [-2.2, 2.2]) slab(1.4, 1.4, 0.2, px + dx, 2.9, pz + 3.55, neon('#ffd98a'));
        return;
      }
      const side = facade(colour, Math.min(32, Math.max(3, Math.round(h / 3))), recent);
      const roof = flat('#222d47');
      const tower = slab(8, h, 8, px, h / 2, pz, [side, side, roof, roof, side, side]);
      tower.userData = f;
      buildings.push(tower);
      if (!detailed) return;
      slab(9.4, 1.6, 9.4, px, 0.8, pz, roof);
      slab(8.4, 0.4, 8.4, px, h, pz, neon(colour));
      if (h > 26) {
        slab(5, h * 0.18, 5, px, h * 1.09, pz, roof);
        slab(0.3, 8, 0.3, px, h * 1.18 + 4, pz, neon('#c9d6ff'));
        slab(0.9, 0.9, 0.9, px, h * 1.18 + 8, pz, neon('#ff3355'));
      }
    });
  }

  plant(trees);

  for (const rz of roads) road(0, rz, half * 2, 8);
  addCars();
  city.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  sun.position.set(half * 0.6, half * 0.8, half * 0.5);
  Object.assign(sun.shadow.camera, { left: -half * 1.3, right: half * 1.3, top: half * 1.3, bottom: -half * 1.3, far: half * 3 });
  sun.shadow.camera.updateProjectionMatrix();

  camera.position.set(0, 110, total / 2 + 130);
  yaw = 0; pitch = -0.5;
}

async function api(path, params) {
  const res = await fetch(`${path}?${new URLSearchParams(params)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

$('search').onsubmit = async e => {
  e.preventDefault();
  const wanted = $('repo').value;
  $('status').textContent = 'Cloning and building. Big repositories take a minute.';
  try {
    const { files, skipped } = await api('/api/city', { repo: wanted });
    repo = wanted;
    stops = null;
    $('panel').hidden = true;
    draw(files);
    $('tour').disabled = !files.length;
    $('status').textContent = `${files.length} buildings.` + (skipped ? ` ${skipped} files left out to keep it smooth.` : '');
  } catch (err) {
    $('status').textContent = err.message;
  }
};

let selected = '';
async function open(file) {
  selected = file;
  $('panel').hidden = false;
  $('name').textContent = file;
  $('body').textContent = 'Reading the file…';
  const add = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    $('body').append(el);
  };
  try {
    const note = await api('/api/explain', { repo, file });
    if (selected !== file) return;
    $('body').textContent = '';
    add('h3', 'What this building is');
    add('p', note.about);
    if (note.ai) { add('h3', 'Explained by AI (check the commits)'); add('p', note.ai); }
    else { add('h3', 'Purpose'); add('p', note.purpose); add('h3', 'Story'); add('p', note.story); }
    add('h3', 'Recent commits');
    note.commits.forEach(c => add('p', `${c.hash}  ${c.date}  ${c.message}`));
  } catch (err) {
    $('body').textContent = err.message;
  }
}

function visit(mesh) {
  const top = mesh.scale.y;
  flight = new THREE.Vector3(mesh.position.x, top + 18, mesh.position.z + 45);
  yaw = 0; pitch = -0.45;
  open(mesh.userData.path);
}

// Tour: readme and entry points first, then the busiest files
let stops = null, stop = 0;
$('tour').onclick = () => {
  if (!stops) {
    const score = m => (/^readme/i.test(m.userData.path) ? 1e6 : 0) +
      (/(^|\/)(index|main|app|server)\.\w+$/.test(m.userData.path) ? 1e4 : 0) + m.userData.commits * 10 + m.userData.lines / 100;
    stops = [...buildings].sort((a, b) => score(b) - score(a)).slice(0, 8);
    stop = 0;
  }
  visit(stops[stop]);
  stop = (stop + 1) % stops.length;
  $('tour').textContent = 'Next stop';
};
$('close').onclick = () => { $('panel').hidden = true; };

const keys = new Set();
addEventListener('keydown', e => { if (e.target.tagName !== 'INPUT') keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
function pick(e) {
  pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  ray.setFromCamera(pointer, camera);
  return ray.intersectObjects(buildings)[0]?.object;
}

const canvas = renderer.domElement;
let drag = null, moved = 0;
canvas.onpointerdown = e => { drag = e; moved = 0; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = e => {
  if (drag) {
    const dx = e.clientX - drag.clientX, dy = e.clientY - drag.clientY;
    yaw += dx * 0.004;
    pitch = Math.max(-1.4, Math.min(1.4, pitch + dy * 0.004));
    moved += Math.abs(dx) + Math.abs(dy);
    drag = e;
  }
  const hit = !drag && pick(e);
  $('label').style.display = hit ? 'block' : 'none';
  if (hit) {
    $('label').textContent = hit.userData.path;
    $('label').style.left = `${e.clientX + 12}px`;
    $('label').style.top = `${e.clientY + 12}px`;
  }
};
canvas.onpointerup = e => {
  drag = null;
  const hit = moved < 6 && pick(e);
  if (hit) open(hit.userData.path);
};

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const step = Math.min(clock.getDelta(), 0.05) * 80;
  const fwd = keys.has('KeyW') - keys.has('KeyS'), side = keys.has('KeyD') - keys.has('KeyA');
  if (keys.size) flight = null;
  camera.position.x += (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * step;
  camera.position.z += (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * step;
  camera.position.y = Math.max(3, camera.position.y + (keys.has('KeyE') - keys.has('KeyQ')) * step);
  if (flight) {
    camera.position.lerp(flight, 0.07);
    if (camera.position.distanceTo(flight) < 0.5) flight = null;
  }
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  if (traffic && !still) drive(step);
  composer.render();
});
