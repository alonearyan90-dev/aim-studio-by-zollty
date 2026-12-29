/* ============================================================================
   Aim STudio by zollty — 3D Perspective BGMI Aim Trainer Engine
   True 3D FPP Weapons + Mobile Touch/Real Gyro + PC Mouse Support
   ============================================================================ */
window.AS_ENGINE = (function () {
  const D = window.AS_DATA;
  const A = window.AS_AUDIO;

  const CROSSHAIR_COLORS = {
    cyan: '#22d3ee',
    green: '#4ade80',
    amber: '#fbbf24',
    red: '#ff4655',
    white: '#f8fafc'
  };

  function createEngine(canvas, callbacks) {
    const ctx = canvas.getContext('2d');
    let width = 1280;
    let height = 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Settings
    const settings = {
      weaponId: 'm416',
      scopeId: 'reddot',
      mapId: 'erangel',
      modeId: 'jiggle',
      gyroMode: 'full', // 'off' | 'ads' | 'full'
      reverseGyro: false,
      adsSens: 0.95,
      gyroSens: 280,
      holdAds: false,
      crosshairColor: 'green',
      graphics: 'medium', // 'low' | 'medium' | 'high'
      showTracer: true
    };

    // Camera / Player state
    let camYaw = 0;
    let camPitch = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let playerX = 0;
    let playerVx = 0;
    let touchMoveX = 0; // -1..1 from mobile joystick
    let eyeHeight = 1.62;
    let crouched = false;
    let adsActive = false;
    let adsLerp = 0;

    // Recoil & Gyro simulation state
    let recoilPitch = 0;
    let recoilYaw = 0;
    let recoilKickVisual = 0;
    let burstCount = 0;
    let currentSpread = 0;
    let gyroTiltX = 0;
    let gyroTiltY = 0;
    let deviceGyroActive = false;
    let deviceLastBeta = null;
    let deviceLastGamma = null;

    // Input flags
    const keys = {};
    let mouseDown = false;
    let fireCooldown = 0;
    let ammo = 40;
    let reloading = false;
    let reloadTimer = 0;
    let viewSwayTime = 0;
    let muzzleFlashTimer = 0;
    let hitMarkerTimer = 0;
    let hitMarkerType = 'body';
    let screenShake = 0;
    let killFeedBanner = null;
    let lastMuzzleScreen = null;

    // World entities
    let props = [];
    let targets = [];
    let particles = [];
    let tracers = [];
    let shells = [];
    let floatTexts = [];
    let targetIdSeq = 1;
    let spawnCooldown = 0;
    let currentSubMode = 'jiggle';
    let roundNumber = 1;

    // Loop flags
    let isPlaying = false;
    let isPaused = false;
    let isLobbyPreview = true;
    let previewAngle = 0;
    let lastFrameTime = performance.now();
    let rafId = null;

    let stats = createEmptyRoundStats();

    function createEmptyRoundStats() {
      return {
        round: roundNumber,
        mode: currentSubMode,
        weaponId: settings.weaponId,
        scopeId: settings.scopeId,
        shotsFired: 0,
        headshots: 0,
        bodyshots: 0,
        misses: 0,
        carArmorHits: 0,
        kills: 0,
        damage: 0,
        score: 0,
        streak: 0,
        bestStreak: 0,
        reactionTimes: [],
        trackFramesOn: 0,
        trackFramesTotal: 0,
        heatmap: []
      };
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width || window.innerWidth));
      height = Math.max(200, Math.round(rect.height || window.innerHeight));
      const maxDpr = settings.graphics === 'low' ? 1.0 : (settings.graphics === 'high' ? 2.0 : 1.5);
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ------------------------------------------------------------------
    // Map Props (Pure BGMI Maps)
    // ------------------------------------------------------------------
    function buildMapProps() {
      props = [];
      const map = D.getMap(settings.mapId);
      [20, 35, 50, 75, 100].forEach((dist) => {
        props.push({ type: 'marker', x: -16, y: 0, z: dist, label: dist + 'm' });
        props.push({ type: 'marker', x: 16, y: 0, z: dist, label: dist + 'm' });
      });

      if (map.propType === 'erangel') {
        for (let i = -3; i <= 3; i++) {
          if (Math.abs(i) > 1) props.push({ type: 'sandbag', x: i * 6.5, y: 0, z: 16, w: 3.2, h: 1.05 });
        }
        [
          [-26, 28], [-34, 48], [-22, 68], [28, 30], [36, 54], [24, 72],
          [-40, 88], [42, 86], [-18, 96], [20, 98]
        ].forEach(([x, z], idx) => props.push({ type: 'pine', x, y: 0, z, h: 6.5 + (idx % 3) * 1.4 }));
        props.push({ type: 'watchtower', x: 26, y: 0, z: 58, h: 10.5 });
        props.push({ type: 'crate', x: -13, y: 0, z: 26, w: 2.2, h: 1.6 });
        props.push({ type: 'crate', x: 14, y: 0, z: 40, w: 2.4, h: 1.8 });
      } else if (map.propType === 'miramar') {
        [
          [-24, 24], [-31, 46], [25, 29], [33, 52], [-27, 72], [29, 76], [38, 92], [-38, 86]
        ].forEach(([x, z], idx) => props.push({ type: 'cactus', x, y: 0, z, h: 2.8 + (idx % 3) * 0.7 }));
        props.push({ type: 'wall', x: -19, y: 0, z: 36, w: 5.2, h: 2.4 });
        props.push({ type: 'wall', x: 19, y: 0, z: 56, w: 5.6, h: 2.6 });
        props.push({ type: 'rock', x: -28, y: 0, z: 62, w: 4.5, h: 2.8 });
        props.push({ type: 'rock', x: 28, y: 0, z: 40, w: 4.0, h: 2.2 });
        props.push({ type: 'sign', x: -15, y: 0, z: 24, label: 'HWY 7' });
        props.push({ type: 'sign', x: 16, y: 0, z: 64, label: 'PECADO' });
      } else if (map.propType === 'livik') {
        [
          [-22, 22], [-30, 44], [24, 25], [30, 46], [-20, 66], [22, 68],
          [-34, 80], [34, 84], [-14, 92], [15, 92]
        ].forEach(([x, z], idx) => props.push({ type: 'pine', x, y: 0, z, h: 5.8 + (idx % 3) * 1.5, snow: true }));
        props.push({ type: 'cabin', x: -26, y: 0, z: 54, w: 7, h: 4.2 });
        props.push({ type: 'rock', x: 16, y: 0, z: 30, w: 3.1, h: 1.7 });
        props.push({ type: 'crate', x: -12, y: 0, z: 18, w: 1.9, h: 1.4 });
      } else if (map.propType === 'sanhok') {
        // Bootcamp tropical compound: concrete walls, palm trees, lobster-building silhouette
        [
          [-23, 24], [-30, 44], [23, 26], [31, 48], [-25, 68], [26, 70],
          [-38, 86], [38, 84]
        ].forEach(([x, z], idx) => props.push({ type: 'palm', x, y: 0, z, h: 7.0 + (idx % 3) * 1.4 }));
        props.push({ type: 'bootcamp_wall', x: -18, y: 0, z: 34, w: 6.5, h: 3.2 });
        props.push({ type: 'bootcamp_wall', x: 18, y: 0, z: 52, w: 6.5, h: 3.2 });
        props.push({ type: 'crate', x: -12, y: 0, z: 22, w: 2.2, h: 1.6 });
        props.push({ type: 'crate', x: 13, y: 0, z: 28, w: 2.0, h: 1.5 });
        props.push({ type: 'bootcamp_wall', x: 0, y: 0, z: 96, w: 46, h: 6.4 });
      }
    }

    // ------------------------------------------------------------------
    // Target & Vehicle Spawning
    // ------------------------------------------------------------------
    function resolveSubMode(modeId, rNum) {
      if (modeId === 'mixed') {
        if (rNum === 1) return 'jiggle';
        if (rNum === 2) return 'car';
        return 'flick';
      }
      return modeId;
    }

    function spawnHumanoid(opts) {
      const t = {
        id: targetIdSeq++,
        kind: 'human',
        x: opts.x,
        y: opts.y || 0,
        z: opts.z,
        vx: opts.vx || 0,
        hp: opts.hp || 100,
        maxHp: opts.hp || 100,
        crouch: 0,
        crouchTarget: 0,
        dirTimer: 0.4 + Math.random() * 0.7,
        baseSpeed: opts.speed || 5.2,
        minX: opts.minX !== undefined ? opts.minX : -12,
        maxX: opts.maxX !== undefined ? opts.maxX : 12,
        strafeStyle: opts.strafeStyle || 'jiggle',
        spawnTime: performance.now(),
        lifetime: opts.lifetime || null,
        hitFlash: 0,
        lean: 0,
        vestColor: opts.vestColor || '#263238',
        helmetColor: opts.helmetColor || '#455a64',
        skinTone: '#d9b18c',
        accent: opts.accent || '#f5a623',
        hitboxes: null
      };
      targets.push(t);
      return t;
    }

    function spawnVehicle() {
      const types = [
        { model: 'dacia', color: '#d4a34a', w: 4.5, h: 1.55, speedMin: 16, speedMax: 24, hp: 120 },
        { model: 'uaz', color: '#4d6044', w: 4.7, h: 2.05, speedMin: 13, speedMax: 20, hp: 150 },
        { model: 'buggy', color: '#c45b2c', w: 3.8, h: 1.48, speedMin: 20, speedMax: 29, hp: 100 }
      ];
      const spec = types[Math.floor(Math.random() * types.length)];
      const dir = Math.random() < 0.5 ? 1 : -1;
      const laneZ = [26, 38, 52][Math.floor(Math.random() * 3)];
      const startX = dir > 0 ? -36 - laneZ * 0.35 : 36 + laneZ * 0.35;
      const speed = spec.speedMin + Math.random() * (spec.speedMax - spec.speedMin);
      targets.push({
        id: targetIdSeq++,
        kind: 'car',
        model: spec.model,
        color: spec.color,
        x: startX,
        y: 0,
        z: laneZ,
        vx: dir * speed,
        dir,
        w: spec.w,
        h: spec.h,
        hp: spec.hp,
        maxHp: spec.hp,
        driverAlive: true,
        wheelAngle: 0,
        hitFlash: 0,
        dustTimer: 0,
        spawnTime: performance.now(),
        hitboxes: null
      });
    }

    function ensureTargets() {
      if (currentSubMode === 'jiggle') {
        const alive = targets.filter((t) => t.kind === 'human');
        if (alive.length < 2) {
          const zChoices = alive.length === 0 ? [18, 28] : [alive[0].z < 22 ? 28 : 17];
          zChoices.forEach((z) => {
            const x = (Math.random() - 0.5) * 14;
            spawnHumanoid({
              x, z, hp: 110, speed: 5.5 + Math.random() * 2.4,
              minX: Math.max(-13, x - 6), maxX: Math.min(13, x + 6),
              strafeStyle: 'jiggle', vx: Math.random() < 0.5 ? 5.8 : -5.8
            });
          });
        }
      } else if (currentSubMode === 'car') {
        const cars = targets.filter((t) => t.kind === 'car');
        if (cars.length < 2 && spawnCooldown <= 0) {
          spawnVehicle();
          spawnCooldown = cars.length === 0 ? 0.3 : 1.5;
        }
      } else if (currentSubMode === 'flick') {
        const alive = targets.filter((t) => t.kind === 'human');
        while (alive.length < 3) {
          const z = 18 + Math.random() * 26;
          const x = (Math.random() - 0.5) * (z * 0.78);
          const elevated = Math.random() < 0.25 ? 1.4 : 0;
          alive.push(spawnHumanoid({
            x, y: elevated, z, hp: 100, speed: 0,
            strafeStyle: 'static', lifetime: 2.8 + Math.random() * 1.4, accent: '#22d3ee'
          }));
        }
      } else if (currentSubMode === 'spray') {
        const alive = targets.filter((t) => t.kind === 'human');
        if (alive.length === 0) {
          const baseZ = 24 + Math.random() * 18;
          const baseX = (Math.random() - 0.5) * 10;
          const gap = 3.2 + Math.random() * 1.8;
          for (let i = -1; i <= 1; i++) {
            spawnHumanoid({
              x: baseX + i * gap, z: baseZ + (i === 0 ? -1.5 : 1.2), hp: 120, speed: 1.5,
              minX: baseX + i * gap - 1.5, maxX: baseX + i * gap + 1.5,
              strafeStyle: 'slow', vx: i % 2 === 0 ? 1.2 : -1.2, accent: '#fb923c'
            });
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // World Projection Helper
    // ------------------------------------------------------------------
    function getFovX() {
      const baseFov = (74 * Math.PI) / 180;
      const scope = D.getScope(settings.scopeId);
      const scale = 1 - (1 - scope.fovScale) * adsLerp;
      return baseFov * scale;
    }

    function project(wx, wy, wz) {
      const effYaw = camYaw + recoilYaw + (isLobbyPreview ? Math.sin(previewAngle) * 0.14 : 0);
      const effPitch = camPitch + recoilPitch + (isLobbyPreview ? 0.01 : 0);
      const dx = wx - playerX;
      const dy = wy - eyeHeight;
      const dz = wz;

      const cosY = Math.cos(-effYaw), sinY = Math.sin(-effYaw);
      const rx = dx * cosY - dz * sinY;
      const rz1 = dx * sinY + dz * cosY;

      const cosP = Math.cos(effPitch), sinP = Math.sin(effPitch);
      const ry = dy * cosP - rz1 * sinP;
      const rz = dy * sinP + rz1 * cosP;

      if (rz <= 0.4) return null;
      const focal = (width * 0.5) / Math.tan(getFovX() * 0.5);
      return {
        x: width * 0.5 + (rx / rz) * focal,
        y: height * 0.5 - (ry / rz) * focal,
        z: rz,
        focal,
        scale: focal / rz
      };
    }

    // ------------------------------------------------------------------
    // Shooting, Recoil & Exact Hitbox Check
    // ------------------------------------------------------------------
    function fireWeapon() {
      if (reloading) return;
      const weapon = D.getWeapon(settings.weaponId);
      if (ammo <= 0) {
        A.playEmptyClick();
        startReload();
        return;
      }

      ammo--;
      stats.shotsFired++;
      fireCooldown = 60 / weapon.fireRate;
      muzzleFlashTimer = 0.055;
      recoilKickVisual = Math.min(1.0, recoilKickVisual + 0.48);
      burstCount++;
      screenShake = Math.min(6, screenShake + weapon.recoilV * 1.35);

      A.playShot(weapon.soundType);

      // Eject brass shell from weapon right ejection port
      const portX = lastMuzzleScreen ? lastMuzzleScreen.portX : width * 0.72;
      const portY = lastMuzzleScreen ? lastMuzzleScreen.portY : height * 0.70;
      shells.push({
        x: portX, y: portY,
        vx: 160 + Math.random() * 140,
        vy: -220 - Math.random() * 110,
        rot: Math.random() * Math.PI,
        vrot: 10 + Math.random() * 12,
        life: 0.62
      });

      const scope = D.getScope(settings.scopeId);
      const crouchMult = crouched ? 0.66 : 1.0;
      const moveMult = Math.abs(playerVx) > 0.5 ? 1.32 : 1.0;
      const baseSpread = adsLerp > 0.5
        ? weapon.adsSpread * scope.spreadFactor * crouchMult
        : weapon.hipSpread * crouchMult * moveMult;
      const totalSpread = baseSpread + currentSpread;
      const spreadScale = adsLerp > 0.5 ? width * 0.18 : width * 0.36;
      const shotX = width * 0.5 + (Math.random() - 0.5) * 2 * totalSpread * spreadScale;
      const shotY = height * 0.5 + (Math.random() - 0.5) * 2 * totalSpread * spreadScale;

      if (settings.showTracer) {
        const tx = (adsLerp > 0.55 || !lastMuzzleScreen) ? width * 0.5 : lastMuzzleScreen.x;
        const ty = (adsLerp > 0.55 || !lastMuzzleScreen) ? height * 0.5 + 18 : lastMuzzleScreen.y;
        tracers.push({
          x1: tx, y1: ty, x2: shotX, y2: shotY,
          color: weapon.bulletColor, life: 0.085, maxLife: 0.085
        });
      }

      const sorted = targets.slice().sort((a, b) => a.z - b.z);
      let hitResult = null;
      for (const t of sorted) {
        if (!t.hitboxes) continue;
        const hb = t.hitboxes;
        if (t.kind === 'human') {
          if (Math.hypot(shotX - hb.headX, shotY - hb.headY) <= hb.headR * 1.18) {
            hitResult = { target: t, zone: 'head', dmg: weapon.damageHead, sx: shotX, sy: shotY };
            break;
          }
          if (shotX >= hb.bodyL && shotX <= hb.bodyR && shotY >= hb.bodyT && shotY <= hb.bodyB) {
            hitResult = { target: t, zone: 'body', dmg: weapon.damageBody, sx: shotX, sy: shotY };
            break;
          }
          if (shotX >= hb.legL && shotX <= hb.legR && shotY >= hb.legT && shotY <= hb.legB) {
            hitResult = { target: t, zone: 'body', dmg: Math.round(weapon.damageBody * 0.78), sx: shotX, sy: shotY };
            break;
          }
        } else if (t.kind === 'car' && t.driverAlive) {
          if (Math.hypot(shotX - hb.driverHeadX, shotY - hb.driverHeadY) <= hb.driverHeadR * 1.35) {
            hitResult = { target: t, zone: 'head', dmg: weapon.damageHead, sx: shotX, sy: shotY };
            break;
          }
          if (shotX >= hb.driverL && shotX <= hb.driverR && shotY >= hb.driverT && shotY <= hb.driverB) {
            hitResult = { target: t, zone: 'body', dmg: weapon.damageBody, sx: shotX, sy: shotY };
            break;
          }
          if (shotX >= hb.bodyL && shotX <= hb.bodyR && shotY >= hb.bodyT && shotY <= hb.bodyB) {
            hitResult = { target: t, zone: 'armor', dmg: Math.round(weapon.damageBody * 0.45), sx: shotX, sy: shotY };
            break;
          }
        }
      }

      if (hitResult) {
        applyHit(hitResult);
      } else {
        stats.misses++;
        stats.streak = 0;
        const hx = Math.max(-1, Math.min(1, (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5)));
        const hy = Math.max(-1, Math.min(1, (Math.random() - 0.5) * 1.8));
        stats.heatmap.push({ x: hx, y: hy, type: 'miss' });
        spawnSpark(shotX, shotY, '#d6d3d1', 4);
      }

      const gyroStab = settings.gyroMode === 'full' ? 0.78 : (settings.gyroMode === 'ads' && adsLerp > 0.5 ? 0.80 : 1.0);
      const scopeRecoil = adsLerp > 0.5 ? scope.recoilFactor : 1.0;
      const vKick = (weapon.recoilV * Math.PI / 180) * (1.0 + Math.min(0.4, burstCount * 0.03)) * scopeRecoil * crouchMult * gyroStab;
      const hKick = ((Math.random() - 0.5) * 2 * weapon.recoilH * Math.PI / 180) * (burstCount > 3 ? 1.25 : 0.7) * scopeRecoil * crouchMult * gyroStab;
      recoilPitch += vKick;
      recoilYaw += hKick;
      currentSpread = Math.min(0.012, currentSpread + (weapon.auto ? 0.0010 : 0.0030));

      if (ammo === 0) startReload();
      if (callbacks && callbacks.onHudUpdate) callbacks.onHudUpdate(getHudSnapshot());
    }

    function applyHit(res) {
      const t = res.target;
      t.hp -= res.dmg;
      t.hitFlash = 0.14;
      stats.damage += res.dmg;

      if (res.zone === 'head') {
        stats.headshots++;
        stats.score += 150;
        stats.streak++;
        hitMarkerType = 'head';
        hitMarkerTimer = 0.22;
        A.playHitHead();
        spawnSpark(res.sx, res.sy, '#fbbf24', 12);
        floatTexts.push({ x: res.sx, y: res.sy - 18, text: 'HEADSHOT ' + res.dmg, color: '#fbbf24', life: 0.65, maxLife: 0.65, big: true });
        stats.heatmap.push({ x: (Math.random() - 0.5) * 0.22, y: -0.68 + (Math.random() - 0.5) * 0.16, type: 'head' });
      } else if (res.zone === 'body') {
        stats.bodyshots++;
        stats.score += 65;
        stats.streak++;
        hitMarkerType = 'body';
        hitMarkerTimer = 0.16;
        A.playHitBody();
        spawnSpark(res.sx, res.sy, '#22d3ee', 7);
        floatTexts.push({ x: res.sx, y: res.sy - 14, text: '' + res.dmg, color: '#f8fafc', life: 0.48, maxLife: 0.48, big: false });
        stats.heatmap.push({ x: (Math.random() - 0.5) * 0.44, y: -0.05 + (Math.random() - 0.5) * 0.55, type: 'body' });
      } else {
        stats.bodyshots++;
        stats.carArmorHits++;
        stats.score += 30;
        hitMarkerType = 'armor';
        hitMarkerTimer = 0.12;
        A.playHitArmor();
        spawnSpark(res.sx, res.sy, '#ff9f43', 6);
        floatTexts.push({ x: res.sx, y: res.sy - 10, text: 'CAR +' + res.dmg, color: '#fdba74', life: 0.4, maxLife: 0.4, big: false });
      }

      if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;

      if (t.hp <= 0) {
        stats.kills++;
        stats.score += res.zone === 'head' ? 220 : 120;
        const rTime = Math.round(performance.now() - t.spawnTime);
        if (rTime > 120 && rTime < 8000) stats.reactionTimes.push(rTime);
        hitMarkerType = 'kill';
        hitMarkerTimer = 0.28;
        A.playKill();
        spawnSpark(res.sx, res.sy, '#ff4655', 18);
        killFeedBanner = {
          text: t.kind === 'car'
            ? (res.zone === 'head' ? 'DRIVER HEADSHOT! +370' : 'VEHICLE KNOCK! +185')
            : (res.zone === 'head' ? 'HEADSHOT ELIMINATION' : 'TARGET ELIMINATED'),
          color: res.zone === 'head' ? '#fbbf24' : '#22d3ee',
          timer: 1.05
        };
        if (t.kind === 'car') {
          t.driverAlive = false;
          t.hp = 0;
          t.vx *= 0.45;
          spawnSpark(res.sx, res.sy, '#f97316', 24);
        } else {
          targets = targets.filter((x) => x.id !== t.id);
        }
      }
    }

    function spawnSpark(x, y, color, count) {
      const n = settings.graphics === 'low' ? Math.max(2, Math.round(count * 0.4)) : (settings.graphics === 'medium' ? Math.round(count * 0.75) : count);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 230;
        particles.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40,
          r: 1.8 + Math.random() * 2.5, color, life: 0.22 + Math.random() * 0.24, maxLife: 0.46
        });
      }
    }

    function startReload() {
      const weapon = D.getWeapon(settings.weaponId);
      if (reloading || ammo >= weapon.magSize) return;
      reloading = true;
      reloadTimer = weapon.reloadTime;
      A.playReload(false);
    }

    // ------------------------------------------------------------------
    // Mouse, Touch Swipe & Real Device Gyroscope
    // ------------------------------------------------------------------
    function applyLookDelta(dx, dy) {
      if (!isPlaying || isPaused) return;
      const scope = D.getScope(settings.scopeId);
      const baseSens = 0.00215;
      const adsScale = adsLerp > 0.5 ? scope.sensFactor * settings.adsSens : settings.adsSens;
      const sens = baseSens * adsScale;

      if (settings.gyroMode === 'full' || (settings.gyroMode === 'ads' && adsLerp > 0.5)) {
        const gyroBoost = 0.72 + (settings.gyroSens / 400) * 0.56;
        targetYaw += dx * sens * gyroBoost;
        targetPitch -= dy * sens * gyroBoost;
        if (dy > 0 && recoilPitch > 0.002) {
          recoilPitch = Math.max(0, recoilPitch - dy * sens * gyroBoost * 0.9);
        }
        gyroTiltX = Math.max(-1, Math.min(1, gyroTiltX + dx * 0.018));
        gyroTiltY = Math.max(-1, Math.min(1, gyroTiltY + dy * 0.018));
      } else {
        camYaw += dx * sens;
        camPitch -= dy * sens;
        targetYaw = camYaw;
        targetPitch = camPitch;
        if (dy > 0 && recoilPitch > 0.002) {
          recoilPitch = Math.max(0, recoilPitch - dy * sens * 0.85);
        }
      }

      const maxYaw = 0.84;
      const maxPitch = 0.52;
      targetYaw = Math.max(-maxYaw, Math.min(maxYaw, targetYaw));
      targetPitch = Math.max(-maxPitch * 0.75, Math.min(maxPitch, targetPitch));
      camYaw = Math.max(-maxYaw, Math.min(maxYaw, camYaw));
      camPitch = Math.max(-maxPitch * 0.75, Math.min(maxPitch, camPitch));
    }

    function handleDeviceOrientation(e) {
      if (!isPlaying || isPaused) return;
      if (settings.gyroMode === 'off') return;
      if (settings.gyroMode === 'ads' && adsLerp < 0.45) {
        deviceLastBeta = e.beta;
        deviceLastGamma = e.gamma;
        return;
      }
      if (e.beta === null || e.gamma === null) return;
      deviceGyroActive = true;

      // Landscape-aware tilt delta: detect screen orientation angle
      const ori = (window.screen && window.screen.orientation && window.screen.orientation.angle) || window.orientation || 0;
      if (deviceLastBeta !== null && deviceLastGamma !== null) {
        let dYaw = 0, dPitch = 0;
        const dB = e.beta - deviceLastBeta;
        const dG = e.gamma - deviceLastGamma;
        // Clamp spikes across wrap-around (-180 / +180)
        if (Math.abs(dB) < 40 && Math.abs(dG) < 40) {
          if (ori === 90) {
            dYaw = -dB;
            dPitch = dG;
          } else if (ori === -90 || ori === 270) {
            dYaw = dB;
            dPitch = -dG;
          } else {
            dYaw = -dG;
            dPitch = -dB;
          }
          if (settings.reverseGyro) {
            dYaw = -dYaw;
            dPitch = -dPitch;
          }
          const scope = D.getScope(settings.scopeId);
          const gScale = (settings.gyroSens / 200) * 0.017 * (adsLerp > 0.5 ? scope.sensFactor : 1.0);
          targetYaw = Math.max(-0.84, Math.min(0.84, targetYaw + dYaw * gScale));
          targetPitch = Math.max(-0.38, Math.min(0.52, targetPitch + dPitch * gScale));
          gyroTiltX = Math.max(-1, Math.min(1, gyroTiltX + dYaw * 0.14));
          gyroTiltY = Math.max(-1, Math.min(1, gyroTiltY - dPitch * 0.14));
        }
      }
      deviceLastBeta = e.beta;
      deviceLastGamma = e.gamma;
    }

    async function requestDeviceGyroPermission() {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          const res = await DeviceOrientationEvent.requestPermission();
          return res === 'granted';
        }
        return true;
      } catch (e) {
        return false;
      }
    }

    function recenterGyro() {
      camYaw = 0; camPitch = 0; targetYaw = 0; targetPitch = 0;
      gyroTiltX = 0; gyroTiltY = 0;
      deviceLastBeta = null; deviceLastGamma = null;
    }

    // ------------------------------------------------------------------
    // Update Loop
    // ------------------------------------------------------------------
    function update(dt) {
      previewAngle += dt * 0.25;
      if (!isPlaying || isPaused) return;

      const weapon = D.getWeapon(settings.weaponId);

      if (settings.gyroMode === 'full' || (settings.gyroMode === 'ads' && adsLerp > 0.5)) {
        const lerpRate = 1 - Math.exp(-32 * dt);
        camYaw += (targetYaw - camYaw) * lerpRate;
        camPitch += (targetPitch - camPitch) * lerpRate;
        gyroTiltX *= Math.exp(-6.5 * dt);
        gyroTiltY *= Math.exp(-6.5 * dt);
      } else {
        gyroTiltX *= Math.exp(-9 * dt);
        gyroTiltY *= Math.exp(-9 * dt);
      }

      // Keyboard A/D OR Mobile Joystick strafe
      const kbDir = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      const moveDir = Math.abs(touchMoveX) > 0.05 ? touchMoveX : kbDir;
      const speed = crouched ? 3.2 : 5.6;
      playerVx += (moveDir * speed - playerVx) * Math.min(1, dt * 14);
      playerX = Math.max(-7.5, Math.min(7.5, playerX + playerVx * dt));

      const targetEye = crouched ? 1.12 : 1.62;
      eyeHeight += (targetEye - eyeHeight) * Math.min(1, dt * 14);

      const targetAds = adsActive && settings.scopeId !== 'hip' ? 1 : 0;
      adsLerp += (targetAds - adsLerp) * Math.min(1, dt * 16);

      if (!mouseDown || fireCooldown < 0.01) {
        const rec = weapon.recoilRecovery * dt;
        recoilPitch *= Math.max(0, 1 - rec);
        recoilYaw *= Math.max(0, 1 - rec);
        currentSpread *= Math.max(0, 1 - dt * 10);
        if (!mouseDown) burstCount = 0;
      }
      recoilKickVisual = Math.max(0, recoilKickVisual - dt * 6.5);
      screenShake = Math.max(0, screenShake - dt * 28);
      viewSwayTime += dt * (Math.abs(playerVx) > 0.5 ? 7.8 : 1.8);

      if (reloading) {
        reloadTimer -= dt;
        if (reloadTimer <= 0) {
          reloading = false;
          ammo = weapon.magSize;
          A.playReload(true);
        }
      }

      fireCooldown = Math.max(0, fireCooldown - dt);
      if (mouseDown && !reloading && fireCooldown <= 0) {
        fireWeapon();
        if (!weapon.auto) mouseDown = false;
      }

      muzzleFlashTimer = Math.max(0, muzzleFlashTimer - dt);
      hitMarkerTimer = Math.max(0, hitMarkerTimer - dt);
      if (killFeedBanner) {
        killFeedBanner.timer -= dt;
        if (killFeedBanner.timer <= 0) killFeedBanner = null;
      }

      spawnCooldown = Math.max(0, spawnCooldown - dt);
      const now = performance.now();
      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        t.hitFlash = Math.max(0, t.hitFlash - dt);
        if (t.kind === 'human') {
          if (t.strafeStyle === 'jiggle') {
            t.dirTimer -= dt;
            if (t.dirTimer <= 0) {
              const flip = Math.random() < 0.78 ? -1 : 1;
              const spd = t.baseSpeed * (0.78 + Math.random() * 0.45);
              t.vx = (t.vx >= 0 ? 1 : -1) * flip * spd;
              t.dirTimer = 0.24 + Math.random() * 0.42;
              t.crouchTarget = Math.random() < 0.28 ? 0.55 : 0;
            }
            t.x += t.vx * dt;
            if (t.x < t.minX) { t.x = t.minX; t.vx = Math.abs(t.vx); }
            if (t.x > t.maxX) { t.x = t.maxX; t.vx = -Math.abs(t.vx); }
            t.crouch += (t.crouchTarget - t.crouch) * Math.min(1, dt * 12);
            t.lean = (t.vx / 7) * 0.14;
          } else if (t.strafeStyle === 'slow') {
            t.x += t.vx * dt;
            if (t.x < t.minX || t.x > t.maxX) t.vx = -t.vx;
          } else if (t.strafeStyle === 'static' && t.lifetime) {
            if (now - t.spawnTime > t.lifetime * 1000) {
              targets.splice(i, 1);
              continue;
            }
          }
        } else if (t.kind === 'car') {
          t.x += t.vx * dt;
          t.wheelAngle += (t.vx / 0.42) * dt;
          t.dustTimer -= dt;
          if (settings.graphics !== 'low' && t.dustTimer <= 0 && Math.abs(t.vx) > 4) {
            t.dustTimer = 0.05;
            const p = project(t.x - t.dir * t.w * 0.48, 0.25, t.z);
            if (p) {
              particles.push({
                x: p.x, y: p.y, vx: -t.dir * (30 + Math.random() * 50),
                vy: -18 - Math.random() * 25, r: Math.max(3, p.scale * 0.22),
                color: settings.mapId === 'miramar' ? 'rgba(218,176,120,0.45)' : 'rgba(180,180,170,0.38)',
                life: 0.42, maxLife: 0.42
              });
            }
          }
          if (t.x < -58 || t.x > 58) {
            targets.splice(i, 1);
            continue;
          }
        }
      }

      ensureTargets();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) tracers.splice(i, 1);
      }
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; s.rot += s.vrot * dt; s.life -= dt;
        if (s.life <= 0) shells.splice(i, 1);
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const f = floatTexts[i];
        f.y -= 55 * dt; f.life -= dt;
        if (f.life <= 0) floatTexts.splice(i, 1);
      }

      let isOnTarget = false;
      const cx = width * 0.5, cy = height * 0.5;
      for (const t of targets) {
        if (!t.hitboxes) continue;
        const hb = t.hitboxes;
        if (t.kind === 'human') {
          if (Math.hypot(cx - hb.headX, cy - hb.headY) <= hb.headR * 1.4 ||
              (cx >= hb.bodyL && cx <= hb.bodyR && cy >= hb.bodyT && cy <= hb.bodyB)) {
            isOnTarget = true; break;
          }
        } else if (t.kind === 'car' && t.driverAlive) {
          if (cx >= hb.bodyL && cx <= hb.bodyR && cy >= hb.bodyT && cy <= hb.bodyB) {
            isOnTarget = true; break;
          }
        }
      }
      stats.trackFramesTotal++;
      if (isOnTarget) stats.trackFramesOn++;
    }

    // ------------------------------------------------------------------
    // Background, Props, Humanoids, Vehicles
    // ------------------------------------------------------------------
    function drawBackground(map) {
      const horizP = project(0, 0, 500);
      const horizonY = horizP ? horizP.y : height * 0.5;

      const skyG = ctx.createLinearGradient(0, 0, 0, Math.max(100, horizonY));
      skyG.addColorStop(0, map.skyTop);
      skyG.addColorStop(0.55, map.skyMid);
      skyG.addColorStop(1, map.skyHorizon);
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, width, Math.max(0, horizonY) + 4);

      const sunX = width * map.sunPos.x - (camYaw + recoilYaw) * width * 0.35;
      const sunY = Math.max(30, horizonY - height * 0.24);
      const sunG = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 92);
      sunG.addColorStop(0, map.sunColor);
      sunG.addColorStop(0.25, 'rgba(255,245,210,0.45)');
      sunG.addColorStop(1, 'rgba(255,245,210,0)');
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 92, 0, Math.PI * 2);
      ctx.fill();

      drawMountains(horizonY, map.mountainFar, 0.26, 75, 1.3, map.snowCap);
      drawMountains(horizonY, map.mountainNear, 0.44, 48, 2.2, null);

      const groundG = ctx.createLinearGradient(0, horizonY, 0, height);
      groundG.addColorStop(0, map.groundAlt);
      groundG.addColorStop(1, map.groundBase);
      ctx.fillStyle = groundG;
      ctx.fillRect(0, horizonY, width, height - horizonY + 10);

      ctx.save();
      for (let z = 12; z <= 110; z += 8) {
        const pL = project(-90, 0, z), pR = project(90, 0, z);
        if (!pL || !pR) continue;
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = z % 16 === 0 ? 1.5 : 1;
        ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.stroke();
      }
      [-14, -7, 0, 7, 14].forEach((lx) => {
        const p1 = project(lx, 0, 6), p2 = project(lx, 0, 110);
        if (!p1 || !p2) return;
        ctx.strokeStyle = lx === 0 ? 'rgba(245,166,35,0.18)' : 'rgba(255,255,255,0.05)';
        ctx.lineWidth = lx === 0 ? 1.6 : 1;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      });

      const roadLanes = currentSubMode === 'car' || settings.mapId === 'miramar' ? [26, 38, 52] : [38];
      roadLanes.forEach((rz) => {
        const w = 5.4;
        const p1 = project(-120, 0.01, rz - w * 0.5), p2 = project(120, 0.01, rz - w * 0.5);
        const p3 = project(120, 0.01, rz + w * 0.5), p4 = project(-120, 0.01, rz + w * 0.5);
        if (p1 && p2 && p3 && p4) {
          ctx.fillStyle = map.roadColor;
          ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = map.roadStripe;
          ctx.lineWidth = Math.max(1.2, 2.4 * (38 / rz));
          ctx.setLineDash([14, 14]);
          const m1 = project(-120, 0.02, rz), m2 = project(120, 0.02, rz);
          if (m1 && m2) { ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke(); }
          ctx.setLineDash([]);
        }
      });
      ctx.restore();

      ctx.fillStyle = map.fogColor;
      ctx.fillRect(0, horizonY - 26, width, 54);
    }

    function drawMountains(horizonY, color, parallax, amp, seed, snowCap) {
      const offset = (camYaw + recoilYaw) * width * parallax;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 2);
      const step = 48;
      for (let x = -step; x <= width + step; x += step) {
        const ang = (x + offset) * 0.0055 * seed;
        const h = Math.abs(Math.sin(ang) * amp + Math.cos(ang * 2.1 + seed) * (amp * 0.42)) + 14;
        ctx.lineTo(x, horizonY - h);
      }
      ctx.lineTo(width, horizonY + 2);
      ctx.closePath();
      ctx.fill();
      if (snowCap) {
        ctx.fillStyle = snowCap;
        for (let x = -step; x <= width + step; x += step * 2) {
          const ang = (x + offset) * 0.0055 * seed;
          const h = Math.abs(Math.sin(ang) * amp + Math.cos(ang * 2.1 + seed) * (amp * 0.42)) + 14;
          if (h > amp * 0.72) {
            ctx.beginPath();
            ctx.moveTo(x - 16, horizonY - h + 18);
            ctx.lineTo(x, horizonY - h);
            ctx.lineTo(x + 18, horizonY - h + 18);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }

    function drawProp(pr) {
      const p = project(pr.x, pr.y, pr.z);
      if (!p || p.x < -220 || p.x > width + 220) return;
      const s = p.scale;
      ctx.save();
      if (pr.type === 'pine') {
        const h = pr.h * s;
        ctx.fillStyle = '#4e3b2a';
        ctx.fillRect(p.x - h * 0.05, p.y - h * 0.3, h * 0.1, h * 0.3);
        ctx.fillStyle = pr.snow ? '#265341' : '#2d5731';
        for (let tier = 0; tier < 3; tier++) {
          const tw = h * (0.38 - tier * 0.08);
          const ty = p.y - h * (0.26 + tier * 0.22);
          ctx.beginPath(); ctx.moveTo(p.x - tw, ty); ctx.lineTo(p.x, ty - h * 0.32); ctx.lineTo(p.x + tw, ty); ctx.closePath(); ctx.fill();
          if (pr.snow) {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.moveTo(p.x - tw * 0.45, ty - h * 0.16); ctx.lineTo(p.x, ty - h * 0.32); ctx.lineTo(p.x + tw * 0.45, ty - h * 0.16); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#265341';
          }
        }
      } else if (pr.type === 'palm') {
        const h = pr.h * s;
        ctx.strokeStyle = '#6b4c32';
        ctx.lineWidth = Math.max(2, h * 0.06);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + h * 0.08, p.y - h * 0.5, p.x, p.y - h); ctx.stroke();
        ctx.fillStyle = '#2d6a3e';
        for (let a = -2; a <= 2; a++) {
          ctx.beginPath();
          ctx.ellipse(p.x + a * h * 0.15, p.y - h + Math.abs(a) * h * 0.05, h * 0.22, h * 0.055, a * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pr.type === 'bootcamp_wall') {
        const w = pr.w * s, h = pr.h * s;
        ctx.fillStyle = '#6e6a60';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.fillStyle = '#524f47';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h * 0.12);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(p.x - w / 2, p.y - h * 0.25, w, h * 0.06);
      } else if (pr.type === 'sandbag') {
        const w = pr.w * s, h = pr.h * s;
        ctx.fillStyle = '#b49b72';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.strokeStyle = '#7d6847';
        ctx.lineWidth = Math.max(1, s * 0.05);
        ctx.strokeRect(p.x - w / 2, p.y - h, w, h);
      } else if (pr.type === 'crate') {
        const w = pr.w * s, h = pr.h * s;
        ctx.fillStyle = '#8b6a43';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.strokeStyle = '#5c4327';
        ctx.lineWidth = Math.max(1, s * 0.07);
        ctx.strokeRect(p.x - w / 2, p.y - h, w, h);
        ctx.beginPath(); ctx.moveTo(p.x - w / 2, p.y - h); ctx.lineTo(p.x + w / 2, p.y); ctx.stroke();
      } else if (pr.type === 'watchtower') {
        const h = pr.h * s, w = 3.2 * s;
        ctx.fillStyle = '#5b4b3b';
        ctx.fillRect(p.x - w * 0.4, p.y - h * 0.72, w * 0.12, h * 0.72);
        ctx.fillRect(p.x + w * 0.28, p.y - h * 0.72, w * 0.12, h * 0.72);
        ctx.fillStyle = '#6f5c48';
        ctx.fillRect(p.x - w * 0.55, p.y - h * 0.85, w * 1.1, h * 0.18);
        ctx.fillStyle = '#3f352c';
        ctx.fillRect(p.x - w * 0.65, p.y - h, w * 1.3, h * 0.08);
      } else if (pr.type === 'cactus') {
        const h = pr.h * s;
        ctx.fillStyle = '#4c7542';
        ctx.fillRect(p.x - h * 0.08, p.y - h, h * 0.16, h);
        ctx.fillRect(p.x - h * 0.28, p.y - h * 0.62, h * 0.2, h * 0.1);
        ctx.fillRect(p.x - h * 0.28, p.y - h * 0.8, h * 0.1, h * 0.22);
        ctx.fillRect(p.x + h * 0.08, p.y - h * 0.5, h * 0.2, h * 0.1);
        ctx.fillRect(p.x + h * 0.18, p.y - h * 0.72, h * 0.1, h * 0.24);
      } else if (pr.type === 'wall') {
        const w = pr.w * s, h = pr.h * s;
        ctx.fillStyle = '#a88a6a';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.fillStyle = '#80654a';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h * 0.08);
      } else if (pr.type === 'rock') {
        const w = pr.w * s, h = pr.h * s;
        ctx.fillStyle = settings.mapId === 'miramar' ? '#8c694b' : '#64748b';
        ctx.beginPath(); ctx.moveTo(p.x - w * 0.5, p.y); ctx.lineTo(p.x - w * 0.3, p.y - h * 0.9); ctx.lineTo(p.x + w * 0.22, p.y - h); ctx.lineTo(p.x + w * 0.5, p.y); ctx.closePath(); ctx.fill();
      } else if (pr.type === 'cabin') {
        const w = pr.w * s, h = pr.h * s;
        ctx.fillStyle = '#7c4d35';
        ctx.fillRect(p.x - w / 2, p.y - h * 0.65, w, h * 0.65);
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.moveTo(p.x - w * 0.58, p.y - h * 0.65); ctx.lineTo(p.x, p.y - h); ctx.lineTo(p.x + w * 0.58, p.y - h * 0.65); ctx.closePath(); ctx.fill();
      } else if (pr.type === 'marker' || pr.type === 'sign') {
        const w = 1.6 * s, h = 0.8 * s;
        ctx.fillStyle = '#334155';
        ctx.fillRect(p.x - 0.08 * s, p.y - h * 1.4, 0.16 * s, h * 1.4);
        ctx.fillStyle = pr.type === 'sign' ? '#d97706' : '#0f172a';
        ctx.fillRect(p.x - w / 2, p.y - h * 1.85, w, h);
        if (w > 18) {
          ctx.fillStyle = '#f8fafc';
          ctx.font = `700 ${Math.max(8, Math.round(h * 0.52))}px system-ui,sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pr.label, p.x, p.y - h * 1.35);
        }
      }
      ctx.restore();
    }

    function drawHumanoid(t) {
      const crouchOffset = t.crouch * 0.42;
      const footP = project(t.x, t.y, t.z);
      const headP = project(t.x + t.lean * 0.5, t.y + 1.64 - crouchOffset, t.z);
      if (!footP || !headP) { t.hitboxes = null; return; }

      const totalH = Math.max(16, footP.y - headP.y);
      const s = footP.scale;
      const bodyW = Math.max(10, 0.54 * s);
      const headR = Math.max(5.5, 0.175 * s);
      const bodyTop = headP.y + headR * 1.05;
      const bodyBottom = bodyTop + totalH * 0.46;
      const legBottom = footP.y;

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(footP.x, footP.y + 2, bodyW * 0.8, Math.max(3, bodyW * 0.2), 0, 0, Math.PI * 2); ctx.fill();

      const flash = t.hitFlash > 0;
      const swing = Math.sin(performance.now() * 0.014 * (Math.abs(t.vx) > 0.5 ? 1 : 0)) * (bodyW * 0.22);

      // Legs
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.fillRect(footP.x - bodyW * 0.42 + swing * 0.5, bodyBottom - 2, bodyW * 0.34, legBottom - bodyBottom + 2);
      ctx.fillRect(footP.x + bodyW * 0.08 - swing * 0.5, bodyBottom - 2, bodyW * 0.34, legBottom - bodyBottom + 2);

      // Torso / Level 3 Vest
      ctx.fillStyle = flash ? '#ffffff' : t.vestColor;
      const torsoL = footP.x - bodyW * 0.52;
      ctx.fillRect(torsoL, bodyTop, bodyW * 1.04, bodyBottom - bodyTop);
      ctx.fillStyle = flash ? '#fef08a' : t.accent;
      ctx.fillRect(torsoL + bodyW * 0.15, bodyTop + (bodyBottom - bodyTop) * 0.2, bodyW * 0.74, Math.max(3, (bodyBottom - bodyTop) * 0.18));

      // Arms
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.fillRect(torsoL - bodyW * 0.24, bodyTop + 2, bodyW * 0.24, (bodyBottom - bodyTop) * 0.62);
      ctx.fillRect(torsoL + bodyW * 1.04, bodyTop + 2, bodyW * 0.24, (bodyBottom - bodyTop) * 0.62);

      // Head + Level 3 Helmet
      ctx.fillStyle = flash ? '#fde047' : t.skinTone;
      ctx.beginPath(); ctx.arc(headP.x, headP.y, headR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : t.helmetColor;
      ctx.beginPath(); ctx.arc(headP.x, headP.y - headR * 0.12, headR * 1.06, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = flash ? '#fde047' : t.accent;
      ctx.lineWidth = Math.max(1.2, headR * 0.12);
      ctx.beginPath(); ctx.arc(headP.x, headP.y, headR * 1.02, 0, Math.PI * 2); ctx.stroke();

      if (t.hp < t.maxHp) {
        const bw = bodyW * 1.1;
        const pct = Math.max(0, t.hp / t.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(headP.x - bw / 2, headP.y - headR - 11, bw, 4);
        ctx.fillStyle = pct > 0.5 ? '#4ade80' : '#f97316';
        ctx.fillRect(headP.x - bw / 2, headP.y - headR - 11, bw * pct, 4);
      }

      t.hitboxes = {
        headX: headP.x, headY: headP.y, headR,
        bodyL: torsoL - bodyW * 0.15, bodyR: torsoL + bodyW * 1.19, bodyT: bodyTop, bodyB: bodyBottom,
        legL: footP.x - bodyW * 0.45, legR: footP.x + bodyW * 0.45, legT: bodyBottom, legB: legBottom
      };
    }

    function drawVehicle(t) {
      const p = project(t.x, t.y, t.z);
      if (!p || p.x < -300 || p.x > width + 300) { t.hitboxes = null; return; }
      const s = p.scale, w = t.w * s, h = t.h * s, dir = t.dir;
      const xL = p.x - w * 0.5, yB = p.y;
      const flash = t.hitFlash > 0;

      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(p.x, yB + 3, w * 0.54, Math.max(4, h * 0.14), 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = flash ? '#fff7ed' : (t.driverAlive ? t.color : '#3f3f46');
      ctx.beginPath(); ctx.roundRect(xL, yB - h * 0.62, w, h * 0.48, Math.max(2, h * 0.08)); ctx.fill();

      const cabW = t.model === 'uaz' ? w * 0.68 : (t.model === 'buggy' ? w * 0.46 : w * 0.52);
      const cabX = p.x - cabW * 0.5 - dir * w * 0.06;
      const cabY = yB - h * 1.02;
      const cabH = h * 0.44;
      ctx.fillStyle = flash ? '#ffffff' : (t.driverAlive ? t.color : '#27272a');
      ctx.beginPath(); ctx.roundRect(cabX, cabY, cabW, cabH + 3, Math.max(2, h * 0.07)); ctx.fill();

      const winX = cabX + cabW * 0.12, winY = cabY + cabH * 0.16;
      const winW = cabW * 0.76, winH = cabH * 0.74;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(winX, winY, winW, winH);

      const driverX = dir > 0 ? winX + winW * 0.68 : winX + winW * 0.32;
      const driverHeadY = winY + winH * 0.42;
      const driverHeadR = Math.max(4.5, winH * 0.34);
      if (t.driverAlive) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(driverX - driverHeadR * 0.9, driverHeadY + driverHeadR * 0.6, driverHeadR * 1.8, winH * 0.45);
        ctx.fillStyle = flash ? '#fde047' : '#f5a623';
        ctx.beginPath(); ctx.arc(driverX, driverHeadY, driverHeadR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, driverHeadR * 0.16); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(249,115,22,0.85)';
        ctx.font = `700 ${Math.max(9, Math.round(h * 0.24))}px system-ui,sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('KNOCKED', p.x, cabY - 8);
      }

      const frontX = dir > 0 ? xL + w - 4 : xL;
      const rearX = dir > 0 ? xL : xL + w - 4;
      ctx.fillStyle = '#fef08a'; ctx.fillRect(frontX, yB - h * 0.48, 4, h * 0.16);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(rearX, yB - h * 0.48, 4, h * 0.16);

      const wheelR = Math.max(5, h * 0.22);
      [p.x - w * 0.32, p.x + w * 0.32].forEach((wx) => {
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(wx, yB - wheelR * 0.72, wheelR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.arc(wx, yB - wheelR * 0.72, wheelR * 0.46, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx, yB - wheelR * 0.72);
        ctx.lineTo(wx + Math.cos(t.wheelAngle) * wheelR * 0.45, yB - wheelR * 0.72 + Math.sin(t.wheelAngle) * wheelR * 0.45);
        ctx.stroke();
      });

      t.hitboxes = {
        driverHeadX: driverX, driverHeadY, driverHeadR,
        driverL: driverX - driverHeadR * 1.1, driverR: driverX + driverHeadR * 1.1,
        driverT: driverHeadY + driverHeadR * 0.4, driverB: winY + winH,
        bodyL: xL, bodyR: xL + w, bodyT: cabY, bodyB: yB - wheelR * 0.5
      };
    }

    // ------------------------------------------------------------------
    // TRUE 3D FPP WEAPON RENDERER (Shaded 3D Box Geometry + Hands + Optic)
    // Weapon sits bottom-right pointing forward (+Z) into the range!
    // ------------------------------------------------------------------
    function drawWeaponViewmodel3D() {
      if (adsLerp > 0.76) {
        lastMuzzleScreen = { x: width * 0.5, y: height * 0.5 + 12, portX: width * 0.62, portY: height * 0.65 };
        return;
      }

      const w = D.getWeapon(settings.weaponId);
      const bobX = Math.sin(viewSwayTime) * (Math.abs(playerVx) > 0.5 ? 0.011 : 0.0028);
      const bobY = Math.abs(Math.cos(viewSwayTime)) * (Math.abs(playerVx) > 0.5 ? 0.009 : 0.0022);
      const reloadProgress = reloading ? Math.sin((1 - reloadTimer / w.reloadTime) * Math.PI) : 0;

      // Viewmodel anchor offset (hip → slightly inward when starting ADS)
      const scaleF = Math.min(width, height) * 1.02;
      const anchorX = 0.25 - adsLerp * 0.14 + bobX - gyroTiltX * 0.014;
      const anchorY = -0.225 + adsLerp * 0.065 - bobY - reloadProgress * 0.16 - gyroTiltY * 0.010;
      const anchorZ = 0.42 - recoilKickVisual * 0.055;

      // Slight inward yaw so barrel converges visually toward crosshair!
      const vmYaw = -0.17 + adsLerp * 0.11 + reloadProgress * 0.22;
      const vmPitch = 0.03 + recoilKickVisual * 0.13 - reloadProgress * 0.35;
      const vmRoll = -0.04 - reloadProgress * 0.48 + (Math.random() - 0.5) * (muzzleFlashTimer > 0 ? 0.025 : 0);

      const alpha = Math.max(0, 1 - adsLerp * 1.15);

      const cY = Math.cos(vmYaw), sY = Math.sin(vmYaw);
      const cP = Math.cos(vmPitch), sP = Math.sin(vmPitch);
      const cR = Math.cos(vmRoll), sR = Math.sin(vmRoll);

      // Project a local 3D weapon-space point (x=right, y=up, z=forward) to screen
      function vp(lx, ly, lz) {
        // Roll around Z
        const x1 = lx * cR - ly * sR;
        const y1 = lx * sR + ly * cR;
        const z1 = lz;
        // Pitch around X (positive pitch lifts barrel nose up)
        const x2 = x1;
        const y2 = y1 * cP + z1 * sP;
        const z2 = -y1 * sP + z1 * cP;
        // Yaw around Y (negative yaw points slightly left toward center)
        const x3 = x2 * cY + z2 * sY;
        const y3 = y2;
        const z3 = -x2 * sY + z2 * cY;

        const wx = anchorX + x3;
        const wy = anchorY + y3;
        const wz = Math.max(0.08, anchorZ + z3);
        return {
          x: width * 0.5 + (wx / wz) * scaleF,
          y: height * 0.5 - (wy / wz) * scaleF,
          z: wz
        };
      }

      const faces = [];
      function addBox(x1, y1, z1, x2, y2, z2, colMain, colTop, colSide, colFront) {
        const c = [
          vp(x1, y1, z1), vp(x2, y1, z1), vp(x2, y2, z1), vp(x1, y2, z1), // rear z1
          vp(x1, y1, z2), vp(x2, y1, z2), vp(x2, y2, z2), vp(x1, y2, z2)  // front z2
        ];
        const defs = [
          { idx: [0, 1, 2, 3], col: colFront || colSide || colMain }, // rear face (facing player!)
          { idx: [4, 5, 6, 7], col: colFront || colMain },           // front face
          { idx: [3, 2, 6, 7], col: colTop || colMain },             // top face (brightest)
          { idx: [0, 1, 5, 4], col: colSide || colMain },            // bottom face (darkest)
          { idx: [0, 3, 7, 4], col: colSide || colMain },            // left face (visible in FPP!)
          { idx: [1, 2, 6, 5], col: colMain }                        // right face
        ];
        for (const d of defs) {
          const pts = d.idx.map((i) => c[i]);
          // Back-face cull using signed 2D area check — keep visible faces or sort cleanly
          const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
          faces.push({ pts, col: d.col, z: avgZ });
        }
      }

      const body = w.gunColor;
      const dark = w.gunDark || '#171b20';
      const top = w.gunTop || '#5a6473';
      const acc = w.accentColor;
      const wood = w.woodColor || '#8c4f2b';
      const glove = '#1f2937';
      const gloveTop = '#334155';
      const skin = '#c99b72';

      // ---------- Gun Stock (closest to camera) ----------
      addBox(-0.026, -0.048, -0.18, 0.026, 0.022, 0.0, dark, body, '#101318', '#0d1014');

      // ---------- Main Receiver ----------
      if (w.model === 'awm') {
        // Long sleek AWM green chassis
        addBox(-0.032, -0.042, -0.01, 0.032, 0.032, 0.30, body, top, dark, dark);
        // Heavy bolt-action handle sticking out right side
        addBox(0.032, 0.008, 0.06, 0.072, 0.022, 0.08, '#94a3b8', '#e2e8f0', '#475569', '#64748b');
        // Long fluted barrel
        addBox(-0.011, 0.004, 0.30, 0.011, 0.024, 0.72, '#1f242b', '#475569', '#0f1317', '#090c0f');
        // Large muzzle brake
        addBox(-0.018, -0.002, 0.70, 0.018, 0.030, 0.76, '#181c22', '#334155', '#0b0e11', '#090c0f');
        // Compact sniper mag
        addBox(-0.018, -0.12, 0.14, 0.018, -0.042, 0.22, dark, body, '#0f1317', '#0d1014');
      } else if (w.model === 'dp28') {
        // DP-28 flat receiver + wooden rear grip
        addBox(-0.036, -0.038, -0.01, 0.036, 0.028, 0.28, body, top, dark, dark);
        // Wooden handguard
        addBox(-0.032, -0.034, 0.28, 0.032, 0.018, 0.44, wood, '#a8643a', '#4f2c17', '#3f2211');
        // Long LMG barrel
        addBox(-0.013, -0.004, 0.44, 0.013, 0.018, 0.68, dark, '#4b5563', '#0f1215', '#090c0f');
        // Iconic flat circular PAN MAGAZINE on top of DP-28 (built as layered octabox!)
        addBox(-0.088, 0.028, 0.10, 0.088, 0.056, 0.26, '#272a25', '#4b5046', '#161815', '#1d201c');
        addBox(-0.068, 0.054, 0.12, 0.068, 0.064, 0.24, '#383d35', '#5f6659', '#1d201c', '#262924');
        // Bipod legs tucked forward
        addBox(-0.038, -0.036, 0.44, -0.026, -0.022, 0.62, dark, '#3f4650', '#111417', '#0c0f12');
        addBox(0.026, -0.036, 0.44, 0.038, -0.022, 0.62, dark, '#3f4650', '#111417', '#0c0f12');
      } else if (w.model === 'akm') {
        // Stamped steel receiver
        addBox(-0.031, -0.038, 0.0, 0.031, 0.034, 0.24, body, top, dark, dark);
        // Classic wooden upper/lower handguard
        addBox(-0.029, -0.028, 0.24, 0.029, 0.030, 0.42, wood, '#b36b3d', '#542f19', '#3d2211');
        // Gas tube + barrel
        addBox(-0.012, -0.002, 0.42, 0.012, 0.020, 0.62, '#1f2329', '#475569', '#0e1114', '#090c0f');
        // Angled slant muzzle brake
        addBox(-0.016, -0.005, 0.60, 0.016, 0.023, 0.65, '#15181c', '#3b424c', '#0b0e11', '#090c0f');
        // Curved Bakelite 7.62 mag
        addBox(-0.018, -0.15, 0.14, 0.018, -0.036, 0.23, '#9a4f25', '#c26936', '#542b14', '#401f0d');
      } else if (w.model === 'ump45') {
        // Compact SMG boxy receiver
        addBox(-0.030, -0.036, 0.0, 0.030, 0.038, 0.25, body, top, dark, dark);
        // Teal/accent tactical side stripe
        addBox(-0.032, -0.010, 0.06, 0.032, 0.006, 0.22, acc, acc, acc, acc);
        // Short SMG handguard + barrel
        addBox(-0.025, -0.022, 0.25, 0.025, 0.026, 0.38, dark, body, '#101317', '#0d1014');
        addBox(-0.015, -0.004, 0.38, 0.015, 0.020, 0.48, '#1a1e24', '#374151', '#0c0e11', '#090c0f');
        // Straight vertical .45 ACP mag
        addBox(-0.017, -0.16, 0.16, 0.017, -0.036, 0.23, '#1e242b', body, '#0f1317', '#0b0e11');
      } else if (w.model === 'groza') {
        // Compact bullpup receiver
        addBox(-0.032, -0.044, -0.04, 0.032, 0.036, 0.28, body, top, dark, dark);
        // Iconic elevated carry handle / top rail
        addBox(-0.016, 0.036, 0.02, 0.016, 0.064, 0.22, dark, top, '#0e1114', '#0b0e11');
        // Red airdrop accent line
        addBox(-0.033, -0.008, 0.04, 0.033, 0.004, 0.24, acc, acc, acc, acc);
        // Stubby barrel & suppressor tip
        addBox(-0.015, -0.002, 0.28, 0.015, 0.022, 0.44, '#1b1f25', '#3e4652', '#0d1014', '#090c0f');
        // Rear bullpup magazine
        addBox(-0.018, -0.14, -0.08, 0.018, -0.040, 0.02, '#1e2228', body, '#0d1014', '#0b0e11');
      } else {
        // M416 / Beryl M762 / SCAR-L tactical AR geometry
        const isScar = w.model === 'scarl';
        addBox(-0.031, -0.038, 0.0, 0.031, 0.036, 0.26, body, top, dark, dark);
        // Accent trim strip
        addBox(-0.033, -0.006, 0.05, 0.033, 0.007, 0.24, acc, acc, acc, acc);
        // Handguard with rails
        addBox(isScar ? -0.030 : -0.026, -0.026, 0.26, isScar ? 0.030 : 0.026, isScar ? 0.032 : 0.028, 0.47, body, top, dark, dark);
        // Top Picatinny rail ridge
        addBox(-0.014, 0.032, 0.02, 0.014, 0.044, 0.44, dark, '#64748b', '#0f1317', '#0b0e11');
        // Vertical/angled foregrip
        addBox(-0.014, -0.105, 0.34, 0.014, -0.026, 0.39, dark, body, '#0c0f13', '#090c0f');
        // Barrel & compensator
        addBox(-0.011, 0.002, 0.47, 0.011, 0.022, 0.62, '#1f2329', '#475569', '#0e1114', '#090c0f');
        addBox(-0.016, -0.003, 0.60, 0.016, 0.027, 0.66, '#15191f', '#3b424c', '#0b0e11', '#090c0f');
        // Extended Magazine
        addBox(-0.018, -0.155, 0.14, 0.018, -0.036, 0.22, dark, body, '#0f1317', '#0b0e11');
      }

      // ---------- Mounted 3D Optic on Top Rail (skip pan-top DP-28 overlap) ----------
      const railY = w.model === 'dp28' ? 0.064 : (w.model === 'groza' ? 0.064 : 0.044);
      if (settings.scopeId === 'reddot') {
        addBox(-0.024, railY, 0.08, 0.024, railY + 0.036, 0.15, '#1a1e24', '#334155', '#0e1114', '#090c0f');
      } else if (settings.scopeId === '3x') {
        addBox(-0.022, railY, 0.05, 0.022, railY + 0.034, 0.21, '#1c2128', '#3e4756', '#0e1114', '#090c0f');
      } else if (settings.scopeId === '4x') {
        addBox(-0.026, railY, 0.03, 0.026, railY + 0.040, 0.23, '#1f242c', '#4b5563', '#0d1014', '#090c0f');
      } else {
        // Front iron sight post
        addBox(-0.007, 0.024, 0.43, 0.007, 0.056, 0.46, dark, '#64748b', '#0d1014', '#090c0f');
      }

      // ---------- Tactical Gloved FPP Hands ----------
      // Right trigger hand & forearm
      addBox(-0.024, -0.15, -0.04, 0.038, -0.032, 0.07, glove, gloveTop, '#111827', '#0f172a');
      addBox(0.01, -0.22, -0.16, 0.09, -0.09, 0.04, skin, '#ddb38e', '#997152', '#825d42');
      // Left support hand gripping handguard
      addBox(-0.078, -0.088, 0.24, -0.016, -0.018, 0.36, glove, gloveTop, '#111827', '#0f172a');
      addBox(-0.19, -0.22, 0.14, -0.06, -0.08, 0.30, skin, '#ddb38e', '#997152', '#825d42');

      // Depth-sort faces back-to-front (farther Z drawn first!)
      faces.sort((a, b) => b.z - a.z);

      ctx.save();
      ctx.globalAlpha = alpha;
      for (const f of faces) {
        ctx.fillStyle = f.col;
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        ctx.lineTo(f.pts[1].x, f.pts[1].y);
        ctx.lineTo(f.pts[2].x, f.pts[2].y);
        ctx.lineTo(f.pts[3].x, f.pts[3].y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Compute exact 3D barrel muzzle & ejection port on screen
      const muzzleZ = w.model === 'awm' ? 0.78 : (w.model === 'dp28' ? 0.70 : (w.model === 'groza' || w.model === 'ump45' ? 0.49 : 0.67));
      const muzzleP = vp(0, 0.012, muzzleZ);
      const portP = vp(0.036, 0.016, 0.16);
      lastMuzzleScreen = { x: muzzleP.x, y: muzzleP.y, portX: portP.x, portY: portP.y };

      // 3D starburst muzzle flash right at barrel tip
      if (muzzleFlashTimer > 0) {
        const mr = Math.max(26, Math.min(68, width * 0.052));
        const fg = ctx.createRadialGradient(muzzleP.x, muzzleP.y, 4, muzzleP.x, muzzleP.y, mr);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.28, '#fef08a');
        fg.addColorStop(0.65, 'rgba(249,115,22,0.75)');
        fg.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(muzzleP.x, muzzleP.y, mr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small subtle red dot glint inside 3D red dot frame when hip-firing
      if (settings.scopeId === 'reddot' && adsLerp < 0.4) {
        const dotP = vp(0, railY + 0.022, 0.12);
        ctx.fillStyle = 'rgba(255,50,65,0.85)';
        ctx.beginPath();
        ctx.arc(dotP.x, dotP.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    function drawOpticAndCrosshair() {
      const cx = width * 0.5, cy = height * 0.5;
      const chColor = CROSSHAIR_COLORS[settings.crosshairColor] || '#4ade80';
      const scope = D.getScope(settings.scopeId);

      if (adsLerp > 0.35 && scope.id !== 'hip') {
        const a = Math.min(1, (adsLerp - 0.35) / 0.4);
        ctx.save();
        ctx.globalAlpha = a;
        if (scope.id === 'reddot') {
          const r = Math.min(width, height) * 0.22;
          ctx.strokeStyle = 'rgba(15,23,42,0.92)';
          ctx.lineWidth = 18;
          ctx.beginPath(); ctx.roundRect(cx - r * 1.15, cy - r * 0.85, r * 2.3, r * 1.7, 26); ctx.stroke();
          ctx.fillStyle = 'rgba(34,211,238,0.04)';
          ctx.beginPath(); ctx.roundRect(cx - r * 1.1, cy - r * 0.8, r * 2.2, r * 1.6, 22); ctx.fill();
          ctx.fillStyle = '#ff3344'; ctx.shadowColor = '#ff3344'; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(cx, cy, 4.2, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          const r = Math.min(width, height) * (scope.id === '3x' ? 0.38 : 0.34);
          ctx.fillStyle = 'rgba(4,7,12,0.96)';
          ctx.beginPath(); ctx.rect(0, 0, width, height); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 14;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, r - 8, 0, Math.PI * 2); ctx.stroke();

          if (scope.id === '3x') {
            ctx.strokeStyle = 'rgba(15,23,42,0.9)'; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - r, cy); ctx.lineTo(cx - 24, cy);
            ctx.moveTo(cx + 24, cy); ctx.lineTo(cx + r, cy);
            ctx.moveTo(cx, cy + 28); ctx.lineTo(cx, cy + r);
            ctx.stroke();
            ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(cx - 9, cy + 9); ctx.lineTo(cx, cy); ctx.lineTo(cx + 9, cy + 9); ctx.stroke();
            ctx.fillStyle = '#ff4655';
            ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.6;
            [24, 46, 68].forEach((d, idx) => {
              const tw = 16 - idx * 3;
              ctx.beginPath(); ctx.moveTo(cx - tw, cy + d); ctx.lineTo(cx + tw, cy + d); ctx.stroke();
            });
          } else {
            ctx.strokeStyle = 'rgba(10,14,20,0.92)'; ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - r, cy); ctx.lineTo(cx - 32, cy);
            ctx.moveTo(cx + 32, cy); ctx.lineTo(cx + r, cy);
            ctx.moveTo(cx, cy + 12); ctx.lineTo(cx, cy + r);
            ctx.stroke();
            ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 2.8; ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.moveTo(cx - 10, cy + 10); ctx.lineTo(cx, cy); ctx.lineTo(cx + 10, cy + 10); ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(248,250,252,0.85)'; ctx.lineWidth = 1.6;
            [28, 54, 80, 106].forEach((d, idx) => {
              const tw = 20 - idx * 3;
              ctx.beginPath(); ctx.moveTo(cx - tw, cy + d); ctx.lineTo(cx + tw, cy + d); ctx.stroke();
            });
          }
        }
        ctx.restore();
      } else {
        const moveExpand = Math.abs(playerVx) * 0.9;
        const gap = Math.round(5 + recoilKickVisual * 8 + currentSpread * 260 + moveExpand);
        const len = 8;
        ctx.save();
        ctx.strokeStyle = chColor; ctx.lineWidth = 2.2;
        ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 3;
        ctx.beginPath();
        ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap, cy);
        ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + len, cy);
        ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
        ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + len);
        ctx.stroke();
        ctx.fillStyle = chColor;
        ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (hitMarkerTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, hitMarkerTimer / 0.16);
        ctx.strokeStyle = hitMarkerType === 'head' || hitMarkerType === 'kill'
          ? '#ff4655' : (hitMarkerType === 'armor' ? '#fbbf24' : '#f8fafc');
        ctx.lineWidth = hitMarkerType === 'head' ? 3 : 2.2;
        const d1 = 7, d2 = hitMarkerType === 'head' ? 19 : 14;
        ctx.beginPath();
        ctx.moveTo(cx - d2, cy - d2); ctx.lineTo(cx - d1, cy - d1);
        ctx.moveTo(cx + d2, cy - d2); ctx.lineTo(cx + d1, cy - d1);
        ctx.moveTo(cx - d2, cy + d2); ctx.lineTo(cx - d1, cy + d1);
        ctx.moveTo(cx + d2, cy + d2); ctx.lineTo(cx + d1, cy + d1);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawGyroIndicator() {
      if (settings.gyroMode === 'off' || !isPlaying || width < 640) return;
      const gx = width - 86, gy = height * 0.44;
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = 'rgba(34,211,238,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(gx, gy, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(34,211,238,0.5)';
      ctx.beginPath(); ctx.moveTo(gx - 18, gy); ctx.lineTo(gx + 18, gy); ctx.moveTo(gx, gy - 18); ctx.lineTo(gx, gy + 18); ctx.stroke();
      ctx.fillStyle = settings.gyroMode === 'full' ? '#22d3ee' : '#fbbf24';
      ctx.beginPath(); ctx.arc(gx + gyroTiltX * 16, gy + gyroTiltY * 16, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 8px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(deviceGyroActive ? 'HW GYRO' : (settings.gyroMode === 'full' ? 'FULL GYRO' : 'ADS GYRO'), gx, gy + 36);
      ctx.restore();
    }

    function render() {
      const map = D.getMap(settings.mapId);
      ctx.save();
      if (screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      }
      drawBackground(map);

      const renderables = [];
      for (const pr of props) renderables.push({ kind: 'prop', z: pr.z, ref: pr });
      for (const t of targets) renderables.push({ kind: t.kind, z: t.z, ref: t });
      renderables.sort((a, b) => b.z - a.z);
      for (const item of renderables) {
        if (item.kind === 'prop') drawProp(item.ref);
        else if (item.kind === 'human') drawHumanoid(item.ref);
        else if (item.kind === 'car') drawVehicle(item.ref);
      }

      for (const tr of tracers) {
        ctx.save(); ctx.globalAlpha = tr.life / tr.maxLife;
        ctx.strokeStyle = tr.color; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
        ctx.restore();
      }
      for (const p of particles) {
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#d4af37';
      for (const s of shells) {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
        ctx.fillRect(-4, -1.8, 8, 3.6);
        ctx.restore();
      }

      // True 3D FPP weapon viewmodel
      drawWeaponViewmodel3D();

      if (isPlaying) {
        drawOpticAndCrosshair();
        drawGyroIndicator();
      }

      for (const f of floatTexts) {
        ctx.save(); ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.font = f.big ? '800 14px system-ui,sans-serif' : '700 12px system-ui,sans-serif';
        ctx.fillStyle = f.color; ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 4;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      if (reloading && isPlaying) {
        const weapon = D.getWeapon(settings.weaponId);
        const pct = 1 - reloadTimer / weapon.reloadTime;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(width * 0.5, height * 0.5, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(width * 0.5, height * 0.5, 26, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fbbf24'; ctx.font = '700 10px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('RELOADING', width * 0.5, height * 0.5 + 44);
        ctx.restore();
      }

      if (killFeedBanner && isPlaying) {
        ctx.save(); ctx.globalAlpha = Math.min(1, killFeedBanner.timer * 2);
        ctx.font = '800 13px system-ui,sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = killFeedBanner.color; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
        ctx.fillText(killFeedBanner.text, width * 0.5, height * 0.5 + 62);
        ctx.restore();
      }

      ctx.restore();
    }

    function loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      update(dt);
      render();
      rafId = requestAnimationFrame(loop);
    }

    // ------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------
    function configure(partial) {
      const prevMap = settings.mapId;
      const prevWeapon = settings.weaponId;
      const prevMode = settings.modeId;
      const prevGfx = settings.graphics;
      Object.assign(settings, partial);
      if (partial.graphics && partial.graphics !== prevGfx) resize();
      if ((partial.mapId && partial.mapId !== prevMap) || props.length === 0) buildMapProps();
      if (partial.weaponId && partial.weaponId !== prevWeapon) {
        ammo = D.getWeapon(settings.weaponId).magSize;
        reloading = false;
      }
      if (isLobbyPreview && ((partial.modeId && partial.modeId !== prevMode) || (partial.mapId && partial.mapId !== prevMap))) {
        targets = [];
        currentSubMode = resolveSubMode(settings.modeId, 1);
        ensureTargets();
      }
    }

    function startRound(rNum) {
      roundNumber = rNum;
      currentSubMode = resolveSubMode(settings.modeId, rNum);
      stats = createEmptyRoundStats();
      targets = []; particles = []; tracers = []; shells = []; floatTexts = [];
      camYaw = 0; camPitch = 0; targetYaw = 0; targetPitch = 0;
      recoilPitch = 0; recoilYaw = 0;
      playerX = 0; playerVx = 0; touchMoveX = 0;
      adsActive = false; adsLerp = 0; crouched = false; reloading = false;
      deviceLastBeta = null; deviceLastGamma = null;
      ammo = D.getWeapon(settings.weaponId).magSize;
      buildMapProps();
      ensureTargets();
      isPlaying = true; isPaused = false; isLobbyPreview = false;
    }

    function stopRound() {
      isPlaying = false; isPaused = false; mouseDown = false; adsActive = false; touchMoveX = 0;
      return JSON.parse(JSON.stringify(stats));
    }

    function setPaused(p) { isPaused = !!p; if (isPaused) { mouseDown = false; touchMoveX = 0; } }

    function setLobbyPreview(flag) {
      isLobbyPreview = !!flag;
      if (isLobbyPreview) {
        isPlaying = false; targets = [];
        currentSubMode = resolveSubMode(settings.modeId, 1);
        buildMapProps(); ensureTargets();
      }
    }

    function setScope(scopeId) {
      settings.scopeId = scopeId;
      if (scopeId === 'hip') adsActive = false;
      else if (!settings.holdAds) adsActive = true;
      A.playScopeClick(scopeId !== 'hip');
    }

    function setWeapon(weaponId) {
      settings.weaponId = weaponId;
      ammo = D.getWeapon(weaponId).magSize;
      reloading = false;
      A.playReload(true);
    }

    function toggleAds(force) {
      if (settings.scopeId === 'hip') { adsActive = false; return; }
      const next = force !== undefined ? force : !adsActive;
      if (next !== adsActive) { adsActive = next; A.playScopeClick(adsActive); }
    }

    function toggleCrouch() { crouched = !crouched; }
    function setMoveInput(mx) { touchMoveX = Math.max(-1, Math.min(1, mx || 0)); }

    function setMouseDown(down) {
      mouseDown = !!down;
      if (mouseDown && isPlaying && !isPaused && !reloading && fireCooldown <= 0) fireWeapon();
    }

    function setKey(code, down) {
      keys[code] = !!down;
      if (down && (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight')) crouched = !crouched;
      if (down && code === 'KeyR' && isPlaying && !isPaused) startReload();
    }

    function getHudSnapshot() {
      const weapon = D.getWeapon(settings.weaponId);
      const hits = stats.headshots + stats.bodyshots;
      return {
        ammo, magSize: weapon.magSize, weaponName: weapon.name,
        scopeId: settings.scopeId, scopeLabel: D.getScope(settings.scopeId).short,
        adsActive, crouched, reloading, gyroMode: settings.gyroMode, subMode: currentSubMode,
        headshots: stats.headshots, bodyshots: stats.bodyshots, misses: stats.misses,
        kills: stats.kills, score: stats.score, streak: stats.streak,
        accuracy: stats.shotsFired > 0 ? Math.round((hits / stats.shotsFired) * 100) : 0,
        hsPct: hits > 0 ? Math.round((stats.headshots / hits) * 100) : 0,
        trackPct: stats.trackFramesTotal > 0 ? Math.round((stats.trackFramesOn / stats.trackFramesTotal) * 100) : 0,
        deviceGyroActive,
        reverseGyro: settings.reverseGyro
      };
    }

    function init() {
      resize(); buildMapProps(); ensureTargets();
      lastFrameTime = performance.now();
      rafId = requestAnimationFrame(loop);
      window.addEventListener('resize', resize);
      window.addEventListener('deviceorientation', handleDeviceOrientation);
    }

    function destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
    }

    return {
      init, destroy, resize, configure, startRound, stopRound,
      setPaused, setLobbyPreview, setScope, setWeapon, toggleAds, toggleCrouch,
      setMoveInput, setMouseDown, setKey, startReload, applyLookDelta,
      recenterGyro, requestDeviceGyroPermission, getHudSnapshot,
      getSettings: () => ({ ...settings })
    };
  }

  return { createEngine, CROSSHAIR_COLORS };
})();
