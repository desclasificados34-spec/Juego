(() => {
  'use strict';

  const ACHIEVEMENTS = [
    { id: 'first_kill',  name: 'Primera Baja',     desc: 'Logra tu primera eliminacion AR',        reward: 80 },
    { id: 'headhunter',  name: 'Cazacabezas',      desc: 'Consigue 5 Headshots',                   reward: 180 },
    { id: 'long_range',  name: 'Tirador Elite',    desc: 'Elimina un objetivo a +14 metros',       reward: 160 },
    { id: 'bomb_expert', name: 'Artificiero C4',   desc: 'Planta o desactiva una bomba C4 AR',     reward: 200 },
    { id: 'streak_5',    name: 'Imparable',        desc: 'Racha de 5 bajas sin ser eliminado',     reward: 250 },
    { id: 'room_tac',    name: 'Tactico 360',      desc: 'Mapea 3 coberturas reales en tu espacio',reward: 120 }
  ];

  const CALENDAR_REWARDS = [80, 120, 160, 200, 260, 320, 500];

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function ensure(profile) {
    const today = todayStr();
    if (!profile.retention) {
      profile.retention = { dailyDate: '', missions: [], daysClaimed: 0, lastCalendarDate: '', achievements: {}, headshotsTotal: 0 };
    }
    const r = profile.retention;
    if (r.dailyDate !== today || !Array.isArray(r.missions) || r.missions.length !== 3) {
      r.dailyDate = today;
      r.missions = [
        { id: 'm_kills', title: 'Logra 6 eliminaciones hoy', progress: 0, goal: 6, reward: 120, claimed: false },
        { id: 'm_head',  title: 'Consigue 2 Headshots',      progress: 0, goal: 2, reward: 140, claimed: false },
        { id: 'm_c4',    title: 'Juega 1 ronda Bomba C4',    progress: 0, goal: 1, reward: 130, claimed: false }
      ];
    }
    return r;
  }

  function unlock(profile, id) {
    const r = ensure(profile);
    if (!r.achievements[id]) { r.achievements[id] = { unlocked: true, claimed: false }; return true; }
    return false;
  }

  function record(profile, evt, meta) {
    const r = ensure(profile);
    if (evt === 'kill') {
      const m = r.missions.find((x) => x.id === 'm_kills');
      if (m && m.progress < m.goal) m.progress++;
      unlock(profile, 'first_kill');
      if (meta && meta.dist >= 14) unlock(profile, 'long_range');
      if (meta && meta.streak >= 5) unlock(profile, 'streak_5');
    } else if (evt === 'headshot') {
      r.headshotsTotal = (r.headshotsTotal || 0) + 1;
      const m = r.missions.find((x) => x.id === 'm_head');
      if (m && m.progress < m.goal) m.progress++;
      if (r.headshotsTotal >= 5) unlock(profile, 'headhunter');
    } else if (evt === 'c4_action') {
      const m = r.missions.find((x) => x.id === 'm_c4');
      if (m && m.progress < m.goal) m.progress++;
      unlock(profile, 'bomb_expert');
    } else if (evt === 'pin_added') {
      if ((Number(meta) || 0) >= 3) unlock(profile, 'room_tac');
    }
  }

  function canClaimCalendar(profile) { return ensure(profile).lastCalendarDate !== todayStr(); }
  function claimCalendar(profile) {
    const r = ensure(profile);
    if (!canClaimCalendar(profile)) return 0;
    const rew = CALENDAR_REWARDS[r.daysClaimed % CALENDAR_REWARDS.length];
    r.daysClaimed++; r.lastCalendarDate = todayStr(); profile.coins += rew;
    return rew;
  }
  function claimMission(profile, id) {
    const m = ensure(profile).missions.find((x) => x.id === id);
    if (!m || m.claimed || m.progress < m.goal) return 0;
    m.claimed = true; profile.coins += m.reward; return m.reward;
  }
  function claimAchievement(profile, id) {
    const r = ensure(profile), st = r.achievements[id];
    const meta = ACHIEVEMENTS.find((x) => x.id === id);
    if (!st || !st.unlocked || st.claimed || !meta) return 0;
    st.claimed = true; profile.coins += meta.reward; return meta.reward;
  }
  function countPending(profile) {
    const r = ensure(profile);
    let n = canClaimCalendar(profile) ? 1 : 0;
    r.missions.forEach((m) => { if (!m.claimed && m.progress >= m.goal) n++; });
    Object.keys(r.achievements).forEach((k) => { if (r.achievements[k].unlocked && !r.achievements[k].claimed) n++; });
    return n;
  }

  window.ARStrikeRetention = {
    ACHIEVEMENTS, CALENDAR_REWARDS, ensure, record,
    canClaimCalendar, claimCalendar, claimMission, claimAchievement, countPending
  };
})();
