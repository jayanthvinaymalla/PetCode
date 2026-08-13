import React, { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';


/* ---- level / tier system: 100 levels, a new form every 5 levels (20 forms) ---- */

// XP_THRESHOLDS[n] = total cumulative xp required to REACH level n (index 0 unused, level 1 starts at 0 xp)
const XP_THRESHOLDS = (function build() {
  const arr = [0, 0];
  for (let n = 2; n <= 100; n++) arr.push(arr[n - 1] + (20 + Math.round((n - 1) * 7.5)));
  return arr;
})();

function getLevel(xp) {
  let lvl = 1;
  for (let n = 2; n <= 100; n++) {
    if (xp >= XP_THRESHOLDS[n]) lvl = n; else break;
  }
  return lvl;
}
function getTier(level) { return Math.min(19, Math.floor((level - 1) / 5)); }
function bandOf(tier) { return Math.floor(tier / 4); } // 0 Hatchling .. 4 Beast
function subOf(tier) { return tier % 4; }
function tOf(tier) { return subOf(tier) / 3; } // 0, .33, .67, 1 — continuous growth within a band

const BAND_NAMES = ['Hatchling', 'Young', 'Adult', 'Mighty', 'Beast'];
const SUB_LABEL = ['I', 'II', 'III', 'IV'];
function tierName(tier) { return BAND_NAMES[bandOf(tier)] + ' ' + SUB_LABEL[subOf(tier)]; }

/* ============================== ELEMENT CONFIG ============================== */


const ELEMENTS = {
  fire: { label: 'Fire', defaultName: 'Ember', limbType: 'wings',
    base: 0xff6b4a, light: 0xffd9c9, dark: 0xb23e22, core: 0xffd23f, glow: 0xff2e2e,
    tagline: 'Burns brighter with every commit.' },
  water: { label: 'Water', defaultName: 'Ripple', limbType: 'fin',
    base: 0x3e8ede, light: 0xcfe6fb, dark: 0x1f5fa8, core: 0xbee3ff, glow: 0x5fd4ff,
    tagline: 'Flows with your streak, never forced.' },
  ice: { label: 'Ice', defaultName: 'Frost', limbType: 'wings',
    base: 0x7fd9e8, light: 0xe3f9fc, dark: 0x2e9db2, core: 0xffffff, glow: 0x7cfbff,
    tagline: 'Chill, steady, keeps a cool streak.' },
  grass: { label: 'Grass', defaultName: 'Sprout', limbType: 'horns',
    base: 0x58b368, light: 0xdbf3de, dark: 0x2f7a3d, core: 0xf2a6c4, glow: 0xb6ff3c,
    tagline: 'Grows a little taller every session.' },
  cloud: { label: 'Cloud', defaultName: 'Puff', limbType: 'wings',
    base: 0xb9c4da, light: 0xf1f4f9, dark: 0x7e8ca8, core: 0xffe49a, glow: 0x8b7cff,
    tagline: 'Drifts a bit higher with each streak day.' },
  rock: { label: 'Rock', defaultName: 'Boulder', limbType: 'horns',
    base: 0xa98f72, light: 0xece0d2, dark: 0x6e5a44, core: 0xe8c769, glow: 0xffb627,
    tagline: 'Solid habits build a sturdy pet.' },
  earth: { label: 'Earth', defaultName: 'Moss', limbType: 'horns',
    base: 0x7c8a52, light: 0xe1e6ce, dark: 0x4f5a32, core: 0x8fae4e, glow: 0xf5c36b,
    tagline: 'Roots deepen with every daily streak.' },
};

const ELEMENT_IDS = Object.keys(ELEMENTS);
function css(hex) { return '#' + hex.toString(16).padStart(6, '0'); }

/* ============================== PET ART ============================== */

/* ============================== 3D CREATURE BUILDER (three.js) ============================== */

function mkMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.6,
    metalness: opts.metalness ?? 0.04,
    transparent: opts.opacity !== undefined,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true,
  });
}
function put(group, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], opts = {}) {
  const mesh = new THREE.Mesh(geo, mkMat(color, opts));
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  group.add(mesh);
  return mesh;
}

