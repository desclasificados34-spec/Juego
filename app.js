(() => {
  'use strict';

  const SAVE_KEY = 'ar_strike_profile_v3';
  const LEGACY_KEY = 'ar_strike_profile_v2';
  const WEAPONS = window.ARStrike3D.WEAPONS;
  const SKINS = window.ARStrike3D.SKINS;
  const Audio3D = window.ARStrikeAudio;
  const Ret = window.ARStrikeRetention;

  const SPACES = {
    room:  { id: 'room',  name: 'PIEZA',   label: 'PIEZA (5-12m)',    minDist: 5.5,  maxDist: 12.5, fovX: 76, fovY: 48 },
    patio: { id: 'patio', name: 'PATIO',   label: 'PATIO (8-22m)',    minDist: 8.5,  maxDist: 22.0, fovX: 78, fovY: 50 },
    field: { id: 'field', name: 'ABIERTO', label: 'ABIERTO (12-34m)', minDist: 12.0, maxDist: 34.0, fovX: 80, fovY: 50 }
  };

  let profile = loadProfile();
  Ret.ensure(profile);
  Audio3D.setVolumes(profile.masterVol, profile.sfxVol, profile.muted);

  let gameMode = 'BOTS_AR'; // PVP_REAL, BOTS_AR, BOMB_AR
  let weaponIdx = 0;
  let currentAmmo = getMagCap(0);
  let reserveAmmo = WEAPONS[0].reserveMax;
  let weaponState = 'IDLE';
  let lastFireTime = 0;
  let fireHeld = false;
  let maxHp = getMaxHp();
  let myHp = maxHp;
  let isAlive = true;
  let scopeOnlyMode = false;
  let zoomLevel = 1;
  let useCamera = false;
  let btLearnTarget = null;
  let localKills = 0, localStreak = 0;
  let lastCamPos = [0.74, -0.66, 2.15];

  // Giroscopio hibrido v0.6 (gravedad eje Z para Pitch + integracion Yaw con deteccion Landscape)
  let camYaw = 0, camPitch = 2, pitchZeroOffset = 0, lastRawGravityPitch = 0;
  let dragActive = false, dragPrevX = 0, dragPrevY = 0;

  // Animacion 3D arma
  const anim = {
    slideKick: 0, recoilPitch: 0, magDrop: 0, muzzleAlpha: 0,
    swayX: 0, swayY: 0, targetSwayX: 0, targetSwayY: 0, scopeOnlyMode: false
  };

  // Bots 3D AR en tu espacio real (para Entrenamiento AR y Modo Bomba)
  let arBots = [];
  // Bomba C4 AR anclada en 360 grados
  const c4 = { planted: false, yaw: 0, pitch: -8, distMeters: 7.5, timer: 35.0, beepAcc: 0, screenX: -999, screenY: -999, visible: false };

  // Vision hibrida PVP Real (Color HSV + Contraste marcador + Persona IA)
  let targetLock = { locked: false, confidence: 0, markerBonus: false, isHead: false, botIdx: -1, distMeters: -1 };
  let lastVisionMs = 0;

  // Textos flotantes + monitor FPS
  const floatTexts = [];
  for (let i = 0; i < 12; i++) floatTexts.push({ active: false, x: 0, y: 0, text: '', color: '#2ef2b8', life: 0 });
  let screenShake = 0, fpsFrames = 0, fpsLastCheck = performance.now();

  // DOM
  const video = document.getElementById('camVideo');
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const vCanvas = document.getElementById('visionCanvas');
  const vCtx = vCanvas.getContext('2d', { willReadFrequently: true });
  const compassCanvas = document.getElementById('compassRadar');
  const compassCtx = compassCanvas.getContext('2d');

  const reticle = document.getElementById('reticle');
  const hitmarker = document.getElementById('hitmarker');
  const lockText = document.getElementById('lockText');
  const colorSwatch = document.getElementById('colorSwatch');
  const damageOverlay = document.getElementById('damageOverlay');
  const eliminatedOverlay = document.getElementById('eliminatedOverlay');
  const elimDetail = document.getElementById('elimDetail');
  const hpText = document.getElementById('hpText');
  const teamBadge = document.getElementById('teamBadge');
  const roomChip = document.getElementById('roomChip');
  const toastBanner = document.getElementById('toastBanner');
  const ammoLabel = document.getElementById('ammoLabel');
  const weaponNameLabel = document.getElementById('weaponNameLabel');
  const scoreLabel = document.getElementById('scoreLabel');
  const btnWeapon = document.getElementById('btnWeapon');
  const btnScope = document.getElementById('btnScope');
  const btnZoom = document.getElementById('btnZoom');
  const btnSpace = document.getElementById('btnSpace');
  const btnC4 = document.getElementById('btnC4');
  const missionDot = document.getElementById('missionDot');
  const fpsMonitor = document.getElementById('fpsMonitor');
  const pinToolbar = document.getElementById('pinToolbar');
  const quickMenuModal = document.getElementById('quickMenuModal');
  const startModal = document.getElementById('startModal');
  const missionsModal = document.getElementById('missionsModal');
  const workshopModal = document.getElementById('workshopModal');
  const lobbyModal = document.getElementById('lobbyModal');
  const settingsModal = document.getElementById('settingsModal');
  const rosterBox = document.getElementById('rosterBox');

  function loadProfile() {
    const def = {
      save_version: 3,
      playerName: 'S22_ULTRA',
      myTeam: 'BLUE',
      spaceId: 'patio',
      coins: 120,
      unlockedWeapons: ['usp', 'mp5', 'm4'],
      unlockedSkins: ['tactical'],
      equippedSkin: 'tactical',
      upgrades: { mag: 1, reload: 1, armor: 1 },
      enemyHueDeg: 0, enemyHueTol: 26, enemySatMin: 0.36, enemyValMin: 0.22,
      showArMap: true, invertYaw: false, motionReload: true, haptics: true, showFps: false,
      masterVol: 0.9, sfxVol: 0.9, muted: false,
      btFire: 'Space', btReload: 'KeyR', btScope: 'KeyM',
      retention: null
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          ...def, ...p,
          upgrades: { ...def.upgrades, ...(p.upgrades || {}) },
          unlockedWeapons: Array.isArray(p.unlockedWeapons) ? p.unlockedWeapons : def.unlockedWeapons,
          unlockedSkins: Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['tactical'],
          save_version: 3
        };
      }
    } catch (_) {}
    return def;
  }

  function persistProfile() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (_) {} }
  function getSpace() { return SPACES[profile.spaceId] || SPACES.patio; }
  function getActiveSkin() { return SKINS.find((s) => s.id === profile.equippedSkin) || SKINS[0]; }
  function getMaxHp() { return 100 + (profile.upgrades.armor - 1) * 25; }
  function getMagCap(idx) { return Math.round(WEAPONS[idx].magCap * (1 + (profile.upgrades.mag - 1) * 0.25)); }
  function getReloadMs(idx) { return Math.round(WEAPONS[idx].reloadMs * Math.pow(0.88, profile.upgrades.reload - 1)); }
  function wrapAngle180(deg) { return ((deg + 180) % 360 + 360) % 360 - 180; }
  function vibrate(pattern) { if (profile.haptics && navigator.vibrate) { try { navigator.vibrate(pattern); } catch (_) {} } }
  function showToast(msg, isAlert) { toastBanner.textContent = msg; toastBanner.classList.toggle('alert', !!isAlert); }

  function flashDamage(peak) {
    damageOverlay.style.opacity = String(peak || 0.78);
    setTimeout(() => { damageOverlay.style.opacity = '0'; }, 180);
  }

  function spawnFloatText(x, y, text, color) {
    for (let i = 0; i < floatTexts.length; i++) {
      const ft = floatTexts[i];
      if (!ft.active) { ft.active = true; ft.x = x; ft.y = y; ft.text = text; ft.color = color || '#2ef2b8'; ft.life = 1.05; return; }
    }
  }

  function spawnArBots() {
    const sp = getSpace();
    const enemyTeam = profile.myTeam === 'BLUE' ? 'RED' : 'BLUE';
    arBots = [];
    const total = gameMode === 'BOMB_AR' ? 2 : 3;
    for (let i = 0; i < total; i++) {
      const dist = sp.minDist + (sp.maxDist - sp.minDist) * (0.25 + i * 0.28);
      arBots.push({
        id: 'BOT_' + (i + 1),
        team: enemyTeam,
        hp: 100,
        yaw: wrapAngle180(camYaw + (i - 1) * 28),
        pitch: -2 + Math.random() * 8,
        distMeters: dist,
        vYaw: (i % 2 === 0 ? 1 : -1) * (9 + Math.random() * 6),
        vDist: (i % 2 === 0 ? 1 : -1) * 1.1,
        walkPhase: Math.random() * 6,
        fireCooldown: 2.2 + Math.random() * 2.4,
        fireFlash: 0,
        flash: 0,
        depthLayer: 'FRONT',
        hideTimer: 2.4 + Math.random() * 2.0,
        screenX: -999, screenY: -999, headY: -999, headRadiusPx: 18, bodyRadiusPx: 32,
        visible: false, occluded: false
      });
    }
  }

  function respawnBot(bot) {
    const sp = getSpace();
    bot.hp = 100;
    bot.team = profile.myTeam === 'BLUE' ? 'RED' : 'BLUE';
    bot.yaw = wrapAngle180(camYaw + (Math.random() < 0.5 ? -36 : 36));
    bot.pitch = -2 + Math.random() * 6;
    bot.distMeters = sp.minDist + Math.random() * (sp.maxDist - sp.minDist);
    bot.fireCooldown = 2.4 + Math.random() * 2.0;
    bot.flash = 0;
  }

  function selectSpace(id) {
    if (!SPACES[id]) return;
    profile.spaceId = id; persistProfile(); syncUI();
    showToast(`Espacio tactico: ${SPACES[id].label}`);
  }
  function cycleSpace() {
    const order = ['room', 'patio', 'field'];
    selectSpace(order[(order.indexOf(profile.spaceId) + 1) % order.length]);
    const sp = getSpace();
    arBots.forEach((b) => { b.distMeters = Math.max(sp.minDist, Math.min(sp.maxDist, b.distMeters)); });
  }

  function syncUI() {
    const w = WEAPONS[weaponIdx], sp = getSpace(), net = window.ARStrikeNet.getState();
    maxHp = getMaxHp();
    if (myHp > maxHp) myHp = maxHp;

    hpText.textContent = `HP ${String(myHp).padStart(3, '0')}`;
    hpText.className = 'hp-value' + (myHp <= 30 ? ' hp-low' : '');
    teamBadge.textContent = profile.myTeam === 'BLUE' ? 'AZUL' : 'ROJO';
    teamBadge.className = 'team-badge ' + (profile.myTeam === 'BLUE' ? 'team-blue' : 'team-red');
    roomChip.textContent = net.connected ? `SALA ${net.roomCode}` : (gameMode === 'PVP_REAL' ? 'PVP REAL' : (gameMode === 'BOMB_AR' ? 'C4 AR' : 'BOTS 3D'));
    btnSpace.textContent = sp.name;

    document.getElementById('btnSpRoom').classList.toggle('btn-active', profile.spaceId === 'room');
    document.getElementById('btnSpPatio').classList.toggle('btn-active', profile.spaceId === 'patio');
    document.getElementById('btnSpField').classList.toggle('btn-active', profile.spaceId === 'field');

    const pending = Ret.countPending(profile);
    missionDot.textContent = pending;
    missionDot.classList.toggle('show', pending > 0);

    weaponNameLabel.textContent = w.name;
    btnWeapon.textContent = w.short;
    ammoLabel.textContent = `${String(currentAmmo).padStart(2, '0')} / ${String(reserveAmmo).padStart(2, '0')}`;
    ammoLabel.className = 'ammo-count' + (currentAmmo === 0 ? ' ammo-low' : '');

    const bScore = net.connected ? (net.teamScore.BLUE || 0) : (profile.myTeam === 'BLUE' ? localKills : 0);
    const rScore = net.connected ? (net.teamScore.RED || 0) : (profile.myTeam === 'RED' ? localKills : 0);
    scoreLabel.textContent = `AZUL ${bScore} - ${rScore} ROJO | $${profile.coins}`;

    btnC4.textContent = c4.planted ? `DESACT ${Math.ceil(c4.timer)}s` : 'PLANTAR C4';
    colorSwatch.style.background = `hsl(${profile.enemyHueDeg}, 90%, 52%)`;
    fpsMonitor.style.display = profile.showFps ? 'block' : 'none';

    document.getElementById('inpPlayerName').value = profile.playerName;
    document.getElementById('btnLobbyTeam').textContent = 'EQUIPO: ' + (profile.myTeam === 'BLUE' ? 'AZUL' : 'ROJO');
    document.getElementById('chkArMap').checked = !!profile.showArMap;
    document.getElementById('rngHueTol').value = profile.enemyHueTol;
    document.getElementById('chkInvertYaw').checked = !!profile.invertYaw;
    document.getElementById('chkMotion').checked = !!profile.motionReload;
    document.getElementById('chkHaptic').checked = !!profile.haptics;
    document.getElementById('chkFps').checked = !!profile.showFps;
    document.getElementById('rngMaster').value = profile.masterVol;
    document.getElementById('rngSfx').value = profile.sfxVol;
    document.getElementById('lblMasterPct').textContent = Math.round(profile.masterVol * 100) + '%';
    document.getElementById('lblSfxPct').textContent = Math.round(profile.sfxVol * 100) + '%';
    document.getElementById('chkMute').checked = !!profile.muted;
    document.getElementById('lblBtFire').textContent = profile.btFire;
    document.getElementById('lblBtReload').textContent = profile.btReload;
    document.getElementById('lblBtScope').textContent = profile.btScope;

    eliminatedOverlay.classList.toggle('hidden', isAlive);
  }

  function renderMissions() {
    const r = Ret.ensure(profile);
    const nextRew = Ret.CALENDAR_REWARDS[r.daysClaimed % Ret.CALENDAR_REWARDS.length];
    document.getElementById('calDayNum').textContent = r.daysClaimed + 1;
    const btnCal = document.getElementById('btnClaimCal');
    if (Ret.canClaimCalendar(profile)) { btnCal.textContent = `RECLAMAR +$${nextRew}`; btnCal.classList.remove('btn-disabled'); }
    else { btnCal.textContent = 'RECLAMADO HOY'; btnCal.classList.add('btn-disabled'); }

    const mBox = document.getElementById('missionsList'); mBox.innerHTML = '';
    r.missions.forEach((m) => {
      const done = m.progress >= m.goal;
      const row = document.createElement('div'); row.className = 'row-ctrl';
      const cls = m.claimed ? 'tac-btn btn-disabled' : (done ? 'tac-btn btn-active' : 'tac-btn btn-disabled');
      const txt = m.claimed ? 'LISTO' : (done ? `COBRAR +$${m.reward}` : `${m.progress}/${m.goal}`);
      row.innerHTML = `<span><strong>${m.title}</strong> (${m.progress}/${m.goal})</span><button class="${cls}" onclick="claimMissionBtn('${m.id}')">${txt}</button>`;
      mBox.appendChild(row);
    });

    const aBox = document.getElementById('achievementsList'); aBox.innerHTML = '';
    Ret.ACHIEVEMENTS.forEach((a) => {
      const st = r.achievements[a.id], unl = !!(st && st.unlocked), clm = !!(st && st.claimed);
      const row = document.createElement('div'); row.className = 'row-ctrl';
      const cls = clm ? 'tac-btn btn-disabled' : (unl ? 'tac-btn btn-active' : 'tac-btn btn-disabled');
      const txt = clm ? 'OBTENIDO' : (unl ? `COBRAR +$${a.reward}` : 'BLOQUEADO');
      row.innerHTML = `<span><strong>${a.name}</strong> &mdash; ${a.desc}</span><button class="${cls}" onclick="claimAchievementBtn('${a.id}')">${txt}</button>`;
      aBox.appendChild(row);
    });
  }

  function renderWorkshop() {
    document.getElementById('shopCoins').textContent = profile.coins;
    const akOwned = profile.unlockedWeapons.includes('ak');
    const awpOwned = profile.unlockedWeapons.includes('awp');
    const bAk = document.getElementById('btnBuyAk');
    bAk.textContent = akOwned ? (WEAPONS[weaponIdx].id === 'ak' ? 'EQUIPADA' : 'EQUIPAR AK') : 'COMPRAR ($260)';
    bAk.classList.toggle('btn-disabled', !akOwned && profile.coins < 260);

    const bAwp = document.getElementById('btnBuyAwp');
    bAwp.textContent = awpOwned ? (WEAPONS[weaponIdx].id === 'awp' ? 'EQUIPADA' : 'EQUIPAR AWP') : 'COMPRAR ($420)';
    bAwp.classList.toggle('btn-disabled', !awpOwned && profile.coins < 420);

    const u = profile.upgrades;
    document.getElementById('upMagLv').textContent = u.mag;
    document.getElementById('upRelLv').textContent = u.reload;
    document.getElementById('upArmorLv').textContent = u.armor;
    [['mag', 'btnBuyMag', 140], ['reload', 'btnBuyRel', 140], ['armor', 'btnBuyArmor', 160]].forEach(([k, id, base]) => {
      const btn = document.getElementById(id);
      if (u[k] >= 4) { btn.textContent = 'MAXIMO'; btn.classList.add('btn-disabled'); }
      else { const c = base * u[k]; btn.textContent = `MEJORAR ($${c})`; btn.classList.toggle('btn-disabled', profile.coins < c); }
    });

    const sBox = document.getElementById('skinsList'); sBox.innerHTML = '';
    SKINS.forEach((sk) => {
      const owned = profile.unlockedSkins.includes(sk.id), eq = profile.equippedSkin === sk.id;
      const row = document.createElement('div'); row.className = 'row-ctrl';
      const dis = !owned && profile.coins < sk.cost;
      row.innerHTML = `<span><strong>${sk.name}</strong></span><button class="tac-btn ${eq ? 'btn-active' : ''} ${dis ? 'btn-disabled' : ''}" onclick="buyOrEquipSkin('${sk.id}')">${eq ? 'EQUIPADA' : (owned ? 'USAR SKIN' : 'COMPRAR ($' + sk.cost + ')')}</button>`;
      sBox.appendChild(row);
    });
  }

  function escapeHtml(str) { return String(str).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  function renderRoster(roster) {
    const list = Object.values(roster || {});
    if (list.length === 0) { rosterBox.innerHTML = '<div style="opacity:0.75;">Sin sala activa (jugando local / vs bots).</div>'; return; }
    const net = window.ARStrikeNet.getState();
    let html = `<div style="margin-bottom:6px; color:#2ef2b8; font-weight:800;">Codigo Sala: ${net.roomCode} (${list.length}/10)</div>`;
    list.forEach((p) => {
      const col = p.team === 'BLUE' ? '#4da3ff' : '#ff6b63';
      html += `<div class="roster-row"><span style="color:${col}; font-weight:800;">[${p.team}] ${escapeHtml(p.name)}</span><span>HP ${p.hp} | K:${p.kills} D:${p.deaths}</span></div>`;
    });
    rosterBox.innerHTML = html;
  }

  window.ARStrikeNet.setListener((evt) => {
    const net = window.ARStrikeNet.getState();
    if (evt.type === 'ROOM_READY') { showToast(evt.isHost ? `Sala ${evt.roomCode} creada` : `Conectado a sala ${evt.roomCode}`); syncUI(); }
    else if (evt.type === 'STATE_SYNC') {
      renderRoster(evt.roster);
      const me = evt.roster && evt.roster[net.myId];
      if (me) { myHp = me.hp; isAlive = me.alive; }
      syncUI();
    } else if (evt.type === 'HIT_APPLIED') {
      if (evt.victimId === net.myId) {
        myHp = evt.remainingHp; Audio3D.play('HURT', 0, 5); vibrate([38, 20, 45]); flashDamage(0.85);
        if (myHp <= 0) { isAlive = false; localStreak = 0; elimDetail.textContent = `Eliminado por ${evt.attackerName}. Reapareciendo en 5s...`; }
        else showToast(`Impacto recibido de ${evt.attackerName} (-${evt.dmg} HP)`, true);
        syncUI();
      } else if (evt.attackerId === net.myId) {
        showToast(`Impacto en ${evt.victimName} (-${evt.dmg} HP)`);
      }
    } else if (evt.type === 'C4_EVENT') {
      if (evt.action === 'PLANT') {
        c4.planted = true; c4.timer = 35.0; c4.yaw = camYaw; c4.pitch = -8; c4.distMeters = 7.5;
        showToast(`¡BOMBA C4 PLANTADA POR ${evt.byName}!`, true);
      } else if (evt.action === 'DEFUSE') {
        c4.planted = false; Audio3D.play('C4_DEFUSE', 0, 5);
        showToast(`¡BOMBA DESACTIVADA POR ${evt.byName}!`);
      }
      syncUI();
    } else if (evt.type === 'ERROR') showToast(evt.message, true);
  });

  function applyLocalDamage(dmg, fromPan, attackerName) {
    if (!isAlive) return;
    myHp = Math.max(0, myHp - dmg);
    Audio3D.play('HURT', fromPan || 0, 5);
    vibrate([32, 18, 38]);
    flashDamage(0.75);
    if (myHp <= 0) {
      isAlive = false; localStreak = 0;
      elimDetail.textContent = `Eliminado por ${attackerName}. Reaparicion en 4s...`;
      setTimeout(() => { myHp = getMaxHp(); isAlive = true; syncUI(); showToast('¡De vuelta en combate!'); }, 4000);
    }
    syncUI();
  }

  function handleC4Action() {
    Audio3D.ensure();
    if (!isAlive) return;
    const net = window.ARStrikeNet.getState();
    if (!c4.planted) {
      c4.planted = true; c4.timer = 35.0; c4.beepAcc = 0;
      c4.yaw = camYaw; c4.pitch = Math.max(-16, Math.min(8, camPitch - 6)); c4.distMeters = 7.0;
      Audio3D.play('C4_BEEP', 0, 5);
      vibrate([20, 20, 35]);
      Ret.record(profile, 'c4_action', 1); profile.coins += 40; persistProfile();
      showToast('¡BOMBA C4 ANCLADA EN 360°! Defiendela o desactivala', true);
      if (net.connected) window.ARStrikeNet.sendC4Event('PLANT', profile.playerName);
    } else {
      c4.planted = false;
      Audio3D.play('C4_DEFUSE', 0, 5);
      vibrate([18, 28]);
      Ret.record(profile, 'c4_action', 1); profile.coins += 80; persistProfile();
      showToast('¡BOMBA C4 DESACTIVADA! +$80 creditos');
      if (net.connected) window.ARStrikeNet.sendC4Event('DEFUSE', profile.playerName);
    }
    syncUI();
  }

  function triggerFire() {
    Audio3D.ensure();
    if (!isAlive) return;
    const now = performance.now(), w = WEAPONS[weaponIdx];
    if (weaponState === 'RELOADING' || now - lastFireTime < w.fireMs) return;

    if (currentAmmo <= 0) {
      weaponState = 'EMPTY_LOCKED'; anim.slideKick = 1.0;
      Audio3D.play('DRY', 0, 5); vibrate(10);
      showToast('Sin municion! Agita el S22 Ultra o toca RECARGAR', true); return;
    }

    lastFireTime = now; currentAmmo--;
    anim.slideKick = 1.0; anim.recoilPitch = 1.0 * w.recoilKick; anim.muzzleAlpha = 1.0; screenShake = 4.2 * w.recoilKick;
    if (!scopeOnlyMode) window.ARStrike3D.spawnShell3D(w, lastCamPos);
    Audio3D.play('FIRE', 0, 5, w.id);
    vibrate(w.id === 'awp' ? 32 : 18);
    if (currentAmmo === 0) weaponState = 'EMPTY_LOCKED';

    if (targetLock.locked) {
      const pan = 0;
      Audio3D.play(targetLock.isHead ? 'HEADSHOT' : 'HIT', pan, 6);
      vibrate(targetLock.isHead ? [24, 16, 44] : [18, 14, 28]);
      hitmarker.classList.add('show'); setTimeout(() => hitmarker.classList.remove('show'), 140);

      const enemyTeam = profile.myTeam === 'BLUE' ? 'RED' : 'BLUE';
      const dmg = targetLock.isHead ? w.dmgHead : (targetLock.markerBonus ? Math.round(w.dmgBody * 1.25) : w.dmgBody);
      if (targetLock.isHead) Ret.record(profile, 'headshot', 1);

      const net = window.ARStrikeNet.getState();
      if (gameMode === 'PVP_REAL' && net.connected) {
        window.ARStrikeNet.reportHit(enemyTeam, dmg, targetLock.isHead);
      }

      if (targetLock.botIdx >= 0 && arBots[targetLock.botIdx]) {
        const b = arBots[targetLock.botIdx];
        b.hp -= dmg; b.flash = 1.0;
        if (b.hp <= 0) {
          localKills++; localStreak++;
          const rew = targetLock.isHead ? 50 : 30;
          profile.coins += rew;
          Ret.record(profile, 'kill', { dist: b.distMeters, streak: localStreak });
          spawnFloatText(b.screenX, b.screenY - 26, targetLock.isHead ? `HEADSHOT +$${rew}` : `ELIMINADO ${b.distMeters.toFixed(0)}m +$${rew}`, targetLock.isHead ? '#ffdd57' : '#2ef2b8');
          showToast(targetLock.isHead ? `¡HEADSHOT a ${b.distMeters.toFixed(1)}m!` : `¡Baja confirmada (${b.distMeters.toFixed(1)}m)!`);
          respawnBot(b);
        } else {
          spawnFloatText(b.screenX, b.screenY - 22, `-${dmg} HP`, '#ff9c96');
        }
      } else {
        const tagTxt = targetLock.markerBonus ? ' + MARCADOR' : '';
        spawnFloatText(canvas.width * 0.5, canvas.height * 0.42, targetLock.isHead ? `HEADSHOT -${dmg}` : `IMPACTO -${dmg}`, '#2ef2b8');
        showToast(`IMPACTO${tagTxt} -${dmg} HP`);
      }
      persistProfile();
    }
    syncUI();
  }

  function handleFireDown() { fireHeld = true; triggerFire(); }
  function handleFireUp() { fireHeld = false; }

  function triggerReload() {
    Audio3D.ensure();
    if (!isAlive) return;
    const cap = getMagCap(weaponIdx);
    if (weaponState === 'RELOADING' || currentAmmo >= cap) return;
    if (reserveAmmo <= 0) reserveAmmo = WEAPONS[weaponIdx].reserveMax;

    weaponState = 'RELOADING'; Audio3D.play('RELOAD', 0, 5); vibrate(14); showToast('Cambiando cargador...');
    const start = performance.now(), dur = getReloadMs(weaponIdx);
    function stepMag(t) {
      const p = Math.min(1, (t - start) / dur);
      anim.magDrop = p < 0.5 ? p * 2 : (1 - p) * 2;
      if (p < 1) requestAnimationFrame(stepMag);
      else {
        const load = Math.min(cap - currentAmmo, reserveAmmo);
        currentAmmo += load; reserveAmmo -= load;
        anim.magDrop = 0; anim.slideKick = 0; weaponState = 'IDLE';
        Audio3D.play('RELOAD', 0, 5); showToast('Arma cargada'); syncUI();
      }
    }
    requestAnimationFrame(stepMag);
  }

  function switchWeapon() {
    if (weaponState === 'RELOADING') return;
    const unlockedIndices = WEAPONS.map((w, idx) => profile.unlockedWeapons.includes(w.id) ? idx : -1).filter((i) => i >= 0);
    const pos = unlockedIndices.indexOf(weaponIdx);
    weaponIdx = unlockedIndices[(pos + 1) % unlockedIndices.length];
    currentAmmo = getMagCap(weaponIdx); reserveAmmo = WEAPONS[weaponIdx].reserveMax;
    weaponState = 'IDLE'; anim.slideKick = 0;
    showToast('Equipada: ' + WEAPONS[weaponIdx].name); syncUI();
  }

  function buyOrEquipWeapon(id) {
    Audio3D.ensure();
    const idx = WEAPONS.findIndex((w) => w.id === id);
    if (idx < 0) return;
    if (profile.unlockedWeapons.includes(id)) {
      weaponIdx = idx; currentAmmo = getMagCap(idx); reserveAmmo = WEAPONS[idx].reserveMax;
      showToast('Equipada: ' + WEAPONS[idx].name); renderWorkshop(); syncUI(); return;
    }
    const cost = WEAPONS[idx].unlockCost;
    if (profile.coins < cost) return;
    profile.coins -= cost; profile.unlockedWeapons.push(id);
    weaponIdx = idx; currentAmmo = getMagCap(idx); reserveAmmo = WEAPONS[idx].reserveMax;
    persistProfile(); Audio3D.play('WIN', 0, 5); renderWorkshop(); syncUI();
  }

  function buyUpgrade(key) {
    Audio3D.ensure();
    const u = profile.upgrades, base = { mag: 140, reload: 140, armor: 160 }[key];
    if (!base || u[key] >= 4) return;
    const cost = base * u[key]; if (profile.coins < cost) return;
    profile.coins -= cost; u[key]++;
    if (key === 'armor') { maxHp = getMaxHp(); myHp = maxHp; }
    persistProfile(); Audio3D.play('WIN', 0, 5); renderWorkshop(); syncUI();
  }

  function buyOrEquipSkin(skinId) {
    Audio3D.ensure();
    const sk = SKINS.find((x) => x.id === skinId); if (!sk) return;
    if (profile.unlockedSkins.includes(skinId)) { profile.equippedSkin = skinId; persistProfile(); renderWorkshop(); return; }
    if (profile.coins < sk.cost) return;
    profile.coins -= sk.cost; profile.unlockedSkins.push(skinId); profile.equippedSkin = skinId;
    persistProfile(); Audio3D.play('WIN', 0, 5); renderWorkshop(); syncUI();
  }

  function claimDailyCalendar() { Audio3D.ensure(); const r = Ret.claimCalendar(profile); if (r > 0) { persistProfile(); Audio3D.play('WIN', 0, 5); renderMissions(); syncUI(); } }
  function claimMissionBtn(id) { Audio3D.ensure(); const r = Ret.claimMission(profile, id); if (r > 0) { persistProfile(); Audio3D.play('WIN', 0, 5); renderMissions(); syncUI(); } }
  function claimAchievementBtn(id) { Audio3D.ensure(); const r = Ret.claimAchievement(profile, id); if (r > 0) { persistProfile(); Audio3D.play('WIN', 0, 5); renderMissions(); syncUI(); } }

  function toggleScopeMode() {
    scopeOnlyMode = !scopeOnlyMode; anim.scopeOnlyMode = scopeOnlyMode;
    reticle.classList.toggle('scope-mode', scopeOnlyMode);
    btnScope.classList.toggle('btn-active', scopeOnlyMode);
    btnScope.textContent = scopeOnlyMode ? 'ARMA' : 'MIRA';
  }
  function toggleZoom() {
    zoomLevel = zoomLevel === 1 ? 2 : (zoomLevel === 2 ? 3 : 1);
    btnZoom.textContent = zoomLevel + 'x';
    btnZoom.classList.toggle('btn-active', zoomLevel > 1);
    video.style.transform = `scale(${zoomLevel})`;
  }

  function openQuickMenu(show) { quickMenuModal.classList.toggle('hidden', !show); }
  function openFromMenu(dest) {
    openQuickMenu(false);
    if (dest === 'start') startModal.classList.remove('hidden');
    else if (dest === 'lobby') openLobby(true);
    else if (dest === 'workshop') openWorkshop(true);
    else if (dest === 'pin') togglePinToolbar(true);
    else if (dest === 'settings') openSettings(true);
  }
  function recenterFromMenu() { openQuickMenu(false); recenterGyro(); }
  function openMissions(show) { if (show) renderMissions(); missionsModal.classList.toggle('hidden', !show); }
  function openWorkshop(show) { if (show) renderWorkshop(); workshopModal.classList.toggle('hidden', !show); }
  function openLobby(show) { lobbyModal.classList.toggle('hidden', !show); }
  function openSettings(show) { settingsModal.classList.toggle('hidden', !show); }
  function togglePinToolbar(show) { pinToolbar.classList.toggle('hidden', !show); }
  function pinRoomObject(label, role) {
    const sp = getSpace();
    window.ARStrikeEnv.pinObject(camYaw, camPitch, label, role, role === 'PORTAL' ? sp.minDist + 2 : sp.minDist * 0.7);
    Ret.record(profile, 'pin_added', window.ARStrikeEnv.getPinnedCount()); persistProfile();
    vibrate(14); showToast(`${label} fijado en 360°`); syncUI();
  }
  function clearRoomPins() { window.ARStrikeEnv.clearPins(); showToast('Coberturas borradas'); }

  function toggleMyTeam() {
    profile.myTeam = profile.myTeam === 'BLUE' ? 'RED' : 'BLUE';
    profile.enemyHueDeg = profile.myTeam === 'BLUE' ? 0 : 215;
    persistProfile(); window.ARStrikeNet.updateMyTeam(profile.myTeam);
    arBots.forEach((b) => { b.team = profile.myTeam === 'BLUE' ? 'RED' : 'BLUE'; });
    syncUI(); showToast(profile.myTeam === 'BLUE' ? 'Equipo AZUL: cazas ROJO' : 'Equipo ROJO: cazas AZUL');
  }

  function saveProfileInputs() {
    profile.playerName = (document.getElementById('inpPlayerName').value || 'S22_PRO').trim().slice(0, 14);
    profile.showArMap = document.getElementById('chkArMap').checked;
    profile.enemyHueTol = parseInt(document.getElementById('rngHueTol').value, 10) || 26;
    profile.invertYaw = document.getElementById('chkInvertYaw').checked;
    profile.motionReload = document.getElementById('chkMotion').checked;
    profile.haptics = document.getElementById('chkHaptic').checked;
    profile.showFps = document.getElementById('chkFps').checked;
    profile.masterVol = parseFloat(document.getElementById('rngMaster').value);
    profile.sfxVol = parseFloat(document.getElementById('rngSfx').value);
    profile.muted = document.getElementById('chkMute').checked;
    Audio3D.setVolumes(profile.masterVol, profile.sfxVol, profile.muted);
    persistProfile(); syncUI();
  }

  function learnBluetoothKey(action) { btLearnTarget = action; showToast('Presiona tu boton Bluetooth o S-Pen...'); }
  function recenterGyro() { camYaw = 0; pitchZeroOffset = lastRawGravityPitch; camPitch = 2; showToast('Mira y horizonte 360° centrados'); }

  async function activateAi() {
    Audio3D.ensure(); const btn = document.getElementById('btnLoadAi'); btn.textContent = 'CARGANDO...';
    const ok = await window.ARStrikeEnv.enableAiDetector((m) => showToast(m));
    btn.textContent = ok ? 'IA ACTIVA' : 'REINTENTAR';
  }

  async function hostNewRoom() { Audio3D.ensure(); saveProfileInputs(); try { const c = await window.ARStrikeNet.createRoom(profile.playerName, profile.myTeam); showToast('Sala lista: ' + c); } catch (e) { showToast(e.message || 'Error', true); } }
  async function joinExistingRoom() { Audio3D.ensure(); saveProfileInputs(); try { await window.ARStrikeNet.joinRoom(document.getElementById('inpJoinCode').value, profile.playerName, profile.myTeam); } catch (e) { showToast(e.message || 'Error', true); } }
  function leaveRoom() { window.ARStrikeNet.cleanup(); isAlive = true; myHp = getMaxHp(); renderRoster({}); syncUI(); showToast('Saliste de la sala'); }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h = Math.round(h * 60); if (h < 0) h += 360;
    }
    return { h, s: max === 0 ? 0 : d / max, v: max };
  }
  function hueDiff(a, b) { const d = Math.abs(a - b); return d > 180 ? 360 - d : d; }

  function calibrateCenterColor() {
    if (!useCamera || video.readyState < 2) { showToast('Activa la Camara Real AR para calibrar color'); return; }
    vCtx.drawImage(video, 0, 0, vCanvas.width, vCanvas.height);
    const px = vCtx.getImageData(Math.floor(vCanvas.width / 2) - 4, Math.floor(vCanvas.height / 2) - 4, 8, 8).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
    const hsv = rgbToHsv(r / n, g / n, b / n);
    profile.enemyHueDeg = hsv.h;
    profile.enemySatMin = Math.max(0.20, hsv.s * 0.62);
    profile.enemyValMin = Math.max(0.15, hsv.v * 0.52);
    persistProfile(); syncUI(); showToast(`Color enemigo calibrado (${hsv.h} deg)`);
  }

  async function startGameMode(mode, withCamera) {
    Audio3D.ensure();
    gameMode = mode;
    startModal.classList.add('hidden'); quickMenuModal.classList.add('hidden');
    c4.planted = false; myHp = getMaxHp(); isAlive = true;

    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try { await DeviceMotionEvent.requestPermission(); } catch (_) {}
    }

    if (withCamera) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
        });
        video.srcObject = stream; video.style.display = 'block'; useCamera = true;
        if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        window.ARStrikeEnv.enableAiDetector((m) => showToast(m));
      } catch (_) {
        useCamera = false; video.style.display = 'none';
        showToast('Camara bloqueada (requiere HTTPS): modo simulado activo');
      }
    } else {
      useCamera = false; video.style.display = 'none';
    }

    recenterGyro();
    if (gameMode === 'BOTS_AR' || gameMode === 'BOMB_AR') spawnArBots();
    else arBots = [];

    showToast(gameMode === 'PVP_REAL' ? 'PVP Real: apunta al color enemigo o marcador' : (gameMode === 'BOMB_AR' ? 'Modo C4 AR: planta la bomba y defiendela' : 'Entrenamiento vs Bots 3D en tu espacio real'));
    syncUI();
  }

  function runPvpVision(now) {
    if (now - lastVisionMs < 50) return;
    lastVisionMs = now;
    if (!useCamera || video.readyState < 2) {
      targetLock = { locked: false, confidence: 0, markerBonus: false, isHead: false, botIdx: -1, distMeters: -1 };
      return;
    }

    vCtx.drawImage(video, 0, 0, vCanvas.width, vCanvas.height);
    const cx = Math.floor(vCanvas.width / 2), cy = Math.floor(vCanvas.height / 2), rad = 11;
    const img = vCtx.getImageData(cx - rad, cy - rad, rad * 2, rad * 2).data;
    let match = 0, total = 0, darkPx = 0, brightPx = 0, transitions = 0, prevBright = -1;
    for (let i = 0; i < img.length; i += 4) {
      total++;
      const r = img[i], g = img[i + 1], b = img[i + 2];
      const hsv = rgbToHsv(r, g, b);
      if (hsv.s >= profile.enemySatMin && hsv.v >= profile.enemyValMin && hueDiff(hsv.h, profile.enemyHueDeg) <= profile.enemyHueTol) match++;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const isBright = luma > 185 ? 1 : (luma < 65 ? 0 : -1);
      if (isBright === 1) brightPx++; else if (isBright === 0) darkPx++;
      if (isBright !== -1 && prevBright !== -1 && isBright !== prevBright) transitions++;
      if (isBright !== -1) prevBright = isBright;
    }
    const conf = total > 0 ? match / total : 0;
    const hasMarker = darkPx > total * 0.16 && brightPx > total * 0.16 && transitions >= 18;
    const aiPerson = window.ARStrikeEnv.getPersonAtCenter();
    const locked = conf >= 0.21 || (hasMarker && conf >= 0.08) || (aiPerson.found && conf >= 0.10);
    targetLock = {
      locked, confidence: conf, markerBonus: hasMarker,
      isHead: aiPerson.found && aiPerson.isHead,
      botIdx: -1, distMeters: aiPerson.distMeters
    };
  }

  function drawOffscreenPointer(x, y, distMeters, color, w, h) {
    const dx = x - w * 0.5, dy = y - h * 0.5, ang = Math.atan2(dy, dx);
    const maxW = w * 0.5 - 54, maxH = h * 0.5 - 64;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const sc = Math.min(Math.abs(cos) > 0.001 ? maxW / Math.abs(cos) : 9999, Math.abs(sin) > 0.001 ? maxH / Math.abs(sin) : 9999);
    const px = w * 0.5 + cos * sc, py = h * 0.5 + sin * sc;

    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-9, -9); ctx.lineTo(-5, 0); ctx.lineTo(-9, 9); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();

    ctx.save(); ctx.font = '900 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,14,24,0.85)'; ctx.beginPath(); ctx.roundRect(px - 20, py + 11, 40, 14, 5); ctx.fill();
    ctx.fillStyle = '#ffdd57'; ctx.fillText(`${Math.round(distMeters)}m`, px, py + 21); ctx.restore();
  }

  function drawCompassRadar() {
    const rw = compassCanvas.width, rh = compassCanvas.height;
    compassCtx.clearRect(0, 0, rw, rh);
    compassCtx.strokeStyle = 'rgba(46,242,184,0.85)'; compassCtx.lineWidth = 2;
    compassCtx.beginPath(); compassCtx.moveTo(rw * 0.5, 2); compassCtx.lineTo(rw * 0.5, rh - 2); compassCtx.stroke();

    for (let i = 0; i < arBots.length; i++) {
      const b = arBots[i];
      const rel = Math.max(-90, Math.min(90, wrapAngle180(b.yaw - camYaw)));
      const x = rw * 0.5 + (rel / 90) * (rw * 0.45);
      compassCtx.fillStyle = b.team === 'RED' ? '#ff3b30' : '#0a84ff';
      compassCtx.beginPath(); compassCtx.arc(x, rh * 0.5, 4.5, 0, Math.PI * 2); compassCtx.fill();
    }
    if (c4.planted) {
      const rel = Math.max(-90, Math.min(90, wrapAngle180(c4.yaw - camYaw)));
      const x = rw * 0.5 + (rel / 90) * (rw * 0.45);
      compassCtx.fillStyle = '#ffdd57';
      compassCtx.fillRect(x - 4, rh * 0.5 - 4, 8, 8);
    }
  }

  function updateBotsAndC4(dt) {
    const w = canvas.width, h = canvas.height, sp = getSpace();
    const fovX = sp.fovX / zoomLevel, fovY = sp.fovY / zoomLevel;
    const cx = w * 0.5, cy = h * 0.5;

    let botLock = { locked: false, confidence: 0, markerBonus: false, isHead: false, botIdx: -1, distMeters: -1 };

    // 1. Bomba C4 AR 360
    if (c4.planted) {
      c4.timer -= dt;
      const beepInterval = c4.timer < 8 ? 0.28 : (c4.timer < 18 ? 0.55 : 0.95);
      c4.beepAcc += dt;
      const relYawC4 = wrapAngle180(c4.yaw - camYaw);
      const relPitchC4 = c4.pitch - camPitch;
      if (c4.beepAcc >= beepInterval) {
        c4.beepAcc = 0;
        Audio3D.play('C4_BEEP', Math.max(-1, Math.min(1, relYawC4 / 50)), c4.distMeters);
      }
      c4.screenX = cx + (relYawC4 / (fovX * 0.5)) * (w * 0.5);
      c4.screenY = cy - (relPitchC4 / (fovY * 0.5)) * (h * 0.5);
      c4.visible = c4.screenX > -40 && c4.screenX < w + 40 && c4.screenY > -40 && c4.screenY < h + 40;
      if (c4.visible) {
        window.ARStrikeBots3D.renderC4Bomb3D(ctx, c4, zoomLevel, c4.beepAcc < 0.14);
      } else {
        drawOffscreenPointer(c4.screenX, c4.screenY, c4.distMeters, '#ffdd57', w, h);
      }
      if (c4.timer <= 0) {
        c4.planted = false; Audio3D.play('EXPLOSION', 0, 6); vibrate([80, 40, 120]);
        flashDamage(0.95); showToast('¡DETONACION C4! Fin de ronda', true); syncUI();
      }
    }

    // 2. Bots 3D AR
    for (let i = 0; i < arBots.length; i++) {
      const b = arBots[i];
      b.walkPhase += dt * 7;
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 5);
      if (b.fireFlash > 0) b.fireFlash = Math.max(0, b.fireFlash - dt * 6);

      b.hideTimer -= dt;
      if (b.hideTimer <= 0) {
        b.depthLayer = b.depthLayer === 'BEHIND' ? 'FRONT' : 'BEHIND';
        b.hideTimer = b.depthLayer === 'BEHIND' ? 1.5 : 3.2;
      }

      const relYaw = wrapAngle180(b.yaw - camYaw);
      const relPitch = b.pitch - camPitch;
      if (Math.abs(relYaw) > 46) b.vYaw = relYaw > 0 ? -Math.abs(b.vYaw) : Math.abs(b.vYaw);
      b.yaw = wrapAngle180(b.yaw + b.vYaw * dt * Math.max(0.55, 9.5 / Math.max(5.5, b.distMeters)));
      b.distMeters += b.vDist * dt;
      if (b.distMeters < sp.minDist) { b.distMeters = sp.minDist; b.vDist = Math.abs(b.vDist); }
      if (b.distMeters > sp.maxDist) { b.distMeters = sp.maxDist; b.vDist = -Math.abs(b.vDist); }

      b.screenX = cx + (relYaw / (fovX * 0.5)) * (w * 0.5);
      b.screenY = cy - (relPitch / (fovY * 0.5)) * (h * 0.5);
      b.visible = b.screenX > -50 && b.screenX < w + 50 && b.screenY > -50 && b.screenY < h + 50;

      const occ = b.visible ? window.ARStrikeEnv.getOcclusionAt(b.screenX, b.screenY, w, h, b.distMeters, b.depthLayer) : null;
      b.occluded = !!occ;

      // El bot dispara si esta visible y te tiene a tiro
      b.fireCooldown -= dt;
      if (b.fireCooldown <= 0 && b.visible && !b.occluded && isAlive) {
        b.fireCooldown = 2.6 + Math.random() * 2.2;
        b.fireFlash = 1.0;
        const pan = Math.max(-1, Math.min(1, relYaw / 50));
        Audio3D.play('FIRE', pan, b.distMeters, 'm4');
        if (Math.random() < 0.45) applyLocalDamage(12, pan, b.id);
      }

      if (b.visible) {
        const coverY = window.ARStrikeEnv.getRealCoverTopY(b.screenX, w, h);
        if (b.occluded) {
          ctx.save(); ctx.globalAlpha = 0.24; window.ARStrikeBots3D.renderBot3D(ctx, b, coverY, zoomLevel, false); ctx.restore();
        } else {
          window.ARStrikeBots3D.renderBot3D(ctx, b, coverY, zoomLevel, true);
          const dHead = Math.hypot(cx - b.screenX, cy - b.headY);
          const dBody = Math.hypot(cx - b.screenX, cy - b.screenY);
          if (dHead <= b.headRadiusPx + 12) {
            botLock = { locked: true, confidence: 0.99, markerBonus: true, isHead: true, botIdx: i, distMeters: b.distMeters };
          } else if (dBody <= b.bodyRadiusPx + 14 && !botLock.isHead) {
            botLock = { locked: true, confidence: 0.94, markerBonus: true, isHead: false, botIdx: i, distMeters: b.distMeters };
          }
        }
      } else {
        drawOffscreenPointer(b.screenX, b.screenY, b.distMeters, b.team === 'RED' ? '#ff3b30' : '#0a84ff', w, h);
      }
    }

    if (gameMode !== 'PVP_REAL') targetLock = botLock;
  }

  function updateLockHud() {
    reticle.classList.toggle('locked', targetLock.locked);
    if (targetLock.locked) {
      const dTxt = targetLock.distMeters > 0 ? ` • ${targetLock.distMeters.toFixed(1)}m` : '';
      lockText.textContent = targetLock.isHead ? `HEADSHOT LOCK${dTxt}` : (targetLock.markerBonus ? `BLANCO + MARCADOR${dTxt}` : `BLANCO ${Math.round(targetLock.confidence * 100)}%${dTxt}`);
    } else {
      lockText.textContent = gameMode === 'PVP_REAL' ? 'ESCANEANDO COLOR/IA' : 'BUSCANDO OBJETIVO';
    }
  }

  function drawSimulatedGrid() {
    const w = canvas.width, h = canvas.height;
    ctx.strokeStyle = 'rgba(46, 242, 184, 0.08)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }

  function updateFloatTexts(dt) {
    ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < floatTexts.length; i++) {
      const ft = floatTexts[i]; if (!ft.active) continue;
      ft.life -= dt; if (ft.life <= 0) { ft.active = false; continue; }
      ft.y -= 42 * dt;
      ctx.save(); ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = '#000'; ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore();
    }
  }

  // GIROSCOPIO HIBRIDO v0.6 (Gravedad real Z para Pitch + Landscape auto-sign para Yaw)
  let lastMotionTs = 0, lastShakeMs = 0;
  window.addEventListener('devicemotion', (e) => {
    const now = performance.now(), dtM = lastMotionTs ? Math.min(0.05, (now - lastMotionTs) / 1000) : 0.016;
    lastMotionTs = now;
    const acc = e.accelerationIncludingGravity, rr = e.rotationRate;
    const landscape = window.innerWidth >= window.innerHeight;

    if (acc && typeof acc.z === 'number') {
      const g = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      if (g > 4.0 && g < 16.0) {
        const sinTilt = Math.max(-0.98, Math.min(0.98, -acc.z / g));
        const gravPitchDeg = Math.asin(sinTilt) * (180 / Math.PI);
        lastRawGravityPitch = gravPitchDeg;
        const desiredPitch = Math.max(-28, Math.min(46, (gravPitchDeg - pitchZeroOffset) + 2));
        camPitch += (desiredPitch - camPitch) * Math.min(1, dtM * 10);
      }
      if (profile.motionReload && g > 22.0 && now - lastShakeMs > 1250) { lastShakeMs = now; triggerReload(); }
      anim.targetSwayX = Math.max(-1.2, Math.min(1.2, (acc.y || 0) * 0.10));
      anim.targetSwayY = Math.max(-1.0, Math.min(1.0, (acc.z || 0) * 0.08));
    }

    if (rr && (Math.abs(rr.alpha || 0) > 0.2 || Math.abs(rr.beta || 0) > 0.2 || Math.abs(rr.gamma || 0) > 0.2)) {
      const landSign = (acc && (acc.x || 0) < 0) ? -1 : 1;
      const userSign = profile.invertYaw ? -1 : 1;
      const yawRate = landscape ? ((rr.beta || 0) * landSign) : (rr.alpha || 0);
      if (Math.abs(yawRate) > 1.0) camYaw = wrapAngle180(camYaw - yawRate * dtM * 0.85 * userSign);
    }
  });

  canvas.addEventListener('pointerdown', (e) => { dragActive = true; dragPrevX = e.clientX; dragPrevY = e.clientY; });
  window.addEventListener('pointermove', (e) => {
    if (!dragActive) return;
    const dx = e.clientX - dragPrevX, dy = e.clientY - dragPrevY;
    dragPrevX = e.clientX; dragPrevY = e.clientY;
    camYaw = wrapAngle180(camYaw - dx * 0.16);
    camPitch = Math.max(-26, Math.min(46, camPitch + dy * 0.14));
  });
  window.addEventListener('pointerup', () => { dragActive = false; });

  let prevGp0 = false, prevGp1 = false, prevGp2 = false;
  function pollGamepads() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i]; if (!gp) continue;
      const bFire = gp.buttons[0]?.pressed || gp.buttons[7]?.pressed;
      const bReload = gp.buttons[1]?.pressed || gp.buttons[2]?.pressed;
      const bScope = gp.buttons[3]?.pressed || gp.buttons[6]?.pressed;
      if (bFire && !prevGp0) triggerFire();
      if (bReload && !prevGp1) triggerReload();
      if (bScope && !prevGp2) toggleScopeMode();
      prevGp0 = !!bFire; prevGp1 = !!bReload; prevGp2 = !!bScope;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (btLearnTarget) {
      e.preventDefault();
      if (btLearnTarget === 'fire') profile.btFire = e.code;
      else if (btLearnTarget === 'reload') profile.btReload = e.code;
      else if (btLearnTarget === 'scope') profile.btScope = e.code;
      btLearnTarget = null; persistProfile(); syncUI(); showToast('Boton Bluetooth asignado: ' + e.code); return;
    }
    if (e.code === profile.btFire || e.code === 'Space' || e.code === 'Enter' || e.code === 'AudioVolumeUp') { e.preventDefault(); triggerFire(); }
    else if (e.code === profile.btReload || e.code === 'AudioVolumeDown') triggerReload();
    else if (e.code === profile.btScope) toggleScopeMode();
    else if (e.code === 'KeyZ') toggleZoom();
    else if (e.code === 'ArrowLeft') camYaw = wrapAngle180(camYaw - 4);
    else if (e.code === 'ArrowRight') camYaw = wrapAngle180(camYaw + 4);
    else if (e.code === 'ArrowUp') camPitch = Math.min(46, camPitch + 3);
    else if (e.code === 'ArrowDown') camPitch = Math.max(-26, camPitch - 3);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { fireHeld = false; persistProfile(); Audio3D.suspend(); }
  });

  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize);
  resize();

  let prevTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - prevTs) / 1000);
    prevTs = ts;

    if (fireHeld && WEAPONS[weaponIdx].auto) triggerFire();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      screenShake *= Math.pow(0.04, dt);
    }

    const sp = getSpace();
    window.ARStrikeEnv.update(video, useCamera, camYaw, camPitch, sp.fovX / zoomLevel, sp.fovY / zoomLevel, ts);
    if (!useCamera) drawSimulatedGrid();
    window.ARStrikeEnv.drawOverlay(ctx, canvas.width, canvas.height, profile.showArMap);

    if (gameMode === 'PVP_REAL') runPvpVision(ts);
    updateBotsAndC4(dt);
    updateLockHud();
    drawCompassRadar();
    updateFloatTexts(dt);

    anim.recoilPitch = Math.max(0, anim.recoilPitch - dt * 7.2);
    anim.muzzleAlpha = Math.max(0, anim.muzzleAlpha - dt * 18);
    if (weaponState !== 'EMPTY_LOCKED') anim.slideKick = Math.max(0, anim.slideKick - dt * 10.5);
    anim.swayX += (anim.targetSwayX - anim.swayX) * Math.min(1, dt * 8);
    anim.swayY += (anim.targetSwayY - anim.swayY) * Math.min(1, dt * 8);

    lastCamPos = window.ARStrike3D.renderWeaponAndShells3D(
      ctx, canvas.width, canvas.height, WEAPONS[weaponIdx], getActiveSkin(), anim, dt
    );
    ctx.restore();
    pollGamepads();

    fpsFrames++;
    if (ts - fpsLastCheck >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (ts - fpsLastCheck));
      if (profile.showFps) fpsMonitor.textContent = `${fps} FPS | ${sp.name} | PITCH:${Math.round(camPitch)}°`;
      fpsFrames = 0; fpsLastCheck = ts;
      if (c4.planted) syncUI();
    }
    requestAnimationFrame(loop);
  }

  // Exponer handlers HTML
  window.handleFireDown = handleFireDown;
  window.handleFireUp = handleFireUp;
  window.triggerReload = triggerReload;
  window.switchWeapon = switchWeapon;
  window.toggleScopeMode = toggleScopeMode;
  window.toggleZoom = toggleZoom;
  window.selectSpace = selectSpace;
  window.cycleSpace = cycleSpace;
  window.handleC4Action = handleC4Action;
  window.calibrateCenterColor = calibrateCenterColor;
  window.startGameMode = startGameMode;
  window.openQuickMenu = openQuickMenu;
  window.openFromMenu = openFromMenu;
  window.recenterFromMenu = recenterFromMenu;
  window.openMissions = openMissions;
  window.openWorkshop = openWorkshop;
  window.openLobby = openLobby;
  window.openSettings = openSettings;
  window.togglePinToolbar = togglePinToolbar;
  window.pinRoomObject = pinRoomObject;
  window.clearRoomPins = clearRoomPins;
  window.toggleMyTeam = toggleMyTeam;
  window.saveProfileInputs = saveProfileInputs;
  window.learnBluetoothKey = learnBluetoothKey;
  window.recenterGyro = recenterGyro;
  window.activateAi = activateAi;
  window.hostNewRoom = hostNewRoom;
  window.joinExistingRoom = joinExistingRoom;
  window.leaveRoom = leaveRoom;
  window.buyOrEquipWeapon = buyOrEquipWeapon;
  window.buyUpgrade = buyUpgrade;
  window.buyOrEquipSkin = buyOrEquipSkin;
  window.claimDailyCalendar = claimDailyCalendar;
  window.claimMissionBtn = claimMissionBtn;
  window.claimAchievementBtn = claimAchievementBtn;

  syncUI();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  requestAnimationFrame(loop);
})();
