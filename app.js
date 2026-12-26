'use strict';

(() => {
  const STORAGE_KEY = 'blind-tempo:prefs:v1';
  const PERFECT_MS = 50;
  const DEBOUNCE_MS = 110;
  const VALID_MODES = ['blind', 'relay', 'beat'];
  const VALID_BLIND_TARGETS = [3, 5, 10, 15];
  const VALID_RELAY_TARGETS = [10, 15, 20, 30];
  const VALID_BPMS = [80, 100, 120, 140];
  const VALID_CUES = ['audio', 'visual'];
  const VALID_ROUNDS = [1, 2];
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const DEFAULT_PREFS = {
    lang: null,
    mode: 'blind',
    blindTarget: 10,
    relayTarget: 15,
    relayPlayers: 4,
    bpm: 100,
    beatPlayers: 4,
    beatRounds: 1,
    beatCue: 'audio',
    fakeHeart: false,
    sound: true,
    haptics: true
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_PREFS);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return Object.assign({}, DEFAULT_PREFS);
      }
      const p = Object.assign({}, DEFAULT_PREFS);
      if (typeof parsed.lang === 'string' && Object.hasOwn(messages, parsed.lang)) p.lang = parsed.lang;
      if (VALID_MODES.includes(parsed.mode)) p.mode = parsed.mode;
      if (VALID_BLIND_TARGETS.includes(Number(parsed.blindTarget))) p.blindTarget = Number(parsed.blindTarget);
      if (VALID_RELAY_TARGETS.includes(Number(parsed.relayTarget))) p.relayTarget = Number(parsed.relayTarget);
      if (Number.isInteger(parsed.relayPlayers) && parsed.relayPlayers >= 2 && parsed.relayPlayers <= 8) p.relayPlayers = parsed.relayPlayers;
      if (VALID_BPMS.includes(Number(parsed.bpm))) p.bpm = Number(parsed.bpm);
      if (Number.isInteger(parsed.beatPlayers) && parsed.beatPlayers >= 2 && parsed.beatPlayers <= 8) p.beatPlayers = parsed.beatPlayers;
      if (VALID_ROUNDS.includes(Number(parsed.beatRounds))) p.beatRounds = Number(parsed.beatRounds);
      if (VALID_CUES.includes(parsed.beatCue)) p.beatCue = parsed.beatCue;
      if (typeof parsed.fakeHeart === 'boolean') p.fakeHeart = parsed.fakeHeart;
      if (typeof parsed.sound === 'boolean') p.sound = parsed.sound;
      if (typeof parsed.haptics === 'boolean') p.haptics = parsed.haptics;
      return p;
    } catch {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch { /* Private mode or quota full */ }
  }

  const prefs = loadPrefs();

  // State machine
  let lang = 'en';
  let phase = 'ready'; // 'ready' | 'running-visible' | 'running-blackout' | 'running-cue' | 'running-silent' | 'reveal' | 'tape'
  let blindRecords = []; // [{ index, name, targetMs, actualMs, deltaMs, perfect, fakeHeart }]
  let lastBlindResult = null;
  let lastRelayResult = null;
  let lastBeatResult = null;
  let lastSummaryText = '';

  // Active run runtime
  let runStart = 0;
  let calibMs = 3000;
  let lastTapAt = 0;
  let relaySplits = [];
  let beatStartAt = 0;
  let beatIntervalMs = 600;
  let beatTaps = [];
  let rafId = null;
  let heartbeatTimer = null;
  let beatTimers = [];
  let scheduledOscs = [];
  let flashTimer = null;
  let toastTimer = null;
  let toastHideTimer = null;
  let resetConfirmTimer = null;
  let resetConfirmBtn = null;
  let heartStep = 0;

  // Exposed for site.js update guard
  window.isSessionActive = () =>
    phase === 'running-visible' || phase === 'running-blackout' ||
    phase === 'running-cue' || phase === 'running-silent';

  // DOM helpers
  const $ = id => document.getElementById(id);
  const dom = {
    appTitle: $('appTitle'),
    version: $('version'),
    soundToggle: $('soundToggle'),
    soundIconOn: $('soundIconOn'),
    soundIconOff: $('soundIconOff'),
    shareBtn: $('shareBtn'),
    shareLabel: $('shareLabel'),
    helpBtn: $('help'),
    modeTabs: $('modeTabs'),
    tabBlind: $('tabBlind'),
    tabRelay: $('tabRelay'),
    tabBeat: $('tabBeat'),
    readyPanel: $('readyPanel'),
    dialEyebrow: $('dialEyebrow'),
    dialValue: $('dialValue'),
    dialHint: $('dialHint'),
    blindControls: $('blindControls'),
    relayControls: $('relayControls'),
    beatControls: $('beatControls'),
    targetLabel: $('targetLabel'),
    blindTargets: $('blindTargets'),
    playerNameLabel: $('playerNameLabel'),
    playerNameInput: $('playerNameInput'),
    heartLabel: $('heartLabel'),
    heartToggle: $('heartToggle'),
    heartToggleText: $('heartToggleText'),
    relayTargetLabel: $('relayTargetLabel'),
    relayTargets: $('relayTargets'),
    relayPlayersLabel: $('relayPlayersLabel'),
    relayMinus: $('relayMinus'),
    relayCount: $('relayCount'),
    relayPlus: $('relayPlus'),
    bpmLabel: $('bpmLabel'),
    beatBpms: $('beatBpms'),
    beatPlayersLabel: $('beatPlayersLabel'),
    beatMinus: $('beatMinus'),
    beatCount: $('beatCount'),
    beatPlus: $('beatPlus'),
    cueLabel: $('cueLabel'),
    beatCues: $('beatCues'),
    roundsLabel: $('roundsLabel'),
    beatRounds: $('beatRounds'),
    beatMuteNotice: $('beatMuteNotice'),
    startBtn: $('startBtn'),
    startBtnLabel: $('startBtnLabel'),
    startBtnSub: $('startBtnSub'),
    readyFoot: $('readyFoot'),
    viewTapeReadyBtn: $('viewTapeReadyBtn'),
    clearRoundReadyBtn: $('clearRoundReadyBtn'),
    revealPanel: $('revealPanel'),
    revealWho: $('revealWho'),
    revealStamp: $('revealStamp'),
    revealCaption: $('revealCaption'),
    revealTime: $('revealTime'),
    revealDelta: $('revealDelta'),
    revealTag: $('revealTag'),
    revealMiniTape: $('revealMiniTape'),
    nextPlayerNameInput: $('nextPlayerNameInput'),
    nextPlayerBtn: $('nextPlayerBtn'),
    nextPlayerBtnLabel: $('nextPlayerBtnLabel'),
    nextPlayerBtnSub: $('nextPlayerBtnSub'),
    showTapeBtn: $('showTapeBtn'),
    retryRoundBtn: $('retryRoundBtn'),
    tapePanel: $('tapePanel'),
    tapeTitle: $('tapeTitle'),
    tapeTimestamp: $('tapeTimestamp'),
    tapeSubtitle: $('tapeSubtitle'),
    receiptKpis: $('receiptKpis'),
    tapeChartTitle: $('tapeChartTitle'),
    tapeSvgHost: $('tapeSvgHost'),
    tapeLegend: $('tapeLegend'),
    tapeList: $('tapeList'),
    tapeVersion: $('tapeVersion'),
    tapeAgainBtn: $('tapeAgainBtn'),
    copySummaryBtn: $('copySummaryBtn'),
    copySummaryLabel: $('copySummaryLabel'),
    tapeShareBtn: $('tapeShareBtn'),
    tapeShareLabel: $('tapeShareLabel'),
    tapeAddPlayerBtn: $('tapeAddPlayerBtn'),
    blindStage: $('blindStage'),
    blindPulseRing: $('blindPulseRing'),
    blindPhase: $('blindPhase'),
    cancelRunBtn: $('cancelRunBtn'),
    blindClock: $('blindClock'),
    beatLampWrap: $('beatLampWrap'),
    beatLamp: $('beatLamp'),
    beatDots: $('beatDots'),
    blindPrompt: $('blindPrompt'),
    blindSub: $('blindSub'),
    blindFlash: $('blindFlash'),
    copyDialog: $('copyDialog'),
    copyDialogTitle: $('copyDialogTitle'),
    copyDialogHint: $('copyDialogHint'),
    copyDialogText: $('copyDialogText'),
    copyDialogDone: $('copyDialogDone'),
    helpDialog: $('helpDialog'),
    helpIntroTitle: $('helpIntroTitle'),
    helpBlind: $('helpBlind'),
    helpRelay: $('helpRelay'),
    helpBeat: $('helpBeat'),
    helpPrivacy: $('helpPrivacy'),
    settingsTitle: $('settingsTitle'),
    language: $('language'),
    soundLabel: $('soundLabel'),
    soundSettingBtn: $('soundSettingBtn'),
    hapticsLabel: $('hapticsLabel'),
    hapticsSettingBtn: $('hapticsSettingBtn'),
    installTitle: $('installTitle'),
    toast: $('toast')
  };

  // Language helpers
  function fmt(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars && vars[k] !== undefined ? String(vars[k]) : '');
  }

  function resolveInitialLanguage() {
    try {
      const qs = new URLSearchParams(location.search).get('lang');
      const fromUrl = matchLanguage(qs);
      if (fromUrl) return fromUrl;
    } catch { /* ignore */ }
    if (prefs.lang && Object.hasOwn(messages, prefs.lang)) return prefs.lang;
    return detectLanguage(navigator.languages, navigator.language);
  }

  function tr() {
    return getUI(lang);
  }

  function sys() {
    return messages[lang] || messages.en;
  }

  function applyLanguage() {
    const s = sys();
    const t = tr();
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = s.appName || t.pageTitle;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', t.pageDesc);

    dom.appTitle.textContent = s.appName || t.pageTitle;
    if (typeof RELEASE === 'string') {
      dom.version.textContent = RELEASE;
      dom.tapeVersion.textContent = RELEASE;
    }

    for (const el of document.querySelectorAll('[data-text]')) {
      const key = el.dataset.text;
      if (s[key] !== undefined) el.textContent = s[key];
    }

    dom.helpBtn.setAttribute('aria-label', s.help);
    const closeBtn = $('close');
    if (closeBtn) closeBtn.setAttribute('aria-label', s.close);
    const copyClose = $('copyDialogClose');
    if (copyClose) copyClose.setAttribute('aria-label', s.close);
    dom.shareBtn.setAttribute('aria-label', s.share);
    dom.modeTabs.setAttribute('aria-label', t.modeAria);

    dom.tabBlind.textContent = t.modeBlind;
    dom.tabRelay.textContent = t.modeRelay;
    dom.tabBeat.textContent = t.modeBeat;

    dom.targetLabel.textContent = t.targetLabel;
    dom.relayTargetLabel.textContent = t.targetLabel;
    dom.playerNameLabel.textContent = t.playerNameLabel;
    dom.playerNameInput.placeholder = t.playerNamePlaceholder;
    dom.heartLabel.textContent = t.heartLabel;
    dom.relayPlayersLabel.textContent = t.playersLabel;
    dom.beatPlayersLabel.textContent = t.playersLabel;
    dom.bpmLabel.textContent = t.bpmLabel;
    dom.cueLabel.textContent = t.cueLabel;
    dom.roundsLabel.textContent = t.roundsLabel;

    dom.beatCues.querySelectorAll('[data-cue]').forEach(btn => {
      btn.textContent = btn.dataset.cue === 'audio' ? t.cueAudio : t.cueVisual;
    });
    dom.beatRounds.querySelectorAll('[data-rounds]').forEach(btn => {
      btn.textContent = fmt(t.roundUnit, { n: btn.dataset.rounds });
    });

    dom.startBtnSub.textContent = t.spaceHint;
    if (dom.nextPlayerBtnSub) dom.nextPlayerBtnSub.textContent = t.spaceHint;
    dom.cancelRunBtn.textContent = t.cancel;
    dom.copySummaryLabel.textContent = t.copySummary;
    dom.helpIntroTitle.textContent = t.helpIntroTitle;
    dom.helpBlind.textContent = t.helpBlind;
    dom.helpRelay.textContent = t.helpRelay;
    dom.helpBeat.textContent = t.helpBeat;
    dom.helpPrivacy.textContent = t.helpPrivacy;
    dom.settingsTitle.textContent = t.settingsTitle;
    dom.soundLabel.textContent = t.soundLabel;
    dom.hapticsLabel.textContent = t.hapticsLabel;
    if (dom.installTitle) dom.installTitle.textContent = t.installTitle;
    dom.copyDialogDone.textContent = t.copyClose;

    const autoOpt = dom.language.querySelector('option[value="auto"]');
    if (autoOpt) autoOpt.textContent = s.auto;
    dom.language.value = prefs.lang || 'auto';

    renderSoundControls();
    renderReady();
    if (phase === 'reveal' && lastBlindResult) renderReveal(lastBlindResult);
    if (phase === 'tape') renderTape();
  }

  function initLanguageMenu() {
    dom.language.replaceChildren();
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = sys().auto;
    dom.language.append(autoOpt);
    for (const [code, info] of Object.entries(messages)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = info.name;
      dom.language.append(opt);
    }
    dom.language.addEventListener('change', () => {
      const v = dom.language.value;
      prefs.lang = v === 'auto' ? null : v;
      savePrefs();
      lang = prefs.lang || detectLanguage(navigator.languages, navigator.language);
      applyLanguage();
    });
  }

  // Synthesized WebAudio engine (zero external audio files)
  let audioCtx = null;
  function ensureAudio() {
    if (!prefs.sound) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playWoodblock(accent, atTime) {
    const ctx = ensureAudio();
    if (!ctx) return null;
    const now = typeof atTime === 'number' ? atTime : ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = accent ? 980 : 760;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.56, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.34 : 0.24, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
    return osc;
  }

  function playRelayTick() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playHeartbeat(strong) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const thump = (offset, freqStart, freqEnd, vol) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + offset + 0.11);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(vol, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };
    thump(0, strong ? 92 : 76, 38, strong ? 0.42 : 0.28);
    if (Math.random() > 0.15) thump(0.16, 68, 34, 0.22);
  }

  function playPerfectChime() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  function playRevealClick() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.03);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  function vibrate(pattern) {
    if (!prefs.haptics) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch { /* unsupported */ }
  }

  // Toast (Top Layer safe via popover="manual")
  function showToast(msg) {
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    dom.toast.textContent = msg;
    if (typeof dom.toast.showPopover === 'function') {
      try {
        if (!dom.toast.matches(':popover-open')) dom.toast.showPopover();
      } catch { /* ignore */ }
    }
    dom.toast.classList.add('show');
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
      if (typeof dom.toast.hidePopover === 'function') {
        toastHideTimer = setTimeout(() => {
          try {
            if (dom.toast.matches(':popover-open')) dom.toast.hidePopover();
          } catch { /* ignore */ }
        }, 200);
      }
    }, 2000);
  }

  function clearResetConfirm() {
    if (resetConfirmTimer !== null) {
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = null;
    }
    if (resetConfirmBtn) {
      resetConfirmBtn.classList.remove('is-confirming');
      resetConfirmBtn.textContent = tr().clearRound;
      resetConfirmBtn = null;
    }
  }

  function handleResetRoundClick(btn, returnToReady) {
    const t = tr();
    if (blindRecords.length === 0) return;
    if (resetConfirmBtn !== btn) {
      clearResetConfirm();
      resetConfirmBtn = btn;
      btn.classList.add('is-confirming');
      btn.textContent = t.confirmReset;
      showToast(fmt(t.confirmResetToast, { n: blindRecords.length }));
      resetConfirmTimer = setTimeout(clearResetConfirm, 3500);
      return;
    }
    clearResetConfirm();
    blindRecords = [];
    lastBlindResult = null;
    if (returnToReady) setScreen('ready');
    renderReady();
    showToast(t.roundResetDone);
  }

  // Timers cleanup
  function clearRunTimers() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (heartbeatTimer !== null) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    }
    for (const id of beatTimers) clearTimeout(id);
    beatTimers = [];
    for (const osc of scheduledOscs) {
      try { osc.stop(); } catch { /* already stopped */ }
    }
    scheduledOscs = [];
    if (flashTimer !== null) {
      clearTimeout(flashTimer);
      flashTimer = null;
    }
    dom.blindPulseRing.classList.remove('pulse');
    dom.beatLamp.classList.remove('lit', 'accent');
    dom.blindFlash.textContent = '';
  }

  function setScreen(nextPhase) {
    clearResetConfirm();
    phase = nextPhase;
    const inRun = window.isSessionActive();
    dom.blindStage.hidden = !inRun;
    dom.readyPanel.hidden = nextPhase !== 'ready';
    dom.revealPanel.hidden = nextPhase !== 'reveal';
    dom.tapePanel.hidden = nextPhase !== 'tape';
    if (inRun) {
      dom.blindStage.focus({ preventScroll: true });
    }
  }

  function updateBeatMuteNotice() {
    if (!dom.beatMuteNotice) return;
    const show = prefs.mode === 'beat' && prefs.beatCue === 'audio' && !prefs.sound;
    dom.beatMuteNotice.hidden = !show;
    if (show) dom.beatMuteNotice.textContent = tr().beatMutedWarning;
  }

  function renderSoundControls() {
    const t = tr();
    dom.soundToggle.setAttribute('aria-pressed', String(prefs.sound));
    dom.soundToggle.setAttribute('aria-label', prefs.sound ? t.soundOn : t.soundOff);
    dom.soundIconOn.hidden = !prefs.sound;
    dom.soundIconOff.hidden = prefs.sound;

    dom.soundSettingBtn.setAttribute('aria-pressed', String(prefs.sound));
    dom.soundSettingBtn.textContent = prefs.sound ? t.heartOn : t.heartOff;
    dom.hapticsSettingBtn.setAttribute('aria-pressed', String(prefs.haptics));
    dom.hapticsSettingBtn.textContent = prefs.haptics ? t.heartOn : t.heartOff;
    updateBeatMuteNotice();
  }

  function renderReady() {
    const t = tr();
    const mode = prefs.mode;
    [dom.tabBlind, dom.tabRelay, dom.tabBeat].forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.mode === mode));
    });
    dom.blindControls.hidden = mode !== 'blind';
    dom.relayControls.hidden = mode !== 'relay';
    dom.beatControls.hidden = mode !== 'beat';

    if (mode === 'blind') {
      const lockedTarget = blindRecords.length > 0 ? blindRecords[0].targetMs / 1000 : null;
      if (lockedTarget !== null && prefs.blindTarget !== lockedTarget) {
        prefs.blindTarget = lockedTarget;
      }
      dom.dialEyebrow.textContent = t.modeBlind;
      setDialValue(prefs.blindTarget.toFixed(2), t.secUnit);
      const vis = prefs.blindTarget <= 3 ? 1.2 : 3.0;
      dom.dialHint.textContent = fmt(t.blackoutHintShort, { s: vis.toFixed(1) });
      dom.startBtnLabel.textContent = t.startBlind;
      dom.blindTargets.querySelectorAll('[data-target]').forEach(btn => {
        const val = Number(btn.dataset.target);
        btn.setAttribute('aria-pressed', String(val === prefs.blindTarget));
        if (lockedTarget !== null && val !== lockedTarget) {
          btn.setAttribute('aria-disabled', 'true');
        } else {
          btn.removeAttribute('aria-disabled');
        }
      });
      dom.heartToggle.setAttribute('aria-pressed', String(prefs.fakeHeart));
      dom.heartToggleText.textContent = prefs.fakeHeart ? t.heartOn : t.heartOff;
      dom.readyFoot.hidden = blindRecords.length === 0;
      dom.viewTapeReadyBtn.textContent = fmt(t.viewTape, { n: blindRecords.length });
      if (resetConfirmBtn !== dom.clearRoundReadyBtn) {
        dom.clearRoundReadyBtn.textContent = t.clearRound;
      }
    } else if (mode === 'relay') {
      dom.dialEyebrow.textContent = t.modeRelay;
      setDialValue(prefs.relayTarget.toFixed(2), t.secUnit);
      const perLeg = (prefs.relayTarget / prefs.relayPlayers).toFixed(2);
      dom.dialHint.textContent = fmt(t.eachTarget, { s: perLeg });
      dom.startBtnLabel.textContent = t.startRelay;
      dom.relayTargets.querySelectorAll('[data-relay-target]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.relayTarget) === prefs.relayTarget));
      });
      dom.relayCount.textContent = String(prefs.relayPlayers);
      dom.readyFoot.hidden = true;
    } else {
      dom.dialEyebrow.textContent = t.modeBeat;
      setDialValue(String(prefs.bpm), 'BPM');
      const total = prefs.beatPlayers * prefs.beatRounds;
      dom.dialHint.textContent = fmt(t.beatHintShort, { n: total });
      dom.startBtnLabel.textContent = t.startBeat;
      dom.beatBpms.querySelectorAll('[data-bpm]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.bpm) === prefs.bpm));
      });
      dom.beatCount.textContent = String(prefs.beatPlayers);
      dom.beatCues.querySelectorAll('[data-cue]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.cue === prefs.beatCue));
      });
      dom.beatRounds.querySelectorAll('[data-rounds]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.rounds) === prefs.beatRounds));
      });
      dom.readyFoot.hidden = true;
    }
    updateBeatMuteNotice();
  }

  function setDialValue(mainText, unit) {
    dom.dialValue.replaceChildren(document.createTextNode(mainText));
    const u = document.createElement('span');
    u.className = 'dial-unit';
    u.textContent = unit;
    dom.dialValue.append(u);
  }

  function formatDeltaMs(ms) {
    const rounded = Math.round(ms);
    if (rounded === 0) return '0 ms';
    return (rounded > 0 ? '+' : '−') + Math.abs(rounded) + ' ms';
  }

  function formatDeltaSec(ms) {
    const sec = Math.abs(ms) / 1000;
    if (Math.abs(Math.round(ms)) === 0) return '0.000s';
    return (ms > 0 ? '+' : '−') + sec.toFixed(3) + 's';
  }

  function deltaLabel(ms, t) {
    const r = Math.round(ms);
    if (Math.abs(r) === 0) return t.exactTag;
    return r > 0 ? t.lateTag : t.earlyTag;
  }

  // Deceptive heartbeat scheduler during blackout
  function scheduleFakeHeartbeat() {
    if (!prefs.fakeHeart || phase !== 'running-blackout') return;
    heartStep++;
    // Oscillating erratic cadence between 420ms and 1120ms (54-142 BPM) with occasional fake hiccups
    const wave = Math.sin(heartStep * 0.9) * 240;
    const jitter = (Math.random() - 0.45) * 280;
    const skip = Math.random() < 0.14 ? 260 : 0;
    const nextMs = Math.max(380, Math.min(1250, 680 + wave + jitter + skip));
    heartbeatTimer = setTimeout(() => {
      if (phase !== 'running-blackout') return;
      playHeartbeat(heartStep % 4 === 0);
      dom.blindPulseRing.classList.remove('pulse');
      // Force reflow cleanly for pulse animation restart
      void dom.blindPulseRing.offsetWidth;
      dom.blindPulseRing.classList.add('pulse');
      scheduleFakeHeartbeat();
    }, nextMs);
  }

  function flashMessage(text) {
    clearTimeout(flashTimer);
    dom.blindFlash.textContent = text;
    flashTimer = setTimeout(() => {
      dom.blindFlash.textContent = '';
    }, 680);
  }

  // Start Run
  function startRun(overridePlayerName) {
    clearRunTimers();
    clearResetConfirm();
    const ctx = ensureAudio();
    const t = tr();
    dom.beatLampWrap.hidden = true;
    dom.blindClock.hidden = false;
    dom.blindStage.classList.remove('is-blackout');
    dom.blindSub.textContent = '';
    lastTapAt = 0;

    if (prefs.mode === 'blind') {
      const targetSec = blindRecords.length > 0 ? blindRecords[0].targetMs / 1000 : prefs.blindTarget;
      const targetMs = targetSec * 1000;
      calibMs = targetSec <= 3 ? 1200 : 3000;
      runStart = performance.now();
      dom.blindPhase.textContent = t.visiblePhase;
      dom.blindPrompt.textContent = t.tapStop;
      const rawName = typeof overridePlayerName === 'string' ? overridePlayerName.trim() : dom.playerNameInput.value.trim();
      const playerName = rawName || (t.playerPrefix + (blindRecords.length + 1));
      dom.blindSub.textContent = playerName + ' · ' + targetSec.toFixed(2) + 's';
      setScreen('running-visible');
      const tick = () => {
        const elapsed = performance.now() - runStart;
        if (elapsed >= calibMs && phase === 'running-visible') {
          phase = 'running-blackout';
          dom.blindStage.classList.add('is-blackout');
          dom.blindPhase.textContent = t.blackoutPhase;
          dom.blindClock.textContent = '';
          heartStep = 0;
          if (prefs.fakeHeart) scheduleFakeHeartbeat();
          return;
        }
        dom.blindClock.textContent = (elapsed / 1000).toFixed(2);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      // Store current run metadata
      lastBlindResult = { pendingName: playerName, targetMs };
    } else if (prefs.mode === 'relay') {
      const targetMs = prefs.relayTarget * 1000;
      calibMs = prefs.relayTarget <= 10 ? 2000 : 3000;
      runStart = performance.now();
      relaySplits = [];
      dom.blindPhase.textContent = t.visiblePhase;
      dom.blindPrompt.textContent = fmt(t.tapHandoff, { n: 1 });
      dom.blindSub.textContent = t.playerPrefix + '1 / ' + prefs.relayPlayers;
      setScreen('running-visible');
      const tick = () => {
        const elapsed = performance.now() - runStart;
        if (elapsed >= calibMs && phase === 'running-visible') {
          phase = 'running-blackout';
          dom.blindStage.classList.add('is-blackout');
          dom.blindPhase.textContent = t.blackoutPhase;
          dom.blindClock.textContent = '';
          return;
        }
        dom.blindClock.textContent = (elapsed / 1000).toFixed(2);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      lastRelayResult = { pendingTargetMs: targetMs, pendingPlayers: prefs.relayPlayers };
    } else {
      // Blind Beat: 4 cue beats, then silent tapping
      beatIntervalMs = 60000 / prefs.bpm;
      beatTaps = [];
      const totalTaps = prefs.beatPlayers * prefs.beatRounds;
      const dots = dom.beatDots.querySelectorAll('.b-dot');
      dots.forEach(d => d.classList.remove('done'));
      dom.blindClock.hidden = true;
      dom.beatLampWrap.hidden = false;
      dom.blindStage.classList.add('is-blackout');
      dom.blindPhase.textContent = fmt(t.cuePhase, { b: 1 });
      dom.blindPrompt.textContent = prefs.beatCue === 'audio' ? t.cueAudio : t.cueVisual;
      dom.blindSub.textContent = prefs.bpm + ' BPM · ' + totalTaps + ' taps';
      setScreen('running-cue');

      const leadMs = 260;
      beatStartAt = performance.now() + leadMs;
      const useAudioLookahead = prefs.beatCue === 'audio' && prefs.sound && ctx && ctx.state === 'running';
      if (useAudioLookahead) {
        const audioStart = ctx.currentTime + leadMs / 1000;
        for (let i = 0; i < 4; i++) {
          const osc = playWoodblock(i === 0, audioStart + i * (beatIntervalMs / 1000));
          if (osc) scheduledOscs.push(osc);
        }
      }
      for (let i = 0; i < 4; i++) {
        const delay = Math.max(0, beatStartAt + i * beatIntervalMs - performance.now());
        beatTimers.push(setTimeout(() => {
          if (phase !== 'running-cue') return;
          dom.blindPhase.textContent = fmt(t.cuePhase, { b: i + 1 });
          dots[i].classList.add('done');
          dom.beatLamp.classList.remove('lit', 'accent');
          void dom.beatLamp.offsetWidth;
          dom.beatLamp.classList.add(i === 0 ? 'accent' : 'lit');
          beatTimers.push(setTimeout(() => dom.beatLamp.classList.remove('lit', 'accent'), Math.min(180, beatIntervalMs * 0.42)));
          if (prefs.beatCue === 'audio') {
            if (!useAudioLookahead) playWoodblock(i === 0);
          } else {
            vibrate(i === 0 ? 35 : 18);
          }
        }, delay));
      }
      // Enter silent phase right after beat 4 concludes (midway before beat 5)
      const silentDelay = Math.max(0, beatStartAt + 3.45 * beatIntervalMs - performance.now());
      beatTimers.push(setTimeout(() => {
        if (phase !== 'running-cue' || beatTaps.length > 0) return;
        phase = 'running-silent';
        dom.beatLampWrap.hidden = true;
        dom.blindPhase.textContent = t.silentPhase;
        dom.blindPrompt.textContent = t.tapBeat;
        dom.blindSub.textContent = fmt(t.nextPlayerHint, { p: t.playerPrefix + '1' }) + ' · 1 / ' + totalTaps;
      }, silentDelay));
    }
  }

  function cancelRun() {
    clearRunTimers();
    dom.blindStage.classList.remove('is-blackout');
    dom.blindClock.hidden = false;
    dom.beatLampWrap.hidden = true;
    setScreen('ready');
    renderReady();
  }

  // Handle tap during run
  function handleRunTap(now) {
    if (!window.isSessionActive()) return;
    const t = tr();

    if (prefs.mode === 'blind') {
      // Allow stopping anytime after 250ms guard
      const actualMs = now - runStart;
      if (actualMs < 250) return;
      clearRunTimers();
      dom.blindStage.classList.remove('is-blackout');
      const targetMs = lastBlindResult.targetMs;
      const deltaMs = actualMs - targetMs;
      const perfect = Math.abs(deltaMs) <= PERFECT_MS;
      const rec = {
        index: blindRecords.length + 1,
        name: lastBlindResult.pendingName,
        targetMs,
        actualMs,
        deltaMs,
        perfect,
        fakeHeart: prefs.fakeHeart
      };
      blindRecords.push(rec);
      lastBlindResult = rec;
      if (perfect) {
        playPerfectChime();
        vibrate([25, 45, 25]);
      } else {
        playRevealClick();
        vibrate(22);
      }
      dom.playerNameInput.value = '';
      setScreen('reveal');
      renderReveal(rec);
    } else if (prefs.mode === 'relay') {
      if (now - runStart < 200) return;
      if (lastTapAt && now - lastTapAt < DEBOUNCE_MS) return;
      const prevAt = relaySplits.length === 0 ? runStart : relaySplits[relaySplits.length - 1].at;
      const legMs = now - prevAt;
      const legNum = relaySplits.length + 1;
      const totalPlayers = lastRelayResult.pendingPlayers;
      relaySplits.push({
        leg: legNum,
        name: t.playerPrefix + legNum,
        at: now,
        legMs
      });
      lastTapAt = now;

      if (legNum < totalPlayers) {
        playRelayTick();
        vibrate(18);
        const nextNum = legNum + 1;
        dom.blindPrompt.textContent = nextNum === totalPlayers ? t.tapFinal : fmt(t.tapHandoff, { n: nextNum });
        dom.blindSub.textContent = t.playerPrefix + nextNum + ' / ' + totalPlayers;
        flashMessage(fmt(t.handoffFlash, { p: t.playerPrefix + legNum, next: t.playerPrefix + nextNum }));
      } else {
        clearRunTimers();
        dom.blindStage.classList.remove('is-blackout');
        const totalMs = now - runStart;
        const targetMs = lastRelayResult.pendingTargetMs;
        const idealLegMs = targetMs / totalPlayers;
        const legs = relaySplits.map(sp => ({
          leg: sp.leg,
          name: sp.name,
          legMs: sp.legMs,
          deltaMs: sp.legMs - idealLegMs,
          perfect: Math.abs(sp.legMs - idealLegMs) <= PERFECT_MS
        }));
        const totalDeltaMs = totalMs - targetMs;
        const perfect = Math.abs(totalDeltaMs) <= PERFECT_MS;
        lastRelayResult = { targetMs, totalMs, totalDeltaMs, players: totalPlayers, idealLegMs, legs, perfect, ts: Date.now() };
        if (perfect) {
          playPerfectChime();
          vibrate([25, 45, 25]);
        } else {
          playRevealClick();
          vibrate(28);
        }
        setScreen('tape');
        renderTape();
      }
    } else {
      // Blind Beat: allow tapping starting right after cue beat 4 starts (+ 0.3 interval)
      const earliest = beatStartAt + 3.3 * beatIntervalMs;
      if (now < earliest) return;
      if (lastTapAt && now - lastTapAt < DEBOUNCE_MS) return;
      lastTapAt = now;

      if (phase === 'running-cue') {
        phase = 'running-silent';
        dom.beatLampWrap.hidden = true;
        dom.blindPhase.textContent = t.silentPhase;
        dom.blindPrompt.textContent = t.tapBeat;
      }

      const idx = beatTaps.length;
      const totalTaps = prefs.beatPlayers * prefs.beatRounds;
      const idealAt = beatStartAt + (4 + idx) * beatIntervalMs;
      const prevAt = idx === 0 ? beatStartAt + 3 * beatIntervalMs : beatTaps[idx - 1].at;
      const gapMs = now - prevAt;
      const playerIdx = (idx % prefs.beatPlayers) + 1;
      beatTaps.push({
        tap: idx + 1,
        name: t.playerPrefix + playerIdx,
        at: now,
        idealAt,
        absDeltaMs: now - idealAt,
        gapMs,
        gapDeltaMs: gapMs - beatIntervalMs,
        perfect: Math.abs(now - idealAt) <= PERFECT_MS
      });

      if (idx + 1 < totalTaps) {
        if (prefs.beatCue === 'audio') playRelayTick();
        else vibrate(14);
        const nextPlayer = ((idx + 1) % prefs.beatPlayers) + 1;
        dom.blindSub.textContent = fmt(t.nextPlayerHint, { p: t.playerPrefix + nextPlayer }) + ' · ' + (idx + 2) + ' / ' + totalTaps;
      } else {
        clearRunTimers();
        dom.blindStage.classList.remove('is-blackout');
        dom.beatLampWrap.hidden = true;
        dom.blindClock.hidden = false;
        // Identify top drifter (largest absolute drift) & first drift spark (first |gapDelta| > 80ms, else largest)
        let worstIdx = 0;
        let sparkIdx = -1;
        let maxGapIdx = 0;
        for (let i = 0; i < beatTaps.length; i++) {
          if (Math.abs(beatTaps[i].absDeltaMs) > Math.abs(beatTaps[worstIdx].absDeltaMs)) worstIdx = i;
          if (Math.abs(beatTaps[i].gapDeltaMs) > Math.abs(beatTaps[maxGapIdx].gapDeltaMs)) maxGapIdx = i;
          if (sparkIdx === -1 && Math.abs(beatTaps[i].gapDeltaMs) > 80) sparkIdx = i;
        }
        if (sparkIdx === -1) sparkIdx = maxGapIdx;
        lastBeatResult = {
          bpm: prefs.bpm,
          intervalMs: beatIntervalMs,
          players: prefs.beatPlayers,
          rounds: prefs.beatRounds,
          cue: prefs.beatCue,
          taps: beatTaps.slice(),
          worstIdx,
          sparkIdx,
          ts: Date.now()
        };
        playRevealClick();
        vibrate(28);
        setScreen('tape');
        renderTape();
      }
    }
  }

  // SVG factory helper
  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // Single horizontal millisecond error scale SVG (for Reveal card & Blind Stop tape)
  function buildErrorTapeSvg(items, opts) {
    const compact = Boolean(opts && opts.compact);
    const W = 520;
    const padX = 42;
    const plotW = W - padX * 2;
    const maxAbsRaw = Math.max(500, ...items.map(it => Math.abs(it.deltaMs) * 1.15));
    const maxAbs = Math.ceil(maxAbsRaw / 100) * 100;
    const rowH = compact ? 30 : 28;
    const topPad = 24;
    const botPad = 24;
    const H = topPad + Math.max(1, items.length) * rowH + botPad;
    const midX = padX + plotW / 2;
    const xOf = ms => midX + (Math.max(-maxAbs, Math.min(maxAbs, ms)) / maxAbs) * (plotW / 2);

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Millisecond error scale' });

    // ±50ms dead-on zone
    const okLeft = xOf(-PERFECT_MS);
    const okRight = xOf(PERFECT_MS);
    svg.append(svgEl('rect', {
      x: okLeft, y: topPad - 6, width: Math.max(2, okRight - okLeft), height: H - topPad - botPad + 12,
      fill: '#e7f2ed', stroke: '#1b5e46', 'stroke-width': 0.8, 'stroke-dasharray': '2,2'
    }));

    // Axis ticks
    [-maxAbs, -maxAbs / 2, 0, maxAbs / 2, maxAbs].forEach(val => {
      const x = xOf(val);
      const isZero = val === 0;
      svg.append(svgEl('line', {
        x1: x, y1: topPad - 8, x2: x, y2: H - botPad + 8,
        stroke: isZero ? '#c83b1e' : '#d4cdc0',
        'stroke-width': isZero ? 1.8 : 1,
        'stroke-dasharray': isZero ? '' : '2,3'
      }));
      const lbl = val === 0 ? '0' : (val > 0 ? '+' : '−') + Math.round(Math.abs(val)) + (Math.abs(val) === maxAbs ? 'ms' : '');
      svg.append(svgEl('text', {
        x, y: 12, 'text-anchor': 'middle', 'font-size': 10,
        'font-family': 'ui-monospace, Menlo, monospace',
        fill: isZero ? '#c83b1e' : '#5b554c', 'font-weight': isZero ? 700 : 400
      }, lbl));
    });

    items.forEach((it, idx) => {
      const cy = topPad + idx * rowH + rowH / 2;
      svg.append(svgEl('line', {
        x1: padX, y1: cy, x2: W - padX, y2: cy,
        stroke: '#e6dfd3', 'stroke-width': 1
      }));
      const x = xOf(it.deltaMs);
      const color = it.perfect ? '#1b5e46' : (it.isWorst ? '#c83b1e' : '#181715');
      // Connector stem from 0 line to tap point
      svg.append(svgEl('line', {
        x1: midX, y1: cy, x2: x, y2: cy,
        stroke: color, 'stroke-width': 2.5, opacity: 0.78
      }));
      svg.append(svgEl('circle', {
        cx: x, cy, r: compact ? 5.5 : 5, fill: color
      }));
      if (!compact) {
        const shortName = String(it.name || '').slice(0, 7);
        svg.append(svgEl('text', {
          x: 4, y: cy + 4, 'font-size': 10, 'font-family': 'sans-serif',
          fill: '#181715', 'font-weight': it.isWorst || it.perfect ? 700 : 500
        }, shortName));
        svg.append(svgEl('text', {
          x: W - 4, y: cy + 4, 'text-anchor': 'end', 'font-size': 9.5,
          'font-family': 'ui-monospace, Menlo, monospace', fill: color, 'font-weight': 700
        }, formatDeltaMs(it.deltaMs)));
      }
    });

    // Bottom zero marker triangle
    svg.append(svgEl('polygon', {
      points: `${midX},${H - botPad + 8} ${midX - 4},${H - botPad + 15} ${midX + 4},${H - botPad + 15}`,
      fill: '#c83b1e'
    }));

    return svg;
  }

  // Relay stacked timeline + per-leg deviation bars
  function buildRelaySvg(res) {
    const W = 520;
    const padX = 16;
    const barW = W - padX * 2;
    const scaleMax = Math.max(res.targetMs, res.totalMs) * 1.06;
    const xOf = ms => padX + (ms / scaleMax) * barW;

    const svg = svgEl('svg', { viewBox: `0 0 ${W} 142`, role: 'img', 'aria-label': 'Relay split timeline' });
    const palette = ['#181715', '#4c473f', '#787166', '#a49c8f'];

    // Ideal total reference line
    const targetX = xOf(res.targetMs);
    svg.append(svgEl('line', {
      x1: targetX, y1: 12, x2: targetX, y2: 64,
      stroke: '#c83b1e', 'stroke-width': 2, 'stroke-dasharray': '4,3'
    }));
    svg.append(svgEl('text', {
      x: targetX, y: 9, 'text-anchor': 'middle', 'font-size': 9.5,
      'font-family': 'ui-monospace, Menlo, monospace', fill: '#c83b1e', 'font-weight': 700
    }, (res.targetMs / 1000).toFixed(2) + 's'));

    // Stacked actual legs
    let cursor = 0;
    let worstIdx = 0;
    res.legs.forEach((l, i) => {
      if (Math.abs(l.deltaMs) > Math.abs(res.legs[worstIdx].deltaMs)) worstIdx = i;
    });

    res.legs.forEach((l, i) => {
      const x1 = xOf(cursor);
      const x2 = xOf(cursor + l.legMs);
      const w = Math.max(2, x2 - x1 - 1.5);
      const isWorst = i === worstIdx;
      svg.append(svgEl('rect', {
        x: x1, y: 20, width: w, height: 32, rx: 3,
        fill: isWorst ? '#c83b1e' : (l.perfect ? '#1b5e46' : palette[i % palette.length])
      }));
      if (w >= 26) {
        svg.append(svgEl('text', {
          x: x1 + w / 2, y: 40, 'text-anchor': 'middle', 'font-size': 10,
          'font-family': 'ui-monospace, Menlo, monospace', fill: '#fdfcf8', 'font-weight': 700
        }, l.name));
      }
      // Ideal split tick below bar
      const idealTickX = xOf(res.idealLegMs * (i + 1));
      svg.append(svgEl('line', {
        x1: idealTickX, y1: 54, x2: idealTickX, y2: 61,
        stroke: '#9f9789', 'stroke-width': 1
      }));
      cursor += l.legMs;
    });

    // Lower track: per-leg deviation bars centered on 0
    const midY = 104;
    const maxDelta = Math.max(500, ...res.legs.map(l => Math.abs(l.deltaMs) * 1.15));
    const colW = barW / res.legs.length;
    svg.append(svgEl('line', {
      x1: padX, y1: midY, x2: W - padX, y2: midY,
      stroke: '#c83b1e', 'stroke-width': 1.2
    }));

    res.legs.forEach((l, i) => {
      const cx = padX + colW * (i + 0.5);
      const barH = (Math.abs(l.deltaMs) / maxDelta) * 28;
      const y = l.deltaMs >= 0 ? midY : midY - barH;
      const fill = i === worstIdx ? '#c83b1e' : (l.perfect ? '#1b5e46' : '#3a3630');
      svg.append(svgEl('rect', {
        x: cx - Math.min(20, colW * 0.34), y, width: Math.min(40, colW * 0.68),
        height: Math.max(2, barH), rx: 2, fill
      }));
      svg.append(svgEl('text', {
        x: cx, y: 136, 'text-anchor': 'middle', 'font-size': 9.5,
        'font-family': 'ui-monospace, Menlo, monospace', fill: '#5b554c', 'font-weight': 700
      }, l.name));
    });

    return svg;
  }

  // Beat grid paper-tape SVG (horizontal ideal grid vs actual tap dots)
  function buildBeatGridSvg(res) {
    const W = 520;
    const padX = 36;
    const total = res.taps.length;
    const maxSpan = res.intervalMs * (total + 0.6);
    const minT = res.taps[0].idealAt - res.intervalMs * 0.65;
    const spanMs = Math.max(maxSpan, (res.taps[total - 1].at - minT) + res.intervalMs * 0.45);
    const xOf = ms => padX + ((ms - minT) / spanMs) * (W - padX * 2);

    const H = 108;
    const gridY = 54;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Blind beat timing grid' });

    // Tape guide line
    svg.append(svgEl('line', {
      x1: padX - 8, y1: gridY, x2: W - padX + 8, y2: gridY,
      stroke: '#d4cdc0', 'stroke-width': 1.5
    }));

    // Ideal vertical grid ticks
    const dense = total > 8;
    let lastLabelX = -Infinity;
    res.taps.forEach((tap, i) => {
      const ix = xOf(tap.idealAt);
      const ax = xOf(tap.at);
      const isWorst = i === res.worstIdx;
      const isSpark = i === res.sparkIdx;
      const dotColor = isWorst ? '#c83b1e' : (tap.perfect ? '#1b5e46' : (isSpark ? '#945608' : '#181715'));

      svg.append(svgEl('line', {
        x1: ix, y1: 24, x2: ix, y2: 84,
        stroke: '#c83b1e', 'stroke-width': 1.2, 'stroke-dasharray': '3,3', opacity: 0.7
      }));
      if (!dense || i === 0 || i === total - 1 || i % 2 === 0 || isWorst || isSpark) {
        svg.append(svgEl('text', {
          x: ix, y: 15, 'text-anchor': 'middle', 'font-size': 9,
          'font-family': 'ui-monospace, Menlo, monospace', fill: isWorst ? '#c83b1e' : '#5b554c',
          'font-weight': isWorst || isSpark ? 700 : 400
        }, '#' + tap.tap));
      }

      // Error bridge line
      svg.append(svgEl('line', {
        x1: ix, y1: gridY, x2: ax, y2: gridY,
        stroke: dotColor, 'stroke-width': 3
      }));
      // Actual tap marker
      svg.append(svgEl('circle', {
        cx: ax, cy: gridY, r: isWorst ? 6.5 : (dense ? 4.2 : 5), fill: dotColor
      }));
      if (!dense) {
        svg.append(svgEl('text', {
          x: ax, y: i % 2 === 0 ? 96 : 85, 'text-anchor': 'middle', 'font-size': 8.5,
          'font-family': 'ui-monospace, Menlo, monospace', fill: dotColor, 'font-weight': 700
        }, tap.name + ' ' + formatDeltaMs(tap.absDeltaMs)));
      } else if (isWorst || isSpark) {
        const yPos = isWorst ? 99 : (Math.abs(ax - lastLabelX) < 62 ? 86 : 99);
        lastLabelX = ax;
        const clampedX = Math.max(padX + 12, Math.min(W - padX - 12, ax));
        svg.append(svgEl('text', {
          x: clampedX, y: yPos, 'text-anchor': 'middle', 'font-size': 8.5,
          'font-family': 'ui-monospace, Menlo, monospace', fill: dotColor, 'font-weight': 700
        }, '#' + tap.tap + ' ' + tap.name + ' ' + formatDeltaMs(tap.absDeltaMs)));
      }
    });

    return svg;
  }

  // Render Single Reveal Card (Blind Stop)
  function renderReveal(rec) {
    const t = tr();
    dom.revealWho.textContent = rec.name;
    dom.revealStamp.hidden = !rec.perfect;
    dom.revealStamp.textContent = t.perfectBadge;
    dom.revealCaption.textContent = t.revealLabel;

    dom.revealTime.replaceChildren(document.createTextNode((rec.actualMs / 1000).toFixed(3)));
    const u = document.createElement('span');
    u.className = 'dial-unit';
    u.textContent = t.secUnit;
    dom.revealTime.append(u);

    dom.revealDelta.textContent = formatDeltaMs(rec.deltaMs) + ' (' + formatDeltaSec(rec.deltaMs) + ')';
    dom.revealTag.textContent = rec.perfect ? t.perfectRange : deltaLabel(rec.deltaMs, t);
    dom.revealTag.className = 'reveal-tag ' + (rec.perfect ? 'is-perfect' : (rec.deltaMs > 0 ? 'is-late' : 'is-early'));

    dom.revealMiniTape.replaceChildren(buildErrorTapeSvg([rec], { compact: true }));
    if (dom.nextPlayerNameInput) {
      dom.nextPlayerNameInput.value = '';
      dom.nextPlayerNameInput.placeholder = fmt(t.nextNamePlaceholder, { p: t.playerPrefix + (blindRecords.length + 1) });
    }
    if (dom.nextPlayerBtnLabel) dom.nextPlayerBtnLabel.textContent = t.startNextPlayer;
    else dom.nextPlayerBtn.textContent = t.startNextPlayer;
    if (dom.nextPlayerBtnSub) dom.nextPlayerBtnSub.textContent = t.spaceHint;
    dom.showTapeBtn.textContent = fmt(t.viewTape, { n: blindRecords.length });
    if (resetConfirmBtn !== dom.retryRoundBtn) {
      dom.retryRoundBtn.textContent = t.clearRound;
    }
  }

  function addKpi(label, val, toneClass) {
    const cell = document.createElement('div');
    cell.className = 'kpi-cell';
    const l = document.createElement('span');
    l.className = 'kpi-label';
    l.textContent = label;
    const v = document.createElement('span');
    v.className = 'kpi-val' + (toneClass ? ' ' + toneClass : '');
    v.textContent = val;
    cell.append(l, v);
    dom.receiptKpis.append(cell);
  }

  function addLegend(swatchCls, text) {
    const item = document.createElement('span');
    item.className = 'legend-item';
    const sw = document.createElement('span');
    sw.className = 'swatch ' + swatchCls;
    item.append(sw, document.createTextNode(text));
    dom.tapeLegend.append(item);
  }

  function addReceiptRow(rankText, nameText, sublineText, badgeList, primaryText, deltaText, deltaTone) {
    const li = document.createElement('li');
    li.className = 'receipt-row';
    const rk = document.createElement('span');
    rk.className = 'receipt-rank';
    rk.textContent = rankText;

    const nc = document.createElement('div');
    nc.className = 'receipt-name-col';
    const nl = document.createElement('div');
    nl.className = 'receipt-name-line';
    const nm = document.createElement('span');
    nm.className = 'receipt-name';
    nm.textContent = nameText;
    nl.append(nm);
    for (const b of badgeList) {
      const sp = document.createElement('span');
      sp.className = 'receipt-badge ' + b.cls;
      sp.textContent = b.label;
      nl.append(sp);
    }
    nc.append(nl);
    if (sublineText) {
      const sl = document.createElement('span');
      sl.className = 'receipt-subline';
      sl.textContent = sublineText;
      nc.append(sl);
    }

    const vc = document.createElement('div');
    vc.className = 'receipt-val-col';
    const pv = document.createElement('span');
    pv.className = 'receipt-primary-val';
    pv.textContent = primaryText;
    const dv = document.createElement('span');
    dv.className = 'receipt-delta-val' + (deltaTone ? ' ' + deltaTone : '');
    dv.textContent = deltaText;
    vc.append(pv, dv);

    li.append(rk, nc, vc);
    dom.tapeList.append(li);
  }

  function renderTape() {
    const t = tr();
    dom.tapeTitle.textContent = t.tapeTitle;
    const now = new Date();
    dom.tapeTimestamp.textContent = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') +
      ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    dom.receiptKpis.replaceChildren();
    dom.tapeSvgHost.replaceChildren();
    dom.tapeLegend.replaceChildren();
    dom.tapeList.replaceChildren();
    dom.tapeAgainBtn.textContent = t.playAgain;
    dom.copySummaryLabel.textContent = t.copySummary;
    dom.tapeAddPlayerBtn.hidden = prefs.mode !== 'blind';
    dom.tapeAddPlayerBtn.textContent = t.nextChallenger;

    if (prefs.mode === 'blind' && blindRecords.length > 0) {
      const sorted = blindRecords.slice().sort((a, b) => Math.abs(a.deltaMs) - Math.abs(b.deltaMs));
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      const targetSec = (best.targetMs / 1000).toFixed(2);
      dom.tapeSubtitle.textContent = fmt(t.tapeSubBlind, { s: targetSec });

      addKpi(t.playersLabel, String(blindRecords.length), '');
      addKpi(t.tapeSummaryBest, best.name + ' ' + formatDeltaMs(best.deltaMs), 'is-ok');
      addKpi(t.tapeSummaryWorst, worst.name + ' ' + formatDeltaMs(worst.deltaMs), sorted.length > 1 ? 'is-accent' : '');
      addKpi(t.perfectBadge, String(blindRecords.filter(r => r.perfect).length), 'is-ok');

      dom.tapeChartTitle.textContent = t.tapeScaleTitle;
      const chartItems = sorted.map((r, i) => Object.assign({}, r, { isWorst: sorted.length > 1 && i === sorted.length - 1 }));
      dom.tapeSvgHost.append(buildErrorTapeSvg(chartItems, { compact: false }));
      addLegend('ok', t.tapeLegendOk);
      addLegend('ideal', t.tapeLegendIdeal);
      addLegend('dot', t.tapeLegendActual);

      const lines = [fmt(t.summaryHeader, { mode: t.modeBlind }) + ' · ' + targetSec + 's'];
      sorted.forEach((r, idx) => {
        const badges = [];
        if (r.perfect) badges.push({ cls: 'perfect', label: t.perfectBadge });
        else if (idx === 0) badges.push({ cls: 'best', label: t.winnerTag });
        if (sorted.length > 1 && idx === sorted.length - 1) badges.push({ cls: 'culprit', label: t.culpritTag });
        addReceiptRow(
          '#' + (idx + 1),
          r.name,
          r.fakeHeart ? t.heartLabel + ' · ' + deltaLabel(r.deltaMs, t) : deltaLabel(r.deltaMs, t),
          badges,
          (r.actualMs / 1000).toFixed(3) + 's',
          formatDeltaMs(r.deltaMs),
          r.perfect ? 'is-ok' : (sorted.length > 1 && idx === sorted.length - 1 ? 'is-accent' : '')
        );
        lines.push(fmt(t.summaryBlindLine, {
          r: idx + 1, name: r.name, t: (r.actualMs / 1000).toFixed(3), d: formatDeltaMs(r.deltaMs),
          flag: r.perfect ? ' [' + t.perfectBadge + ']' : (sorted.length > 1 && idx === sorted.length - 1 ? ' [' + t.culpritTag + ']' : '')
        }));
      });
      lines.push(t.summaryFooter);
      lastSummaryText = lines.join('\n');
    } else if (prefs.mode === 'relay' && lastRelayResult) {
      const res = lastRelayResult;
      const targetSec = (res.targetMs / 1000).toFixed(2);
      const idealSec = (res.idealLegMs / 1000).toFixed(2);
      dom.tapeSubtitle.textContent = fmt(t.tapeSubRelay, { n: res.players, s: targetSec });

      let worstIdx = 0;
      let bestIdx = 0;
      res.legs.forEach((l, i) => {
        if (Math.abs(l.deltaMs) > Math.abs(res.legs[worstIdx].deltaMs)) worstIdx = i;
        if (Math.abs(l.deltaMs) < Math.abs(res.legs[bestIdx].deltaMs)) bestIdx = i;
      });

      addKpi(t.tapeSummaryTotal, (res.totalMs / 1000).toFixed(3) + 's', '');
      addKpi(t.tapeSummaryDelta, formatDeltaMs(res.totalDeltaMs), res.perfect ? 'is-ok' : 'is-accent');
      addKpi(t.tapeSummaryBest, res.legs[bestIdx].name, 'is-ok');
      addKpi(t.tapeSummaryWorst, res.legs[worstIdx].name, 'is-accent');

      dom.tapeChartTitle.textContent = fmt(t.tapeTimelineTitle, { s: idealSec });
      dom.tapeSvgHost.append(buildRelaySvg(res));
      addLegend('ideal', t.tapeLegendIdeal + ' (' + targetSec + 's)');
      addLegend('ok', t.tapeLegendOk);

      const lines = [
        fmt(t.summaryHeader, { mode: t.modeRelay }) + ' · ' + targetSec + 's',
        t.tapeSummaryTotal + ': ' + (res.totalMs / 1000).toFixed(3) + 's (' + formatDeltaMs(res.totalDeltaMs) + ')'
      ];
      res.legs.forEach((l, i) => {
        const badges = [];
        if (l.perfect) badges.push({ cls: 'perfect', label: t.perfectBadge });
        else if (i === bestIdx) badges.push({ cls: 'best', label: t.winnerTag });
        if (i === worstIdx && !l.perfect) badges.push({ cls: 'culprit', label: t.culpritTag });
        addReceiptRow(
          'L' + l.leg,
          l.name,
          deltaLabel(l.deltaMs, t) + ' · ' + idealSec + 's',
          badges,
          (l.legMs / 1000).toFixed(3) + 's',
          formatDeltaMs(l.deltaMs),
          l.perfect ? 'is-ok' : (i === worstIdx ? 'is-accent' : '')
        );
        lines.push(fmt(t.summaryRelayLine, {
          i: l.leg, name: l.name, t: (l.legMs / 1000).toFixed(3), d: formatDeltaMs(l.deltaMs),
          flag: i === worstIdx && !l.perfect ? ' [' + t.culpritTag + ']' : (l.perfect ? ' [' + t.perfectBadge + ']' : '')
        }));
      });
      lines.push(t.summaryFooter);
      lastSummaryText = lines.join('\n');
    } else if (prefs.mode === 'beat' && lastBeatResult) {
      const res = lastBeatResult;
      dom.tapeSubtitle.textContent = fmt(t.tapeSubBeat, { bpm: res.bpm, n: res.taps.length });
      const worst = res.taps[res.worstIdx];
      const spark = res.taps[res.sparkIdx];
      const avgAbs = Math.round(res.taps.reduce((acc, x) => acc + Math.abs(x.absDeltaMs), 0) / res.taps.length);

      addKpi(t.bpmLabel, res.bpm + ' BPM', '');
      addKpi('AVG |Δ|', avgAbs + ' ms', avgAbs <= PERFECT_MS ? 'is-ok' : '');
      addKpi(t.sparkTag, spark.name, 'is-accent');
      addKpi(t.tapeSummaryWorst, worst.name, 'is-accent');

      dom.tapeChartTitle.textContent = fmt(t.tapeBeatTitle, { ms: Math.round(res.intervalMs) });
      dom.tapeSvgHost.append(buildBeatGridSvg(res));
      addLegend('ideal', t.tapeLegendIdeal);
      addLegend('ok', t.tapeLegendOk);
      addLegend('dot', t.tapeLegendActual);

      const lines = [fmt(t.summaryHeader, { mode: t.modeBeat }) + ' · ' + res.bpm + ' BPM'];
      res.taps.forEach((tap, i) => {
        const badges = [];
        if (tap.perfect) badges.push({ cls: 'perfect', label: t.perfectBadge });
        if (i === res.sparkIdx) badges.push({ cls: 'spark', label: t.sparkTag });
        if (i === res.worstIdx && !tap.perfect) badges.push({ cls: 'culprit', label: t.culpritTag });
        const gapSec = (tap.gapMs / 1000).toFixed(2) + 's';
        addReceiptRow(
          '#' + tap.tap,
          tap.name,
          fmt(t.gapLabel, { s: (tap.gapMs / 1000).toFixed(2) }) + ' · ' + fmt(t.vsPrev, { d: formatDeltaMs(tap.gapDeltaMs) }),
          badges,
          formatDeltaMs(tap.absDeltaMs),
          deltaLabel(tap.absDeltaMs, t),
          tap.perfect ? 'is-ok' : (i === res.worstIdx ? 'is-accent' : '')
        );
        lines.push(fmt(t.summaryBeatLine, {
          i: tap.tap, name: tap.name, d: formatDeltaMs(tap.absDeltaMs), g: gapSec,
          flag: i === res.worstIdx && !tap.perfect ? ' [' + t.culpritTag + ']' : (i === res.sparkIdx ? ' [' + t.sparkTag + ']' : '')
        }));
      });
      lines.push(t.summaryFooter);
      lastSummaryText = lines.join('\n');
    }
  }

  // Copy & Share helpers (privacy-safe: never leak personal lists into URLs)
  function openManualCopy(title, hint, text) {
    dom.copyDialogTitle.textContent = title;
    dom.copyDialogHint.textContent = hint;
    dom.copyDialogText.value = text;
    if (dom.copyDialog.showModal) dom.copyDialog.showModal();
    else dom.copyDialog.open = true;
    dom.copyDialogText.focus();
    dom.copyDialogText.select();
  }

  async function copyText(text, successMsg, fallbackTitle, fallbackHint) {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch { /* fallback below */ }
    openManualCopy(fallbackTitle, fallbackHint, text);
  }

  function cleanShareUrl() {
    if (location.protocol === 'file:') return 'https://peterkuo.github.io/blind-tempo/';
    return location.origin + location.pathname;
  }

  async function handleShare() {
    const s = sys();
    const url = cleanShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({ title: s.shareTitle || s.appName, text: s.shareText, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    await copyText(url, s.shareCopied, s.share, s.shareManual);
  }

  async function handleTapeShare() {
    const s = sys();
    const t = tr();
    const url = cleanShareUrl();
    const shareText = lastSummaryText || s.shareText;
    if (navigator.share) {
      try {
        await navigator.share({ title: s.shareTitle || s.appName, text: shareText, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const payload = lastSummaryText ? (lastSummaryText + '\n' + url) : url;
    await copyText(payload, t.shareResultCopied || t.copied, s.share, t.manualCopy);
  }

  function blurOnPointer(e, el) {
    if (e && e.detail > 0 && el && typeof el.blur === 'function') {
      el.blur();
    }
  }

  function startNextBlindPlayer() {
    const nextName = dom.nextPlayerNameInput ? dom.nextPlayerNameInput.value.trim() : '';
    if (dom.nextPlayerNameInput) dom.nextPlayerNameInput.value = '';
    startRun(nextName);
  }

  // Wire UI Events
  dom.soundToggle.addEventListener('click', e => {
    prefs.sound = !prefs.sound;
    savePrefs();
    renderSoundControls();
    if (prefs.sound) playWoodblock(false);
    blurOnPointer(e, dom.soundToggle);
  });
  dom.soundSettingBtn.addEventListener('click', () => {
    prefs.sound = !prefs.sound;
    savePrefs();
    renderSoundControls();
    if (prefs.sound) playWoodblock(false);
  });
  dom.hapticsSettingBtn.addEventListener('click', () => {
    prefs.haptics = !prefs.haptics;
    savePrefs();
    renderSoundControls();
    if (prefs.haptics) vibrate(20);
  });

  dom.shareBtn.addEventListener('click', handleShare);
  dom.tapeShareBtn.addEventListener('click', handleTapeShare);
  dom.helpBtn.addEventListener('click', () => {
    if (dom.helpDialog.showModal) dom.helpDialog.showModal();
    else dom.helpDialog.open = true;
  });
  dom.copyDialogDone.addEventListener('click', () => {
    if (dom.copyDialog.close) dom.copyDialog.close();
    else dom.copyDialog.open = false;
  });

  // Mode tabs
  [dom.tabBlind, dom.tabRelay, dom.tabBeat].forEach(tab => {
    tab.addEventListener('click', e => {
      const m = tab.dataset.mode;
      if (!VALID_MODES.includes(m)) return;
      clearRunTimers();
      prefs.mode = m;
      savePrefs();
      setScreen('ready');
      renderReady();
      blurOnPointer(e, tab);
    });
  });

  // Mode parameter controls
  dom.blindTargets.addEventListener('click', e => {
    const btn = e.target.closest('[data-target]');
    if (!btn) return;
    const nextTarget = Number(btn.dataset.target);
    if (blindRecords.length > 0) {
      const lockedSec = blindRecords[0].targetMs / 1000;
      if (nextTarget !== lockedSec) {
        showToast(fmt(tr().targetLockedHint, { s: lockedSec.toFixed(2) }));
        blurOnPointer(e, btn);
        return;
      }
    }
    prefs.blindTarget = nextTarget;
    savePrefs();
    renderReady();
    blurOnPointer(e, btn);
  });
  dom.heartToggle.addEventListener('click', e => {
    prefs.fakeHeart = !prefs.fakeHeart;
    savePrefs();
    renderReady();
    if (prefs.fakeHeart && prefs.sound) playHeartbeat(false);
    blurOnPointer(e, dom.heartToggle);
  });

  dom.relayTargets.addEventListener('click', e => {
    const btn = e.target.closest('[data-relay-target]');
    if (!btn) return;
    prefs.relayTarget = Number(btn.dataset.relayTarget);
    savePrefs();
    renderReady();
    blurOnPointer(e, btn);
  });
  dom.relayMinus.addEventListener('click', e => {
    prefs.relayPlayers = Math.max(2, prefs.relayPlayers - 1);
    savePrefs();
    renderReady();
    blurOnPointer(e, dom.relayMinus);
  });
  dom.relayPlus.addEventListener('click', e => {
    prefs.relayPlayers = Math.min(8, prefs.relayPlayers + 1);
    savePrefs();
    renderReady();
    blurOnPointer(e, dom.relayPlus);
  });

  dom.beatBpms.addEventListener('click', e => {
    const btn = e.target.closest('[data-bpm]');
    if (!btn) return;
    prefs.bpm = Number(btn.dataset.bpm);
    savePrefs();
    renderReady();
    blurOnPointer(e, btn);
  });
  dom.beatMinus.addEventListener('click', e => {
    prefs.beatPlayers = Math.max(2, prefs.beatPlayers - 1);
    savePrefs();
    renderReady();
    blurOnPointer(e, dom.beatMinus);
  });
  dom.beatPlus.addEventListener('click', e => {
    prefs.beatPlayers = Math.min(8, prefs.beatPlayers + 1);
    savePrefs();
    renderReady();
    blurOnPointer(e, dom.beatPlus);
  });
  dom.beatCues.addEventListener('click', e => {
    const btn = e.target.closest('[data-cue]');
    if (!btn) return;
    prefs.beatCue = btn.dataset.cue;
    savePrefs();
    renderReady();
    blurOnPointer(e, btn);
  });
  dom.beatRounds.addEventListener('click', e => {
    const btn = e.target.closest('[data-rounds]');
    if (!btn) return;
    prefs.beatRounds = Number(btn.dataset.rounds);
    savePrefs();
    renderReady();
    blurOnPointer(e, btn);
  });

  // Start & navigation actions
  dom.startBtn.addEventListener('click', () => startRun());
  dom.viewTapeReadyBtn.addEventListener('click', () => {
    if (blindRecords.length === 0) return;
    setScreen('tape');
    renderTape();
  });
  dom.clearRoundReadyBtn.addEventListener('click', () => {
    handleResetRoundClick(dom.clearRoundReadyBtn, false);
  });
  dom.nextPlayerBtn.addEventListener('click', startNextBlindPlayer);
  if (dom.nextPlayerNameInput) {
    dom.nextPlayerNameInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        startNextBlindPlayer();
      }
    });
  }
  dom.showTapeBtn.addEventListener('click', () => {
    setScreen('tape');
    renderTape();
  });
  dom.retryRoundBtn.addEventListener('click', () => {
    handleResetRoundClick(dom.retryRoundBtn, true);
  });
  dom.tapeAgainBtn.addEventListener('click', () => {
    if (prefs.mode === 'blind') blindRecords = [];
    setScreen('ready');
    renderReady();
  });
  dom.tapeAddPlayerBtn.addEventListener('click', () => {
    setScreen('ready');
    renderReady();
  });
  dom.copySummaryBtn.addEventListener('click', () => {
    const t = tr();
    copyText(lastSummaryText, t.copied, t.copySummary, t.manualCopy);
  });

  // Fullscreen run stage low-latency pointerdown trigger
  dom.cancelRunBtn.addEventListener('pointerdown', e => {
    e.stopPropagation();
  });
  dom.cancelRunBtn.addEventListener('click', e => {
    e.stopPropagation();
    cancelRun();
  });
  dom.blindStage.addEventListener('pointerdown', e => {
    if (e.target.closest('#cancelRunBtn')) return;
    e.preventDefault();
    handleRunTap(performance.now());
  });

  // Keyboard support: Space / Enter
  document.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (dom.helpDialog.open || dom.copyDialog.open) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Escape' && window.isSessionActive()) {
      e.preventDefault();
      cancelRun();
      return;
    }
    if (e.code === 'Space' || (e.code === 'Enter' && window.isSessionActive())) {
      if (window.isSessionActive()) {
        e.preventDefault();
        handleRunTap(performance.now());
      } else if (phase === 'ready' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        startRun();
      } else if (phase === 'reveal' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        startNextBlindPlayer();
      }
    }
  });

  // Handle page hide gracefully so timers don't spin forever
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && heartbeatTimer !== null) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    } else if (!document.hidden && phase === 'running-blackout' && prefs.fakeHeart && heartbeatTimer === null) {
      scheduleFakeHeartbeat();
    }
  });

  // Boot
  lang = resolveInitialLanguage();
  initLanguageMenu();
  applyLanguage();
  setScreen('ready');
})();