function buildCreatureMesh(elementId, tier) {
  const el = ELEMENTS[elementId];
  const band = bandOf(tier), t = tOf(tier);
  const group = new THREE.Group();
  const refs = {};

  // ---- body ----
  put(group, new THREE.SphereGeometry(1, 28, 20), el.base, [0, 1.05, 0], [0, 0, 0], [1, 0.94, 0.9]);
  put(group, new THREE.SphereGeometry(0.62, 20, 16), el.light, [0, 0.86, 0.74], [0, 0, 0], [1, 0.9, 0.42], { opacity: 0.85 });

  // ---- face ----
  const eyeColor = 0x2a2a33;
  put(group, new THREE.SphereGeometry(0.095, 14, 12), eyeColor, [-0.27, 1.16, 0.82]);
  put(group, new THREE.SphereGeometry(0.095, 14, 12), eyeColor, [0.27, 1.16, 0.82]);
  const glint = band >= 4 ? el.glow : 0xffffff;
  put(group, new THREE.SphereGeometry(0.03, 8, 8), glint, [-0.3, 1.2, 0.87]);
  put(group, new THREE.SphereGeometry(0.03, 8, 8), glint, [0.24, 1.2, 0.87]);
  put(group, new THREE.SphereGeometry(0.11, 10, 8), 0xff9d9d, [-0.42, 1.0, 0.72], [0, 0, 0], [1, 0.7, 0.35], { opacity: 0.55 });
  put(group, new THREE.SphereGeometry(0.11, 10, 8), 0xff9d9d, [0.42, 1.0, 0.72], [0, 0, 0], [1, 0.7, 0.35], { opacity: 0.55 });
  put(group, new THREE.BoxGeometry(0.16, 0.035, 0.02), 0x2a2a33, [0, 0.94, 0.88]);
  if (band >= 3) {
    put(group, new THREE.BoxGeometry(0.16, 0.035, 0.02), el.dark, [-0.28, 1.28, 0.8], [0, 0, 0.32]);
    put(group, new THREE.BoxGeometry(0.16, 0.035, 0.02), el.dark, [0.28, 1.28, 0.8], [0, 0, -0.32]);
  }

  // ---- limbs ----
  const armS = tier === 0 ? 0.55 : 1;
  put(group, new THREE.SphereGeometry(0.22, 12, 10), el.base, [-1.05, 0.95, 0], [0, 0, 0.25], [0.75 * armS, 1.25 * armS, 0.75 * armS]);
  put(group, new THREE.SphereGeometry(0.22, 12, 10), el.base, [1.05, 0.95, 0], [0, 0, -0.25], [0.75 * armS, 1.25 * armS, 0.75 * armS]);
  put(group, new THREE.SphereGeometry(0.3, 14, 10), el.dark, [-0.36, 0.08, 0.05], [0, 0, 0], [1, 0.5, 1.1]);
  put(group, new THREE.SphereGeometry(0.3, 14, 10), el.dark, [0.36, 0.08, 0.05], [0, 0, 0], [1, 0.5, 1.1]);

  // ---- element topper ----
  const topGroup = new THREE.Group();
  group.add(topGroup);
  const glowC = band >= 4 ? el.glow : el.core;

  if (elementId === 'fire') {
    refs.flame = topGroup;
    put(topGroup, new THREE.ConeGeometry(0.28 + band * 0.03, 0.62 + tier * 0.02, 10), el.dark, [0, 2.18, 0]);
    put(topGroup, new THREE.ConeGeometry(0.15 + band * 0.02, 0.36 + tier * 0.012, 10), glowC, [0, 2.06, 0], [0, 0, 0], [1, 1, 1], { emissive: glowC, emissiveIntensity: band >= 4 ? 0.9 : 0.3 });
    if (band >= 1) { put(topGroup, new THREE.ConeGeometry(0.15, 0.32, 8), el.dark, [-0.28, 1.98, 0], [0, 0, 0.6]); put(topGroup, new THREE.ConeGeometry(0.15, 0.32, 8), el.dark, [0.28, 1.98, 0], [0, 0, -0.6]); }
  } else if (elementId === 'water') {
    put(topGroup, new THREE.ConeGeometry(0.24, 0.3, 12), el.dark, [0, 2.28, 0]);
    put(topGroup, new THREE.SphereGeometry(0.26, 14, 12), el.dark, [0, 2.02, 0]);
    put(topGroup, new THREE.SphereGeometry(0.1, 10, 8), el.core, [-0.08, 2.06, 0.16], [0, 0, 0], [1, 1, 1], { opacity: 0.85 });
  } else if (elementId === 'ice') {
    put(topGroup, new THREE.OctahedronGeometry(0.3 + band * 0.02, 0), 0xffffff, [0, 2.12, 0], [0.3, 0.4, 0], [1, 1, 1], { roughness: 0.15, metalness: 0.2 });
    if (band >= 1) { put(topGroup, new THREE.OctahedronGeometry(0.16, 0), el.core, [-0.26, 1.98, 0]); put(topGroup, new THREE.OctahedronGeometry(0.16, 0), el.core, [0.26, 1.98, 0]); }
  } else if (elementId === 'grass') {
    const stemH = 0.4 + tier * 0.05;
    put(topGroup, new THREE.CylinderGeometry(0.045, 0.055, stemH, 6), el.dark, [0, 1.95 + stemH / 2, 0]);
    put(topGroup, new THREE.ConeGeometry(0.16, 0.3, 8), el.dark, [-0.16, 1.95 + stemH, 0], [0, 0, 0.9]);
    put(topGroup, new THREE.ConeGeometry(0.16, 0.3, 8), el.dark, [0.16, 1.95 + stemH, 0], [0, 0, -0.9]);
    if (band >= 2) [0, 1, 2, 3, 4].forEach((i) => {
      const a = (i / 5) * Math.PI * 2;
      put(topGroup, new THREE.SphereGeometry(0.045, 8, 8), el.core, [Math.cos(a) * 0.12, 1.9 + stemH, 0.6 + Math.sin(a) * 0.12]);
    });
  } else if (elementId === 'cloud') {
    put(topGroup, new THREE.SphereGeometry(0.34, 14, 12), el.light, [0, 1.98, 0]);
    put(topGroup, new THREE.SphereGeometry(0.26, 12, 10), el.light, [-0.3, 1.92, 0.05]);
    put(topGroup, new THREE.SphereGeometry(0.26, 12, 10), el.light, [0.3, 1.92, 0.05]);
    if (band >= 1) put(topGroup, new THREE.SphereGeometry(0.2, 12, 10), el.light, [0, 2.16, -0.05]);
  } else if (elementId === 'rock') {
    put(topGroup, new THREE.DodecahedronGeometry(0.24 + band * 0.02, 0), el.dark, [-0.16, 2.0, 0], [0.3, 0.4, 0]);
    put(topGroup, new THREE.DodecahedronGeometry(0.2 + band * 0.02, 0), el.dark, [0.18, 1.96, 0.05], [0.2, -0.3, 0]);
    if (band >= 2) put(topGroup, new THREE.BoxGeometry(0.05, 0.2, 0.05), el.core, [0, 2.1, 0.14], [0, 0, 0.15], [1, 1, 1], { emissive: el.core, emissiveIntensity: 0.4 });
  } else if (elementId === 'earth') {
    for (let i = 0; i < 3; i++) {
      const y = 1.95 + i * 0.22;
      const side = i % 2 ? 1 : -1;
      put(topGroup, new THREE.CylinderGeometry(0.045, 0.06, 0.5, 6), el.dark, [0, y, 0], [0.15 * i, 0, side * 0.3]);
    }
    put(topGroup, new THREE.SphereGeometry(0.07, 8, 8), el.core, [0.12, 2.6, 0]);
  }

  // ---- mighty band: wings / horns / tail-fin ----
  if (band >= 3) {
    const growth = (band - 3) + t;
    if (el.limbType === 'wings') {
      const wS = 0.85 + growth * 0.35;
      const wingGeo = new THREE.ConeGeometry(0.5 * wS, 1.05 * wS, 4, 1, true);
      const wl = put(group, wingGeo, el.dark, [-0.55, 1.25, -0.3], [1.55, 0, 0.5], [1, 1, 0.35], { side: THREE.DoubleSide, roughness: 0.5 });
      const wr = put(group, wingGeo.clone(), el.dark, [0.55, 1.25, -0.3], [1.55, 0, -0.5], [1, 1, 0.35], { side: THREE.DoubleSide, roughness: 0.5 });
      refs.wingL = wl; refs.wingR = wr;
    } else if (el.limbType === 'horns') {
      const hS = 0.8 + growth * 0.35;
      put(group, new THREE.ConeGeometry(0.07 * hS, 0.55 * hS, 8), el.dark, [-0.32, 1.95, 0.05], [0, 0, 0.5]);
      put(group, new THREE.ConeGeometry(0.07 * hS, 0.55 * hS, 8), el.dark, [0.32, 1.95, 0.05], [0, 0, -0.5]);
      if (elementId === 'rock') {
        put(group, new THREE.ConeGeometry(0.1 * hS, 0.3 * hS, 6), el.dark, [-1.15, 1.3, 0], [0, 0, 0.9]);
        put(group, new THREE.ConeGeometry(0.1 * hS, 0.3 * hS, 6), el.dark, [1.15, 1.3, 0], [0, 0, -0.9]);
      }
    } else if (el.limbType === 'fin') {
      const fS = 0.75 + growth * 0.35;
      put(group, new THREE.ConeGeometry(0.4 * fS, 0.9 * fS, 6), el.dark, [0, 0.35, -0.55], [Math.PI, 0, 0]);
    }
  }

  // ---- beast band: aura, core gem, particles ----
  if (band >= 4) {
    refs.aura = put(group, new THREE.SphereGeometry(1.7, 20, 16), el.glow, [0, 1.05, 0], [0, 0, 0], [1, 1, 1], { opacity: 0.1 + t * 0.05, side: THREE.BackSide, depthWrite: false });
    put(group, new THREE.SphereGeometry(0.16 + t * 0.05, 14, 12), el.glow, [0, 0.95, 0.86], [0, 0, 0], [1, 1, 1], { emissive: el.glow, emissiveIntensity: 1.1 });
    const pGroup = new THREE.Group();
    const n = 4 + Math.round(t * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      put(pGroup, new THREE.SphereGeometry(0.045, 8, 8), el.glow, [Math.cos(a) * 1.5, 0.3 + Math.sin(a * 2) * 0.5, Math.sin(a) * 1.5], [0, 0, 0], [1, 1, 1], { emissive: el.glow, emissiveIntensity: 1 });
    }
    pGroup.position.y = 1.05;
    group.add(pGroup);
    refs.particles = pGroup;
  }

  group.scale.setScalar(0.72 + tier * (0.5 / 19));
  return { group, ...refs };
}

