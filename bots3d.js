(() => {
  'use strict';

  const CUBE_VERTS = [
    [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
    [-0.5, -0.5,  0.5], [0.5, -0.5,  0.5], [0.5, 0.5,  0.5], [-0.5, 0.5,  0.5]
  ];
  const CUBE_FACES = [
    { idx: [0, 3, 2, 1], shade: 0.70 }, { idx: [4, 5, 6, 7], shade: 0.92 },
    { idx: [3, 7, 6, 2], shade: 1.16 }, { idx: [0, 1, 5, 4], shade: 0.54 },
    { idx: [1, 2, 6, 5], shade: 0.94 }, { idx: [0, 4, 7, 3], shade: 0.68 }
  ];
  const faceQueue = [];

  function rot3(x, y, z, rx, ry, rz) {
    let cy = Math.cos(rx), sy = Math.sin(rx);
    let y1 = y * cy - z * sy, z1 = y * sy + z * cy, x1 = x;
    let cx = Math.cos(ry), sx = Math.sin(ry);
    let x2 = x1 * cx + z1 * sx, z2 = -x1 * sx + z1 * cx, y2 = y1;
    let cz = Math.cos(rz), sz = Math.sin(rz);
    return [x2 * cz - y2 * sz, x2 * sz + y2 * cz, z2];
  }

  function pushBox(cx, cy, cz, sx, sy, sz, col, rx, ry, rz, screenX, screenY, scalePx) {
    const verts = new Array(8);
    for (let i = 0; i < 8; i++) {
      const v = CUBE_VERTS[i];
      const r = rot3(cx + v[0] * sx, cy + v[1] * sy, cz + v[2] * sz, rx, ry, rz);
      verts[i] = [r[0], r[1], r[2] + 4.8];
    }
    const fov = scalePx * 4.8;
    for (let f = 0; f < 6; f++) {
      const face = CUBE_FACES[f];
      const p0 = verts[face.idx[0]], p1 = verts[face.idx[1]], p2 = verts[face.idx[2]], p3 = verts[face.idx[3]];
      const avgZ = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
      const s0x = screenX + (p0[0] * fov) / p0[2], s0y = screenY - (p0[1] * fov) / p0[2];
      const s1x = screenX + (p1[0] * fov) / p1[2], s1y = screenY - (p1[1] * fov) / p1[2];
      const s2x = screenX + (p2[0] * fov) / p2[2], s2y = screenY - (p2[1] * fov) / p2[2];
      const s3x = screenX + (p3[0] * fov) / p3[2], s3y = screenY - (p3[1] * fov) / p3[2];
      if ((s1x - s0x) * (s2y - s0y) - (s1y - s0y) * (s2x - s0x) > 0) continue;
      const r = Math.min(255, Math.round(col[0] * face.shade));
      const g = Math.min(255, Math.round(col[1] * face.shade));
      const b = Math.min(255, Math.round(col[2] * face.shade));
      faceQueue.push({ z: avgZ, pts: [s0x, s0y, s1x, s1y, s2x, s2y, s3x, s3y], fill: `rgb(${r},${g},${b})` });
    }
  }

  function getPerspectiveFactor(distMeters, zoomLevel) {
    const d = Math.max(4.5, distMeters || 10.0);
    return Math.max(0.24, Math.min(1.18, (7.6 / d) * (zoomLevel || 1)));
  }

  // Renderiza operador tactico 3D (con chaleco del color del equipo, casco, arma y marcador 6x6 en pecho)
  function renderBot3D(ctx, bot, coverShadowY, zoomLevel, showDistTag) {
    const persp = getPerspectiveFactor(bot.distMeters, zoomLevel);
    const sc = 36 * persp;
    bot.headY = bot.screenY - sc * 0.96;
    bot.headRadiusPx = Math.max(14, sc * 0.42);
    bot.bodyRadiusPx = Math.max(22, sc * 0.85);

    const flash = bot.flash > 0;
    const isRed = bot.team === 'RED';
    const vestCol = flash ? [255, 255, 255] : (isRed ? [220, 42, 42] : [18, 128, 240]);
    const helmCol = flash ? [255, 255, 255] : (isRed ? [132, 24, 24] : [16, 62, 138]);
    const legCol  = [34, 42, 52];
    const ry = Math.sin(bot.walkPhase * 0.5) * 0.25 + (bot.vYaw >= 0 ? 0.18 : -0.18);
    const stride = Math.sin(bot.walkPhase) * 0.14;

    // Sombra proyectada en piso/mueble real
    if (typeof coverShadowY === 'number') {
      const sy = Math.max(bot.screenY + sc * 1.15, coverShadowY);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(bot.screenX, sy, Math.max(10, sc * 0.65), Math.max(3, sc * 0.16), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    faceQueue.length = 0;
    // Piernas
    pushBox(-0.22, -0.76 + stride, 0, 0.28, 0.72, 0.30, legCol, 0, ry, 0, bot.screenX, bot.screenY, sc);
    pushBox( 0.22, -0.76 - stride, 0, 0.28, 0.72, 0.30, legCol, 0, ry, 0, bot.screenX, bot.screenY, sc);
    // Torso / Chaleco tactico del equipo
    pushBox(0, 0.04, 0, 0.82, 0.92, 0.46, vestCol, 0, ry, 0, bot.screenX, bot.screenY, sc);
    // Marcador tactico blanco/negro en el pecho/telefono
    pushBox(0, 0.08, 0.26, 0.36, 0.34, 0.06, [245, 248, 252], 0, ry, 0, bot.screenX, bot.screenY, sc);
    pushBox(0, 0.08, 0.29, 0.20, 0.18, 0.04, [15, 20, 28], 0, ry, 0, bot.screenX, bot.screenY, sc);
    // Brazos + Rifle enemigo apuntando
    pushBox(-0.54, 0.06, 0.10, 0.24, 0.74, 0.26, [44, 52, 64], 0, ry, 0, bot.screenX, bot.screenY, sc);
    pushBox( 0.54, 0.12, 0.22, 0.24, 0.66, 0.26, [44, 52, 64], 0, ry, 0, bot.screenX, bot.screenY, sc);
    pushBox( 0.36, 0.14, 0.58, 0.14, 0.16, 0.78, [26, 30, 36], 0, ry, 0, bot.screenX, bot.screenY, sc);
    // Cabeza + Casco + Visor brillante
    pushBox(0, 0.88, 0, 0.54, 0.54, 0.52, helmCol, 0, ry, 0, bot.screenX, bot.screenY, sc);
    pushBox(0, 0.88, 0.27, 0.42, 0.18, 0.08, [255, 221, 87], 0, ry, 0, bot.screenX, bot.screenY, sc);

    faceQueue.sort((a, b) => b.z - a.z);
    ctx.lineWidth = Math.max(0.6, persp);
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.45)';
    for (let i = 0; i < faceQueue.length; i++) {
      const f = faceQueue[i], p = f.pts;
      ctx.fillStyle = f.fill;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Destello cuando el Bot te dispara (aviso visual tactico!)
    if (bot.fireFlash > 0.05) {
      ctx.save();
      ctx.globalAlpha = bot.fireFlash;
      const fx = bot.screenX + sc * 0.36, fy = bot.screenY - sc * 0.10;
      const grad = ctx.createRadialGradient(fx, fy, 3, fx, fy, Math.max(14, sc * 0.7));
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.4, '#ff5544'); grad.addColorStop(1, 'rgba(255,50,20,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(fx, fy, Math.max(14, sc * 0.7), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Barra de vida + Etiqueta de distancia en metros
    const topY = bot.screenY - sc * 1.48;
    const bw = Math.max(40, sc * 1.45);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(bot.screenX - bw * 0.5, topY, bw, 7);
    ctx.fillStyle = isRed ? '#ff3b30' : '#0a84ff';
    ctx.fillRect(bot.screenX - bw * 0.5 + 1, topY + 1, (bw - 2) * Math.max(0, bot.hp / 100), 5);

    if (showDistTag) {
      ctx.save();
      ctx.font = '800 10.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(6, 14, 24, 0.78)';
      ctx.beginPath(); ctx.roundRect(bot.screenX - 24, topY - 17, 48, 14, 5); ctx.fill();
      ctx.fillStyle = bot.distMeters >= 14 ? '#ffdd57' : '#2ef2b8';
      ctx.fillText(`${bot.distMeters.toFixed(1)}m`, bot.screenX, topY - 6.5);
      ctx.restore();
    }
  }

  // Renderiza Bomba Tactica C4 AR anclada en tu cuarto/patio 360
  function renderC4Bomb3D(ctx, c4, zoomLevel, blinkOn) {
    const persp = getPerspectiveFactor(c4.distMeters, zoomLevel);
    const sc = 26 * persp;
    faceQueue.length = 0;
    pushBox(0, 0, 0, 0.95, 0.42, 0.62, [74, 86, 62], 0.25, 0.35, 0, c4.screenX, c4.screenY, sc);
    pushBox(0, 0.24, 0.08, 0.48, 0.10, 0.34, [24, 30, 38], 0.25, 0.35, 0, c4.screenX, c4.screenY, sc);
    pushBox(0.18, 0.30, 0.12, 0.14, 0.08, 0.14, blinkOn ? [255, 45, 38] : [90, 20, 20], 0.25, 0.35, 0, c4.screenX, c4.screenY, sc);

    faceQueue.sort((a, b) => b.z - a.z);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(10,14,20,0.5)';
    for (let i = 0; i < faceQueue.length; i++) {
      const f = faceQueue[i], p = f.pts;
      ctx.fillStyle = f.fill;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    ctx.save();
    ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = blinkOn ? 'rgba(220, 38, 38, 0.92)' : 'rgba(12, 18, 28, 0.85)';
    ctx.beginPath(); ctx.roundRect(c4.screenX - 42, c4.screenY - sc * 1.15 - 16, 84, 18, 6); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(`C4 ${c4.timer.toFixed(1)}s • ${c4.distMeters.toFixed(0)}m`, c4.screenX, c4.screenY - sc * 1.15 - 3.5);
    ctx.restore();
  }

  window.ARStrikeBots3D = { renderBot3D, renderC4Bomb3D, getPerspectiveFactor };
})();
