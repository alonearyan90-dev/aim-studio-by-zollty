/* ============================================================================
   Aim STudio by zollty — BGMI Final Report, Heatmap, History & PNG Share Card
   ============================================================================ */
window.AS_REPORT = (function () {
  const D = window.AS_DATA;
  const STORAGE_KEY = 'aim_studio_zollty_history_v2';

  function aggregateRounds(rounds) {
    const agg = {
      rounds, totalShots: 0, headshots: 0, bodyshots: 0, misses: 0,
      kills: 0, damage: 0, score: 0, bestStreak: 0,
      reactionTimes: [], trackOn: 0, trackTotal: 0, heatmap: []
    };
    for (const r of rounds) {
      agg.totalShots += r.shotsFired || 0;
      agg.headshots += r.headshots || 0;
      agg.bodyshots += r.bodyshots || 0;
      agg.misses += r.misses || 0;
      agg.kills += r.kills || 0;
      agg.damage += r.damage || 0;
      agg.score += r.score || 0;
      if ((r.bestStreak || 0) > agg.bestStreak) agg.bestStreak = r.bestStreak;
      if (r.reactionTimes) agg.reactionTimes.push(...r.reactionTimes);
      agg.trackOn += r.trackFramesOn || 0;
      agg.trackTotal += r.trackFramesTotal || 0;
      if (r.heatmap) agg.heatmap.push(...r.heatmap);
    }
    const hits = agg.headshots + agg.bodyshots;
    agg.hits = hits;
    agg.accuracy = agg.totalShots > 0 ? Math.round((hits / agg.totalShots) * 1000) / 10 : 0;
    agg.hsRate = hits > 0 ? Math.round((agg.headshots / hits) * 1000) / 10 : 0;
    agg.bodyOfTotal = agg.totalShots > 0 ? Math.round((agg.bodyshots / agg.totalShots) * 1000) / 10 : 0;
    agg.missOfTotal = agg.totalShots > 0 ? Math.round((agg.misses / agg.totalShots) * 1000) / 10 : 0;
    agg.avgReaction = agg.reactionTimes.length > 0
      ? Math.round(agg.reactionTimes.reduce((a, b) => a + b, 0) / agg.reactionTimes.length)
      : 0;
    agg.trackUptime = agg.trackTotal > 0 ? Math.round((agg.trackOn / agg.trackTotal) * 100) : 0;
    agg.rank = D.getRank(agg.score, agg.accuracy);
    return agg;
  }

  function buildCoachTip(agg, cfg) {
    if (agg.accuracy < 28) {
      return 'Accuracy thodi low hai — ADS / Gyro sensitivity 10–15% kam karo aur crouch karke spray control practice karo.';
    }
    if (agg.hsRate < 26 && agg.hits > 10) {
      return 'Body shots zyada lag rahe hain. Crosshair placement ko hamesha enemy ke Level 3 helmet (head level) par rakho!';
    }
    if (cfg.modeId === 'car' || cfg.modeId === 'mixed') {
      if (agg.trackUptime < 30) {
        return 'Car Tracing mein gadi ke thoda aage lead aim rakho aur smooth wrist/gyro pan se driver ko beam karo!';
      }
      return 'Zabardast vehicle tracking (' + agg.trackUptime + '%) — BGMI classic car sprays ke liye ready!';
    }
    if (agg.accuracy >= 55) {
      return 'Conqueror level spray control! Ab 3x/4x scope aur Beryl M762 ya DP-28 par try karo.';
    }
    return 'Roz sirf 1 set (3 rounds × 2 min) khelo — 1 week mein BGMI close-range jiggle & sprays wapas sharp ho jayenge!';
  }

  function renderDonutSVG(agg) {
    const total = Math.max(1, agg.headshots + agg.bodyshots + agg.misses);
    const r = 56, c = 2 * Math.PI * r;
    const hsLen = (agg.headshots / total) * c;
    const bodyLen = (agg.bodyshots / total) * c;
    const missLen = (agg.misses / total) * c;
    return `
      <svg viewBox="0 0 150 150" class="report-donut">
        <circle cx="75" cy="75" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="16"></circle>
        <circle cx="75" cy="75" r="${r}" fill="none" stroke="#ff4655" stroke-width="16"
          stroke-dasharray="${missLen} ${c}" stroke-dashoffset="${-(hsLen + bodyLen)}" transform="rotate(-90 75 75)"></circle>
        <circle cx="75" cy="75" r="${r}" fill="none" stroke="#22d3ee" stroke-width="16"
          stroke-dasharray="${bodyLen} ${c}" stroke-dashoffset="${-hsLen}" transform="rotate(-90 75 75)"></circle>
        <circle cx="75" cy="75" r="${r}" fill="none" stroke="#fbbf24" stroke-width="16"
          stroke-dasharray="${hsLen} ${c}" stroke-dashoffset="0" transform="rotate(-90 75 75)"></circle>
        <text x="75" y="70" text-anchor="middle" fill="#f8fafc" font-size="22" font-weight="800">${agg.accuracy}%</text>
        <text x="75" y="88" text-anchor="middle" fill="#94a3b8" font-size="9" font-weight="700" letter-spacing="1">ACCURACY</text>
      </svg>
    `;
  }

  function drawHeatmap(canvas, heatmapPoints) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 20; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    const cx = w * 0.5;
    ctx.fillStyle = 'rgba(30,41,59,0.85)';
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, h * 0.2, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(cx - 34, h * 0.32, 68, 78, 10); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(cx - 30, h * 0.68, 25, 62, 6); ctx.roundRect(cx + 5, h * 0.68, 25, 62, 6); ctx.fill(); ctx.stroke();

    for (const p of heatmapPoints.slice(-220)) {
      const px = cx + p.x * (w * 0.42);
      const py = h * 0.5 + p.y * (h * 0.42);
      ctx.fillStyle = p.type === 'head' ? 'rgba(251,191,36,0.9)' : (p.type === 'body' ? 'rgba(34,211,238,0.8)' : 'rgba(255,70,85,0.55)');
      ctx.beginPath(); ctx.arc(px, py, p.type === 'head' ? 3.8 : 3.0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function saveHistory(agg, cfg) {
    try {
      const list = loadHistory();
      list.unshift({
        ts: Date.now(),
        map: D.getMap(cfg.mapId).name,
        mode: D.getMode(cfg.modeId).name,
        weapon: D.getWeapon(cfg.weaponId).name,
        scope: D.getScope(cfg.scopeId).short,
        gyro: cfg.gyroMode,
        score: agg.score,
        headshots: agg.headshots,
        bodyshots: agg.bodyshots,
        misses: agg.misses,
        accuracy: agg.accuracy,
        hsRate: agg.hsRate,
        rank: agg.rank.name
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
    } catch (e) { /* ignore */ }
  }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch (e) { return []; }
  }

  function buildReportCanvas(agg, cfg) {
    const c = document.createElement('canvas');
    c.width = 960; c.height = 540;
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 960, 540);
    bg.addColorStop(0, '#0b101b'); bg.addColorStop(1, '#141e30');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = '#f5a623'; ctx.fillRect(0, 0, 960, 6);

    ctx.fillStyle = '#f5a623'; ctx.font = '800 34px system-ui,sans-serif';
    ctx.fillText('Aim STudio by zollty', 48, 68);
    ctx.fillStyle = '#94a3b8'; ctx.font = '600 15px system-ui,sans-serif';
    const pName = (cfg && cfg.playerName) ? cfg.playerName : 'Soldier';
    ctx.fillText(
      `PLAYER: ${pName.toUpperCase()}  ·  3 ROUNDS × 2 MIN  ·  ${D.getMode(cfg.modeId).name.toUpperCase()}  ·  ${D.getMap(cfg.mapId).name.toUpperCase()}`,
      48, 98
    );

    ctx.fillStyle = agg.rank.bg; ctx.strokeStyle = agg.rank.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(690, 38, 222, 66, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = agg.rank.color; ctx.textAlign = 'center'; ctx.font = '800 20px system-ui,sans-serif';
    ctx.fillText(agg.rank.name, 801, 70);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '700 12px system-ui,sans-serif';
    ctx.fillText(`SCORE: ${agg.score}`, 801, 92);
    ctx.textAlign = 'left';

    const cards = [
      { label: 'HEADSHOTS', val: agg.headshots, sub: `${agg.hsRate}% HS Rate`, color: '#fbbf24' },
      { label: 'BODY SHOTS', val: agg.bodyshots, sub: `${agg.bodyOfTotal}% of Total`, color: '#22d3ee' },
      { label: 'MISSED SHOTS', val: agg.misses, sub: `${agg.missOfTotal}% Miss Rate`, color: '#ff4655' },
      { label: 'ACCURACY', val: agg.accuracy + '%', sub: `${agg.kills} Eliminations`, color: '#4ade80' }
    ];
    cards.forEach((k, idx) => {
      const x = 48 + idx * 222, y = 148;
      ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x, y, 200, 140, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = k.color; ctx.fillRect(x, y, 200, 4);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 12px system-ui,sans-serif'; ctx.fillText(k.label, x + 20, y + 36);
      ctx.fillStyle = '#f8fafc'; ctx.font = '800 44px system-ui,sans-serif'; ctx.fillText(String(k.val), x + 20, y + 92);
      ctx.fillStyle = k.color; ctx.font = '600 14px system-ui,sans-serif'; ctx.fillText(k.sub, x + 20, y + 120);
    });

    ctx.fillStyle = '#94a3b8'; ctx.font = '700 12px system-ui,sans-serif';
    ctx.fillText('ROUND-BY-ROUND BREAKDOWN', 48, 336);
    agg.rounds.forEach((r, i) => {
      const y = 354 + i * 44;
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.beginPath(); ctx.roundRect(48, y, 864, 34, 8); ctx.fill();
      const acc = r.shotsFired > 0 ? Math.round(((r.headshots + r.bodyshots) / r.shotsFired) * 100) : 0;
      ctx.fillStyle = '#f8fafc'; ctx.font = '700 14px system-ui,sans-serif';
      ctx.fillText(`ROUND ${r.round}  (${D.getMode(r.mode).name})`, 66, y + 22);
      ctx.fillStyle = '#fbbf24'; ctx.fillText(`HS: ${r.headshots}`, 370, y + 22);
      ctx.fillStyle = '#22d3ee'; ctx.fillText(`BODY: ${r.bodyshots}`, 490, y + 22);
      ctx.fillStyle = '#ff4655'; ctx.fillText(`MISS: ${r.misses}`, 620, y + 22);
      ctx.fillStyle = '#4ade80'; ctx.fillText(`ACC: ${acc}%`, 750, y + 22);
      ctx.fillStyle = '#e2e8f0'; ctx.fillText(`${r.score}`, 855, y + 22);
    });

    ctx.fillStyle = '#64748b'; ctx.font = '600 13px system-ui,sans-serif';
    ctx.fillText('Made with ❤️  ·  Please support on YouTube: Zollty Playz  ·  Aim STudio by zollty', 48, 512);
    return c;
  }

  function downloadShareCard(agg, cfg) {
    const c = buildReportCanvas(agg, cfg);
    const fileName = `Aim-STudio-by-zollty-${agg.rank.name.replace(/\s+/g, '-')}-${agg.score}.png`;
    const dataUrl = c.toDataURL('image/png');

    // Inside Android APK: save directly into Gallery → Pictures/AimSTudio!
    if (window.AndroidBridge && typeof window.AndroidBridge.saveReportPng === 'function') {
      const ok = window.AndroidBridge.saveReportPng(dataUrl, fileName);
      return ok ? 'Saved to Gallery → Pictures/AimSTudio ✅' : 'Could not save report PNG';
    }

    // Standard browsers (Android Chrome / iOS Safari / PC): Blob download works reliably!
    if (c.toBlob) {
      c.toBlob((blob) => {
        if (!blob) {
          const a = document.createElement('a');
          a.download = fileName; a.href = dataUrl; a.click();
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.download = fileName;
        a.href = url;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, 'image/png');
    } else {
      const a = document.createElement('a');
      a.download = fileName; a.href = dataUrl; a.click();
    }
    return 'Report PNG downloading ✅';
  }

  function shareReportCard(agg, cfg) {
    const c = buildReportCanvas(agg, cfg);
    const fileName = `Aim-STudio-by-zollty-${agg.rank.name.replace(/\s+/g, '-')}-${agg.score}.png`;
    const dataUrl = c.toDataURL('image/png');

    if (window.AndroidBridge && typeof window.AndroidBridge.shareReportPng === 'function') {
      const ok = window.AndroidBridge.shareReportPng(dataUrl, fileName);
      return ok ? 'Opening Share Sheet...' : 'Share failed';
    }

    if (navigator.share && c.toBlob) {
      c.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ title: 'Aim STudio by zollty', text: `My BGMI Aim Report: ${agg.rank.name} (${agg.accuracy}% ACC)`, files: [file] });
          } catch (e) { /* cancelled */ }
        } else {
          downloadShareCard(agg, cfg);
        }
      }, 'image/png');
      return 'Opening Share...';
    }

    return downloadShareCard(agg, cfg);
  }

  function getBestRankFromHistory() {
    const list = loadHistory();
    if (!list.length) {
      return { name: 'UNRANKED', color: '#94a3b8', bg: 'rgba(148,163,184,0.16)', bestScore: 0 };
    }
    let best = list[0];
    for (const h of list) {
      if ((h.score || 0) > (best.score || 0)) best = h;
    }
    const r = D.getRank(best.score || 0, best.accuracy || 0);
    return { ...r, bestScore: best.score || 0 };
  }

  return { aggregateRounds, buildCoachTip, renderDonutSVG, drawHeatmap, saveHistory, loadHistory, getBestRankFromHistory, downloadShareCard, shareReportCard };
})();
