/* ============================================================================
   Aim STudio by zollty — v1.2.0 Controller
   Clean Lobby + Profile Rank + Full Settings + Reverse Gyro + Control Editor
   ============================================================================ */
(function () {
  const D = window.AS_DATA;
  const A = window.AS_AUDIO;
  const E = window.AS_ENGINE;
  const R = window.AS_REPORT;

  const PREFS_KEY = 'aim_studio_zollty_prefs_v3';
  const LAYOUT_KEY = 'aim_studio_zollty_ctrl_layout_v1';
  const $ = (id) => document.getElementById(id);

  const canvas = $('gameCanvas');
  const lobbyOverlay = $('lobbyOverlay');
  const hudOverlay = $('hudOverlay');
  const countdownOverlay = $('countdownOverlay');
  const pauseOverlay = $('pauseOverlay');
  const roundSummaryOverlay = $('roundSummaryOverlay');
  const reportOverlay = $('reportOverlay');
  const historyOverlay = $('historyOverlay');
  const settingsOverlay = $('settingsOverlay');
  const profileOverlay = $('profileOverlay');
  const controlEditor = $('controlEditor');
  const lockHint = $('lockHint');
  const touchControls = $('touchControls');
  const rotateHint = $('rotateHint');

  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const config = loadPrefs();
  let mobileMode = isTouchDevice;
  let rotateDismissed = false;

  // Default mobile BGMI 4-finger claw control layout (percentages of screen)
  const DEFAULT_LAYOUT = {
    joy:      { label: 'JIGGLE', x: 14, y: 74, scale: 1.0, opacity: 0.9, w: 112, h: 112 },
    fireL:    { label: 'FIRE L', x: 10, y: 26, scale: 0.9, opacity: 0.9, w: 74,  h: 74  },
    fireR:    { label: 'FIRE R', x: 89, y: 72, scale: 1.05,opacity: 0.9, w: 74,  h: 74  },
    ads:      { label: 'SCOPE',  x: 91, y: 45, scale: 1.0, opacity: 0.9, w: 64,  h: 64  },
    crouch:   { label: 'CROUCH', x: 78, y: 80, scale: 1.0, opacity: 0.9, w: 50,  h: 50  },
    reload:   { label: 'R',      x: 78, y: 63, scale: 1.0, opacity: 0.9, w: 50,  h: 50  },
    recenter: { label: '⌖',      x: 84, y: 31, scale: 0.9, opacity: 0.85,w: 50,  h: 50  }
  };
  let ctrlLayout = loadLayout();

  let state = 'LOBBY';
  let currentRound = 1;
  let roundTimeLeft = D.ROUND_DURATION;
  let roundTimerId = null;
  let hudIntervalId = null;
  let roundResults = [];
  let lastAggReport = null;
  let lastFreeMouseX = null;
  let lastFreeMouseY = null;

  const engine = E.createEngine(canvas, { onHudUpdate: updateHud });

  function loadPrefs() {
    const defaults = {
      playerName: 'Zollty Soldier',
      modeId: 'jiggle',
      mapId: 'erangel',
      weaponId: 'm416',
      scopeId: 'reddot',
      gyroMode: 'full',
      reverseGyro: false,
      adsSens: 0.95,
      gyroSens: 280,
      holdAds: false,
      crosshairColor: 'green',
      graphics: 'medium',
      volume: 65,
      brightness: 100
    };
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; }
    catch (e) { return defaults; }
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(config)); } catch (e) { /* ignore */ }
  }

  function loadLayout() {
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        const merged = {};
        for (const k of Object.keys(DEFAULT_LAYOUT)) {
          merged[k] = { ...DEFAULT_LAYOUT[k], ...(saved[k] || {}) };
        }
        return merged;
      }
    } catch (e) { /* ignore */ }
    return JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  }
  function saveLayout() {
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(ctrlLayout)); } catch (e) { /* ignore */ }
  }

  function applyLayoutToHud() {
    touchControls.querySelectorAll('.custom-ctrl').forEach((el) => {
      const key = el.dataset.ctrl;
      const cfg = ctrlLayout[key];
      if (!cfg) return;
      el.style.left = cfg.x + '%';
      el.style.top = cfg.y + '%';
      el.style.setProperty('--ctrl-scale', cfg.scale);
      el.style.setProperty('--ctrl-opacity', cfg.opacity);
    });
  }

  function applyVisualSettings() {
    A.setVolume(config.volume / 100);
    canvas.style.filter = `brightness(${config.brightness}%)`;
  }

  function updateProfileUI() {
    const name = (config.playerName || 'Zollty Soldier').trim() || 'Zollty Soldier';
    const initial = name.charAt(0).toUpperCase();
    const best = R.getBestRankFromHistory();
    $('profileName').textContent = name;
    $('profileAvatar').textContent = initial;
    $('profileRank').textContent = best.name;
    $('profileRank').style.color = best.color;
    $('pmAvatar').textContent = initial;
    $('pmRankName').textContent = best.name;
    $('pmRankName').style.color = best.color;
    $('pmBestScore').textContent = `Best Score: ${best.bestScore}`;
  }

  function applyDeviceMode() {
    document.body.classList.toggle('mobile-mode', mobileMode);
    $('btnDeviceMode').textContent = mobileMode ? '📱 Mobile Controls: ON' : '🖥 PC Controls: ON';
    touchControls.classList.toggle('hidden', !(mobileMode && state === 'PLAYING'));
    applyLayoutToHud();
    updateRotateHint();
  }

  function updateRotateHint() {
    if (!mobileMode || rotateDismissed || state === 'LOBBY') {
      rotateHint.classList.add('hidden');
      return;
    }
    rotateHint.classList.toggle('hidden', !(window.innerHeight > window.innerWidth * 1.05));
  }

  // ------------------------------------------------------------------
  // Render Clean Lobby Selectors (Map -> Guns & Scopes -> Training Type)
  // ------------------------------------------------------------------
  function renderMaps() {
    const el = $('mapGrid');
    el.innerHTML = D.MAPS.map((m) => `
      <button class="select-card ${config.mapId === m.id ? 'active' : ''}" data-map="${m.id}">
        <div class="map-swatch" style="background:linear-gradient(90deg, ${m.skyTop}, ${m.skyHorizon}, ${m.groundBase})"></div>
        <span class="card-title">${m.name}</span>
        <span class="card-desc">${m.tag}</span>
      </button>
    `).join('');
    el.querySelectorAll('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.mapId = btn.dataset.map;
        engine.configure({ mapId: config.mapId });
        savePrefs(); renderMaps();
      });
    });
  }

  function renderWeapons() {
    const el = $('weaponGrid');
    el.innerHTML = D.WEAPONS.map((w) => `
      <button class="select-card ${config.weaponId === w.id ? 'active' : ''}" data-weapon="${w.id}">
        <span class="card-title">${w.name}</span>
        <span class="w-cat">${w.category}</span>
      </button>
    `).join('');
    el.querySelectorAll('[data-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.weaponId = btn.dataset.weapon;
        engine.configure({ weaponId: config.weaponId });
        savePrefs(); renderWeapons();
      });
    });
  }

  function renderScopes() {
    const el = $('scopeGrid');
    el.innerHTML = D.SCOPES.map((s) => `
      <button class="scope-pill ${config.scopeId === s.id ? 'active' : ''}" data-scope="${s.id}">${s.short}</button>
    `).join('');
    el.querySelectorAll('[data-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.scopeId = btn.dataset.scope;
        engine.configure({ scopeId: config.scopeId });
        savePrefs(); renderScopes();
      });
    });
  }

  function renderModes() {
    const el = $('modeGrid');
    el.innerHTML = D.MODES.map((m) => `
      <button class="select-card mode-mini ${config.modeId === m.id ? 'active' : ''}" data-mode="${m.id}">
        <div class="m-ico">${m.icon}</div>
        <strong>${m.name}</strong>
        <small>${m.tag}</small>
      </button>
    `).join('');
    el.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.modeId = btn.dataset.mode;
        engine.configure({ modeId: config.modeId });
        savePrefs(); renderModes();
      });
    });
  }

  function syncSettingsUI() {
    const adsPct = Math.round(config.adsSens * 100);
    $('adsSensSlider').value = adsPct; $('adsSensVal').textContent = adsPct + '%';
    $('gyroSensSlider').value = config.gyroSens; $('gyroSensVal').textContent = config.gyroSens + '%';
    $('volSlider').value = config.volume; $('volVal').textContent = config.volume + '%';
    $('brightSlider').value = config.brightness; $('brightVal').textContent = config.brightness + '%';
    $('reverseGyroToggle').checked = !!config.reverseGyro;
    $('holdAdsToggle').checked = !!config.holdAds;

    const gLabel = config.gyroMode === 'full' ? 'FULL GYRO' : (config.gyroMode === 'ads' ? 'ADS GYRO' : 'OFF');
    $('gyroModeLabel').textContent = config.reverseGyro && config.gyroMode !== 'off' ? gLabel + ' (REV)' : gLabel;
    $('gyroModeLabel').style.color = config.gyroMode === 'off' ? '#94a3b8' : '#22d3ee';
    $('gyroSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.gyro === config.gyroMode));

    $('gfxLabel').textContent = config.graphics.toUpperCase();
    $('gfxSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.gfx === config.graphics));
    $('colorSwatches').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.color === config.crosshairColor));
  }

  function populateDropdowns() {
    const wOpts = D.WEAPONS.map((w) => `<option value="${w.id}">${w.name} (${w.category})</option>`).join('');
    const sOpts = D.SCOPES.map((s) => `<option value="${s.id}">${s.label} (${s.key})</option>`).join('');
    ['pauseWeaponSelect', 'rsWeaponSelect'].forEach((id) => $(id).innerHTML = wOpts);
    ['pauseScopeSelect', 'rsScopeSelect'].forEach((id) => $(id).innerHTML = sOpts);
  }

  // ------------------------------------------------------------------
  // Interactive Control Layout Editor
  // ------------------------------------------------------------------
  let draftLayout = null;
  let selectedCtrlKey = 'fireR';

  function openControlEditor() {
    settingsOverlay.classList.add('hidden');
    draftLayout = JSON.parse(JSON.stringify(ctrlLayout));
    controlEditor.classList.remove('hidden');
    renderEditorItems();
  }

  function renderEditorItems() {
    const stage = $('editorStage');
    stage.innerHTML = '';
    for (const key of Object.keys(draftLayout)) {
      const cfg = draftLayout[key];
      const div = document.createElement('div');
      div.className = 'editor-item' + (key === selectedCtrlKey ? ' selected' : '');
      div.dataset.key = key;
      div.textContent = cfg.label;
      div.style.width = cfg.w + 'px';
      div.style.height = cfg.h + 'px';
      div.style.left = cfg.x + '%';
      div.style.top = cfg.y + '%';
      div.style.setProperty('--ctrl-scale', cfg.scale);
      div.style.setProperty('--ctrl-opacity', cfg.opacity);

      let dragging = false;
      const startDrag = (clientX, clientY) => {
        selectedCtrlKey = key;
        dragging = true;
        stage.querySelectorAll('.editor-item').forEach((n) => n.classList.toggle('selected', n.dataset.key === key));
        syncEditorSliders();
      };
      const moveDrag = (clientX, clientY) => {
        if (!dragging) return;
        const xPct = Math.max(4, Math.min(96, (clientX / window.innerWidth) * 100));
        const yPct = Math.max(14, Math.min(94, (clientY / window.innerHeight) * 100));
        draftLayout[key].x = Math.round(xPct * 10) / 10;
        draftLayout[key].y = Math.round(yPct * 10) / 10;
        div.style.left = draftLayout[key].x + '%';
        div.style.top = draftLayout[key].y + '%';
      };
      const endDrag = () => { dragging = false; };

      div.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        startDrag(t.clientX, t.clientY);
      }, { passive: false });
      div.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        moveDrag(t.clientX, t.clientY);
      }, { passive: false });
      div.addEventListener('touchend', endDrag);

      div.addEventListener('mousedown', (e) => {
        e.preventDefault();
        startDrag(e.clientX, e.clientY);
        const onMM = (ev) => moveDrag(ev.clientX, ev.clientY);
        const onMU = () => { endDrag(); window.removeEventListener('mousemove', onMM); window.removeEventListener('mouseup', onMU); };
        window.addEventListener('mousemove', onMM);
        window.addEventListener('mouseup', onMU);
      });

      stage.appendChild(div);
    }
    syncEditorSliders();
  }

  function syncEditorSliders() {
    const cfg = draftLayout[selectedCtrlKey];
    if (!cfg) return;
    $('editorSelectedLabel').textContent = `Selected: ${cfg.label}`;
    $('edSizeSlider').value = Math.round(cfg.scale * 100);
    $('edSizeVal').textContent = Math.round(cfg.scale * 100) + '%';
    $('edOpacitySlider').value = Math.round(cfg.opacity * 100);
    $('edOpacityVal').textContent = Math.round(cfg.opacity * 100) + '%';
  }

  // ------------------------------------------------------------------
  // Pointer Lock & Session State Machine
  // ------------------------------------------------------------------
  function requestLock() {
    if (mobileMode) return;
    try {
      if (canvas.requestPointerLock) {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch (e) { /* fallback active */ }
  }
  function releaseLock() {
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) { /* ignore */ }
  }
  function isPointerLocked() { return document.pointerLockElement === canvas; }

  function showOnly(el) {
    [lobbyOverlay, hudOverlay, countdownOverlay, pauseOverlay, roundSummaryOverlay, reportOverlay, historyOverlay, settingsOverlay, profileOverlay]
      .forEach((x) => x.classList.add('hidden'));
    if (el) el.classList.remove('hidden');
  }

  async function tryMobileFullscreenAndGyro() {
    if (config.gyroMode !== 'off') await engine.requestDeviceGyroPermission();
    if (mobileMode) {
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        if (screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock('landscape').catch(() => {});
        }
      } catch (e) { /* ignore */ }
    }
  }

  async function startNewSession() {
    A.ensureContext();
    await tryMobileFullscreenAndGyro();
    currentRound = 1;
    roundResults = [];
    engine.configure(config);
    beginRoundCountdown(1);
  }

  function beginRoundCountdown(rNum) {
    currentRound = rNum;
    state = 'COUNTDOWN';
    showOnly(countdownOverlay);
    updateRotateHint();
    const subModeId = config.modeId === 'mixed'
      ? (rNum === 1 ? 'jiggle' : rNum === 2 ? 'car' : 'flick')
      : config.modeId;
    $('countdownSub').textContent = `ROUND ${rNum} OF ${D.TOTAL_ROUNDS} · ${D.getMode(subModeId).name.toUpperCase()}`;

    let count = 3;
    $('countdownNum').textContent = count;
    A.playTick(false);
    engine.startRound(rNum);
    engine.setPaused(true);

    const iv = setInterval(() => {
      count--;
      if (count > 0) { $('countdownNum').textContent = count; A.playTick(false); }
      else if (count === 0) { $('countdownNum').textContent = 'GO!'; A.playTick(true); }
      else { clearInterval(iv); startActiveRound(); }
    }, 680);
  }

  function startActiveRound() {
    state = 'PLAYING';
    roundTimeLeft = D.ROUND_DURATION;
    showOnly(hudOverlay);
    applyDeviceMode();
    engine.setPaused(false);
    lastFreeMouseX = null; lastFreeMouseY = null;
    requestLock();
    updateHud(engine.getHudSnapshot());
    updateTimerDisplay();

    setTimeout(() => {
      if (state === 'PLAYING' && !mobileMode && !isPointerLocked()) lockHint.classList.remove('hidden');
    }, 400);

    clearInterval(roundTimerId);
    roundTimerId = setInterval(() => {
      if (state !== 'PLAYING') return;
      roundTimeLeft--;
      updateTimerDisplay();
      if (roundTimeLeft <= 5 && roundTimeLeft > 0) A.playTick(false);
      if (roundTimeLeft <= 0) finishCurrentRound();
    }, 1000);

    clearInterval(hudIntervalId);
    hudIntervalId = setInterval(() => {
      if (state === 'PLAYING') {
        updateHud(engine.getHudSnapshot());
        if (!mobileMode) lockHint.classList.toggle('hidden', isPointerLocked());
      }
    }, 120);
  }

  function updateTimerDisplay() {
    const m = Math.floor(roundTimeLeft / 60), s = roundTimeLeft % 60;
    const tEl = $('hudTimer');
    tEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    tEl.classList.toggle('warn', roundTimeLeft <= 15);
  }

  function updateHud(snap) {
    if (!snap) return;
    $('hudHs').textContent = snap.headshots;
    $('hudBody').textContent = snap.bodyshots;
    $('hudMiss').textContent = snap.misses;
    $('hudAcc').textContent = snap.accuracy + '%';
    $('hudScore').textContent = snap.score;
    $('hudRoundText').textContent = `R${currentRound} / ${D.TOTAL_ROUNDS}`;
    $('hudSubMode').textContent = D.getMode(snap.subMode).name.split(' ')[0].toUpperCase();
    $('hudWeaponName').textContent = snap.weaponName;
    $('hudScopeName').textContent = snap.scopeLabel;
    $('hudAmmo').textContent = snap.ammo;
    $('hudMag').textContent = ` / ${snap.magSize}`;
    $('hudCrouchState').textContent = snap.crouched ? 'Crouch' : 'Stand';
    const gTxt = snap.deviceGyroActive ? 'HW GYRO' : (snap.gyroMode === 'off' ? 'NON-GYRO' : (snap.gyroMode === 'ads' ? 'ADS GYRO' : 'FULL GYRO'));
    $('hudGyroBadge').textContent = snap.reverseGyro && snap.gyroMode !== 'off' ? gTxt + ' · REV' : gTxt;
    $('hudScopes').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.scope === snap.scopeId));
    $('btnTouchAds').classList.toggle('active', snap.adsActive);
    $('btnTouchCrouch').classList.toggle('pressed', snap.crouched);
  }

  function pauseGame() {
    if (state !== 'PLAYING') return;
    state = 'PAUSED';
    engine.setPaused(true);
    touchControls.classList.add('hidden');
    releaseLock();
    $('pauseRound').textContent = currentRound;
    $('pauseWeaponSelect').value = config.weaponId;
    $('pauseScopeSelect').value = config.scopeId;
    $('pauseGyroSelect').value = config.gyroMode;
    $('pauseSensSlider').value = Math.round(config.adsSens * 100);
    $('pauseSensLabel').textContent = Math.round(config.adsSens * 100) + '%';
    pauseOverlay.classList.remove('hidden');
  }

  function resumeGame() {
    if (state !== 'PAUSED') return;
    pauseOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    state = 'PLAYING';
    engine.setPaused(false);
    applyDeviceMode();
    lastFreeMouseX = null; lastFreeMouseY = null;
    requestLock();
  }

  function finishCurrentRound() {
    clearInterval(roundTimerId);
    clearInterval(hudIntervalId);
    state = currentRound < D.TOTAL_ROUNDS ? 'ROUND_SUMMARY' : 'FINAL_REPORT';
    touchControls.classList.add('hidden');
    releaseLock();
    A.playRoundEnd();

    const rStats = engine.stopRound();
    roundResults.push(rStats);

    if (currentRound < D.TOTAL_ROUNDS) {
      const hits = rStats.headshots + rStats.bodyshots;
      const acc = rStats.shotsFired > 0 ? Math.round((hits / rStats.shotsFired) * 100) : 0;
      $('rsRoundBadge').textContent = `ROUND ${currentRound} OF ${D.TOTAL_ROUNDS} COMPLETE`;
      $('rsTitle').textContent = acc >= 50 ? 'INSANE AIM!' : (acc >= 30 ? 'Solid Warm-up!' : 'Keep Grinding!');
      $('rsHs').textContent = rStats.headshots;
      $('rsBody').textContent = rStats.bodyshots;
      $('rsMiss').textContent = rStats.misses;
      $('rsAcc').textContent = acc + '%';
      $('rsNextNum').textContent = currentRound + 1;
      $('rsWeaponSelect').value = config.weaponId;
      $('rsScopeSelect').value = config.scopeId;
      $('btnNextRound').textContent = `START ROUND ${currentRound + 1} (2:00)`;
      showOnly(roundSummaryOverlay);
    } else {
      showFinalReport();
    }
  }

  function showFinalReport() {
    state = 'FINAL_REPORT';
    const agg = R.aggregateRounds(roundResults);
    lastAggReport = agg;
    R.saveHistory(agg, config);
    updateProfileUI();

    const pName = (config.playerName || 'Soldier').trim();
    $('repMeta').textContent = `${pName} · ${D.getMap(config.mapId).name} · ${D.getMode(config.modeId).name} · ${D.getWeapon(config.weaponId).name} (${D.getScope(config.scopeId).label})`;
    $('repRankName').textContent = agg.rank.name;
    $('repRankName').style.color = agg.rank.color;
    $('repRankBadge').style.borderColor = agg.rank.color;
    $('repRankBadge').style.background = agg.rank.bg;
    $('repTotalScore').textContent = `Total Score: ${agg.score}`;

    $('repHs').textContent = agg.headshots; $('repHsSub').textContent = `${agg.hsRate}% Headshot Rate`;
    $('repBody').textContent = agg.bodyshots; $('repBodySub').textContent = `${agg.bodyOfTotal}% of total shots`;
    $('repMiss').textContent = agg.misses; $('repMissSub').textContent = `${agg.missOfTotal}% miss rate`;
    $('repAcc').textContent = agg.accuracy + '%'; $('repKillsSub').textContent = `${agg.kills} Eliminations`;

    $('repDonutWrap').innerHTML = R.renderDonutSVG(agg);
    R.drawHeatmap($('heatmapCanvas'), agg.heatmap);

    $('repShots').textContent = agg.totalShots;
    $('repDmg').textContent = agg.damage;
    $('repTrack').textContent = agg.trackUptime + '%';
    $('repTtk').textContent = agg.avgReaction > 0 ? agg.avgReaction + ' ms' : '—';
    $('repStreak').textContent = agg.bestStreak;
    $('repGyro').textContent = config.gyroMode === 'off' ? 'NON-GYRO' : (config.gyroMode.toUpperCase() + (config.reverseGyro ? ' (REV)' : ''));

    $('repTableBody').innerHTML = agg.rounds.map((r) => {
      const hits = r.headshots + r.bodyshots;
      const acc = r.shotsFired > 0 ? Math.round((hits / r.shotsFired) * 100) : 0;
      return `
        <tr>
          <td><strong>Round ${r.round}</strong></td>
          <td>${D.getMode(r.mode).name}</td>
          <td>${D.getWeapon(r.weaponId).name} · ${D.getScope(r.scopeId).short}</td>
          <td class="c-amber">${r.headshots}</td>
          <td class="c-cyan">${r.bodyshots}</td>
          <td class="c-red">${r.misses}</td>
          <td class="c-green">${acc}%</td>
          <td>${r.score}</td>
        </tr>
      `;
    }).join('');

    $('repCoachTip').textContent = R.buildCoachTip(agg, config);
    showOnly(reportOverlay);
  }

  function backToLobby() {
    clearInterval(roundTimerId);
    clearInterval(hudIntervalId);
    touchControls.classList.add('hidden');
    releaseLock();
    engine.stopRound();
    engine.setLobbyPreview(true);
    state = 'LOBBY';
    renderMaps(); renderWeapons(); renderScopes(); renderModes(); syncSettingsUI(); updateProfileUI();
    showOnly(lobbyOverlay);
    updateRotateHint();
  }

  function openHistory() {
    const list = R.loadHistory();
    const el = $('historyBody');
    if (list.length === 0) {
      el.innerHTML = '<p class="modal-sub" style="padding:20px 0">Abhi koi session record nahi hai. Pehla 3-round set khelo!</p>';
    } else {
      el.innerHTML = list.map((h) => {
        const dt = new Date(h.ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        return `
          <div class="history-item">
            <div>
              <strong>${h.rank}</strong> · <span style="color:#cbd5e1">${h.mode}</span>
              <div style="font-size:10.5px;color:#94a3b8">${h.map} · ${h.weapon} (${h.scope}) · ${dt}</div>
            </div>
            <div style="text-align:right">
              <strong class="c-green">${h.accuracy}% ACC</strong>
              <div style="font-size:10.5px">
                <span class="c-amber">HS ${h.headshots}</span> · <span class="c-cyan">B ${h.bodyshots}</span> · <span class="c-red">M ${h.misses}</span>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
    historyOverlay.classList.remove('hidden');
  }

  // ------------------------------------------------------------------
  // Multi-Touch Mobile Controls
  // ------------------------------------------------------------------
  function bindTouchControls() {
    const joyBase = $('joyBase'), joyKnob = $('joyKnob');
    let joyTouchId = null, joyCenterX = 0;
    const maxR = 38;
    joyBase.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const rect = joyBase.getBoundingClientRect();
      joyCenterX = rect.left + rect.width * 0.5;
    }, { passive: false });
    joyBase.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          const dx = Math.max(-maxR, Math.min(maxR, t.clientX - joyCenterX));
          joyKnob.style.transform = `translateX(${dx}px)`;
          engine.setMoveInput(dx / maxR);
        }
      }
    }, { passive: false });
    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) { joyTouchId = null; joyKnob.style.transform = 'translateX(0px)'; engine.setMoveInput(0); }
      }
    };
    joyBase.addEventListener('touchend', endJoy);
    joyBase.addEventListener('touchcancel', endJoy);

    const aimZone = $('touchAimZone');
    let aimTouchId = null, lastAimX = 0, lastAimY = 0;
    aimZone.addEventListener('touchstart', (e) => {
      e.preventDefault(); A.ensureContext();
      if (aimTouchId === null) {
        const t = e.changedTouches[0];
        aimTouchId = t.identifier; lastAimX = t.clientX; lastAimY = t.clientY;
      }
    }, { passive: false });
    aimZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === aimTouchId) {
          engine.applyLookDelta((t.clientX - lastAimX) * 1.45, (t.clientY - lastAimY) * 1.45);
          lastAimX = t.clientX; lastAimY = t.clientY;
        }
      }
    }, { passive: false });
    const endAim = (e) => {
      for (const t of e.changedTouches) { if (t.identifier === aimTouchId) aimTouchId = null; }
    };
    aimZone.addEventListener('touchend', endAim);
    aimZone.addEventListener('touchcancel', endAim);

    const fireTouchIds = new Set();
    let rFireLast = null;
    function wireFireBtn(btn, allowDragAim) {
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault(); A.ensureContext();
        const t = e.changedTouches[0];
        fireTouchIds.add(t.identifier);
        btn.classList.add('pressed');
        engine.setMouseDown(true);
        if (allowDragAim) rFireLast = { id: t.identifier, x: t.clientX, y: t.clientY };
      }, { passive: false });
      if (allowDragAim) {
        btn.addEventListener('touchmove', (e) => {
          e.preventDefault();
          for (const t of e.changedTouches) {
            if (rFireLast && t.identifier === rFireLast.id) {
              engine.applyLookDelta((t.clientX - rFireLast.x) * 1.35, (t.clientY - rFireLast.y) * 1.35);
              rFireLast.x = t.clientX; rFireLast.y = t.clientY;
            }
          }
        }, { passive: false });
      }
      const endFire = (e) => {
        for (const t of e.changedTouches) {
          fireTouchIds.delete(t.identifier);
          if (rFireLast && t.identifier === rFireLast.id) rFireLast = null;
        }
        if (fireTouchIds.size === 0) engine.setMouseDown(false);
        btn.classList.remove('pressed');
      };
      btn.addEventListener('touchend', endFire);
      btn.addEventListener('touchcancel', endFire);
    }
    wireFireBtn($('btnTouchFireLeft'), false);
    wireFireBtn($('btnTouchFireRight'), true);

    $('btnTouchAds').addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (config.scopeId === 'hip') { config.scopeId = 'reddot'; engine.setScope('reddot'); }
      else engine.toggleAds();
      updateHud(engine.getHudSnapshot());
    }, { passive: false });
    $('btnTouchCrouch').addEventListener('touchstart', (e) => { e.preventDefault(); engine.toggleCrouch(); updateHud(engine.getHudSnapshot()); }, { passive: false });
    $('btnTouchReload').addEventListener('touchstart', (e) => { e.preventDefault(); engine.startReload(); }, { passive: false });
    $('btnTouchRecenter').addEventListener('touchstart', (e) => { e.preventDefault(); engine.recenterGyro(); }, { passive: false });
  }

  // ------------------------------------------------------------------
  // Event Wiring
  // ------------------------------------------------------------------
  function bindEvents() {
    // Profile
    $('btnProfile').addEventListener('click', () => {
      $('profileNameInput').value = config.playerName || 'Zollty Soldier';
      updateProfileUI();
      profileOverlay.classList.remove('hidden');
    });
    $('btnSaveProfile').addEventListener('click', () => {
      const v = $('profileNameInput').value.trim();
      if (v) config.playerName = v;
      savePrefs(); updateProfileUI();
      profileOverlay.classList.add('hidden');
    });
    $('btnCloseProfile').addEventListener('click', () => profileOverlay.classList.add('hidden'));

    // Settings
    $('btnSettings').addEventListener('click', () => { syncSettingsUI(); settingsOverlay.classList.remove('hidden'); });
    $('btnPauseSettings').addEventListener('click', () => { syncSettingsUI(); settingsOverlay.classList.remove('hidden'); });
    $('btnCloseSettings').addEventListener('click', () => settingsOverlay.classList.add('hidden'));

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = D.PRESETS[btn.dataset.preset];
        if (!p) return;
        config.gyroMode = p.gyroMode; config.adsSens = p.adsSens; config.gyroSens = p.gyroSens; config.holdAds = p.holdAds;
        engine.configure(config); savePrefs(); syncSettingsUI();
      });
    });

    $('gyroSeg').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.gyroMode = btn.dataset.gyro;
        engine.configure({ gyroMode: config.gyroMode });
        savePrefs(); syncSettingsUI();
      });
    });

    $('reverseGyroToggle').addEventListener('change', (e) => {
      config.reverseGyro = e.target.checked;
      engine.configure({ reverseGyro: config.reverseGyro });
      savePrefs(); syncSettingsUI();
    });

    $('adsSensSlider').addEventListener('input', (e) => {
      config.adsSens = Number(e.target.value) / 100;
      $('adsSensVal').textContent = e.target.value + '%';
      engine.configure({ adsSens: config.adsSens }); savePrefs();
    });
    $('gyroSensSlider').addEventListener('input', (e) => {
      config.gyroSens = Number(e.target.value);
      $('gyroSensVal').textContent = e.target.value + '%';
      engine.configure({ gyroSens: config.gyroSens }); savePrefs();
    });
    $('holdAdsToggle').addEventListener('change', (e) => {
      config.holdAds = e.target.checked; engine.configure({ holdAds: config.holdAds }); savePrefs();
    });

    $('gfxSeg').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.graphics = btn.dataset.gfx;
        engine.configure({ graphics: config.graphics });
        savePrefs(); syncSettingsUI();
      });
    });

    $('volSlider').addEventListener('input', (e) => {
      config.volume = Number(e.target.value);
      $('volVal').textContent = config.volume + '%';
      A.setVolume(config.volume / 100);
      if (config.volume === 0) A.setMuted(true); else A.setMuted(false);
      $('btnHudMute').textContent = config.volume === 0 ? '🔇' : '🔊';
      savePrefs();
    });

    $('brightSlider').addEventListener('input', (e) => {
      config.brightness = Number(e.target.value);
      $('brightVal').textContent = config.brightness + '%';
      canvas.style.filter = `brightness(${config.brightness}%)`;
      savePrefs();
    });

    $('colorSwatches').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.crosshairColor = btn.dataset.color;
        engine.configure({ crosshairColor: config.crosshairColor }); savePrefs(); syncSettingsUI();
      });
    });

    $('btnDeviceMode').addEventListener('click', () => { mobileMode = !mobileMode; rotateDismissed = false; applyDeviceMode(); });
    $('btnEditControls').addEventListener('click', openControlEditor);
    $('btnResetControls').addEventListener('click', () => {
      ctrlLayout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
      saveLayout(); applyLayoutToHud();
      $('btnResetControls').textContent = '✓ Reset Done';
      setTimeout(() => $('btnResetControls').textContent = '↺ Reset Layout', 1200);
    });

    // Control Editor Toolbar
    $('edSizeSlider').addEventListener('input', (e) => {
      const cfg = draftLayout[selectedCtrlKey]; if (!cfg) return;
      cfg.scale = Number(e.target.value) / 100;
      $('edSizeVal').textContent = e.target.value + '%';
      const el = $('editorStage').querySelector(`[data-key="${selectedCtrlKey}"]`);
      if (el) el.style.setProperty('--ctrl-scale', cfg.scale);
    });
    $('edOpacitySlider').addEventListener('input', (e) => {
      const cfg = draftLayout[selectedCtrlKey]; if (!cfg) return;
      cfg.opacity = Number(e.target.value) / 100;
      $('edOpacityVal').textContent = e.target.value + '%';
      const el = $('editorStage').querySelector(`[data-key="${selectedCtrlKey}"]`);
      if (el) el.style.setProperty('--ctrl-opacity', cfg.opacity);
    });
    $('btnEdReset').addEventListener('click', () => {
      draftLayout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
      renderEditorItems();
    });
    $('btnEdCancel').addEventListener('click', () => {
      controlEditor.classList.add('hidden');
      settingsOverlay.classList.remove('hidden');
    });
    $('btnEdSave').addEventListener('click', () => {
      ctrlLayout = JSON.parse(JSON.stringify(draftLayout));
      saveLayout(); applyLayoutToHud();
      controlEditor.classList.add('hidden');
      settingsOverlay.classList.remove('hidden');
    });

    $('btnDismissRotate').addEventListener('click', () => { rotateDismissed = true; rotateHint.classList.add('hidden'); });
    window.addEventListener('resize', updateRotateHint);
    window.addEventListener('orientationchange', updateRotateHint);

    $('btnHudMute').addEventListener('click', () => {
      const m = !A.isMuted();
      A.setMuted(m);
      $('btnHudMute').textContent = m ? '🔇' : '🔊';
    });

    $('btnStart').addEventListener('click', startNewSession);
    $('btnHistory').addEventListener('click', openHistory);
    $('btnCloseHistory').addEventListener('click', () => historyOverlay.classList.add('hidden'));
    $('btnHudPause').addEventListener('click', pauseGame);
    $('btnResume').addEventListener('click', resumeGame);
    $('btnRestartRound').addEventListener('click', () => { pauseOverlay.classList.add('hidden'); startNewSession(); });
    $('btnQuitLobby').addEventListener('click', backToLobby);

    $('pauseWeaponSelect').addEventListener('change', (e) => { config.weaponId = e.target.value; engine.setWeapon(config.weaponId); savePrefs(); });
    $('pauseScopeSelect').addEventListener('change', (e) => { config.scopeId = e.target.value; engine.setScope(config.scopeId); savePrefs(); });
    $('pauseGyroSelect').addEventListener('change', (e) => { config.gyroMode = e.target.value; engine.configure({ gyroMode: config.gyroMode }); savePrefs(); });
    $('pauseSensSlider').addEventListener('input', (e) => { config.adsSens = Number(e.target.value) / 100; $('pauseSensLabel').textContent = e.target.value + '%'; engine.configure({ adsSens: config.adsSens }); savePrefs(); });

    $('rsWeaponSelect').addEventListener('change', (e) => { config.weaponId = e.target.value; engine.configure({ weaponId: config.weaponId }); savePrefs(); });
    $('rsScopeSelect').addEventListener('change', (e) => { config.scopeId = e.target.value; engine.configure({ scopeId: config.scopeId }); savePrefs(); });
    $('btnNextRound').addEventListener('click', () => beginRoundCountdown(currentRound + 1));
    $('btnRsLobby').addEventListener('click', backToLobby);

    const showReportToast = (msg) => {
      const t = $('reportToast'); if (!t) return;
      t.textContent = msg; t.classList.remove('hidden');
      setTimeout(() => t.classList.add('hidden'), 3200);
    };
    $('btnDownloadCard').addEventListener('click', () => { if (lastAggReport) showReportToast(R.downloadShareCard(lastAggReport, config)); });
    $('btnShareCard').addEventListener('click', () => { if (lastAggReport) showReportToast(R.shareReportCard(lastAggReport, config)); });
    $('btnPlayAgain').addEventListener('click', startNewSession);
    $('btnReportLobby').addEventListener('click', backToLobby);

    $('hudScopes').querySelectorAll('button').forEach((btn) => {
      const sel = (e) => { e.stopPropagation(); config.scopeId = btn.dataset.scope; engine.setScope(config.scopeId); updateHud(engine.getHudSnapshot()); };
      btn.addEventListener('click', sel);
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); sel(e); }, { passive: false });
    });

    canvas.addEventListener('mousedown', (e) => {
      if (state !== 'PLAYING' || mobileMode) return;
      A.ensureContext();
      if (!isPointerLocked()) requestLock();
      if (e.button === 0) engine.setMouseDown(true);
      else if (e.button === 2) { if (config.holdAds) engine.toggleAds(true); else engine.toggleAds(); updateHud(engine.getHudSnapshot()); }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) engine.setMouseDown(false);
      if (e.button === 2 && config.holdAds) { engine.toggleAds(false); updateHud(engine.getHudSnapshot()); }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (state !== 'PLAYING' || mobileMode) return;
      if (isPointerLocked()) engine.applyLookDelta(e.movementX || 0, e.movementY || 0);
      else {
        if (lastFreeMouseX !== null && lastFreeMouseY !== null) engine.applyLookDelta((e.clientX - lastFreeMouseX) * 1.4, (e.clientY - lastFreeMouseY) * 1.4);
        lastFreeMouseX = e.clientX; lastFreeMouseY = e.clientY;
      }
    });

    let wasLocked = false;
    document.addEventListener('pointerlockchange', () => {
      const lockedNow = isPointerLocked();
      if (!mobileMode) lockHint.classList.toggle('hidden', lockedNow || state !== 'PLAYING');
      if (wasLocked && !lockedNow && state === 'PLAYING') pauseGame();
      wasLocked = lockedNow;
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (state === 'PLAYING') pauseGame();
        else if (state === 'PAUSED' && settingsOverlay.classList.contains('hidden')) resumeGame();
        return;
      }
      if (state !== 'PLAYING') return;
      engine.setKey(e.code, true);
      if (e.code === 'Digit1') { config.scopeId = 'hip'; engine.setScope('hip'); updateHud(engine.getHudSnapshot()); }
      if (e.code === 'Digit2') { config.scopeId = 'reddot'; engine.setScope('reddot'); updateHud(engine.getHudSnapshot()); }
      if (e.code === 'Digit3') { config.scopeId = '3x'; engine.setScope('3x'); updateHud(engine.getHudSnapshot()); }
      if (e.code === 'Digit4') { config.scopeId = '4x'; engine.setScope('4x'); updateHud(engine.getHudSnapshot()); }
      if (e.code === 'KeyG') {
        const order = ['off', 'ads', 'full'];
        config.gyroMode = order[(order.indexOf(config.gyroMode) + 1) % order.length];
        engine.configure({ gyroMode: config.gyroMode }); savePrefs(); updateHud(engine.getHudSnapshot());
      }
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => engine.setKey(e.code, false));

    bindTouchControls();
  }

  // Boot
  populateDropdowns();
  renderMaps();
  renderWeapons();
  renderScopes();
  renderModes();
  syncSettingsUI();
  updateProfileUI();
  applyVisualSettings();
  bindEvents();
  applyDeviceMode();
  engine.configure(config);
  engine.init();
})();
