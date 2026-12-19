(() => {
  'use strict';

  const FURNITURE_MAP = {
    bed:           { label: 'CAMA',       role: 'COVER', color: '#38bdf8', realWidthM: 1.8 },
    couch:         { label: 'SOFA',       role: 'COVER', color: '#38bdf8', realWidthM: 1.9 },
    chair:         { label: 'SILLA',      role: 'COVER', color: '#22d3ee', realWidthM: 0.65 },
    'dining table':{ label: 'MESA',       role: 'COVER', color: '#34d399', realWidthM: 1.4 },
    tv:            { label: 'TV/MUEBLE',  role: 'WALL',  color: '#f59e0b', realWidthM: 1.1 },
    laptop:        { label: 'ESCRITORIO', role: 'COVER', color: '#34d399', realWidthM: 0.9 },
    refrigerator:  { label: 'MUEBLE',     role: 'WALL',  color: '#f59e0b', realWidthM: 0.85 },
    'potted plant':{ label: 'PLANTA',     role: 'COVER', color: '#4ade80', realWidthM: 0.6 },
    bench:         { label: 'BANCA',      role: 'COVER', color: '#38bdf8', realWidthM: 1.3 },
    person:        { label: 'PERSONA',    role: 'PERSON', color: '#ff3b30', realWidthM: 0.55 }
  };

  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = 160; scanCanvas.height = 90;
  const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

  let aiModel = null, aiStatus = 'OFFLINE_EDGE', aiBusy = false;
  let lastAiMs = 0, lastEdgeMs = 0;
  let aiZones = [], edgeZones = [], pinnedZones360 = [], activeScreenZones = [];
  const coverProfile = new Float32Array(16).fill(0.84);

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      const t = setTimeout(() => reject(new Error('Timeout')), 10000);
      s.onload = () => { clearTimeout(t); resolve(); };
      s.onerror = () => { clearTimeout(t); reject(new Error('Load error')); };
      document.head.appendChild(s);
    });
  }

  async function enableAiDetector(onStatus) {
    if (aiModel) { aiStatus = 'AI_ACTIVE'; if (onStatus) onStatus('IA Personas + Muebles activa'); return true; }
    if (!navigator.onLine) { aiStatus = 'OFFLINE_EDGE'; if (onStatus) onStatus('Offline: escaner local activo'); return false; }
    try {
      aiStatus = 'LOADING';
      if (onStatus) onStatus('Cargando IA detectora de personas y muebles...');
      if (!window.tf) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js');
      if (!window.cocoSsd) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      aiModel = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      aiStatus = 'AI_ACTIVE';
      if (onStatus) onStatus('IA Real activa: personas, muebles y distancias');
      return true;
    } catch (_) {
      aiStatus = 'OFFLINE_EDGE';
      if (onStatus) onStatus('Escaner local de color y bordes activo');
      return false;
    }
  }

  function runStructuralScan(video) {
    const W = 160, H = 90;
    scanCtx.drawImage(video, 0, 0, W, H);
    const data = scanCtx.getImageData(0, 0, W, H).data;
    const luma = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;

    const found = [], cols = 16, colW = W / cols;
    for (let c = 0; c < cols; c++) {
      const cx = Math.floor((c + 0.5) * colW);
      let bestY = Math.floor(H * 0.85), maxGrad = 32;
      for (let y = Math.floor(H * 0.52); y < Math.floor(H * 0.88); y++) {
        const g = Math.abs(luma[(y + 1) * W + cx] - luma[(y - 1) * W + cx]);
        if (g > maxGrad) { maxGrad = g; bestY = y; if (g > 60) break; }
      }
      coverProfile[c] = coverProfile[c] * 0.76 + (bestY / H) * 0.24;
    }

    let winMinX = W, winMaxX = 0, winMinY = H, winMaxY = 0, bright = 0;
    for (let y = 8; y < Math.floor(H * 0.64); y += 2) {
      for (let x = 8; x < W - 8; x += 2) {
        if (luma[y * W + x] > 224) {
          bright++;
          if (x < winMinX) winMinX = x; if (x > winMaxX) winMaxX = x;
          if (y < winMinY) winMinY = y; if (y > winMaxY) winMaxY = y;
        }
      }
    }
    if (bright >= 48 && (winMaxX - winMinX) >= 16 && (winMaxY - winMinY) >= 14) {
      const nw = (winMaxX - winMinX) / W, nh = (winMaxY - winMinY) / H;
      const fillRatio = (bright * 4) / Math.max(1, (winMaxX - winMinX) * (winMaxY - winMinY));
      if (nw <= 0.48 && nh <= 0.58 && fillRatio >= 0.34) {
        found.push({ x: winMinX / W, y: winMinY / H, w: nw, h: nh, label: 'VENTANA', role: 'PORTAL', color: '#ffdd57', source: 'EDGE', estDist: Math.max(4.5, Math.min(18, 1.4 / Math.max(0.08, nw))) });
      }
    }
    edgeZones = found;
  }

  async function runAiScan(video) {
    if (!aiModel || aiBusy || video.readyState < 2) return;
    aiBusy = true;
    try {
      const preds = await aiModel.detect(video, 6, 0.45);
      const vw = video.videoWidth || 1280, vh = video.videoHeight || 720, mapped = [];
      for (let i = 0; i < preds.length; i++) {
        const p = preds[i], info = FURNITURE_MAP[p.class];
        if (!info) continue;
        const nw = Math.min(0.65, p.bbox[2] / vw);
        const estDist = Math.max(2.0, Math.min(16.0, info.realWidthM / Math.max(0.08, nw * 1.1)));
        mapped.push({
          x: Math.max(0, p.bbox[0] / vw), y: Math.max(0, p.bbox[1] / vh),
          w: nw, h: Math.min(0.75, p.bbox[3] / vh),
          label: info.label, role: info.role, color: info.color, source: 'AI', estDist
        });
      }
      aiZones = mapped;
    } catch (_) {
    } finally { aiBusy = false; }
  }

  function wrapAngle180(deg) { return ((deg + 180) % 360 + 360) % 360 - 180; }

  function pinObject(camYaw, camPitch, label, role, estDist) {
    const colors = { COVER: '#2ef2b8', PORTAL: '#ffdd57', WALL: '#f97316' };
    pinnedZones360.push({
      yaw: camYaw, pitch: camPitch,
      wDeg: role === 'WALL' ? 12 : 22, hDeg: role === 'WALL' ? 30 : 16,
      label: label || 'COBERTURA', role: role || 'COVER', color: colors[role] || '#2ef2b8', estDist: estDist || 6.0
    });
    if (pinnedZones360.length > 10) pinnedZones360.shift();
  }
  function clearPins() { pinnedZones360 = []; }

  function update(video, useCamera, camYaw, camPitch, fovX, fovY, nowMs) {
    if (useCamera && video && video.readyState >= 2) {
      if (nowMs - lastEdgeMs >= 95) { lastEdgeMs = nowMs; runStructuralScan(video); }
      if (aiModel && nowMs - lastAiMs >= 320) { lastAiMs = nowMs; runAiScan(video); }
    } else {
      aiZones = []; edgeZones = [];
      for (let i = 0; i < coverProfile.length; i++) coverProfile[i] = 0.80;
    }

    const combined = [];
    for (let i = 0; i < aiZones.length; i++) combined.push(aiZones[i]);
    for (let i = 0; i < edgeZones.length; i++) combined.push(edgeZones[i]);

    const fx = fovX || 76, fy = fovY || 48;
    for (let i = 0; i < pinnedZones360.length; i++) {
      const p = pinnedZones360[i];
      const ry = wrapAngle180(p.yaw - camYaw), rp = p.pitch - camPitch;
      const cx = 0.5 + ry / fx, cy = 0.5 - rp / fy;
      const nw = p.wDeg / fx, nh = p.hDeg / fy;
      if (cx + nw > 0 && cx - nw < 1 && cy + nh > 0 && cy - nh < 1) {
        combined.push({ x: cx - nw * 0.5, y: cy - nh * 0.5, w: nw, h: nh, label: p.label, role: p.role, color: p.color, source: 'PIN', estDist: p.estDist });
      }
    }
    activeScreenZones = combined;
  }

  // En modo PVP Real: verifica si la mira central apunta a una PERSONA real detectada por IA (incluye zona cabeza!)
  function getPersonAtCenter() {
    for (let i = 0; i < aiZones.length; i++) {
      const z = aiZones[i];
      if (z.role !== 'PERSON') continue;
      if (0.5 >= z.x && 0.5 <= z.x + z.w && 0.5 >= z.y && 0.5 <= z.y + z.h) {
        const isHead = (0.5 - z.y) <= z.h * 0.28;
        return { found: true, isHead, distMeters: z.estDist || 6.0 };
      }
    }
    return { found: false, isHead: false, distMeters: -1 };
  }

  function getOcclusionAt(sx, sy, width, height, targetDistMeters, depthLayer) {
    if (depthLayer === 'FRONT') return null;
    const nx = sx / width, ny = sy / height;
    for (let i = 0; i < activeScreenZones.length; i++) {
      const z = activeScreenZones[i];
      if (z.role !== 'COVER' || (z.source !== 'AI' && z.source !== 'PIN')) continue;
      if (targetDistMeters < (z.estDist || 4.0)) continue;
      if (nx >= z.x && nx <= z.x + z.w && ny >= z.y && ny <= z.y + z.h) return z;
    }
    return null;
  }

  function getRealCoverTopY(screenX, width, height) {
    const nx = Math.max(0, Math.min(0.99, screenX / width));
    let bestY = height * coverProfile[Math.floor(nx * 16)];
    for (let i = 0; i < activeScreenZones.length; i++) {
      const z = activeScreenZones[i];
      if (z.role === 'COVER' && nx >= z.x && nx <= z.x + z.w) bestY = Math.min(bestY, z.y * height);
    }
    return Math.max(height * 0.52, Math.min(height * 0.88, bestY));
  }

  function drawOverlay(ctx, width, height, showOverlay) {
    if (!showOverlay) return;
    ctx.save();
    for (let i = 0; i < activeScreenZones.length; i++) {
      const z = activeScreenZones[i];
      const rx = z.x * width, ry = z.y * height, rw = z.w * width, rh = z.h * height;
      ctx.strokeStyle = z.color; ctx.lineWidth = z.role === 'PERSON' ? 2.4 : 1.5;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.fillStyle = z.color + '16'; ctx.fillRect(rx, ry, rw, rh);
      const tag = z.estDist ? `${z.label} ~${z.estDist.toFixed(1)}m` : z.label;
      ctx.fillStyle = 'rgba(6, 12, 18, 0.82)';
      ctx.fillRect(rx, Math.max(0, ry - 17), Math.min(160, tag.length * 7.2 + 12), 17);
      ctx.fillStyle = z.color; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(tag, rx + 5, Math.max(12, ry - 4));
    }
    ctx.restore();
  }

  window.ARStrikeEnv = {
    enableAiDetector, update, getPersonAtCenter, getOcclusionAt, getRealCoverTopY,
    pinObject, clearPins, drawOverlay,
    getZones: () => activeScreenZones, getPinnedCount: () => pinnedZones360.length, getStatus: () => aiStatus
  };
})();