/* ============================== PET 3D VIEWER ============================== */

const Pet3D = forwardRef(function Pet3D({ elementId, tier = 0, size = 190, interactive = true, autoSpin = true, mood = 'neutral' }, ref) {
  const mountRef = useRef(null);
  const camRef = useRef({ theta: 0.55, phi: 1.3 });

  useImperativeHandle(ref, () => ({
    setView(theta, phi) { camRef.current.theta = theta; camRef.current.phi = phi; },
  }), []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;
    const width = size, height = size;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3f55, 1.05));
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(2.5, 4, 3);
    scene.add(dir);

    const creature = buildCreatureMesh(elementId, tier);
    scene.add(creature.group);

    const target = new THREE.Vector3(0, 0.9, 0);
    const radius = 4.4;
    let dragging = false, lastX = 0, lastY = 0, wasDragged = false;

    function updateCamera() {
      const { theta, phi } = camRef.current;
      camera.position.x = target.x + radius * Math.sin(phi) * Math.sin(theta);
      camera.position.y = target.y + radius * Math.cos(phi);
      camera.position.z = target.z + radius * Math.sin(phi) * Math.cos(theta);
      camera.lookAt(target);
    }
    updateCamera();

    function pt(e) { if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY }; return { x: e.clientX, y: e.clientY }; }
    function onDown(e) { dragging = true; wasDragged = false; const p = pt(e); lastX = p.x; lastY = p.y; mount.style.cursor = 'grabbing'; }
    function onMove(e) {
      if (!dragging) return;
      const p = pt(e);
      const dx = p.x - lastX, dy = p.y - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 2) wasDragged = true;
      camRef.current.theta -= dx * 0.0095;
      camRef.current.phi = Math.max(0.06, Math.min(Math.PI - 0.06, camRef.current.phi - dy * 0.0095));
      lastX = p.x; lastY = p.y;
    }
    function onUp() { dragging = false; mount.style.cursor = interactive ? 'grab' : 'default'; }

    if (interactive) {
      mount.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }

    let raf;
    const clock = new THREE.Clock();
    function loop() {
      raf = requestAnimationFrame(loop);
      const elapsed = clock.getElapsedTime();
      creature.group.position.y = Math.sin(elapsed * 1.6) * 0.045;
      if (creature.particles) creature.particles.rotation.y = elapsed * 0.7;
      if (creature.aura) creature.aura.scale.setScalar(1 + Math.sin(elapsed * 2) * 0.03);
      if (creature.flame) creature.flame.rotation.z = Math.sin(elapsed * 6) * 0.12;
      if (creature.wingL) { creature.wingL.rotation.x = 1.55 + Math.sin(elapsed * 2.4) * 0.08; creature.wingR.rotation.x = 1.55 - Math.sin(elapsed * 2.4) * 0.08; }
      const filter = mood === 'sad' ? 'grayscale(35%) brightness(0.92)' : mood === 'happy' ? 'saturate(1.15)' : 'none';
      if (renderer.domElement.style.filter !== filter) renderer.domElement.style.filter = filter;
      if (!dragging && autoSpin) camRef.current.theta += 0.0032;
      updateCamera();
      renderer.render(scene, camera);
    }
    loop();

    function onResize() {}

    return () => {
      cancelAnimationFrame(raf);
      if (interactive) {
        mount.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, [elementId, tier, size, interactive, autoSpin]);

  return <div ref={mountRef} className="pet3d-mount" style={{ width: size, height: size, touchAction: 'none', cursor: interactive ? 'grab' : 'default' }} />;
});

