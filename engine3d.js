(() => {
  'use strict';

  const WEAPON_SKINS = [
    { id: 'tactical', name: 'Tactico Negro',   cost: 0,   tint: null,           accent: null },
    { id: 'desert',   name: 'Desierto Arena',  cost: 180, tint: [154, 132, 96], accent: [250, 204, 21] },
    { id: 'gold',     name: 'Oro Real',        cost: 400, tint: [212, 166, 42], accent: [255, 245, 195] },
    { id: 'cyber',    name: 'Neon Cyber AR',   cost: 600, tint: [30, 24, 66],   accent: [46, 242, 184] }
  ];

  const WEAPON_CATALOG = [
    {
      id: 'usp', name: 'USP-AR TACTICA', short: 'USP', auto: false, unlockCost: 0,
      magCap: 12, reserveMax: 48, fireMs: 160, reloadMs: 1300,
      dmgBody: 34, dmgHead: 100, recoilKick: 1.0, slideTravel: 0.45,
      ejectionPos: [0.16, 0.24, 0.25], muzzlePos: [0.0, 0.22, 1.38],
      layers: {
        chassis: [
          { cx: 0, cy: 0.05, cz: 0.35, sx: 0.22, sy: 0.18, sz: 1.45, col: [44, 52, 64], skinable: true },
          { cx: 0, cy: -0.34, cz: -0.18, sx: 0.20, sy: 0.62, sz: 0.34, col: [32, 38, 46] },
          { cx: 0, cy: -0.12, cz: 0.24, sx: 0.08, sy: 0.16, sz: 0.34, col: [56, 66, 80] }
        ],
        barrel: [
          { cx: 0, cy: 0.22, cz: 0.60, sx: 0.10, sy: 0.10, sz: 1.40, col: [158, 170, 184] }
        ],
        slide: [
          { cx: 0, cy: 0.24, cz: 0.36, sx: 0.24, sy: 0.22, sz: 1.48, col: [72, 86, 102], skinable: true },
          { cx: -0.06, cy: 0.38, cz: -0.30, sx: 0.04, sy: 0.06, sz: 0.06, col: [46, 242, 184], accent: true },
          { cx:  0.06, cy: 0.38, cz: -0.30, sx: 0.04, sy: 0.06, sz: 0.06, col: [46, 242, 184], accent: true },
          { cx:  0.00, cy: 0.38, cz:  1.02, sx: 0.04, sy: 0.07, sz: 0.06, col: [46, 242, 184], accent: true }
        ],
        magazine: [
          { cx: 0, cy: -0.40, cz: -0.18, sx: 0.15, sy: 0.68, sz: 0.24, col: [22, 26, 32] },
          { cx: 0, cy: -0.04, cz: -0.18, sx: 0.11, sy: 0.06, sz: 0.18, col: [222, 180, 56] }
        ]
      }
    },
    {
      id: 'mp5', name: 'MP5-AR SUBFUSIL', short: 'MP5', auto: true, unlockCost: 0,
      magCap: 30, reserveMax: 90, fireMs: 92, reloadMs: 1600,
      dmgBody: 25, dmgHead: 82, recoilKick: 0.72, slideTravel: 0.38,
      ejectionPos: [0.18, 0.22, 0.45], muzzlePos: [0.0, 0.18, 1.98],
      layers: {
        chassis: [
          { cx: 0, cy: 0.12, cz: 0.40, sx: 0.24, sy: 0.28, sz: 1.78, col: [36, 42, 50], skinable: true },
          { cx: 0, cy: -0.28, cz: -0.20, sx: 0.18, sy: 0.56, sz: 0.28, col: [26, 30, 36] },
          { cx: 0, cy: 0.10, cz: 1.28, sx: 0.22, sy: 0.24, sz: 0.68, col: [48, 56, 66], skinable: true },
          { cx: 0, cy: 0.36, cz: 0.28, sx: 0.18, sy: 0.16, sz: 0.46, col: [28, 34, 42] },
          { cx: 0, cy: 0.38, cz: 0.28, sx: 0.05, sy: 0.05, sz: 0.06, col: [255, 59, 48], accent: true }
        ],
        barrel: [
          { cx: 0, cy: 0.18, cz: 1.48, sx: 0.10, sy: 0.10, sz: 0.96, col: [132, 144, 158] }
        ],
        slide: [
          { cx: 0.13, cy: 0.22, cz: 0.48, sx: 0.06, sy: 0.10, sz: 0.46, col: [165, 178, 192] }
        ],
        magazine: [
          { cx: 0, cy: -0.40, cz: 0.62, sx: 0.14, sy: 0.86, sz: 0.22, col: [24, 28, 34] },
          { cx: 0, cy:  0.04, cz: 0.62, sx: 0.10, sy: 0.06, sz: 0.16, col: [222, 180, 56] }
        ]
      }
    },
    {
      id: 'm4', name: 'M4-AR CARABINA', short: 'M4', auto: true, unlockCost: 0,
      magCap: 30, reserveMax: 90, fireMs: 105, reloadMs: 1800,
      dmgBody: 34, dmgHead: 96, recoilKick: 0.86, slideTravel: 0.44,
      ejectionPos: [0.19, 0.22, 0.36], muzzlePos: [0.0, 0.20, 2.32],
      layers: {
        chassis: [
          { cx: 0, cy: 0.10, cz: 0.35, sx: 0.26, sy: 0.30, sz: 1.55, col: [44, 52, 46], skinable: true },
          { cx: 0, cy: -0.32, cz: -0.26, sx: 0.19, sy: 0.58, sz: 0.28, col: [28, 32, 30] },
          { cx: 0, cy: 0.16, cz: 1.38, sx: 0.24, sy: 0.26, sz: 0.96, col: [56, 66, 58], skinable: true },
          { cx: 0, cy: 0.34, cz: 0.55, sx: 0.14, sy: 0.08, sz: 1.65, col: [34, 40, 38] },
          { cx: 0, cy: 0.48, cz: 0.30, sx: 0.18, sy: 0.18, sz: 0.56, col: [24, 28, 34] },
          { cx: 0, cy: 0.48, cz: 0.30, sx: 0.06, sy: 0.06, sz: 0.08, col: [46, 242, 184], accent: true }
        ],
        barrel: [
          { cx: 0, cy: 0.20, cz: 1.72, sx: 0.09, sy: 0.09, sz: 1.12, col: [110, 120, 130] }
        ],
        slide: [
          { cx: 0.14, cy: 0.20, cz: 0.42, sx: 0.05, sy: 0.12, sz: 0.42, col: [185, 195, 205] }
        ],
        magazine: [
          { cx: 0, cy: -0.36, cz: 0.56, sx: 0.16, sy: 0.82, sz: 0.32, col: [30, 34, 38] },
          { cx: 0, cy:  0.06, cz: 0.56, sx: 0.12, sy: 0.06, sz: 0.24, col: [222, 180, 56] }
        ]
      }
    },
    {
      id: 'ak', name: 'AK-47 AR ASALTO', short: 'AK', auto: true, unlockCost: 260,
      magCap: 30, reserveMax: 90, fireMs: 118, reloadMs: 1900,
      dmgBody: 40, dmgHead: 115, recoilKick: 1.10, slideTravel: 0.48,
      ejectionPos: [0.19, 0.22, 0.40], muzzlePos: [0.0, 0.20, 2.38],
      layers: {
        chassis: [
          { cx: 0, cy: 0.10, cz: 0.32, sx: 0.26, sy: 0.30, sz: 1.48, col: [40, 44, 50], skinable: true },
          { cx: 0, cy: -0.02, cz: -0.58, sx: 0.20, sy: 0.26, sz: 0.72, col: [132, 74, 36], skinable: true },
          { cx: 0, cy: -0.30, cz: -0.22, sx: 0.18, sy: 0.54, sz: 0.26, col: [118, 64, 32] },
          { cx: 0, cy: 0.14, cz: 1.32, sx: 0.22, sy: 0.24, sz: 0.78, col: [142, 82, 42], skinable: true }
        ],
        barrel: [
          { cx: 0, cy: 0.20, cz: 1.78, sx: 0.10, sy: 0.10, sz: 1.18, col: [72, 78, 86] },
          { cx: 0, cy: 0.34, cz: 2.24, sx: 0.06, sy: 0.14, sz: 0.06, col: [255, 204, 0], accent: true }
        ],
        slide: [
          { cx: 0.15, cy: 0.20, cz: 0.44, sx: 0.07, sy: 0.10, sz: 0.48, col: [190, 200, 210] }
        ],
        magazine: [
          { cx: 0, cy: -0.40, cz: 0.62, sx: 0.16, sy: 0.90, sz: 0.30, col: [118, 56, 30] },
          { cx: 0, cy:  0.06, cz: 0.62, sx: 0.12, sy: 0.06, sz: 0.22, col: [222, 180, 56] }
        ]
      }
    },
    {
      id: 'awp', name: 'AWP-AR FRANCOTIRADOR', short: 'AWP', auto: false, unlockCost: 420,
      magCap: 5, reserveMax: 25, fireMs: 780, reloadMs: 2150,
      dmgBody: 95, dmgHead: 220, recoilKick: 1.35, slideTravel: 0.54,
      ejectionPos: [0.18, 0.22, 0.32], muzzlePos: [0.0, 0.20, 2.72],
      layers: {
        chassis: [
          { cx: 0, cy: 0.08, cz: 0.36, sx: 0.26, sy: 0.30, sz: 1.85, col: [54, 86, 62], skinable: true },
          { cx: 0, cy: -0.02, cz: -0.62, sx: 0.20, sy: 0.28, sz: 0.78, col: [44, 72, 52], skinable: true },
          { cx: 0, cy: 0.44, cz: 0.42, sx: 0.20, sy: 0.20, sz: 1.05, col: [24, 28, 34] },
          { cx: 0, cy: 0.44, cz: 0.96, sx: 0.22, sy: 0.22, sz: 0.08, col: [56, 189, 248], accent: true }
        ],
        barrel: [
          { cx: 0, cy: 0.20, cz: 1.98, sx: 0.11, sy: 0.11, sz: 1.54, col: [48, 54, 62] }
        ],
        slide: [
          { cx: 0.16, cy: 0.22, cz: 0.24, sx: 0.09, sy: 0.09, sz: 0.36, col: [200, 210, 220] }
        ],
        magazine: [
          { cx: 0, cy: -0.28, cz: 0.50, sx: 0.16, sy: 0.56, sz: 0.34, col: [24, 28, 34] },
          { cx: 0, cy:  0.02, cz: 0.50, sx: 0.12, sy: 0.06, sz: 0.24, col: [236, 190, 56] }
        ]
      }
    }
  ];

  const CUBE_VERTS = [
    [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
    [-0.5, -0.5,  0.5], [0.5, -0.5,  0.5], [0.5, 0.5,  0.5], [-0.5, 0.5,  0.5]
  ];
  const CUBE_FACES = [
    { idx: [0, 3, 2, 1], shade: 0.72 }, { idx: [4, 5, 6, 7], shade: 0.85 },
    { idx: [3, 7, 6, 2], shade: 1.16 }, { idx: [0, 1, 5, 4], shade: 0.56 },
    { idx: [1, 2, 6, 5], shade: 0.94 }, { idx: [0, 4, 7, 3], shade: 0.68 }
  ];

  const SHELL_POOL_SIZE = 30;
  const shells = [];
  for (let i = 0; i < SHELL_POOL_SIZE; i++) {
    shells.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, life: 0 });
  }
  const faceQueue = [];

  function rotatePoint(x, y, z, rx, ry, rz) {
    let cy = Math.cos(rx), sy = Math.sin(rx);
    let y1 = y * cy - z * sy, z1 = y * sy + z * cy, x1 = x;
    let cx = Math.cos(ry), sx = Math.sin(ry);
    let x2 = x1 * cx + z1 * sx, z2 = -x1 * sx + z1 * cx, y2 = y1;
    let cz = Math.cos(rz), sz = Math.sin(rz);
    return [x2 * cz - y2 * sz, x2 * sz + y2 * cz, z2];
  }

  function pushBox(box, skin, ox, oy, oz, rx, ry, rz, camPos, fov, hw, hh) {
    const verts = new Array(8);
    for (let i = 0; i < 8; i++) {
      const v = CUBE_VERTS[i];
      const r = rotatePoint(box.cx + v[0] * box.sx + ox, box.cy + v[1] * box.sy + oy, box.cz + v[2] * box.sz + oz, rx, ry, rz);
      verts[i] = [r[0] + camPos[0], r[1] + camPos[1], r[2] + camPos[2]];
    }
    let col = box.col;
    if (skin) {
      if (box.skinable && skin.tint) col = skin.tint;
      else if (box.accent && skin.accent) col = skin.accent;
    }
    for (let f = 0; f < 6; f++) {
      const face = CUBE_FACES[f];
      const p0 = verts[face.idx[0]], p1 = verts[face.idx[1]], p2 = verts[face.idx[2]], p3 = verts[face.idx[3]];
      if (p0[2] <= 0.18 || p1[2] <= 0.18 || p2[2] <= 0.18 || p3[2] <= 0.18) continue;
      const avgZ = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
      const s0x = hw + (p0[0] * fov) / p0[2], s0y = hh - (p0[1] * fov) / p0[2];
      const s1x = hw + (p1[0] * fov) / p1[2], s1y = hh - (p1[1] * fov) / p1[2];
      const s2x = hw + (p2[0] * fov) / p2[2], s2y = hh - (p2[1] * fov) / p2[2];
      const s3x = hw + (p3[0] * fov) / p3[2], s3y = hh - (p3[1] * fov) / p3[2];
      if ((s1x - s0x) * (s2y - s0y) - (s1y - s0y) * (s2x - s0x) > 0) continue;
      const r = Math.min(255, Math.round(col[0] * face.shade));
      const g = Math.min(255, Math.round(col[1] * face.shade));
      const b = Math.min(255, Math.round(col[2] * face.shade));
      faceQueue.push({ z: avgZ, pts: [s0x, s0y, s1x, s1y, s2x, s2y, s3x, s3y], fill: `rgb(${r},${g},${b})` });
    }
  }

  function spawnShell3D(spec, baseCamPos) {
    for (let i = 0; i < SHELL_POOL_SIZE; i++) {
      const s = shells[i];
      if (!s.active) {
        s.active = true;
        s.x = baseCamPos[0] + spec.ejectionPos[0];
        s.y = baseCamPos[1] + spec.ejectionPos[1];
        s.z = baseCamPos[2] + spec.ejectionPos[2];
        s.vx = 1.65 + Math.random() * 0.75; s.vy = 1.15 + Math.random() * 0.55; s.vz = -0.35 + (Math.random() - 0.5) * 0.45;
        s.rx = Math.random() * 3; s.ry = Math.random() * 3; s.rz = Math.random() * 3;
        s.vrx = 12 + Math.random() * 14; s.vry = 9 + Math.random() * 12; s.vrz = 8 + Math.random() * 10;
        s.life = 1.25; return;
      }
    }
  }

  function renderWeaponAndShells3D(ctx, width, height, spec, skin, anim, dt) {
    const fov = Math.min(width, height) * 1.15;
    const hw = width * 0.5, hh = height * 0.5;
    const camPos = [
      0.74 + anim.swayX * 0.08,
      -0.66 + anim.swayY * 0.06 - anim.recoilPitch * 0.04,
      2.15 - anim.recoilPitch * 0.16
    ];
    const rx = 0.08 + anim.recoilPitch * 0.34;
    const ry = -0.26 + anim.swayX * 0.08;
    const rz = -0.05 + anim.swayX * 0.05;
    faceQueue.length = 0;

    if (!anim.scopeOnlyMode) {
      const L = spec.layers;
      const magOffY = -anim.magDrop * 1.15;
      for (let i = 0; i < L.magazine.length; i++) pushBox(L.magazine[i], skin, 0, magOffY, 0, rx, ry, rz, camPos, fov, hw, hh);
      for (let i = 0; i < L.chassis.length; i++) pushBox(L.chassis[i], skin, 0, 0, 0, rx, ry, rz, camPos, fov, hw, hh);
      for (let i = 0; i < L.barrel.length; i++) pushBox(L.barrel[i], skin, 0, 0, 0, rx, ry, rz, camPos, fov, hw, hh);
      const slideOffZ = -anim.slideKick * spec.slideTravel;
      for (let i = 0; i < L.slide.length; i++) pushBox(L.slide[i], skin, 0, 0, slideOffZ, rx, ry, rz, camPos, fov, hw, hh);
    }

    const shellBox = { cx: 0, cy: 0, cz: 0, sx: 0.055, sy: 0.055, sz: 0.14, col: [232, 186, 52] };
    for (let i = 0; i < SHELL_POOL_SIZE; i++) {
      const s = shells[i]; if (!s.active) continue;
      s.life -= dt; if (s.life <= 0) { s.active = false; continue; }
      s.vy -= 6.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rx += s.vrx * dt; s.ry += s.vry * dt; s.rz += s.vrz * dt;
      pushBox(shellBox, null, 0, 0, 0, s.rx, s.ry, s.rz, [s.x, s.y, s.z], fov, hw, hh);
    }

    faceQueue.sort((a, b) => b.z - a.z);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(10, 16, 24, 0.55)';
    for (let i = 0; i < faceQueue.length; i++) {
      const f = faceQueue[i], p = f.pts;
      ctx.fillStyle = f.fill;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    if (!anim.scopeOnlyMode && anim.muzzleAlpha > 0.05) {
      const mp = rotatePoint(spec.muzzlePos[0], spec.muzzlePos[1], spec.muzzlePos[2], rx, ry, rz);
      const mz = mp[2] + camPos[2];
      if (mz > 0.2) {
        const sx = hw + ((mp[0] + camPos[0]) * fov) / mz, sy = hh - ((mp[1] + camPos[1]) * fov) / mz;
        const rad = (0.44 * fov) / mz;
        ctx.save(); ctx.globalAlpha = anim.muzzleAlpha;
        const grad = ctx.createRadialGradient(sx, sy, rad * 0.1, sx, sy, rad);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, '#ffdf5e'); grad.addColorStop(1, 'rgba(255, 80, 15, 0)');
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    return camPos;
  }

  window.ARStrike3D = { WEAPONS: WEAPON_CATALOG, SKINS: WEAPON_SKINS, spawnShell3D, renderWeaponAndShells3D };
})();
