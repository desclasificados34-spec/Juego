(() => {
  'use strict';

  const ROOM_PREFIX = 'arstrike-v3-room-';
  const MAX_PLAYERS = 10;

  let peer = null, isHost = false, roomCode = '', myId = '';
  let myInfo = { name: 'Operador', team: 'BLUE', hp: 100, kills: 0, deaths: 0, alive: true };
  let hostConn = null;
  const clientConns = new Map();
  let roster = {};
  let teamScore = { BLUE: 0, RED: 0 };
  let onEventCallback = null;

  function randomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
  function emit(evt) { if (typeof onEventCallback === 'function') onEventCallback(evt); }

  function loadPeerJsIfNeeded() {
    return new Promise((resolve, reject) => {
      if (window.Peer) { resolve(true); return; }
      if (!navigator.onLine) { reject(new Error('Sin conexion a internet (Modo Offline activo)')); return; }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; script.async = true;
      const timer = setTimeout(() => reject(new Error('Tiempo agotado cargando red P2P')), 6500);
      script.onload = () => { clearTimeout(timer); resolve(true); };
      script.onerror = () => { clearTimeout(timer); reject(new Error('No se pudo cargar modulo P2P')); };
      document.head.appendChild(script);
    });
  }

  function broadcastAll(payload) {
    if (!isHost) return;
    clientConns.forEach((conn) => { if (conn.open) conn.send(payload); });
    emit(payload);
  }

  function broadcastStateFromHost() {
    broadcastAll({ type: 'STATE_SYNC', roster, teamScore, roomCode });
  }

  function processHitOnHost(attackerId, targetTeam, dmg, isHeadshot) {
    const ids = Object.keys(roster);
    const candidates = ids.filter((id) => id !== attackerId && roster[id].alive && roster[id].team === targetTeam);
    if (candidates.length === 0) return;

    const victimId = candidates[0], victim = roster[victimId], attacker = roster[attackerId];
    victim.hp = Math.max(0, victim.hp - dmg);
    const hitPacket = {
      type: 'HIT_APPLIED', attackerId, attackerName: attacker ? attacker.name : 'Enemigo',
      victimId, victimName: victim.name, dmg, isHeadshot, remainingHp: victim.hp
    };

    if (victim.hp <= 0) {
      victim.alive = false; victim.deaths += 1;
      if (attacker) {
        attacker.kills += 1;
        teamScore[attacker.team] = (teamScore[attacker.team] || 0) + 1;
      }
      setTimeout(() => {
        if (roster[victimId]) { roster[victimId].hp = 100; roster[victimId].alive = true; broadcastStateFromHost(); }
      }, 5000);
    }

    broadcastAll(hitPacket);
    broadcastStateFromHost();
  }

  async function createRoom(playerName, team) {
    cleanup();
    myInfo = { name: playerName || 'Host_S22', team: team || 'BLUE', hp: 100, kills: 0, deaths: 0, alive: true };
    await loadPeerJsIfNeeded();
    return new Promise((resolve, reject) => {
      roomCode = randomCode(); isHost = true;
      peer = new window.Peer(ROOM_PREFIX + roomCode);
      peer.on('open', (id) => {
        myId = id; roster = {}; teamScore = { BLUE: 0, RED: 0 };
        roster[myId] = { id: myId, ...myInfo };
        emit({ type: 'ROOM_READY', roomCode, isHost: true, myId });
        broadcastStateFromHost(); resolve(roomCode);
      });
      peer.on('connection', (conn) => {
        if (Object.keys(roster).length >= MAX_PLAYERS) {
          conn.on('open', () => { conn.send({ type: 'ERROR', message: 'Sala llena (10/10)' }); conn.close(); });
          return;
        }
        conn.on('open', () => clientConns.set(conn.peer, conn));
        conn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'JOIN') {
            roster[conn.peer] = { id: conn.peer, name: String(msg.name || 'Jugador').slice(0, 16), team: msg.team === 'RED' ? 'RED' : 'BLUE', hp: 100, kills: 0, deaths: 0, alive: true };
            broadcastStateFromHost();
          } else if (msg.type === 'TEAM_CHANGE' && roster[conn.peer]) {
            roster[conn.peer].team = msg.team === 'RED' ? 'RED' : 'BLUE'; broadcastStateFromHost();
          } else if (msg.type === 'REPORT_HIT') {
            processHitOnHost(conn.peer, msg.targetTeam, msg.dmg, !!msg.isHeadshot);
          } else if (msg.type === 'C4_EVENT') {
            broadcastAll(msg);
          }
        });
        conn.on('close', () => { clientConns.delete(conn.peer); delete roster[conn.peer]; broadcastStateFromHost(); });
      });
      peer.on('error', (err) => { emit({ type: 'ERROR', message: 'Red P2P: ' + err.type }); reject(err); });
    });
  }

  async function joinRoom(code, playerName, team) {
    cleanup();
    const cleanCode = String(code || '').trim().toUpperCase();
    if (cleanCode.length < 4) throw new Error('Ingresa un codigo de 4 letras');
    myInfo = { name: playerName || 'Jugador', team: team || 'RED', hp: 100, kills: 0, deaths: 0, alive: true };
    await loadPeerJsIfNeeded();
    return new Promise((resolve, reject) => {
      roomCode = cleanCode; isHost = false;
      peer = new window.Peer();
      peer.on('open', (id) => {
        myId = id;
        hostConn = peer.connect(ROOM_PREFIX + cleanCode, { reliable: true });
        const timeout = setTimeout(() => reject(new Error('No se encontro la sala ' + cleanCode)), 7000);
        hostConn.on('open', () => {
          clearTimeout(timeout);
          hostConn.send({ type: 'JOIN', name: myInfo.name, team: myInfo.team });
          emit({ type: 'ROOM_READY', roomCode: cleanCode, isHost: false, myId });
          resolve(cleanCode);
        });
        hostConn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'STATE_SYNC') { roster = msg.roster || {}; teamScore = msg.teamScore || { BLUE: 0, RED: 0 }; }
          emit(msg);
        });
        hostConn.on('close', () => emit({ type: 'ERROR', message: 'Desconectado del Host' }));
      });
      peer.on('error', (err) => { emit({ type: 'ERROR', message: 'Error P2P: ' + err.type }); reject(err); });
    });
  }

  function reportHit(targetTeam, dmg, isHeadshot) {
    if (!peer) return;
    if (isHost) processHitOnHost(myId, targetTeam, dmg, isHeadshot);
    else if (hostConn && hostConn.open) hostConn.send({ type: 'REPORT_HIT', targetTeam, dmg, isHeadshot });
  }

  function sendC4Event(action, byName) {
    if (!peer) return;
    const pkt = { type: 'C4_EVENT', action, byName };
    if (isHost) broadcastAll(pkt);
    else if (hostConn && hostConn.open) hostConn.send(pkt);
  }

  function updateMyTeam(team) {
    myInfo.team = team;
    if (!peer) return;
    if (isHost && roster[myId]) { roster[myId].team = team; broadcastStateFromHost(); }
    else if (hostConn && hostConn.open) hostConn.send({ type: 'TEAM_CHANGE', team });
  }

  function cleanup() {
    clientConns.forEach((c) => { try { c.close(); } catch (_) {} });
    clientConns.clear();
    if (hostConn) { try { hostConn.close(); } catch (_) {} hostConn = null; }
    if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
    isHost = false; roomCode = ''; roster = {};
  }

  window.ARStrikeNet = {
    setListener(cb) { onEventCallback = cb; },
    createRoom, joinRoom, reportHit, sendC4Event, updateMyTeam, cleanup,
    getState() { return { connected: !!peer, isHost, roomCode, myId, roster, teamScore }; }
  };
})();