function todayStr() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  const d1 = new Date(a + 'T00:00:00');
  const d2 = new Date(b + 'T00:00:00');
  return Math.round((d2 - d1) / 86400000);
}

function applyDecay(profile) {
  const p = { ...profile };
  const today = todayStr();
  if (!p.lastLogDate) {
    p.mood = 'neutral';
    return p;
  }
  if (p.lastLogDate === today) {
    p.mood = 'happy';
    return p;
  }
  const gap = daysBetween(p.lastLogDate, today);
  if (gap <= 1) {
    p.mood = 'neutral';
    return p;
  }
  const missed = gap - 1;
  p.streak = 0;
  p.xp = Math.max(0, p.xp - missed * 15);
  p.mood = 'sad';
  p.lastDecayDays = missed;
  return p;
}

const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

/* ============================== CONTRIBUTION GRID ============================== */

function hexToRgba(hex, alpha) {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildGrid(history, weeks) {
  const totals = {};
  history.forEach((h) => {
    totals[h.date] = (totals[h.date] || 0) + h.minutes;
  });
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (weeks * 7 - 1));
  start.setDate(start.getDate() - start.getDay());
  const totalDays = Math.round((today - start) / 86400000) + 1;
  const totalWeeks = Math.ceil(totalDays / 7);
  const cols = [];
  let cur = new Date(start);
  for (let w = 0; w < totalWeeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const key = cur.toISOString().slice(0, 10);
      col.push({ date: key, minutes: totals[key] || 0, future: cur > today });
      cur.setDate(cur.getDate() + 1);
    }
    cols.push(col);
  }
  return cols;
}

function intensityColor(mins, accent) {
  if (mins <= 0) return '#EBEDF2';
  if (mins <= 15) return hexToRgba(accent, 0.35);
  if (mins <= 30) return hexToRgba(accent, 0.55);
  if (mins <= 60) return hexToRgba(accent, 0.78);
  return accent;
}

