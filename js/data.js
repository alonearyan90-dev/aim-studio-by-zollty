/* ============================================================================
   Aim STudio by zollty — Pure BGMI Weapons, Scopes, Maps, Modes & Presets
   Mobile Touch + Gyroscope & PC Mouse Ready
   ============================================================================ */
window.AS_DATA = (function () {
  const WEAPONS = [
    {
      id: 'm416',
      name: 'M416',
      category: 'AR · 5.56mm',
      desc: 'Ultra-stable laser spray. Best for 3x & 4x control.',
      fireRate: 690,
      magSize: 40,
      reloadTime: 1.65,
      damageHead: 96,
      damageBody: 41,
      recoilV: 0.44,
      recoilH: 0.16,
      recoilRecovery: 12.2,
      hipSpread: 0.012,
      adsSpread: 0.0012,
      bulletColor: '#ffd166',
      gunColor: '#3f4752',
      gunDark: '#1e2329',
      gunTop: '#56606e',
      accentColor: '#f5a623',
      auto: true,
      soundType: 'ar_light',
      model: 'm416',
      stats: { dmg: 52, recoil: 88, rof: 78, move: 76 }
    },
    {
      id: 'akm',
      name: 'AKM',
      category: 'AR · 7.62mm',
      desc: 'Hard-hitting 7.62mm classic with punchy kick.',
      fireRate: 600,
      magSize: 30,
      reloadTime: 1.9,
      damageHead: 112,
      damageBody: 48,
      recoilV: 0.78,
      recoilH: 0.27,
      recoilRecovery: 9.8,
      hipSpread: 0.016,
      adsSpread: 0.0018,
      bulletColor: '#ff9f43',
      gunColor: '#4a4e54',
      gunDark: '#23262b',
      gunTop: '#636870',
      accentColor: '#8d5524',
      woodColor: '#8c4f2b',
      auto: true,
      soundType: 'ar_heavy',
      model: 'akm',
      stats: { dmg: 76, recoil: 54, rof: 66, move: 70 }
    },
    {
      id: 'beryl',
      name: 'Beryl M762',
      category: 'AR · 7.62mm',
      desc: 'Aggressive fast-firing monster. Rewards tight gyro control.',
      fireRate: 685,
      magSize: 40,
      reloadTime: 1.85,
      damageHead: 108,
      damageBody: 46,
      recoilV: 0.86,
      recoilH: 0.30,
      recoilRecovery: 9.6,
      hipSpread: 0.017,
      adsSpread: 0.0018,
      bulletColor: '#ff8a5b',
      gunColor: '#2d323a',
      gunDark: '#171a1f',
      gunTop: '#434a57',
      accentColor: '#d9483b',
      auto: true,
      soundType: 'ar_beryl',
      model: 'beryl',
      stats: { dmg: 72, recoil: 44, rof: 79, move: 72 }
    },
    {
      id: 'scarl',
      name: 'SCAR-L',
      category: 'AR · 5.56mm',
      desc: 'Smooth rhythm rifle for mid-range tracking drills.',
      fireRate: 625,
      magSize: 40,
      reloadTime: 1.65,
      damageHead: 96,
      damageBody: 41,
      recoilV: 0.42,
      recoilH: 0.15,
      recoilRecovery: 12.6,
      hipSpread: 0.011,
      adsSpread: 0.0012,
      bulletColor: '#ffe082',
      gunColor: '#9c8662',
      gunDark: '#574a34',
      gunTop: '#bda57d',
      accentColor: '#d4b483',
      auto: true,
      soundType: 'ar_scar',
      model: 'scarl',
      stats: { dmg: 52, recoil: 90, rof: 70, move: 76 }
    },
    {
      id: 'ump45',
      name: 'UMP45',
      category: 'SMG · .45 ACP',
      desc: 'Close-range hip-fire king for jiggle tracing duels.',
      fireRate: 650,
      magSize: 35,
      reloadTime: 1.35,
      damageHead: 76,
      damageBody: 39,
      recoilV: 0.30,
      recoilH: 0.12,
      recoilRecovery: 14.2,
      hipSpread: 0.007,
      adsSpread: 0.0015,
      bulletColor: '#ffd97d',
      gunColor: '#373e47',
      gunDark: '#1b1f24',
      gunTop: '#4e5865',
      accentColor: '#22d3ee',
      auto: true,
      soundType: 'smg',
      model: 'ump45',
      stats: { dmg: 46, recoil: 93, rof: 74, move: 94 }
    },
    {
      id: 'dp28',
      name: 'DP-28',
      category: 'LMG · 7.62mm',
      desc: 'Iconic pan-mag laser for prone & crouch 3x/4x sprays.',
      fireRate: 545,
      magSize: 47,
      reloadTime: 2.3,
      damageHead: 114,
      damageBody: 51,
      recoilV: 0.40,
      recoilH: 0.12,
      recoilRecovery: 12.0,
      hipSpread: 0.016,
      adsSpread: 0.0010,
      bulletColor: '#fcd34d',
      gunColor: '#3b3d38',
      gunDark: '#1d1f1b',
      gunTop: '#565951',
      accentColor: '#a3a895',
      woodColor: '#7a4b2a',
      auto: true,
      soundType: 'lmg_dp28',
      model: 'dp28',
      stats: { dmg: 80, recoil: 86, rof: 58, move: 56 }
    },
    {
      id: 'groza',
      name: 'Groza',
      category: 'AR · Air Drop',
      desc: 'Shreds close-range squads with lethal 7.62mm RPM.',
      fireRate: 750,
      magSize: 40,
      reloadTime: 1.75,
      damageHead: 110,
      damageBody: 47,
      recoilV: 0.66,
      recoilH: 0.23,
      recoilRecovery: 11.0,
      hipSpread: 0.011,
      adsSpread: 0.0014,
      bulletColor: '#fb923c',
      gunColor: '#2c3036',
      gunDark: '#14171a',
      gunTop: '#454b54',
      accentColor: '#ef4444',
      auto: true,
      soundType: 'ar_groza',
      model: 'groza',
      stats: { dmg: 78, recoil: 62, rof: 92, move: 80 }
    },
    {
      id: 'awm',
      name: 'AWM',
      category: 'SR · .300 Mag',
      desc: 'Bolt-action legend. One headshot erases Level 3 helmet.',
      fireRate: 52,
      magSize: 5,
      reloadTime: 2.35,
      damageHead: 300,
      damageBody: 120,
      recoilV: 1.8,
      recoilH: 0.14,
      recoilRecovery: 6.0,
      hipSpread: 0.032,
      adsSpread: 0.0003,
      bulletColor: '#fff59d',
      gunColor: '#4c5f3f',
      gunDark: '#26301f',
      gunTop: '#677f56',
      accentColor: '#b5c99a',
      auto: false,
      soundType: 'sniper',
      model: 'awm',
      stats: { dmg: 100, recoil: 32, rof: 18, move: 52 }
    }
  ];

  const SCOPES = [
    {
      id: 'hip',
      label: 'Hip Fire',
      short: 'HIP',
      key: '1',
      fovScale: 1.0,
      sensFactor: 1.0,
      recoilFactor: 1.0,
      spreadFactor: 1.0,
      overlay: false
    },
    {
      id: 'reddot',
      label: 'Red Dot',
      short: 'RD',
      key: '2',
      fovScale: 0.72,
      sensFactor: 0.85,
      recoilFactor: 0.82,
      spreadFactor: 0.22,
      overlay: true
    },
    {
      id: '3x',
      label: '3x Scope',
      short: '3X',
      key: '3',
      fovScale: 0.42,
      sensFactor: 0.56,
      recoilFactor: 0.92,
      spreadFactor: 0.14,
      overlay: true
    },
    {
      id: '4x',
      label: '4x Scope',
      short: '4X',
      key: '4',
      fovScale: 0.30,
      sensFactor: 0.44,
      recoilFactor: 1.04,
      spreadFactor: 0.10,
      overlay: true
    }
  ];

  const MAPS = [
    {
      id: 'erangel',
      name: 'Erangel Range',
      tag: 'Training Ground',
      desc: 'Sunny grass firing range with sandbags, watchtower & distance lanes.',
      skyTop: '#2f6aa8',
      skyMid: '#7cb5e4',
      skyHorizon: '#e8dec5',
      sunColor: '#fff3c4',
      sunPos: { x: 0.72, y: 0.2 },
      groundBase: '#4f6d3a',
      groundAlt: '#466133',
      roadColor: '#7a6c56',
      roadStripe: '#d9c8a3',
      mountainFar: '#5c7280',
      mountainNear: '#475c43',
      fogColor: 'rgba(220,218,198,0.34)',
      accent: '#f5a623',
      propType: 'erangel'
    },
    {
      id: 'miramar',
      name: 'Miramar Highway',
      tag: 'Car Trace',
      desc: 'Golden desert canyon highway built for high-speed vehicle tracing.',
      skyTop: '#3e6288',
      skyMid: '#b08f6c',
      skyHorizon: '#f2c997',
      sunColor: '#ffe7b3',
      sunPos: { x: 0.28, y: 0.22 },
      groundBase: '#b88a58',
      groundAlt: '#a97d4d',
      roadColor: '#48484c',
      roadStripe: '#f0b840',
      mountainFar: '#8c6244',
      mountainNear: '#704d34',
      fogColor: 'rgba(240,198,145,0.32)',
      accent: '#fb923c',
      propType: 'miramar'
    },
    {
      id: 'livik',
      name: 'Livik Arena',
      tag: 'Close-Mid',
      desc: 'Vibrant Nordic valley with snowy peaks, cabins & jiggle alleys.',
      skyTop: '#27598f',
      skyMid: '#68a4d4',
      skyHorizon: '#dceaf5',
      sunColor: '#ffffff',
      sunPos: { x: 0.62, y: 0.16 },
      groundBase: '#3c7a47',
      groundAlt: '#346c3e',
      roadColor: '#697278',
      roadStripe: '#cbd5e1',
      mountainFar: '#6d8aa3',
      mountainNear: '#456173',
      snowCap: '#f1f5f9',
      fogColor: 'rgba(216,232,245,0.28)',
      accent: '#4ade80',
      propType: 'livik'
    },
    {
      id: 'sanhok',
      name: 'Sanhok Bootcamp',
      tag: 'Hot Drop',
      desc: 'Lush tropical compound with warm haze, concrete walls & palm silhouettes.',
      skyTop: '#1f544f',
      skyMid: '#5c9385',
      skyHorizon: '#d9dfc3',
      sunColor: '#fff6d1',
      sunPos: { x: 0.45, y: 0.18 },
      groundBase: '#2f5c34',
      groundAlt: '#264d2b',
      roadColor: '#5c584e',
      roadStripe: '#d4c9a8',
      mountainFar: '#2c4f49',
      mountainNear: '#213d2e',
      fogColor: 'rgba(195,216,184,0.30)',
      accent: '#eab308',
      propType: 'sanhok'
    }
  ];

  const MODES = [
    {
      id: 'jiggle',
      name: 'Jiggle Tracing',
      icon: '↔',
      tag: 'Close-Mid',
      desc: 'Rapid AD-AD strafing & crouch peeks. Build sticky hip & red-dot tracking.'
    },
    {
      id: 'car',
      name: 'Car Tracing',
      icon: '🚗',
      tag: 'Vehicle Spray',
      desc: 'UAZ, Dacia & Buggy race across the lane. Lead & beam the driver!'
    },
    {
      id: 'flick',
      name: 'Headshot Flick',
      icon: '◎',
      tag: 'Reflex Drill',
      desc: 'Pop-up targets at varied heights. Snap quickly & hit crisp headshots.'
    },
    {
      id: 'spray',
      name: 'Spray Transfer',
      icon: '⚡',
      tag: 'Multi-Target',
      desc: 'Sweep sprays across 3 grouped targets with 3x/4x recoil control.'
    },
    {
      id: 'mixed',
      name: 'Mixed Pro Drill',
      icon: '★',
      tag: '3-Round Set',
      desc: 'R1: Jiggle Tracing → R2: Car Tracing → R3: Headshot Flick.'
    }
  ];

  const PRESETS = {
    bgmi_gyro: {
      label: 'BGMI Full Gyro',
      gyroMode: 'full',
      adsSens: 0.95,
      gyroSens: 280,
      holdAds: false
    },
    bgmi_claw: {
      label: '4-Finger Claw',
      gyroMode: 'ads',
      adsSens: 1.15,
      gyroSens: 240,
      holdAds: false
    },
    bgmi_nongyro: {
      label: 'BGMI Non-Gyro',
      gyroMode: 'off',
      adsSens: 1.05,
      gyroSens: 0,
      holdAds: false
    }
  };

  const RANKS = [
    { name: 'CONQUEROR', minScore: 9500, minAcc: 60, color: '#fbbf24', bg: 'rgba(251,191,36,0.16)' },
    { name: 'ACE DOMINATOR', minScore: 7600, minAcc: 53, color: '#fb923c', bg: 'rgba(251,146,60,0.16)' },
    { name: 'ACE MASTER', minScore: 6000, minAcc: 46, color: '#f97316', bg: 'rgba(249,115,22,0.16)' },
    { name: 'ACE', minScore: 4800, minAcc: 40, color: '#22d3ee', bg: 'rgba(34,211,238,0.16)' },
    { name: 'CROWN', minScore: 3700, minAcc: 34, color: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
    { name: 'DIAMOND', minScore: 2600, minAcc: 28, color: '#60a5fa', bg: 'rgba(96,165,250,0.16)' },
    { name: 'PLATINUM', minScore: 1700, minAcc: 22, color: '#2dd4bf', bg: 'rgba(45,212,191,0.16)' },
    { name: 'GOLD', minScore: 900, minAcc: 14, color: '#facc15', bg: 'rgba(250,204,21,0.16)' },
    { name: 'SILVER', minScore: 0, minAcc: 0, color: '#cbd5e1', bg: 'rgba(203,213,225,0.14)' }
  ];

  function getWeapon(id) {
    return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
  }
  function getScope(id) {
    return SCOPES.find((s) => s.id === id) || SCOPES[0];
  }
  function getMap(id) {
    return MAPS.find((m) => m.id === id) || MAPS[0];
  }
  function getMode(id) {
    return MODES.find((m) => m.id === id) || MODES[0];
  }
  function getRank(score, accuracy) {
    for (const r of RANKS) {
      if (score >= r.minScore && accuracy >= r.minAcc) return r;
    }
    return RANKS[RANKS.length - 1];
  }

  return {
    WEAPONS,
    SCOPES,
    MAPS,
    MODES,
    PRESETS,
    RANKS,
    ROUND_DURATION: 120,
    TOTAL_ROUNDS: 3,
    getWeapon,
    getScope,
    getMap,
    getMode,
    getRank
  };
})();