function ContributionGrid({ history, accent }) {
  const cols = buildGrid(history, 13);
  return (
    <div>
      <div className="heat-scroll">
        <div className="heat-grid">
          {cols.map((col, i) => (
            <div className="heat-col" key={i}>
              {col.map((cell, j) => (
                <div
                  key={j}
                  className="heat-cell"
                  title={cell.future ? '' : `${cell.date} · ${cell.minutes}m`}
                  style={{ background: cell.future ? 'transparent' : intensityColor(cell.minutes, accent) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="heat-legend">
        <span>less</span>
        {[0, 10, 20, 45, 70].map((m, i) => (
          <div key={i} className="heat-cell" style={{ background: intensityColor(m, accent) }} />
        ))}
        <span>more</span>
      </div>
    </div>
  );
}

/* ============================== UI PIECES ============================== */

function FlameIcon({ color = '#FF6B4A', size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M12 2c1 3-2 4-2 7a3 3 0 006 0c0-1-.5-2-1-2 2 1 3 3 3 5a6 6 0 01-12 0c0-4 3-6 6-10z"
        fill={color}
      />
    </svg>
  );
}

function PetPicker({ onChoose }) {
  return (
    <div className="picker">
      <div className="eyebrow">// choose your companion</div>
      <h1 className="picker-title">Pick a pet that grows with your code.</h1>
      <p className="picker-sub">Log real sessions from VS Code, LeetCode, Claude, ChatGPT, Gemini — anywhere you build. Skip a day and it wilts. Show up and it evolves.</p>
      <div className="picker-grid">
        {ELEMENT_IDS.map((id) => {
          const el = ELEMENTS[id];
          return (
            <button key={id} className="picker-card" onClick={() => onChoose(id)} style={{ '--el-base': css(el.base), '--el-light': css(el.light) }}>
              <div className="picker-art"><Pet3D elementId={id} tier={0} mood="neutral" size={92} interactive={false} autoSpin={true} /></div>
              <div className="picker-name">{el.label}</div>
              <div className="picker-tagline">{el.tagline}</div>
              <div className="picker-cta">Choose {el.label} ▸</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PLATFORMS = ['VS Code', 'Claude', 'ChatGPT', 'Gemini', 'LeetCode', 'Cursor', 'GitHub', 'Other'];
const HALF_PI = Math.PI / 2;
const VIEW_PRESETS = [
  { label: 'Front', theta: 0, phi: HALF_PI },
  { label: 'Back', theta: Math.PI, phi: HALF_PI },
  { label: 'Left', theta: -HALF_PI, phi: HALF_PI },
  { label: 'Right', theta: HALF_PI, phi: HALF_PI },
  { label: 'Top', theta: 0.6, phi: 0.22 },
  { label: 'Bottom', theta: 0.6, phi: Math.PI - 0.22 },
];

function Dashboard({ profile, setProfile, persist, storageOk }) {
  const el = ELEMENTS[profile.type];
  const level = getLevel(profile.xp);
  const tier = getTier(level);
  const band = bandOf(tier);
  const maxed = level >= 100;
  const nextFormLevel = Math.min(100, (tier + 1) * 5 + 1);
  const levelsToNextForm = tier >= 19 ? 0 : nextFormLevel - level;
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [customPlatform, setCustomPlatform] = useState('');
  const [minutes, setMinutes] = useState('');
  const [celebrate, setCelebrate] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [hasDraggedOnce, setHasDraggedOnce] = useState(false);
  const pet3dRef = useRef(null);

  const today = todayStr();
  const todayMinutes = profile.history.filter((h) => h.date === today).reduce((s, h) => s + h.minutes, 0);
  const loggedToday = profile.lastLogDate === today;

  const xpIntoLevel = profile.xp - XP_THRESHOLDS[level];
  const xpSpan = level < 100 ? XP_THRESHOLDS[level + 1] - XP_THRESHOLDS[level] : 1;
  const pct = level < 100 ? Math.min(100, Math.round((xpIntoLevel / xpSpan) * 100)) : 100;

  function commitLog(mins) {
    if (!mins || mins <= 0) return;
    const platformLabel = platform === 'Other' ? (customPlatform.trim() || 'Other') : platform;
    const prevTier = getTier(getLevel(profile.xp));
    let p = { ...profile };
    if (p.lastLogDate === today) {
      // already active today, streak unchanged
    } else if (p.lastLogDate && daysBetween(p.lastLogDate, today) === 1) {
      p.streak = p.streak + 1;
    } else {
      p.streak = 1;
    }
    p.xp = p.xp + mins;
    if (STREAK_MILESTONES.includes(p.streak) && p.lastLogDate !== today) p.xp += 25;
    p.longestStreak = Math.max(p.longestStreak || 0, p.streak);
    p.lastLogDate = today;
    p.mood = 'happy';
    p.history = [...p.history, { date: today, platform: platformLabel, minutes: mins }].slice(-400);
    p.lastDecayDays = 0;

    setProfile(p);
    persist(p);
    setMinutes('');
    setCustomPlatform('');
    const newTier = getTier(getLevel(p.xp));
    if (newTier !== prevTier) {
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 2600);
    }
  }

  function handleLogClick() {
    commitLog(parseInt(minutes, 10));
  }

  function handleQuickAdd(v) {
    commitLog(v);
  }

  function saveName() {
    const nm = nameDraft.trim() || el.defaultName;
    const p = { ...profile, name: nm };
    setProfile(p);
    persist(p);
    setEditingName(false);
  }

  function doReset() {
    persist(null);
    setProfile(null);
  }

  return (
    <div className="window">
      <div className="titlebar">
        <div className="dots">
          <span className="dot" style={{ background: '#FF6B4A' }} />
          <span className="dot" style={{ background: '#F5C647' }} />
          <span className="dot" style={{ background: '#58B368' }} />
        </div>
        <div className="tab">
          <span className="tab-file">~/pets/{profile.name.toLowerCase()}.pet</span>
          <span className={'unsaved-dot' + (loggedToday ? '' : ' pulse')} />
        </div>
        {!confirmingReset ? (
          <button className="chrome-link" onClick={() => setConfirmingReset(true)}>change pet ↺</button>
        ) : (
          <span className="confirm-row">
            <button className="chrome-link danger" onClick={doReset}>confirm reset</button>
            <button className="chrome-link" onClick={() => setConfirmingReset(false)}>cancel</button>
          </span>
        )}
      </div>

      <div className="content">
        <div className="gutter" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => <div key={i}>{i + 1}</div>)}
        </div>

        <div className="main">
          <div className="hero-row">
            <div className="pet-stage" style={{ background: `radial-gradient(circle at 50% 40%, ${css(el.light)}, transparent 70%)` }}>
              <Pet3D ref={pet3dRef} elementId={profile.type} tier={tier} mood={profile.mood} size={168} interactive autoSpin={!hasDraggedOnce} />
              {celebrate && (
                <div className="celebrate">
                  <div className="celebrate-badge">New form → {tierName(tier)}!</div>
                </div>
              )}
              <div className="drag-hint">drag to rotate ↻</div>
              <div className="view-buttons">
                {VIEW_PRESETS.map((v) => (
                  <button key={v.label} className="view-btn" onClick={() => { setHasDraggedOnce(true); pet3dRef.current && pet3dRef.current.setView(v.theta, v.phi); }}>{v.label}</button>
                ))}
              </div>
            </div>

            <div className="stats">
              <div className="name-row">
                {editingName ? (
                  <input
                    autoFocus
                    className="name-input"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={saveName}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveName(); }}
                    maxLength={16}
                  />
                ) : (
                  <h2 className="pet-name" onClick={() => setEditingName(true)} title="Click to rename">{profile.name}</h2>
                )}
                <span className="pet-type-badge" style={{ color: css(el.dark), background: css(el.light) }}>{el.label}</span>
              </div>
              <div className="eyebrow">// Lv {level}/100 — {tierName(tier)}{profile.mood === 'sad' ? ' · wilting' : ''}</div>

              <div className="xp-bar-wrap">
                <div className="xp-bar-track">
                  <div className="xp-bar-fill" style={{ width: pct + '%', background: css(el.base) }} />
                </div>
                <div className="xp-label">
                  {maxed
                    ? '// max level reached ✨ final form'
                    : `// ${xpIntoLevel}/${xpSpan} xp to Lv ${level + 1}` + (levelsToNextForm > 0 ? ` · ${levelsToNextForm} to next form` : '')}
                </div>
              </div>

              <div className="stat-chips">
                <div className="chip">
                  <FlameIcon color={profile.streak > 0 ? '#FF6B4A' : '#B7BCC9'} />
                  <span>{profile.streak}-day streak</span>
                </div>
                <div className="chip mono">best {profile.longestStreak || 0}d</div>
                <div className="chip mono">today {todayMinutes}m</div>
                <div className="chip mono">total {profile.totalMinutesAll || profile.xp}m</div>
              </div>

              {profile.mood === 'sad' && (
                <div className="warn">Missed {profile.lastDecayDays || 1} day{(profile.lastDecayDays || 1) > 1 ? 's' : ''} — streak reset and {profile.name} shrank a little. Log a session to bounce back.</div>
              )}
            </div>
          </div>

          <div className="divider"><span>// activity</span></div>
          <ContributionGrid history={profile.history} accent={css(el.base)} />

          <div className="divider"><span>// log a session</span></div>
          <div className="log-panel">
            <div className="log-row">
              <select className="select" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              {platform === 'Other' && (
                <input className="text-input" placeholder="Platform name" value={customPlatform} onChange={(e) => setCustomPlatform(e.target.value)} />
              )}
              <input
                className="text-input mins"
                type="number"
                min="1"
                placeholder="minutes"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
              <button className="run-btn" onClick={handleLogClick}>Log session ▸</button>
            </div>
            <div className="quick-row">
              {[15, 30, 60].map((v) => (
                <button key={v} className="quick-chip" onClick={() => handleQuickAdd(v)}>+{v}m</button>
              ))}
            </div>
          </div>

          {profile.history.length > 0 && (
            <>
              <div className="divider"><span>// recent</span></div>
              <div className="recent-list">
                {[...profile.history].slice(-6).reverse().map((h, i) => (
                  <div className="recent-row" key={i}>
                    <span className="mono">{h.date}</span>
                    <span>{h.platform}</span>
                    <span className="mono">{h.minutes}m</span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="footer-note">// {profile.name} reflects your last 24h. skip a day, it wilts. code today, it grows.{!storageOk ? ' (progress saves for this session only)' : ''}</div>
        </div>
      </div>
    </div>
  );
}

/* ============================== APP ROOT ============================== */

const STORAGE_KEY = 'petcode-profile-v1';

export default function PetCodeApp() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (typeof window === 'undefined' || !window.storage) {
        setStorageOk(false);
        setLoading(false);
        return;
      }
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (!cancelled && res && res.value) {
          let p = JSON.parse(res.value);
          p = applyDecay(p);
          try { await window.storage.set(STORAGE_KEY, JSON.stringify(p), false); } catch (e) {}
          if (!cancelled) setProfile(p);
        }
      } catch (e) {
        // no existing key yet — fresh user
      }
      if (!cancelled) setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const persist = useCallback(async (p) => {
    if (typeof window === 'undefined' || !window.storage) return;
    try {
      if (p === null) {
        await window.storage.delete(STORAGE_KEY, false);
      } else {
        await window.storage.set(STORAGE_KEY, JSON.stringify(p), false);
      }
    } catch (e) {
      // best-effort persistence; game still works in-memory this session
    }
  }, []);

  function choosePet(type) {
    const p = {
      type,
      name: ELEMENTS[type].defaultName,
      xp: 0,
      streak: 0,
      longestStreak: 0,
      lastLogDate: null,
      mood: 'neutral',
      history: [],
      lastDecayDays: 0,
    };
    setProfile(p);
    persist(p);
  }

  return (
    <div className="app-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

        .app-root {
          --paper: #F3F5EE;
          --panel: #FFFFFF;
          --chrome: #232636;
          --chrome-text: #C9CCE0;
          --ink: #23262B;
          --ink-muted: #6B7080;
          --accent: #5B5FEF;
          --accent-soft: #E7E7FC;
          --line: #E4E3DC;
          font-family: 'Inter', system-ui, sans-serif;
          color: var(--ink);
          background: var(--paper);
          padding: 28px 16px;
          min-height: 100%;
          box-sizing: border-box;
          display: flex;
          justify-content: center;
        }
        .app-root * { box-sizing: border-box; }
        .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
        .eyebrow { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--ink-muted); letter-spacing: .02em; margin-bottom: 6px; }

        /* ---- loading ---- */
        .loading-wrap { display:flex; align-items:center; justify-content:center; min-height:200px; font-family:'JetBrains Mono',monospace; color: var(--ink-muted); }
        .cursor-blink { display:inline-block; width:8px; height:16px; background:var(--accent); margin-left:4px; animation: blink 1s steps(1) infinite; }
        @keyframes blink { 0%,49%{opacity:1} 50%,100%{opacity:0} }

        /* ---- picker ---- */
        .picker { max-width: 900px; width:100%; }
        .picker-title { font-family:'Baloo 2', sans-serif; font-size: 34px; font-weight:700; margin: 0 0 10px; line-height:1.15; }
        .picker-sub { color: var(--ink-muted); max-width: 560px; margin: 0 0 26px; line-height:1.5; }
        .picker-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 12px; }
        .picker-card {
          background: var(--panel); border: 1.5px solid var(--line); border-radius: 16px;
          padding: 14px 10px 16px; cursor:pointer; text-align:center; transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease;
          display:flex; flex-direction:column; align-items:center; font-family:inherit;
        }
        .picker-card:hover, .picker-card:focus-visible { transform: translateY(-3px); box-shadow: 0 10px 24px rgba(30,30,40,.08); border-color: var(--el-base); outline:none; }
        .picker-art { margin-bottom: 4px; }
        .picker-name { font-family:'Baloo 2', sans-serif; font-weight:600; font-size:17px; }
        .picker-tagline { font-size: 11.5px; color: var(--ink-muted); margin: 4px 0 12px; line-height:1.35; min-height: 30px; }
        .picker-cta { font-family:'JetBrains Mono', monospace; font-size: 11px; color: var(--el-dark, var(--accent)); background: var(--el-light); padding: 5px 10px; border-radius: 999px; }

        /* ---- window shell ---- */
        .window { max-width: 900px; width:100%; background: var(--panel); border-radius: 14px; overflow:hidden; box-shadow: 0 18px 44px rgba(30,32,50,.10); border:1px solid var(--line); }
        .titlebar { background: var(--chrome); display:flex; align-items:center; gap: 14px; padding: 10px 14px; }
        .dots { display:flex; gap:6px; }
        .dot { width:9px; height:9px; border-radius:50%; display:inline-block; }
        .tab { display:flex; align-items:center; gap:6px; background: rgba(255,255,255,.06); padding: 4px 10px; border-radius: 6px; }
        .tab-file { font-family:'JetBrains Mono', monospace; font-size: 12px; color: var(--chrome-text); }
        .unsaved-dot { width:6px; height:6px; border-radius:50%; background:#586080; }
        .unsaved-dot.pulse { background:#F5C647; animation: pulse 1.6s ease-in-out infinite; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.35} }
        .chrome-link { margin-left:auto; background:none; border:none; color: var(--chrome-text); font-family:'JetBrains Mono',monospace; font-size:11.5px; cursor:pointer; padding:4px 6px; border-radius:5px; }
        .chrome-link:hover, .chrome-link:focus-visible { background: rgba(255,255,255,.1); outline:none; }
        .chrome-link.danger { color:#FF9C8A; }
        .confirm-row { margin-left:auto; display:flex; gap:4px; }

        .content { display:flex; }
        .gutter { display:flex; flex-direction:column; padding: 24px 10px; font-family:'JetBrains Mono',monospace; font-size:11px; color:#CDD0DC; background:#FAFAF9; border-right:1px solid var(--line); text-align:right; line-height: 1.75; user-select:none; }
        .main { flex:1; padding: 24px 24px 28px; min-width:0; }

        .hero-row { display:flex; gap: 26px; align-items:center; flex-wrap: wrap; }
        .pet-stage { position:relative; width: 200px; height:260px; border-radius:20px; display:flex; align-items:center; justify-content:center; flex-shrink:0; padding-bottom:24px; }
        .celebrate { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; }
        .celebrate-badge { background: var(--accent); color:#fff; font-family:'Baloo 2',sans-serif; font-weight:600; font-size:13px; padding:8px 14px; border-radius:999px; animation: pop .35s ease; box-shadow: 0 8px 20px rgba(91,95,239,.35); }
        .pet3d-mount { touch-action:none; }
        .pet3d-mount canvas { display:block; }
        .drag-hint { position:absolute; bottom:44px; left:0; right:0; text-align:center; font-family:'JetBrains Mono',monospace; font-size:10px; color: var(--ink-muted); opacity:0.65; pointer-events:none; }
        .view-buttons { position:absolute; bottom:8px; left:0; right:0; display:flex; justify-content:center; gap:4px; flex-wrap:wrap; padding:0 6px; }
        .view-btn { font-family:'JetBrains Mono',monospace; font-size:9.5px; background:rgba(255,255,255,.85); border:1px solid var(--line); border-radius:999px; padding:3px 8px; cursor:pointer; color: var(--ink-muted); }
        .view-btn:hover, .view-btn:focus-visible { border-color: var(--accent); color: var(--accent); outline:none; }
        @keyframes pop { from{ transform:scale(.7); opacity:0 } to{ transform:scale(1); opacity:1 } }

        .stats { flex:1; min-width:220px; }
        .name-row { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
        .pet-name { font-family:'Baloo 2',sans-serif; font-size:24px; margin:0; cursor:text; }
        .name-input { font-family:'Baloo 2',sans-serif; font-size:22px; border:1.5px solid var(--accent); border-radius:8px; padding: 2px 8px; width: 150px; }
        .pet-type-badge { font-family:'JetBrains Mono',monospace; font-size:11px; padding: 3px 9px; border-radius: 999px; }

        .xp-bar-wrap { margin: 14px 0 6px; }
        .xp-bar-track { height:10px; border-radius:999px; background:#EEEEF3; overflow:hidden; }
        .xp-bar-fill { height:100%; border-radius:999px; transition: width .5s ease; }
        .xp-label { font-family:'JetBrains Mono',monospace; font-size:11.5px; color: var(--ink-muted); margin-top:6px; }

        .stat-chips { display:flex; gap:8px; flex-wrap:wrap; margin-top:12px; }
        .chip { display:flex; align-items:center; gap:5px; background:#F5F5F0; border-radius:999px; padding:5px 10px; font-size:12.5px; }
        .chip.mono { font-family:'JetBrains Mono',monospace; font-size:11.5px; color: var(--ink-muted); }

        .warn { margin-top:12px; font-size:12.5px; background:#FFF3EE; color:#A8442D; border:1px solid #F6D2C4; padding:8px 10px; border-radius:10px; line-height:1.4; }

        .divider { display:flex; align-items:center; margin: 22px 0 12px; }
        .divider span { font-family:'JetBrains Mono',monospace; font-size:11.5px; color: var(--ink-muted); }
        .divider::after { content:''; flex:1; height:1px; background: var(--line); margin-left:10px; }

        .heat-scroll { overflow-x:auto; padding-bottom:4px; }
        .heat-grid { display:flex; gap:3px; width:max-content; }
        .heat-col { display:flex; flex-direction:column; gap:3px; }
        .heat-cell { width:10px; height:10px; border-radius:2.5px; }
        .heat-legend { display:flex; align-items:center; gap:4px; margin-top:8px; font-family:'JetBrains Mono',monospace; font-size:10.5px; color: var(--ink-muted); }

        .log-panel { background:#FAFAF7; border:1px solid var(--line); border-radius:12px; padding:14px; }
        .log-row { display:flex; gap:8px; flex-wrap:wrap; }
        .select, .text-input { font-family:'Inter',sans-serif; font-size:13px; padding:9px 10px; border-radius:8px; border:1.5px solid var(--line); background:#fff; }
        .select:focus-visible, .text-input:focus-visible { outline:2px solid var(--accent); outline-offset:1px; border-color: var(--accent); }
        .text-input.mins { width:96px; }
        .run-btn { font-family:'JetBrains Mono',monospace; font-size:13px; background: var(--accent); color:#fff; border:none; border-radius:8px; padding:9px 16px; cursor:pointer; }
        .run-btn:hover, .run-btn:focus-visible { background:#4a4ed9; outline:none; }
        .quick-row { display:flex; gap:8px; margin-top:10px; }
        .quick-chip { font-family:'JetBrains Mono',monospace; font-size:12px; background:#fff; border:1.5px solid var(--line); border-radius:999px; padding:5px 12px; cursor:pointer; }
        .quick-chip:hover, .quick-chip:focus-visible { border-color: var(--accent); color: var(--accent); outline:none; }

        .recent-list { display:flex; flex-direction:column; gap:2px; }
        .recent-row { display:flex; justify-content:space-between; font-size:12.5px; padding:7px 4px; border-bottom:1px dashed var(--line); }
        .recent-row:last-child { border-bottom:none; }

        .footer-note { margin-top:22px; font-family:'JetBrains Mono',monospace; font-size:11px; color:#9CA0AC; font-style:italic; }

        .pet-breathe { animation: breathe 4.5s ease-in-out infinite; }
        @keyframes breathe { 0%,100%{ transform: translate(100px,110px) scale(1) translate(-100px,-110px); } 50%{ } }
        .ember { animation: floatUp 2.4s ease-in-out infinite; }
        @keyframes floatUp { 0%{ transform:translateY(0); opacity:.9 } 50%{ transform:translateY(-8px); opacity:.4 } 100%{ transform:translateY(-14px); opacity:0 } }
        .floaty { animation: floaty 3s ease-in-out infinite; }
        @keyframes floaty { 0%,100%{ transform: translateY(0) } 50%{ transform: translateY(-4px) } }
        .twinkle { animation: twinkle 1.8s ease-in-out infinite; transform-origin: center; }
        @keyframes twinkle { 0%,100%{ opacity:.35; transform:scale(.85) } 50%{ opacity:1; transform:scale(1.1) } }

        @media (max-width: 640px) {
          .gutter { display:none; }
          .main { padding: 18px 16px 22px; }
          .hero-row { flex-direction:column; }
          .pet-stage { width: 100%; max-width:220px; }
        }
      `}</style>

      {loading ? (
        <div className="loading-wrap">loading pet<span className="cursor-blink" /></div>
      ) : !profile ? (
        <PetPicker onChoose={choosePet} />
      ) : (
        <Dashboard profile={profile} setProfile={setProfile} persist={persist} storageOk={storageOk} />
      )}
    </div>
  );
}
