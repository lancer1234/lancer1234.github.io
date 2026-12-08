(() => {
  const get = (id) => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const SUPPORTED_LANGS = ['zh', 'en', 'ja'];
  function normalizeLang(val) {
    if (!val) return '';
    const v = String(val).toLowerCase().trim();
    if (v.startsWith('zh')) return 'zh';
    if (v.startsWith('ja')) return 'ja';
    if (v.startsWith('en')) return 'en';
    return '';
  }
  function detectInitialLanguage() {
    try {
      const param = new URLSearchParams(window.location.search).get('lang');
      const fromParam = normalizeLang(param);
      if (fromParam) return fromParam;
    } catch {}
    try {
      const saved = localStorage.getItem('portfolio-language');
      if (SUPPORTED_LANGS.includes(saved)) return saved;
    } catch {}
    const langs = (Array.isArray(navigator.languages) && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || ''];
    for (const entry of langs) {
      const matched = normalizeLang(entry);
      if (matched) return matched;
    }
    return 'en';
  }
  let language = detectInitialLanguage();
  const say = (zh, en, ja) => language === 'zh' ? zh : (language === 'ja' ? (ja ?? en) : en);
  const canvas = get('view');
  let ctx = null;
  try {
    ctx = canvas.getContext('2d', { colorSpace: 'display-p3' }) || canvas.getContext('2d');
  } catch {
    ctx = canvas.getContext('2d');
  }
  const noise = get('noise').getContext('2d');

  // Core Game State
  let room = 'station';
  let currentAct = 1;
  let seenActs = new Set([1]);
  let hasFuse = false;
  let powered = false;
  let teaChecked = false;
  let lockerOpen = false;
  let suitcaseOpen = false;
  let pillarChecked = false;
  let hasPunch = false;
  let hasPhoto = false;
  let hasSideB = false;
  let ticketPunched = false;
  let sideBPlayed = false;
  let trainApproaching = false;
  let trainArrived = false;
  let ending = '';
  let puzzle = '';
  let input = [];
  let dials = [0, 0, 0];
  let activeDial = -1;
  let inspectedItem = '';
  let feedback = [];
  let caption = [];
  let effect = '';
  let effectStart = 0;
  let effectDuration = 0;
  let effectProgress = 1;
  const clues = new Set();

  // 5 Symbols for Locker Keypad (Pick 3 in order -> 60 combinations, never solvable by clicking 1-2-3)
  const symbolDefs = [
    ['彎月', 'Crescent', '三日月'],
    ['圓圈', 'Circle', '円環'],
    ['水波', 'Wave', '水波'],
    ['星芒', 'Star', '星芒'],
    ['山稜', 'Peak', '山稜'],
  ];
  const stationDefs = [
    ['樟溪月台', 'Camphor Platform', '樟渓ホーム'],
    ['霧河岸', 'Misty Riverside', '霧河岸'],
    ['望山隘口', 'Mountain Pass', '望山峠'],
  ];
  // 4 Circuits on Console (Engage 3 in order, avoiding Ground)
  const circuitDefs = [
    ['照明迴路', 'Lighting', '照明回路'],
    ['廣播迴路', 'Broadcast', '放送回路'],
    ['號誌迴路', 'Signal', '信号回路'],
    ['備用接地迴路', 'Ground Circuit', '予備接地回路'],
  ];
  // 3 Suitcase Dials x 5 Options = 125 combinations (1 from Letter, 1 from Pillar, 1 from Ticket)
  const dialOptions = [
    [
      ['春霧', 'Spring Mist', '春霧'],
      ['夏雷', 'Summer Thunder', '夏雷'],
      ['秋霜', 'Autumn Frost', '秋霜'],
      ['冬雪', 'Winter Snow', '冬雪'],
      ['梅雨', 'Plum Rain', '梅雨'],
    ],
    [
      ['110 cm', '110 cm', '110 cm'],
      ['125 cm', '125 cm', '125 cm'],
      ['140 cm', '140 cm', '140 cm'],
      ['155 cm', '155 cm', '155 cm'],
      ['168 cm', '168 cm', '168 cm'],
    ],
    [
      ['102 番', 'Track 102', '102番線'],
      ['207 番', 'Track 207', '207番線'],
      ['305 番', 'Track 305', '305番線'],
      ['404 番', 'Track 404', '404番線'],
      ['510 番', 'Track 510', '510番線'],
    ],
  ];

  let stationToSymbol = [1, 2, 0];
  let stopOrder = [0, 1, 2];
  let lockerTarget = [1, 2, 0];
  let circuitTarget = [2, 0, 1];
  let dialTarget = [4, 2, 3];
  let punchTargets = [0.24, 0.52, 0.78];
  let punchStep = 0;
  let punchCursor = 0.24;
  let punchFlash = 0;

  let tunerFreq = 0;
  let tunerPhase = 0;
  let tunerTargetFreq = 3;
  let tunerTargetPhase = 2;

  let lanternStage = 0;
  let lanternPulse = 0;
  let lanternBeamTime = 0;

  // Global Traveler Completion Counter (reset to 0; with localStorage persistence & graceful fallback)
  const COUNTER_STORAGE_KEY = 'makotolab_404_traveler_rank_v1';
  const COUNTER_API_URL = 'https://abacus.jasoncameron.dev/hit/makotolab.cc/404-lost-signal-travelers';
  let completionRank = null;
  let completionCountedThisRun = false;
  try {
    localStorage.removeItem('makotolab_404_clear_rank');
    const savedRank = Number(localStorage.getItem(COUNTER_STORAGE_KEY));
    if (Number.isFinite(savedRank) && savedRank > 0) completionRank = savedRank;
  } catch {}

  function ordinalEn(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function updateEpilogueCounterDOM() {
    const counterEl = get('epilogue-counter');
    if (!counterEl) return;
    if (!ending || activeCutscene) {
      counterEl.hidden = true;
      return;
    }
    counterEl.hidden = false;
    const rankNum = completionRank && completionRank > 0 ? completionRank : 1;
    const serialStr = `404 · NO.${String(rankNum).padStart(4, '0')}`;
    const poeticLine = ending === 'board'
      ? say(
          `在名為 404 的迷途之地，你是第 ${rankNum} 位接通失落訊號、尋回歸途的旅人。`,
          `In this limbo called 404, you are the ${ordinalEn(rankNum)} lost traveler to reconnect the signal and find the way home.`,
          `404という迷い人の狭間で、あなたは失われた信号を繋ぎ、帰路を見出した${rankNum}人目の旅人です。`
        )
      : (ending === 'send'
        ? say(
            `在名為 404 的迷途月台，你是第 ${rankNum} 位在長夜盡頭尋獲訊號、替老站長送別黎明的旅人。`,
            `On Platform 404 for the lost, you are the ${ordinalEn(rankNum)} traveler to find the signal at night’s end and send off the dawn.`,
            `迷い人の集う404番ホームで、あなたは長い夜の果てに信号を受け取り、老駅長に代わって夜明けを見送った${rankNum}人目の旅人です。`
          )
        : say(
            `在名為 404 的迷途之夜，你是第 ${rankNum} 位誤入此地、於破曉前走出地下月台的旅人。`,
            `In the mist of 404, you are the ${ordinalEn(rankNum)} wandering traveler to pass through this hidden station before daybreak.`,
            `404の深い霧の夜、あなたはこの地下ホームに迷い込み、夜明け前に地上へ歩み出た${rankNum}人目の旅人です。`
          ));
    counterEl.replaceChildren();
    const badge = document.createElement('span');
    badge.className = 'epilogue-counter-serial';
    badge.textContent = serialStr;
    const textSpan = document.createElement('span');
    textSpan.textContent = poeticLine;
    counterEl.append(badge, textSpan);
  }

  function recordEndingCompletion(endingType) {
    if (completionCountedThisRun) {
      updateEpilogueCounterDOM();
      return;
    }
    completionCountedThisRun = true;
    if (!completionRank || completionRank < 1) {
      completionRank = 1;
    }
    updateEpilogueCounterDOM();
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', '404_game_complete', { ending_type: endingType });
      }
    } catch {}
    try {
      if (typeof fetch === 'function') {
        fetch(COUNTER_API_URL, {
          mode: 'cors',
          cache: 'no-store',
        })
          .then((res) => (res && res.ok ? res.json() : null))
          .then((data) => {
            const val = Number(data && data.value);
            if (Number.isFinite(val) && val > 0) {
              completionRank = val;
              try {
                localStorage.setItem(COUNTER_STORAGE_KEY, String(val));
              } catch {}
              updateEpilogueCounterDOM();
            }
          })
          .catch(() => {
            try {
              const prev = Number(localStorage.getItem(COUNTER_STORAGE_KEY)) || 0;
              completionRank = prev + 1;
              localStorage.setItem(COUNTER_STORAGE_KEY, String(completionRank));
            } catch {}
            updateEpilogueCounterDOM();
          });
      }
    } catch {}
  }

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function randomizePuzzles() {
    // 1. Pick 3 distinct symbols out of 5 for the 3 stations, ensuring target is never [0, 1, 2]
    do {
      const pool = shuffle([0, 1, 2, 3, 4]);
      stationToSymbol = [pool[0], pool[1], pool[2]];
      stopOrder = shuffle([0, 1, 2]);
      lockerTarget = stopOrder.map((stIdx) => stationToSymbol[stIdx]);
    } while (lockerTarget[0] === 0 && lockerTarget[1] === 1 && lockerTarget[2] === 2);

    // 2. Permute the 3 main circuits [0, 1, 2], ensuring target is never [0, 1, 2]
    do {
      circuitTarget = shuffle([0, 1, 2]);
    } while (circuitTarget[0] === 0 && circuitTarget[1] === 1 && circuitTarget[2] === 2);

    // 3. Randomize 3 suitcase dials across 5 options each
    dialTarget = [
      Math.floor(Math.random() * 5),
      Math.floor(Math.random() * 5),
      Math.floor(Math.random() * 5),
    ];
    dials = [
      (dialTarget[0] + 2) % 5,
      (dialTarget[1] + 3) % 5,
      (dialTarget[2] + 1) % 5,
    ];

    // 4. Randomize Ticket Punch target positions
    punchTargets = [
      Number((0.20 + Math.random() * 0.06).toFixed(2)),
      Number((0.48 + Math.random() * 0.06).toFixed(2)),
      Number((0.76 + Math.random() * 0.06).toFixed(2)),
    ];

    // 5. Randomize Radio Oscilloscope target frequency & phase (0..4)
    tunerTargetFreq = 1 + Math.floor(Math.random() * 4);
    tunerTargetPhase = 1 + Math.floor(Math.random() * 4);
    tunerFreq = (tunerTargetFreq + 2) % 5;
    tunerPhase = (tunerTargetPhase + 3) % 5;
  }

  randomizePuzzles();

  // =========================================================================
  // Procedural Web Audio Engine (BGM, Room Ambience & Interactive SFX)
  // =========================================================================
  let soundEnabled = true;
  try {
    const savedSound = localStorage.getItem('lost-signal-sound');
    if (savedSound === 'off') soundEnabled = false;
  } catch {}

  let audioCtx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let ambNoiseGain = null;
  let ambFilter = null;
  let ambHumOsc = null;
  let ambHumGain = null;
  let bgmTimer = 0;
  let bgmStep = 0;
  let railTimer = 0;

  function initAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended' && soundEnabled) {
        audioCtx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = soundEnabled ? 1 : 0;
      masterGain.connect(audioCtx.destination);

      const sampleRate = audioCtx.sampleRate;
      const length = sampleRate * 3;
      noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.04) * 0.35;
      }

      const noiseSource = audioCtx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;
      ambFilter = audioCtx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 160;
      ambNoiseGain = audioCtx.createGain();
      ambNoiseGain.gain.value = 0.001;
      noiseSource.connect(ambFilter);
      ambFilter.connect(ambNoiseGain);
      ambNoiseGain.connect(masterGain);
      noiseSource.start();

      ambHumOsc = audioCtx.createOscillator();
      ambHumOsc.type = 'sine';
      ambHumOsc.frequency.value = 110;
      ambHumGain = audioCtx.createGain();
      ambHumGain.gain.value = 0.0001;
      ambHumOsc.connect(ambHumGain);
      ambHumGain.connect(masterGain);
      ambHumOsc.start();

      updateAmbience();
      startBGM();
    } catch {}
  }

  function updateAmbience() {
    if (!audioCtx || !ambFilter || !ambNoiseGain || !ambHumGain) return;
    try {
      const now = audioCtx.currentTime;
      const inGame = document.body.dataset.phase === 'playing' || document.body.dataset.phase === 'opening';
      if (!inGame || !soundEnabled) {
        ambNoiseGain.gain.setTargetAtTime(0.0001, now, 0.3);
        ambHumGain.gain.setTargetAtTime(0.0001, now, 0.3);
        return;
      }
      if (room === 'lounge') {
        ambFilter.type = 'bandpass';
        ambFilter.frequency.setTargetAtTime(1050, now, 0.4);
        ambFilter.Q.setTargetAtTime(0.7, now, 0.4);
        ambNoiseGain.gain.setTargetAtTime(0.11, now, 0.5);
        ambHumGain.gain.setTargetAtTime(0.003, now, 0.4);
      } else if (room === 'radio') {
        ambFilter.type = 'bandpass';
        ambFilter.frequency.setTargetAtTime(1450, now, 0.4);
        ambFilter.Q.setTargetAtTime(1.1, now, 0.4);
        ambNoiseGain.gain.setTargetAtTime(sideBPlayed ? 0.03 : 0.065, now, 0.4);
        ambHumOsc.frequency.setTargetAtTime(120, now, 0.2);
        ambHumGain.gain.setTargetAtTime(0.008, now, 0.4);
      } else if (room === 'booth') {
        ambFilter.type = 'lowpass';
        ambFilter.frequency.setTargetAtTime(210, now, 0.4);
        ambNoiseGain.gain.setTargetAtTime(0.04, now, 0.4);
        ambHumOsc.frequency.setTargetAtTime(powered ? 120 : 60, now, 0.3);
        ambHumGain.gain.setTargetAtTime(powered ? 0.016 : 0.005, now, 0.4);
      } else if (room === 'carriage') {
        ambFilter.type = 'lowpass';
        ambFilter.frequency.setTargetAtTime(150, now, 0.4);
        ambNoiseGain.gain.setTargetAtTime(0.09, now, 0.5);
        ambHumOsc.frequency.setTargetAtTime(82.4, now, 0.3);
        ambHumGain.gain.setTargetAtTime(0.014, now, 0.5);
      } else if (room === 'outside') {
        ambFilter.type = 'bandpass';
        ambFilter.frequency.setTargetAtTime(460, now, 0.4);
        ambFilter.Q.setTargetAtTime(0.5, now, 0.4);
        ambNoiseGain.gain.setTargetAtTime(0.06, now, 0.5);
        ambHumGain.gain.setTargetAtTime(0.001, now, 0.4);
      } else {
        ambFilter.type = 'lowpass';
        ambFilter.frequency.setTargetAtTime(powered ? 240 : 140, now, 0.4);
        ambNoiseGain.gain.setTargetAtTime(0.045, now, 0.5);
        ambHumOsc.frequency.setTargetAtTime(trainArrived ? 98 : 120, now, 0.3);
        ambHumGain.gain.setTargetAtTime(trainArrived ? 0.014 : (powered ? 0.007 : 0.002), now, 0.5);
      }
    } catch {}
  }

  function playNote(freq, duration = 2.4, volume = 0.032, delay = 0, type = 'sine') {
    if (!audioCtx || !soundEnabled) return;
    try {
      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const sub = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(freq * 0.5, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      sub.start(now);
      osc.stop(now + duration + 0.05);
      sub.stop(now + duration + 0.05);
    } catch {}
  }

  function startBGM() {
    if (bgmTimer) clearInterval(bgmTimer);
    const seqDark = [220.0, 261.63, 329.63, 293.66, 246.94, 196.0, 220.0, 164.81];
    const seqLit = [261.63, 329.63, 392.0, 493.88, 440.0, 349.23, 329.63, 293.66];
    // 1. True Ending (board) — Luminous F-Lydian / C-Major Homeward Daybreak Theme
    const seqEndingBoard = [
      261.63, 329.63, 392.00, 523.25, 659.25, 587.33, 523.25, 392.00,
      349.23, 440.00, 523.25, 659.25, 587.33, 493.88, 523.25, 392.00,
    ];
    // 2. Send-Off Ending (send) — Bittersweet G-Major / E-Aeolian Farewell Waltz Theme
    const seqEndingSend = [
      392.00, 493.88, 587.33, 493.88, 440.00, 392.00, 329.63, 293.66,
      329.63, 392.00, 493.88, 440.00, 392.00, 369.99, 329.63, 293.66,
    ];
    // 3. Unfinished Night Ending (early) — Solitary A-Minor / D-Minor Nocturne
    const seqEndingEarly = [
      220.00, 261.63, 246.94, 196.00, 174.61, 220.00, 164.81, 146.83,
      220.00, 293.66, 261.63, 220.00, 196.00, 174.61, 164.81, 146.83,
    ];

    bgmTimer = setInterval(() => {
      if (!audioCtx || !soundEnabled || document.hidden) return;
      const phase = document.body.dataset.phase;
      if (phase !== 'playing' && phase !== 'opening') return;

      if (ending === 'board') {
        const note = seqEndingBoard[bgmStep % seqEndingBoard.length];
        playNote(note, 2.8, 0.032, 0, 'sine');
        playNote(note * 0.5, 3.2, 0.020, 0.04, 'triangle');
        if (bgmStep % 2 === 0) {
          playNote(note * 2.0, 2.2, 0.014, 0.22, 'sine');
          playNote(note * 1.5, 2.5, 0.012, 0.44, 'triangle');
        }
      } else if (ending === 'send') {
        const note = seqEndingSend[bgmStep % seqEndingSend.length];
        playNote(note, 3.0, 0.028, 0, 'triangle');
        playNote(note * 0.5, 3.4, 0.022, 0.08, 'sine');
        if (bgmStep % 3 === 0) {
          playNote(note * 1.5, 2.6, 0.013, 0.32, 'sine');
        }
      } else if (ending === 'early') {
        const note = seqEndingEarly[bgmStep % seqEndingEarly.length];
        playNote(note, 3.4, 0.024, 0, 'sine');
        if (bgmStep % 2 === 0) {
          playNote(110.0, 3.8, 0.018, 0.05, 'triangle');
          playNote(note * 1.2, 2.8, 0.009, 0.45, 'sine');
        }
      } else {
        const palette = powered ? seqLit : seqDark;
        const note = palette[bgmStep % palette.length];
        playNote(note, powered ? 3.1 : 2.6, 0.026, 0, 'sine');
        if (bgmStep % 2 === 0 && powered) {
          playNote(note * 1.5, 2.8, 0.012, 0.18, 'triangle');
        }
      }
      bgmStep += 1;
    }, 1750);

    if (railTimer) clearInterval(railTimer);
    railTimer = setInterval(() => {
      if (!audioCtx || !soundEnabled || document.hidden || room !== 'carriage') return;
      playSFX('railClick');
    }, 1800);
  }

  function playNoiseBurst(duration = 0.08, filterFreq = 1200, q = 2.0, volume = 0.06, delay = 0) {
    if (!audioCtx || !noiseBuffer || !soundEnabled) return;
    try {
      const now = audioCtx.currentTime + delay;
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start(now, Math.random() * 2.0, duration + 0.02);
    } catch {}
  }

  function playSFX(type) {
    initAudio();
    if (!audioCtx || !soundEnabled) return;
    try {
      const now = audioCtx.currentTime;
      if (type === 'click') {
        playNoiseBurst(0.025, 1600, 3.0, 0.035);
      } else if (type === 'actCard') {
        playNote(196.0, 2.8, 0.04, 0, 'sine');
        playNote(293.66, 2.8, 0.035, 0.15, 'triangle');
        playNote(392.0, 3.0, 0.03, 0.35, 'sine');
      } else if (type === 'step') {
        playNoiseBurst(0.065, 320, 1.8, 0.09, 0);
        playNoiseBurst(0.06, 280, 1.8, 0.045, 0.19);
      } else if (type === 'paper') {
        playNoiseBurst(0.11, 2200, 1.2, 0.07, 0);
        playNoiseBurst(0.08, 2800, 1.4, 0.045, 0.06);
      } else if (type === 'dial') {
        playNote(880, 0.045, 0.04, 0, 'triangle');
        playNoiseBurst(0.02, 2400, 4.0, 0.05, 0);
      } else if (type === 'switch') {
        playNote(140, 0.09, 0.07, 0, 'sawtooth');
        playNoiseBurst(0.05, 680, 2.5, 0.08, 0.01);
      } else if (type === 'wrong' || type === 'error') {
        playNote(110, 0.14, 0.06, 0, 'triangle');
        playNote(92, 0.18, 0.06, 0.12, 'triangle');
      } else if (type === 'unlock') {
        playNoiseBurst(0.05, 1900, 3.0, 0.08, 0);
        playNote(523.25, 0.9, 0.045, 0.06, 'sine');
        playNote(659.25, 1.3, 0.045, 0.18, 'sine');
      } else if (type === 'pickup') {
        playNote(587.33, 0.6, 0.04, 0, 'sine');
        playNote(880.0, 0.9, 0.035, 0.1, 'sine');
      } else if (type === 'power') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(55, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 1.2);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.04, now + 0.3);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 1.45);
        [0.32, 0.68, 1.04].forEach((d, idx) => {
          playNoiseBurst(0.04, 1800 + idx * 300, 3.0, 0.07, d);
          playNote(261.63 * (1 + idx * 0.25), 0.7, 0.03, d + 0.02, 'sine');
        });
      } else if (type === 'punch' || type === 'punchHit') {
        playNoiseBurst(0.045, 2600, 3.5, 0.11, 0);
        playNote(620, 0.08, 0.05, 0.01, 'triangle');
      } else if (type === 'punchDone') {
        playNoiseBurst(0.05, 2600, 3.5, 0.11, 0);
        playNote(523.25, 1.0, 0.04, 0.08, 'sine');
        playNote(659.25, 1.1, 0.04, 0.20, 'sine');
        playNote(783.99, 1.4, 0.045, 0.32, 'sine');
      } else if (type === 'tune') {
        const carrier = 320 + tunerFreq * 95 + tunerPhase * 35;
        playNote(carrier, 0.18, 0.03, 0, 'sine');
        playNoiseBurst(0.09, 1400, 1.5, 0.05, 0);
      } else if (type === 'tapeB') {
        playNoiseBurst(0.06, 1200, 2.5, 0.07, 0);
        playNote(261.63, 2.0, 0.04, 0.08, 'sine');
        playNote(329.63, 2.2, 0.04, 0.22, 'sine');
        playNote(392.00, 2.4, 0.04, 0.36, 'sine');
        playNote(493.88, 2.8, 0.04, 0.50, 'sine');
      } else if (type === 'lantern') {
        playNote(1046.5, 0.3, 0.03, 0, 'sine');
        playNote(174.61, 1.3, 0.045, 0.22, 'sawtooth');
        playNote(220.00, 1.4, 0.045, 0.25, 'triangle');
      } else if (type === 'arrival') {
        playNote(196.00, 1.6, 0.055, 0.05, 'sawtooth');
        playNote(246.94, 1.7, 0.055, 0.08, 'triangle');
        playNoiseBurst(0.9, 950, 0.9, 0.09, 1.1);
        playNote(523.25, 0.9, 0.04, 1.65, 'sine');
        playNote(392.00, 1.2, 0.04, 1.95, 'sine');
      } else if (type === 'memory') {
        [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
          playNote(f, 1.6, 0.032, i * 0.18, 'sine');
        });
      } else if (type === 'endingBoard') {
        // Luminous C-Major / F-Lydian rising daybreak arpeggio + warm bass chord
        playNote(130.81, 3.6, 0.035, 0, 'triangle');
        playNote(196.00, 3.6, 0.030, 0.05, 'triangle');
        [261.63, 329.63, 392.00, 523.25, 659.25, 783.99].forEach((f, i) => {
          playNote(f, 2.4, 0.034, i * 0.22, 'sine');
        });
      } else if (type === 'endingSend') {
        // Bittersweet G-Major / E-Minor farewell horn & gentle descending bell motif
        playNote(196.00, 3.4, 0.036, 0, 'triangle');
        playNote(246.94, 3.2, 0.030, 0.10, 'sine');
        [587.33, 493.88, 392.00, 329.63, 392.00, 493.88].forEach((f, i) => {
          playNote(f, 2.5, 0.030, 0.25 + i * 0.28, 'triangle');
        });
      } else if (type === 'endingEarly') {
        // Solitary nocturnal A-Minor / D-Minor sparse echoing chords
        playNote(110.00, 4.0, 0.034, 0, 'triangle');
        [329.63, 261.63, 246.94, 220.00, 164.81].forEach((f, i) => {
          playNote(f, 2.8, 0.028, 0.15 + i * 0.35, 'sine');
        });
      } else if (type === 'railClick') {
        playNoiseBurst(0.03, 420, 2.5, 0.045, 0);
        playNoiseBurst(0.03, 380, 2.5, 0.04, 0.14);
        playNoiseBurst(0.03, 410, 2.5, 0.035, 0.48);
        playNoiseBurst(0.03, 370, 2.5, 0.03, 0.62);
      }
    } catch {}
  }

  window.addEventListener('pointerdown', () => initAudio(), { passive: true });
  window.addEventListener('keydown', () => initAudio(), { passive: true });

  // =========================================================================
  // Piano & Cursor-Following Ticket Punch State
  // =========================================================================
  const pianoNotes = [
    { key: '1', alt: 'a', label: ['一音 · Do', '1 · Do', '一音 · ド'], freq: 261.63 },
    { key: '2', alt: 's', label: ['二音 · Re', '2 · Re', '二音 · レ'], freq: 293.66 },
    { key: '3', alt: 'd', label: ['三音 · Mi', '3 · Mi', '三音 · ミ'], freq: 329.63 },
    { key: '4', alt: 'f', label: ['四音 · Fa', '4 · Fa', '四音 · ファ'], freq: 349.23 },
    { key: '5', alt: 'g', label: ['五音 · Sol', '5 · Sol', '五音 · ソ'], freq: 392.00 },
    { key: '6', alt: 'h', label: ['六音 · La', '6 · La', '六音 · ラ'], freq: 440.00 },
    { key: '7', alt: 'j', label: ['七音 · Si', '7 · Ti', '七音 · シ'], freq: 493.88 },
  ];
  const pianoBlackNotes = [
    { slot: 0, key: 'w', label: ['升一音 · C♯', '♯1 · C♯', '嬰一音 · C♯'], freq: 277.18 },
    { slot: 1, key: 'e', label: ['升二音 · D♯', '♯2 · D♯', '嬰二音 · D♯'], freq: 311.13 },
    { slot: 3, key: 't', label: ['升四音 · F♯', '♯4 · F♯', '嬰四音 · F♯'], freq: 369.99 },
    { slot: 4, key: 'y', label: ['升五音 · G♯', '♯5 · G♯', '嬰五音 · G♯'], freq: 415.30 },
    { slot: 5, key: 'u', label: ['升六音 · A♯', '♯6 · A♯', '嬰六音 · A♯'], freq: 466.16 },
  ];
  let pianoTarget = [2, 4, 5, 4]; // Randomized 4-note melody indices (0..6)
  let pianoInput = [];
  let pianoActiveKey = -1;
  let pianoActiveBlackKey = -1;
  let pianoActiveTime = 0;
  let pianoSolved = false;

  // Cursor-Following Ticket Punch State (in 320x180 logical space)
  let mouseX = 160;
  let mouseY = 95;
  let punchedHoles = []; // Array of { x, y, stationIdx }
  // 5 Station Stamp Boxes on the Ticket (player must punch the 3 stops in stopOrder!)
  const ticketBoxes = [
    { x: 78, y: 92, stIdx: 0 },
    { x: 118, y: 92, stIdx: 1 },
    { x: 158, y: 92, stIdx: 2 },
    { x: 198, y: 92, stIdx: 3 },
    { x: 238, y: 92, stIdx: 4 },
  ];
  const allStationNames = [
    ['樟溪', 'Camphor', '樟渓'],
    ['霧河', 'Misty River', '霧河'],
    ['望山', 'Mt. Pass', '望山'],
    ['海岬', 'Cape', '海岬'],
    ['舊城', 'Old Town', '旧城'],
  ];

  // Hands-Free Story Cutscene State
  let activeCutscene = ''; // 'cutscene-piano', 'cutscene-rain', 'cutscene-arrival'
  let cutsceneStart = 0;
  let cutsceneDuration = 13000;
  let cutsceneSubtitle = '';

  function randomizeExtras() {
    // Randomize 4-note childhood melody on the piano (never [0, 1, 2, 3])
    do {
      pianoTarget = [
        Math.floor(Math.random() * 6),
        Math.floor(Math.random() * 6),
        Math.floor(Math.random() * 6),
        Math.floor(Math.random() * 6),
      ];
    } while (
      (pianoTarget[0] === 0 && pianoTarget[1] === 1 && pianoTarget[2] === 2) ||
      (pianoTarget[0] === pianoTarget[1] && pianoTarget[1] === pianoTarget[2])
    );
    pianoInput = [];
    punchedHoles = [];
  }
  randomizeExtras();

  function playPianoKey(idx) {
    if (idx < 0 || idx >= pianoNotes.length) return;
    initAudio();
    pianoActiveKey = idx;
    pianoActiveBlackKey = -1;
    pianoActiveTime = performance.now();
    const note = pianoNotes[idx];
    // Felt upright piano synthesis (fundamental + warm 2nd & 3rd harmonics + key thump)
    playNote(note.freq, 2.2, 0.055, 0, 'triangle');
    playNote(note.freq * 2, 1.1, 0.018, 0, 'sine');
    playNoiseBurst(0.018, 900, 2.5, 0.025, 0);

    if (puzzle === 'pianoGame' && !pianoSolved) {
      pianoInput.push(idx);
      if (pianoInput.length > 4) pianoInput.shift();

      // Check if last 4 notes match pianoTarget
      if (
        pianoInput.length === 4 &&
        pianoInput.every((val, i) => val === pianoTarget[i])
      ) {
        pianoSolved = true;
        puzzle = '';
        setTimeout(() => {
          playSFX('unlock');
          startCutscene('cutscene-piano', 13500);
        }, 380);
      } else {
        feedback = [
          `琴音在空曠的大廳裡輕輕迴盪。照著父親〈寄遠人〉詩中首句的四個音彈奏，就能解開譜架下的暗格。`,
          `The note echoes gently through the hall. Play the four notes from the first line of your father’s poem to unlock the music stand.`,
          `ピアノの響きが人気のない待合室に静かに溶けてゆく。父の詩〈遠き人へ〉の冒頭に記された四つの音を弾けば、譜面台の下の隠し扉が開くはずだ。`
        ];
      }
      render();
    } else {
      paint('', 1, performance.now());
    }
  }

  function playPianoBlackKey(bIdx) {
    if (bIdx < 0 || bIdx >= pianoBlackNotes.length) return;
    initAudio();
    pianoActiveKey = -1;
    pianoActiveBlackKey = bIdx;
    pianoActiveTime = performance.now();
    const note = pianoBlackNotes[bIdx];
    playNote(note.freq, 2.1, 0.052, 0, 'triangle');
    playNote(note.freq * 2, 1.0, 0.016, 0, 'sine');
    playNoiseBurst(0.018, 950, 2.5, 0.024, 0);
    if (puzzle === 'pianoGame' && !pianoSolved) {
      feedback = [
        `半音黑鍵的餘韻在候車大廳裡靜靜散開。`,
        `The sharp black key resonates softly through the waiting hall.`,
        `半音の黒鍵の余韻が、静かな待合室に淡く広がった。`
      ];
      render();
    } else {
      paint('', 1, performance.now());
    }
  }

  // Keyboard listener for playing the piano directly with 1-7 / A-J (white keys) and W E T Y U (black keys)!
  window.addEventListener('keydown', (e) => {
    if (puzzle !== 'pianoGame' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const bIdx = pianoBlackNotes.findIndex((n) => n.key === k);
    if (bIdx !== -1) {
      e.preventDefault();
      playPianoBlackKey(bIdx);
      return;
    }
    const idx = pianoNotes.findIndex((n) => n.key === k || n.alt === k);
    if (idx !== -1) {
      e.preventDefault();
      playPianoKey(idx);
    }
  });

  // =========================================================================
  // Full-Screen Black Act Intertitle Transition
  // =========================================================================
  const actCards = {
    1: {
      eyebrow: ['ACT I · 第一幕', 'ACT I', 'ACT I · 第一幕'],
      title: ['微涼的餘溫', 'Still Warmth', '微かなぬくもり'],
      sub: [
        '「如果有人醒來，檔案室桌上有熱茶，別著涼了。」',
        '“If anyone wakes up, there is warm tea on the archive table.”',
        '「もし目が覚めたら、資料室の机に温かいお茶がある。身体を冷やさないようにな。」'
      ],
    },
    2: {
      eyebrow: ['ACT II · 第二幕', 'ACT II', 'ACT II · 第二幕'],
      title: ['未寄出的家書', 'The Unsent Letter', '届かなかった手紙'],
      sub: [
        '「桌上的茶還是溫熱的，壓在杯底的信籤已經等了你一整年。」',
        '“The tea on the desk is still warm, and the letter beneath it has waited all year.”',
        '「机のお茶はまだ温かい。湯呑みの下に敷かれた便箋は、一年ずっとお前を待っていた。」'
      ],
    },
    3: {
      eyebrow: ['ACT III · 第三幕', 'ACT III', 'ACT III · 第三幕'],
      title: ['穿過長夜的訊號', 'Signal Through the Night', '長い夜を越える信号'],
      sub: [
        '「別怪自己回來得太晚，也別怪自己還不知道要找什麼。」',
        '“Don’t blame yourself for coming home late, or for not knowing what you seek.”',
        '「帰るのが遅くなったことを責めるな。何を探しているか分からなくてもいい。」'
      ],
    },
    4: {
      eyebrow: ['FINALE · 終章', 'FINALE', 'FINALE · 終章'],
      title: ['破曉前的末班車', 'The Last Train Before Dawn', '夜明け前の最終列車'],
      sub: [
        '「天亮以後，別再回頭看這座舊車站了，好好往前走。」',
        '“When morning comes, don’t look back at this old station anymore.”',
        '「夜が明けたら、もうこの古い駅を振り返るな。真っ直ぐ前へ歩いてゆくんだ。」'
      ],
    },
  };

  let actCardTimer = 0;
  function showActCard(actNumber) {
    const card = get('act-card');
    if (!card || !actCards[actNumber]) return;
    const info = actCards[actNumber];
    get('act-eyebrow').textContent = say(...info.eyebrow);
    get('act-title').textContent = say(...info.title);
    get('act-sub').textContent = say(...info.sub);
    card.hidden = false;
    playSFX('actCard');

    clearTimeout(actCardTimer);
    const hideCard = () => {
      card.hidden = true;
      get('location')?.focus({ preventScroll: true });
    };
    card.onclick = hideCard;
    actCardTimer = setTimeout(hideCard, reduced.matches ? 400 : 2750);
  }

  // =========================================================================
  // Hands-Free Cinematic Story Cutscenes
  // =========================================================================
  function getCutsceneStageText(name, progress) {
    if (name === 'cutscene-piano') {
      if (progress < 0.36) {
        return say(
          '很多年前的下雨午後，候車大廳的燈也是這樣暖黃。年幼的你坐在琴椅上夠不到踏板，老站長父親坐在身旁，寬厚的手掌輕輕覆在你的手背上。',
          'Many years ago on a rainy afternoon, the hall lamp glowed this same warm amber. Young you sat at the piano unable to reach the pedals, while your father gently guided your hands across the keys.',
          'ずっと昔の雨の午後、待合室の灯りもこんな琥珀色をしていた。ペダルに足の届かない幼いあなたの隣で、老駅長の父が大きな手のひらをそっとあなたの手の甲に重ねた。'
        );
      }
      if (progress < 0.72) {
        return say(
          '彈完那首曲子，他拿著鉛筆蹲在磁磚柱前，在柱面上畫下一道刻痕，笑著說：「等你長到比這道刻痕高的時候，就能一個人搭車去很遠的地方了。」',
          'After the song, he knelt by the tile pillar with a pencil, marking a line on the column with a smile: “When you grow taller than this mark, you’ll be able to take the train anywhere on your own.”',
          'その曲を弾き終えると、父は鉛筆を持ってタイル張りの柱の前にしゃがみ、柱に一本しるしを引いて笑った。「この線より大きくなったら、一人で汽車に乗って遠くまで行けるぞ。」'
        );
      }
      return say(
        '往事的光影隨雨聲漸漸淡去。琴譜架下的暗格喀一聲彈開，露出裡面泛黃的舊信紙。',
        'The memory dissolves softly into the sound of rain. A hidden compartment beneath the music stand clicks open, revealing yellowed pages inside.',
        '過ぎた日の光と影が雨音に溶けてゆく。譜面台の下の隠し扉がカチリと開き、黄ばんだ古い紙片が顔を覗かせた。'
      );
    }

    if (name === 'cutscene-rain') {
      if (progress < 0.35) {
        return say(
          '七年前的那個夜晚，傾盆大雨打在月台遮雨棚上。年輕氣盛的你提著行李走向列車，頭也沒有回地說：「這座小站太小了，我走了以後不會再回來。」',
          'Seven years ago, rain lashed the platform roof. Carrying your bag toward the train without looking back, you told him: “This station is too small. Once I leave, I’m not coming back.”',
          '七年前のあの夜、土砂降りの雨がホームの屋根を叩いていた。若さに任せて鞄を提げ、振り返りもせず列車へ歩きながらあなたは言い放った。「こんな小さな駅はもううんざりだ。一度出たら二度と戻らない。」'
        );
      }
      if (progress < 0.72) {
        return say(
          '老站長撐著一把黑傘追到月台邊，卻被緩緩關上的車門隔開。他隔著起霧的車窗大喊：「外面的路要是走累了，隨時回來！只要我還在，末班車就會等你！」',
          'Your father hurried to the platform edge holding out a black umbrella, separated from you by the closing doors. Through the fogged glass he called out: “If you ever get tired out there, come home! As long as I’m here, the last train will wait!”',
          '老駅長は黒い傘を手にホームの際まで駆け寄ったが、ゆっくり閉まる扉に隔てられた。曇った窓ガラス越しに父は叫んだ。「外の道に歩き疲れたら、いつでも帰ってこい！　俺がいる限り、最終列車はお前を待っている！」'
        );
      }
      return say(
        '列車駛進黑暗的隧道。年邁的他獨自站在空蕩蕩的月台燈下，舉著那把沒能送出去的黑傘，直到車尾燈徹底消失。而現在，這把傘終於回到了你手裡。',
        'The train vanished into the tunnel. He stood alone beneath the platform lamp holding the umbrella he couldn’t give you. Now, after seven years, that umbrella is finally in your hands.',
        '列車は暗いトンネルへと吸い込まれていった。年老いた父は誰もいないホームの灯りの下、渡せなかった黒い傘を握りしめたまま、尾灯が消えるまで立ち尽くしていた。――そして今、七年越しにその傘があなたの手に戻った。'
      );
    }

    if (name === 'cutscene-arrival') {
      if (progress < 0.38) {
        return say(
          '隧道深處的霧氣被兩道刺眼的暖白車頭燈劃破。鐵軌微微震動，銀灰色的末班列車伴隨著悠長的鳴笛，沿著枕木與鋼軌緩緩滑入第四〇四號月台。',
          'Twin warm headlights pierce the tunnel mist. The rails hum as the silver-gray last train sounds a long horn and glides along the tracks into Platform 404.',
          'トンネルの奥の濃霧を、二条の温かい前照灯が切り裂く。線路がかすかに震え、銀灰色の最終列車が長い汽笛とともに枕木の上を滑り、404番ホームへと静かに進入してくる。'
        );
      }
      if (progress < 0.74) {
        return say(
          '列車在月台黃線旁平穩停妥，氣動雙扇車門輕輕向兩側滑開，溫暖的木質車廂燈光頃刻傾瀉而出，在潮濕的磨石子地磚上映出長長的光影。',
          'The train brakes smoothly beside the yellow platform line. Its pneumatic double doors slide apart, spilling warm golden light from the wooden carriage across the wet terrazzo tiles.',
          '列車はホームの黄線の脇に穏やかに停車した。空気音を立てて両開きの扉が滑り開くと、木造客車の柔らかな灯りが溢れ出し、濡れたテラゾーの床に長い光の帯を落とした。'
        );
      }
      return say(
        '老站長一生守候的最後一班車，已經敞開車門停在你面前了。',
        'The final train your father waited his whole life to send off now stands open before you.',
        '老駅長が一生を懸けて見守り続けた最後の一本が、いま扉を開けてあなたの前に佇んでいる。'
      );
    }

    if (name === 'cutscene-ending-board') {
      if (progress < 0.34) {
        return say(
          '你提著那把遲到了七年的黑傘踏入溫暖的車廂。氣動車門在身後輕輕合攏，車窗外的月台燈下，彷彿佇立著老站長戴著制帽、微笑舉手敬禮的身影。',
          'Carrying the black umbrella seven years late, you step into the warm carriage. As the doors slide shut behind you, beneath the platform lamp outside stands the gentle silhouette of the old stationmaster raising his hand to his cap in farewell.',
          '七年遅れて受け取った黒い傘を手に、あなたは温かな客車へと足を踏み入れた。背後で扉が静かに閉まる。窓外のホームの灯りの下には、制帽を被り、微笑みながら敬礼する老駅長の影が佇んでいるように見えた。'
        );
      }
      if (progress < 0.67) {
        return say(
          '列車在幽暗的地底隧道裡加速前行。父親的黑傘靜靜靠在膝旁，剪過三枚歸途印記的車票躺在木窗台上，隧道盡頭漸漸泛起一抹破曉的金光。',
          'The train gathers speed through the underground tunnel. Your father’s black umbrella rests by your knee and the punched return ticket lies on the wooden sill as a golden glimmer blooms at the tunnel’s end.',
          '列車は暗い地下トンネルの中を次第に速度を上げてゆく。父の黒い傘を膝に寄せ、三つの帰路の印を切った切符を木の窓枠に置くと、トンネルの果てに夜明けの金色がかすかに滲み始めた。'
        );
      }
      return say(
        '第一道金白色的晨光穿透車窗灑滿車廂。波光粼粼的霧河岸與雲海翻湧的望山隘口在窗外次第展開——這一次，你終於帶著他的祝福，真正踏上了歸途。',
        'The first golden-white rays of daybreak flood the carriage. As the shimmering Misty Riverside and the sea of clouds over Mountain Pass unfold outside, you are finally on your way home.',
        '最初の一筋の朝陽が窓を貫き、車内を白金に染め上げる。きらめく霧河岸と雲海の広がる望山峠が車窓の向こうに次々と開けてゆく――今度こそ、父の祈りを胸に、あなたは本当の帰路についた。'
      );
    }

    if (name === 'cutscene-ending-send') {
      if (progress < 0.35) {
        return say(
          '你握著父親留下的黑傘與黃銅號誌燈站在月台黃線後。氣動車門輕輕合上，一格格溫暖的車窗光影從你眼前緩緩滑過。',
          'Holding your father’s black umbrella and brass signal lantern behind the yellow line, you watch the doors close as the warm carriage windows glide past.',
          '父の残した黒い傘と真鍮の合図灯を握りしめ、あなたは黄線の内側に立ち尽くす。扉がそっと閉まり、温かな車窓の光がひと枠ずつ目の前を滑り過ぎてゆく。'
        );
      }
      if (progress < 0.70) {
        return say(
          '兩盞紅色的車尾燈漸漸遠去，沒入隧道彼端的晨光裡。老站長掛念了一輩子的最後一班車，終於由你親手替他安全送出了第四〇四號月台。',
          'Twin red tail-lights recede into the morning light at the far end of the tunnel. You have safely sent off the final train your father watched over his whole life.',
          '二つの赤い尾灯が遠ざかり、トンネルの向こうの朝光へと溶けてゆく。老駅長が生涯気にかけていた最終列車を、いまあなた自身の手で404番ホームから無事に送り出したのだ。'
        );
      }
      return say(
        '你合上值班日誌，帶著那把黑傘拾級走上長長的石階。無名街口的天空已經破曉，雨後初晴的晨風正溫柔地吹過整座城市。',
        'Closing the shift log, you carry the black umbrella up the long stone stairs. Dawn has broken over the street, and a gentle morning breeze sweeps across the rain-washed city.',
        '当直日誌を閉じ、黒い傘を携えて長い石段を昇る。名もなき街角の空はすでに白み、雨上がりの朝の風が街じゅうを優しく吹き抜けていた。'
      );
    }

    if (name === 'cutscene-ending-early') {
      if (progress < 0.50) {
        return say(
          '你沒有等待那班尚未進站的列車，獨自穿過升起的鐵捲門，沿著長長的石階一步步走向地面。',
          'Without waiting for the train, you pass beneath the raised iron grille and climb the long stone stairs toward the surface.',
          'まだ見ぬ列車を待つことなく、あなたは上がった鉄格子の下をくぐり、長い石段を一歩ずつ地上へと昇っていった。'
        );
      }
      return say(
        '微涼的夜風吹過黎明前的無名街口。身後的地底深處，那盞為晚歸旅人留著的燈火依然安靜地亮著。',
        'A cool night breeze drifts across the pre-dawn street. Deep underground behind you, the lamp left for a late traveler still glows quietly.',
        '夜明け前の肌寒い風が名もなき街角を吹き抜ける。背後の地下深くでは、遅い帰りの旅人のために点された灯りが、いまも静かに燃え続けている。'
      );
    }
    return '';
  }

  function startCutscene(name, duration = 13000) {
    activeCutscene = name;
    cutsceneStart = performance.now();
    cutsceneDuration = reduced.matches ? 600 : duration;
    if (name === 'cutscene-ending-board') {
      bgmStep = 0;
      playSFX('endingBoard');
    } else if (name === 'cutscene-ending-send') {
      bgmStep = 0;
      playSFX('endingSend');
    } else if (name === 'cutscene-ending-early') {
      bgmStep = 0;
      playSFX('endingEarly');
    } else {
      playSFX('memory');
    }
    render();
  }

  // =========================================================================
  // Classical Poetic Clues (古詩線索，無括號直白劇透，與隨機謎題完全同步)
  // =========================================================================
  const roomMeta = {
    station: { code: ['01 / 第四〇四號月台', '01 / PLATFORM 404', '01 / 404番ホーム'] },
    service: { code: ['02 / 維修室', '02 / SERVICE ROOM', '02 / 整備室'] },
    archive: { code: ['03 / 站務檔案室', '03 / ARCHIVE', '03 / 駅務資料室'] },
    booth: { code: ['04 / 配電控制室', '04 / CONTROL ROOM', '04 / 配電制御室'] },
    lounge: { code: ['05 / 候車大廳', '05 / WAITING HALL', '05 / 待合室'] },
    gate: { code: ['06 / 出口閘門', '06 / EXIT GATE', '06 / 出口改札'] },
    radio: { code: ['07 / 廣播室', '07 / BROADCAST ROOM', '07 / 放送室'] },
    outside: { code: ['08 / 地面無名街口', '08 / STREET LEVEL', '08 / 地上の街角'] },
    carriage: { code: ['09 / 末班車廂', '09 / LAST TRAIN', '09 / 最終列車'] },
  };

  const cnNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const heightPoeticWords = ['百一十', '百二五', '百四十', '百五五', '百六八'];
  const trackPoeticWords = ['一〇二', '二〇七', '三〇五', '四〇四', '五一〇'];

  function getNoteText(key) {
    if (key === 'schedule') {
      // Classical Poem 1: 〈夜車行〉encoding lockerTarget[0], lockerTarget[1], lockerTarget[2]
      // Symbols: 0=彎月, 1=圓圈, 2=水波, 3=星芒, 4=山稜
      const firstLines = [
        '初發蛾眉彎月下',
        '初發團團圓圈月',
        '初發盈盈水波畔',
        '初發熠熠星芒底',
        '初發蒼蒼山稜口',
      ];
      const midLines = [
        '中渡清輝彎月影',
        '中渡澄明圓圈影',
        '中渡迢遞水波聲',
        '中渡闌干星芒落',
        '中渡嶙峋山稜雪',
      ];
      const endLines = [
        '終歸一鉤彎月眠',
        '終歸萬里圓圈夢',
        '終歸淼淼水波間',
        '終歸耿耿星芒曉',
        '終歸巍巍山稜巔',
      ];
      const jaFirstLines = [
        '発つは細き三日月の下',
        '発つは澄める円環の月',
        '発つは揺らぐ水波のほとり',
        '発つは瞬く星芒の底',
        '発つは蒼き山稜の口',
      ];
      const jaMidLines = [
        '半ば渡るは三日月の影',
        '半ば渡るは円環の光',
        '半ば渡るは水波の声',
        '半ば渡るは星芒の雨',
        '半ば渡るは山稜の雪',
      ];
      const jaEndLines = [
        '終に還るは三日月の眠り',
        '終に還るは円環の夢',
        '終に還るは水波のあわい',
        '終に還るは星芒の暁',
        '終に還るは山稜の嶺',
      ];
      const s1 = symbolDefs[lockerTarget[0]][1];
      const s2 = symbolDefs[lockerTarget[1]][1];
      const s3 = symbolDefs[lockerTarget[2]][1];
      return [
        `〈夜車行〉「夜雨孤燈四〇四，歸程三印莫相忘：${firstLines[lockerTarget[0]]}，${midLines[lockerTarget[1]]}，${endLines[lockerTarget[2]]}。」`,
        `[Verse of the Night Train] “Lonely lamp on Platform 404, remember the three emblems of the homeward journey: First departing beneath the ${s1}, crossing at mid-journey through the ${s2}, and finally coming home to rest beside the ${s3}.”`,
        `〈夜汽車の詩〉「夜雨の孤灯四〇四、帰路の三印忘るるなかれ。${jaFirstLines[lockerTarget[0]]}、${jaMidLines[lockerTarget[1]]}、${jaEndLines[lockerTarget[2]]}。」`
      ];
    }
    if (key === 'manual') {
      // Classical Poem 2: 〈送電吟〉encoding circuitTarget[0], circuitTarget[1], circuitTarget[2]
      // Circuits: 0=照明迴路, 1=廣播迴路, 2=號誌迴路
      const cFirst = [
        '先引照明破夜台',
        '先傳廣播徹夜台',
        '先明號誌定夜台',
      ];
      const cSecond = [
        '繼燃照明暖塵埃',
        '繼開廣播入夢來',
        '繼舉號誌引車來',
      ];
      const cThird = [
        '終教萬盞照明合',
        '終教萬里廣播開',
        '終教萬里號誌開',
      ];
      const jaCFirst = [
        '先ず照明回路を灯し闇のホームを照らせ',
        '先ず放送回路を繋ぎ夜のホームに響かせ',
        '先ず信号回路を掲げ闇のホームを定めよ',
      ];
      const jaCSecond = [
        '次いで照明回路を温め静寂を解き',
        '次いで放送回路を開き霧の奥へ届け',
        '次いで信号回路を点し列車を招き',
      ];
      const jaCThird = [
        '終に照明回路を結び万灯を輝かせよ',
        '終に放送回路を結び遠き声を通わせよ',
        '終に信号回路を結び帰路を拓け',
      ];
      const e1 = circuitDefs[circuitTarget[0]][1];
      const e2 = circuitDefs[circuitTarget[1]][1];
      const e3 = circuitDefs[circuitTarget[2]][1];
      return [
        `〈送電吟〉「${cFirst[circuitTarget[0]]}，${cSecond[circuitTarget[1]]}。${cThird[circuitTarget[2]]}，地脈沉雷莫妄動。」`,
        `[Verse of the Circuits] “First awaken ${e1} across the dark platform, next kindle ${e2} through the mist; finally let ${e3} open the way, and leave the grounded earth untouched.”`,
        `〈送電の歌〉「${jaCFirst[circuitTarget[0]]}。${jaCSecond[circuitTarget[1]]}。${jaCThird[circuitTarget[2]]}。されど大地の接地回路には触るるなかれ。」`
      ];
    }
    if (key === 'letter') {
      // Classical Poem 3: 〈寄遠人〉encoding Piano 4 notes, Suitcase 3 wheels (Season, Height, Track), and Radio Freq/Phase
      const nStr = pianoTarget.map((n) => cnNums[n + 1]).join('');
      const nEn = pianoTarget.map((n) => n + 1).join('-');
      const seasonWords = ['春霧', '夏雷', '秋霜', '冬雪', '梅雨'];
      const sWord = seasonWords[dialTarget[0]];
      const hWord = heightPoeticWords[dialTarget[1]];
      const trWord = trackPoeticWords[dialTarget[2]];
      const chWord = cnNums[tunerTargetFreq + 1];
      const phWord = cnNums[tunerTargetPhase + 1];
      return [
        `〈寄遠人〉「舊譜輕彈${nStr}音，空堂聽雨憶兒時。猶記${sWord}別離夜，柱留${hWord}寸心知。票印${trWord}歸期遠，頻尋${chWord}道${phWord}相思。」`,
        `[Poem for the Traveler] “Lightly play the old score of ${nEn} as rain falls on the hall. I still remember the night of ${dialOptions[0][dialTarget[0]][1]} when you left; the pillar keeps your mark at ${dialOptions[1][dialTarget[1]][1]}, and your ticket bears ${dialOptions[2][dialTarget[2]][1]}. To hear my parting words, seek channel ${tunerTargetFreq + 1} and phase ${tunerTargetPhase + 1}.”`,
        `〈遠き人へ〉「古き楽譜に${nEn}の音を弾けば、雨降る待合に幼き日が甦る。今も忘れじ、${dialOptions[0][dialTarget[0]][2]}の別れの夜。柱に残せし印は${dialOptions[1][dialTarget[1]][2]}、切符に刻みしは${dialOptions[2][dialTarget[2]][2]}。我が言の葉を聴かんとせば、第${tunerTargetFreq + 1}波段・第${tunerTargetPhase + 1}位相を尋ねよ。」`
      ];
    }
    return ['', '', ''];
  }

  function getRoomText(key) {
    if (key === 'station') {
      if (trainArrived) {
        return [
          ['第四〇四號月台', 'Platform 404', '404番ホーム'],
          [
            '銀灰色的末班列車靜靜停靠在月台邊，敞開的車門透出溫暖柔和的燈光，在潮濕的地磚上映出長長的光影。\n\n老站長守候了一整生的最後一班車，已經準備好發車了。',
            'The silver-gray last train rests beside the platform, warm light spilling from its open doors across the wet tiles.\n\nThe final train the old stationmaster waited his whole life to send off is ready for departure.',
            '銀灰色の最終列車がホームの脇に静かに停まり、開いた扉から温かく柔らかな灯りが濡れた床へ長く伸びている。\n\n老駅長が一生を懸けて見守り続けた最後の一本が、まもなく発車しようとしている。'
          ]
        ];
      }
      if (trainApproaching) {
        return [
          ['第四〇四號月台', 'Platform 404', '404番ホーム'],
          [
            '隧道深處傳來低沉的鐵軌共鳴，兩道車頭燈光在濃霧裡若隱若現。\n\n月台柱旁掛著父親生前使用的黃銅手提號誌燈——需要有人站在月台邊舉燈打出三次進站號誌，引導末班車安全停靠。',
            'A deep rumble echoes from the tunnel as twin headlights glimmer through the mist.\n\nYour father’s brass signal lantern hangs by the pillar—someone must raise it three times at the platform edge to guide the last train in.',
            'トンネルの奥から低いレールの響きが伝わり、二条の前照灯が濃霧の中に浮かび上がっている。\n\nホームの柱には父が生前使っていた真鍮の手提げ合図灯が掛かっている――誰かがホームの際で三度合図を送り、最終列車を安全に迎え入れなければならない。'
          ]
        ];
      }
      if (powered) {
        return [
          ['第四〇四號月台', 'Platform 404', '404番ホーム'],
          [
            '頭頂的日光燈管一盞盞亮起，微涼的光束穿過地底薄霧灑在磨石子地磚上。月台對面的「候車大廳」毛玻璃門已經解鎖，透出溫暖的琥珀色燈光。\n\n你忽然想起，檔案室桌上還留著那杯溫熱的茶。',
            'Overhead fluorescent tubes hum softly, casting cool light shafts through the underground mist onto the terrazzo floor. Across the tracks, the frosted glass doors of the Waiting Hall glow with warm amber light.\n\nYou remember the cup of warm tea waiting on the desk in the Archive.',
            '頭上の蛍光灯がひとつずつ灯り、冷ややかな光の筋が地下の薄霧を貫いてテラゾーの床を照らした。向かいの「待合室」のすりガラス扉も解錠され、温かな琥珀色の灯りが漏れている。\n\nふと、資料室の机に置かれていたあの温かいお茶を思い出した。'
          ]
        ];
      }
      return [
        ['第四〇四號月台', 'Platform 404', '404番ホーム'],
        [
          '你在微涼的地下月台長椅上醒來，肩上蓋著一件熟悉的舊站務大衣，口袋裡揣著一張七年前的回程票。廣播說到「末班車即將……」便斷了電。\n\n維修室門上貼著老站長熟悉的字跡：「又在車上睡著了吧？地底風涼，備用保險絲鎖在維修櫃裡。先把電接上，檔案室桌上有溫熱的茶。」',
          'You wake on a cool underground platform bench with a familiar old station coat draped over your shoulders and a seven-year-old return ticket in your pocket. The PA cuts out at “The last train will…”\n\nA note in the old stationmaster’s handwriting is taped to the service door: “Fell asleep on the train again? It’s cold underground—the spare fuse is in the service cabinet. Turn the power on first; there is warm tea on the archive table.”',
          'ひんやりとした地下ホームのベンチで目が覚めた。肩には見覚えのある古い駅員コートが掛けられ、ポケットには七年前の帰りの切符が入っている。構内放送が「最終列車がまもなく……」と言いかけて途絶えた。\n\n整備室の扉に老駅長の見慣れた筆跡のメモが貼られている。「また車内で眠り込んだのか？　地下は冷える。予備ヒューズは整備棚の中だ。先に電気を通せ。資料室の机に温かいお茶がある。」'
        ]
      ];
    }
    if (key === 'service') {
      return [
        ['維修室', 'Service Room', '整備室'],
        lockerOpen
          ? [
              '工作台旁的鐵櫃已經打開，老舊的燈泡在牆面投下柔和的暗影。牆角整齊排著老站長保養了數十年的維修工具。',
              'The metal cabinet beside the workbench stands open beneath a dim work lamp. Tools maintained for decades line the corner neatly.',
              '作業台の脇の鉄製ロッカーはすでに開いている。古びた裸電球が壁に柔らかな影を落とし、部屋の隅には老駅長が何十年も手入れしてきた工具が整然と並んでいる。'
            ]
          : [
              '機油與舊鐵器的氣味瀰漫在狹小的房間裡。備用保險絲鎖在牆角的鐵櫃中，鎖面嵌著五枚黃銅符號按鍵，旁邊刻著一行小字：「依月台題詩〈夜車行〉之三印順序開啟。」',
              'The scent of machine oil fills the small room. A spare fuse is locked inside the corner cabinet. Its brass keypad bears five symbols, inscribed: “Press the three emblems in the order of the platform poem.”',
              '機械油と古い鉄の匂いが狭い部屋に漂っている。予備ヒューズは隅の鉄製ロッカーに納められ、錠前には五つの真鍮の紋章ボタンが嵌め込まれている。傍らに小さな刻字がある。「ホームの詩〈夜汽車の詩〉にある三印の順に押せ。」'
            ]
      ];
    }
    if (key === 'archive') {
      return [
        ['站務檔案室', 'Station Archive', '駅務資料室'],
        teaChecked
          ? [
              '一排排值班日誌整齊停在去年冬天。木桌上那杯溫熱的茶散發著熟悉的清香，壓在杯底的家書背面題著一首老站長親筆寫下的〈寄遠人〉。\n\n他生前怕你在廢站這晚回來時面對一座冰冷黑暗的空車站，依然像從前一樣，替晚歸的你留了一盞燈與一杯溫熱的茶。',
              'Rows of shift journals end last winter. The cup of warm tea on the desk gives off a familiar fragrance, and on the back of the letter beneath it is a poem written in your father’s hand.\n\nAfraid you might return on the night the station closed to find it dark and cold, he left a lamp and a cup of warm tea waiting for you, just as he always did.',
              '並ぶ当直日誌は去年の冬で途切れている。木の机の上の温かいお茶が懐かしい香りを立て、湯呑みの下に敷かれた手紙の裏には、老駅長直筆の詩〈遠き人へ〉が記されていた。\n\n廃駅の夜に帰ってきたあなたが冷たく暗い無人駅に迎えられないよう、父は昔と変わらず、遅い帰りのために灯りと温かいお茶を残していたのだ。'
            ]
          : [
              '高窗透進微弱的月光，照見一排排停在同一晚的值班日誌。前景木桌上放著一杯溫熱的茶，旁邊擺著一本題有〈送電吟〉的配電手札，讓人以為老站長才剛離開座位不久。',
              'Faint moonlight filters through the high window across rows of shift logs. On the wooden table sits a cup of warm tea beside a power manual, as if the stationmaster just stepped away.',
              '高い窓から淡い月明かりが差し込み、同じ夜で止まった当直日誌の列を照らしている。手前の木の机には温かいお茶と、〈送電の歌〉が記された配電手帖が置かれ、まるで老駅長が今しがた席を立ったばかりのように見える。'
            ]
      ];
    }
    if (key === 'booth') {
      return [
        ['配電控制室', 'Control Room', '配電制御室'],
        powered
          ? [
              '三支主迴路閘刀都已推至頂端，類比電壓表散發著溫暖的琥珀色背光，指針穩定停在中央。',
              'All three main circuit levers are engaged at the top. The analog voltage gauges glow with warm amber backlight.',
              '三本の主回路レバーはすべて上端まで押し上げられ、アナログ電圧計が温かな琥珀色のバックライトを灯して中央で安定している。'
            ]
          : [
              '四支沉重的黃銅閘刀排在斷電的配電盤前。出口閘門、候車大廳與廣播室都仰賴這組備援電源。',
              'Four heavy brass breaker levers sit on the dead distribution board. The exit gate, waiting hall, and broadcast room all rely on this backup supply.',
              '電源の落ちた配電盤に、四本の重い真鍮レバーが並んでいる。出口改札も待合室も放送室も、この予備電源に繋がっている。'
            ]
      ];
    }
    if (key === 'lounge') {
      return [
        ['候車大廳', 'Waiting Hall', '待合室'],
        suitcaseOpen
          ? [
              '氣窗外下著綿密的夜雨，琥珀色立燈將溫暖的光暈灑在木長椅與角落那台老立式鋼琴上。\n\n長椅上的舊皮箱已經打開，裡面放著父親留給你的黑傘、合照、站長驗票鉗與那捲 B 面錄音帶。大廳盡頭通往「廣播室」的側門正亮著微光，那裡有可以播放這捲磁帶的盤式錄音機。',
              'Night rain streaks down the high window while an amber floor lamp bathes the wooden bench and the old upright piano in warm light.\n\nThe leather suitcase on the bench lies open, holding the black umbrella, photo, ticket punch, and Side-B cassette tape. At the end of the hall, the side door to the Broadcast Room glows softly—its tape deck can play the cassette.',
              '高窓の外では細やかな夜雨が降り続き、琥珀色のスタンドライトが木のベンチと隅の古いアップライトピアノを優しく照らしている。\n\nベンチの古い革トランクはすでに開かれ、父が残した黒い傘、写真、改札鋏、そしてB面のテープが納められていた。待合室の奥にある「放送室」への脇戸が淡く光っている――そこにはこのテープを再生できるオープンリール録音機がある。'
            ]
          : [
              '氣窗外下著綿密的夜雨，雨滴在玻璃上折射出微光。琥珀色立燈照亮了木長椅上的舊皮箱，大廳角落靜靜擺著一台老舊的立式鋼琴，旁邊的磁磚柱上留著幾道鉛筆刻痕。',
              'Rain streaks down the high windowpane, catching the light. An amber floor lamp illuminates an old leather suitcase on the wooden bench, while a weathered upright piano stands quietly in the corner beside a tile pillar marked with pencil lines.',
              '高窓の外を夜雨が伝い、ガラスに微かな光を滲ませている。琥珀色のスタンドライトが木のベンチの古い革トランクを照らし、隅には年季の入ったアップライトピアノと、鉛筆の背比べの跡が残るタイル張りの柱が静かに佇んでいる。'
            ]
      ];
    }
    if (key === 'gate') {
      return [
        ['出口閘門', 'Exit Gate', '出口改札'],
        powered
          ? [
              '鐵捲門已經升起，露出通往地面街口的長階梯。側邊是亮著暖紅「ON AIR」燈號的廣播室木門。',
              'The iron grille has risen, revealing the long stairs up to the street. Beside it stands the broadcast room door beneath a warm “ON AIR” lamp.',
              '鉄格子のシャッターが上がり、地上の街角へと続く長い石段が現れた。その脇には、柔らかな赤い「ON AIR」ランプが灯る放送室の木扉がある。'
            ]
          : [
              '沉重的鐵欄擋住了去路。門後有通往地面的樓梯與廣播室，但控制線路目前沒有電。',
              'A heavy iron grille blocks the way to the stairs and the broadcast room. The control line is currently unpowered.',
              '重い鉄格子が行く手を塞いでいる。その先には地上への階段と放送室があるが、制御回線はまだ停電したままだ。'
            ]
      ];
    }
    if (key === 'radio') {
      return [
        ['廣播室', 'Broadcast Room', '放送室'],
        sideBPlayed
          ? [
              '盤式錄音機的捲軸安靜停下，真空管示波器還閃著柔和的餘暉。老站長留在人世的最後一段話已經播完了，窗外的月台正傳來末班車進站的震動聲。',
              'The tape reels have come to rest while the vacuum-tube oscilloscope glows softly. Your father’s final message has finished playing, and the vibration of the approaching last train echoes from the platform outside.',
              'オープンリールの回転が静かに止まり、真空管オシロスコープに柔らかな余韻が揺れている。老駅長がこの世に残した最後の言葉は流れ終え、窓外のホームからは最終列車が近づく地響きが伝わってくる。'
            ]
          : [
              '隔音玻璃外就是無名月台。桌上的盤式錄音機緩緩轉動，真空管示波器泛著微光。耳機裡重複著老站長生前錄下的例行廣播：「我答應過，只要那孩子回來找這個地方，我就給他留一盞燈。」',
              'Beyond the glass lies the platform. On the desk, a tape deck spins slowly beside a glowing vacuum-tube oscilloscope. In the headphones, the attendant’s routine recording repeats: “I promised that if my child ever came back looking for this place, I would leave a light on.”',
              '防音ガラスの向こうに静かなホームが広がっている。机上のオープンリールがゆっくりと回り、真空管オシロスコープが淡く光る。ヘッドホンからは老駅長が生前に吹き込んだ定時放送が繰り返し流れていた。「約束したんだ。あの子がここを探して戻ってきたなら、いつだって灯りを点けておくと。」'
            ]
      ];
    }
    if (key === 'carriage') {
      return [
        ['末班車廂 · 破曉歸途', 'Last Train · Homeward at Daybreak', '最終列車 · 夜明けの帰路'],
        [
          '你坐在溫暖的木質車廂窗邊，父親留下的黑傘安靜靠在膝旁，親手剪下三枚歸途印記的回程票平放在窗台上。\n\n列車駛出幽暗的地底隧道，窗外依序掠過波光粼粼的霧河岸與雲海翻湧的望山隘口。破曉的第一道金白晨光穿透車窗灑在你肩上，彷彿那件舊站務大衣依然帶著父親掌心的溫度。\n\n第四〇四號月台不再是迷途者的滯留之地。那杯溫熱的茶、那首雨天的鋼琴曲、那把遲到了七年的黑傘，都在這個黎明化作了送你前行的力量。天亮以後，你終於可以不再回頭，好好地往前走了。',
          'You sit by the warm wooden carriage window with your father’s black umbrella resting against your knee and the return ticket—clipped with the three emblems of home—lying on the sill.\n\nEmerging from the underground tunnel, the train glides past the shimmering waters of Misty Riverside and the cloud-wreathed peaks of Mountain Pass. The first golden-white rays of daybreak warm your shoulders like the old station coat.\n\nPlatform 404 is no longer a limbo for the lost. The cup of warm tea, the rainy-day piano melody, and the umbrella that waited seven years have all become the strength carrying you forward into the morning.',
          '温かな木造客車の窓辺に腰掛け、父の残した黒い傘を膝に立てかける。三つの帰路の印を自分で切った帰りの切符が、木の窓枠に静かに置かれている。\n\n暗い地下トンネルを抜けると、車窓の向こうにきらめく霧河岸と、雲海が湧き立つ望山峠が次々と流れてゆく。夜明けの最初の光が窓越しに肩を照らし、古い駅員コート越しに父の手のひらのぬくもりが伝わるようだった。\n\n404番ホームはもう迷い人の留まる場所ではない。あの一杯の温かいお茶も、雨の日のピアノの旋律も、七年遅れて届いた黒い傘も、すべてがこの夜明けにあなたを前へ送り出す力へと変わった。朝が来たら、もう振り返らずに歩いてゆける。'
        ]
      ];
    }
    if (ending === 'send') {
      return [
        ['地面街口 · 目送黎明', 'Street Level · Sending Off the Dawn', '地上の街角 · 夜明けを見送る'],
        [
          '你在月台邊替老站長打完最後三次進站號誌，目送那班銀灰色的末班車載著溫暖的燈火駛向破曉，隨後撐起父親留下的黑傘，拾級走上地面的無名街口。\n\n雨已經停了，天邊浮起溫柔的金橘色朝霞。身後的地下車站完成了它最後一次發車，安靜地沉入晨光之中。\n\n你摸了摸口袋裡那張寫著「永遠有效」的回程車票。這一次，你替父親守完了最後一班夜車，也終於在黎明的微風裡與過去達成了和解。',
          'After raising the brass lantern three times on the platform to guide the final train into the dawn, you carry your father’s black umbrella up the stone steps to the street.\n\nThe night rain has cleared, and a rose-gold sunrise warms the city skyline. Beneath your feet, Platform 404 has completed its final departure and rests in peace.\n\nYour fingers brush the ticket in your pocket marked “Always Valid.” Having fulfilled your father’s final watch, you step forward into the morning breeze at peace with the past.',
          'ホームの際で老駅長に代わり最後の三度の合図を送り、温かな灯りを乗せた銀灰色の最終列車が夜明けへ走り去るのを見届けたあと、父の黒い傘を手に地上の街角へと石段を昇った。\n\n雨はすでに上がり、東の空には柔らかな朝焼けが広がっている。足元の地下駅は最後の発車を終え、朝の光の中へ静かに眠りについた。\n\nポケットの奥で「永久有効」と記された帰りの切符に指が触れる。父の最後の当直を見届けた今、夜明けの微風の中で、ようやく過去と和解できた気がした。'
        ]
      ];
    }
    return [
      ['地面街口 · 未竟之夜', 'Street Level · The Unfinished Night', '地上の街角 · 終わらぬ夜'],
      [
        '你穿過升起的鐵捲門，沿著長長的石階走上地面。黎明前的無名街口還籠罩在微涼的薄霧裡，遠處偶爾傳來一兩聲早班車的回音。\n\n身後的地下月台依然亮著剛恢復的燈火。你總覺得候車大廳的皮箱裡、或是廣播室緩緩轉動的磁帶上，還有老站長沒來得及對你說完的話。',
        'Passing through the raised iron gate, you climb the long stairs to the surface. The pre-dawn street lies wrapped in cool mist.\n\nDeep underground behind you, the restored lights of Platform 404 still hum softly—and you sense that in the Waiting Hall suitcase or the Broadcast Room tape deck, your father’s final words are still waiting to be heard.',
        '上がった鉄格子をくぐり、長い石段を昇って地上へ出た。夜明け前の名もなき街角はまだ肌寒い薄霧に包まれ、遠くから始発列車の微かな響きが届いている。\n\n背後の地下ホームには復旧したばかりの灯りが静かに点っている。待合室の革トランクの中か、あるいは放送室で回り続けるテープの奥に、老駅長がまだ伝えきれていない言葉が残っているような気がしてならない。'
      ]
    ];
  }

  function getPuzzleConfig(key) {
    if (key === 'locker') {
      return {
        title: ['維修櫃 · 五鍵符號鎖', 'Service Cabinet · Symbol Lock', '整備棚 · 五鍵紋章錠'],
        labels: symbolDefs,
        order: lockerTarget,
        prompt: [
          '五枚黃銅按鍵分別刻著「彎月、圓圈、水波、星芒、山稜」。請參照月台木牌上的古詩〈夜車行〉，依「初發、中渡、終歸」之序按下三枚印記。',
          'Five brass keys bear the Crescent, Circle, Wave, Star, and Peak. Follow the platform verse “Verse of the Night Train” and press the three emblems in order.',
          '五つの真鍮ボタンには「三日月・円環・水波・星芒・山稜」が刻まれている。ホームの木札に記された〈夜汽車の詩〉を辿り、「発つ・半ば渡る・終に還る」の順に三つの紋章を押そう。'
        ],
        hint: clues.has('schedule')
          ? getNoteText('schedule')
          : [
              '月台牆上的木牌似乎題著一首關於行車印記的〈夜車行〉。',
              'A wooden plaque on the platform bears a poem about the route’s emblems.',
              'ホームの壁の木札に、帰路の紋章を詠んだ〈夜汽車の詩〉が書かれていたはずだ。'
            ],
      };
    }
    if (key === 'circuits') {
      return {
        title: ['配電控制室 · 備援配電盤', 'Control Room · Breaker Board', '配電制御室 · 予備配電盤'],
        labels: circuitDefs,
        order: circuitTarget,
        prompt: [
          '四支沉重的黃銅閘刀排在配電盤上。請參照檔案室手札上的〈送電吟〉，避開地脈接地，依詩中「先、繼、終」之序推上三道迴路。',
          'Four brass levers line the breaker board. Follow the “Verse of the Circuits” from the Archive manual to engage the three main circuits in order.',
          '四本の重い真鍮レバーが配電盤に並んでいる。資料室の手帖にある〈送電の歌〉に従い、接地回路を避けて「先ず・次いで・終に」の順に三つの主回路を投入しよう。'
        ],
        hint: clues.has('manual')
          ? getNoteText('manual')
          : [
              '站務檔案室的木桌上有一本題著〈送電吟〉的手札。',
              'A manual on the Archive desk contains the “Verse of the Circuits.”',
              '駅務資料室の木の机に、〈送電の歌〉が記された手帖が置かれている。'
            ],
      };
    }
    if (key === 'pianoGame') {
      return {
        title: ['候車大廳 · 立式鋼琴', 'Waiting Hall · Upright Piano', '待合室 · アップライトピアノ'],
        prompt: [
          '指尖輕觸黑白琴鍵，琴聲便在空曠的候車大廳裡迴盪。若依序彈出父親家書題詩〈寄遠人〉首句所藏的四個音，就能解開譜架下的暗格。',
          'Touch the ivory and ebony keys to let the melody echo through the hall. Playing the four notes hidden in the first line of your father’s poem will unlock the compartment beneath the music stand.',
          '白と黒の鍵盤に指を触れると、音色が静かな待合室に響き渡る。父の手紙の詩〈遠き人へ〉の冒頭に隠された四つの音を順に弾けば、譜面台の下の隠し扉が開く。'
        ],
        hint: clues.has('letter')
          ? getNoteText('letter')
          : [
              '接通電源後，去站務檔案室看看那杯溫熱的茶與壓在杯底的家書吧。',
              'Once power is on, check the warm teacup and the letter beneath it in the Archive.',
              '電気を通したら、駅務資料室の温かいお茶と、その下に敷かれた手紙を確かめよう。'
            ],
      };
    }
    if (key === 'suitcase') {
      return {
        title: ['舊皮箱 · 三輪記憶鎖', 'Leather Suitcase · Memory Lock', '古い革トランク · 三連ダイヤル錠'],
        prompt: [
          '三組黃銅轉輪分別刻著季節、身高刻痕與車票番號。請吟味老站長家書背面的古詩〈寄遠人〉，對準三組轉輪後壓下銅扣開鎖。',
          'The three brass wheels bear the Season, Height Mark, and Ticket Track. Read your father’s poem to align the three wheels and press the brass latches.',
          '三つの真鍮ダイヤルにはそれぞれ季節、背比べの印、切符の番線が刻まれている。父の手紙の裏の詩〈遠き人へ〉を読み解き、三つを合わせて留め金を押し込もう。'
        ],
        hint: clues.has('letter')
          ? getNoteText('letter')
          : [
              '線索藏在檔案室家書背面的〈寄遠人〉詩中，亦可查看大廳磁磚柱與隨身車票。',
              'Clues are woven into the poem on the back of the Archive letter, as well as the hall pillar and your ticket.',
              '手がかりは資料室の手紙の裏にある〈遠き人へ〉に織り込まれている。待合室の柱や手元の切符も確かめてみよう。'
            ],
      };
    }
    if (key === 'punchGame') {
      return {
        title: ['站長驗票鉗 · 歸途車票', 'Conductor’s Ticket Punch · Return Ticket', '駅長の改札鋏 · 帰りの切符'],
        prompt: [
          '手上的黃銅驗票鉗跟隨著你的視線與手勢移動。車票上印著「彎月、圓圈、水波、星芒、山稜」五格印記，請依月台古詩〈夜車行〉中「初發、中渡、終歸」三印之序，將驗票鉗移至對應印記格上方並剪下圓孔。',
          'The brass ticket punch moves with your hand across the five emblem boxes on the ticket. Following the platform poem “Verse of the Night Train”, position the punch over each of the three emblems in order and clip the holes.',
          '手にした真鍮の改札鋏があなたの動きに合わせて動く。切符には「三日月・円環・水波・星芒・山稜」の五枠が並んでいる。ホームの詩〈夜汽車の詩〉にある三印の順に、該当する枠へ鋏を合わせて穴を開けよう。'
        ],
        hint: clues.has('schedule')
          ? getNoteText('schedule')
          : [
              '月台木牌上的古詩〈夜車行〉記載了初發、中渡、終歸的三枚印記。',
              'The poem on the platform plaque describes the three emblems in travel order.',
              'ホームの木札にある〈夜汽車の詩〉に、帰路の三つの紋章の順が記されている。'
            ],
      };
    }
    if (key === 'tunerGame') {
      return {
        title: ['廣播室 · 真空管調頻台', 'Broadcast Room · Wave Receiver', '放送室 · 真空管同調盤'],
        prompt: [
          '轉動右側的頻率波段與相位微調旋鈕，參照家書〈寄遠人〉末句所藏的道數，讓亮白色的即時波形與基準波完全重合。',
          'Turn the Frequency and Phase knobs on the right, following the final line of your father’s poem until the live waveform locks onto the reference wave.',
          '右側の波段と位相のつまみを回し、手紙〈遠き人へ〉の結びの句に従って、白い波形を基準波にぴったり重ねよう。'
        ],
        hint: clues.has('letter')
          ? getNoteText('letter')
          : [
              '家書背面的〈寄遠人〉末句「頻尋……道……相思」記載了波段與相位。',
              'The final line of the poem in the Archive letter holds the channel and phase numbers.',
              '資料室の手紙の裏にある〈遠き人へ〉の結びに、波段と位相の番号が記されている。'
            ],
      };
    }
    if (key === 'lanternGame') {
      return {
        title: ['第四〇四號月台 · 手提號誌燈', 'Platform 404 · Signal Lantern', '404番ホーム · 手提げ合図灯'],
        prompt: [
          '凝視手提號誌燈的琥珀色光圈，當外圍收縮的光環與中央燈框重疊時舉起提燈，向隧道裡的末班車發送三次進站號誌。',
          'Watch the lantern’s amber glow and raise the lantern when the converging ring overlaps the inner frame, sending three docking signals to the approaching train.',
          '合図灯の琥珀色の光を見つめ、収束する光の輪が中央の枠に重なる瞬間に灯りを掲げよう。トンネルの奥の最終列車へ三度進入合図を送るのだ。'
        ],
        hint: [
          '待收縮的亮白光環進入提燈中央的雙線圓框時即可揮燈回應。',
          'Raise the lantern when the shrinking white ring enters the double circle at the center of the globe.',
          '縮んでくる白い光の輪が中央の二重円に入った瞬間に合図灯を掲げよう。'
        ],
      };
    }
    return {};
  }

  function getInventoryList() {
    const items = [];
    const trWord = trackPoeticWords[dialTarget[2]];
    items.push({
      id: 'ticket',
      name: ticketPunched
        ? ['已剪孔的回程票', 'Punched Ticket', '入鋏済みの切符']
        : ['七年前的回程票', 'Old Return Ticket', '七年前の帰りの切符'],
      desc: ticketPunched
        ? [
            '車票上已由你親手剪下三枚整齊的圓孔，背面浮現出老站長用鉛筆寫的一行小字：「無論走得多遠，這張車票永遠有效。」',
            'Three neat holes are clipped into the ticket, revealing pencil writing on the back: “No matter how far you go, this ticket is always valid.”',
            '自分の手で三つの丸穴を開けた切符の裏に、老駅長の鉛筆書きが浮かび上がっていた。「どれほど遠くへ行こうとも、この切符は永久に有効だ。」'
          ]
        : [
            `七年前老站長塞進你大衣口袋的回程票。票面角落印著微小的「${trWord}番」字樣，五格印記欄還未剪上驗票孔。`,
            `The return ticket your father tucked into your coat seven years ago. The corner is faintly stamped “Track ${dialOptions[2][dialTarget[2]][1]}”, and its five emblem boxes are still unpunched.`,
            `七年前、老駅長があなたのコートのポケットに忍ばせた帰りの切符。券面の隅に小さく「${dialOptions[2][dialTarget[2]][2]}」と印字され、五つの紋章欄はまだ入鋏されていない。`
          ]
    });
    if (hasFuse) {
      items.push({
        id: 'fuse',
        name: ['備用保險絲', 'Spare Fuse', '予備ヒューズ'],
        desc: [
          '從維修櫃取出的玻璃管保險絲，鎢絲完好，可以裝進配電控制室的主電源槽。',
          'A heavy-duty glass fuse from the service cabinet. It fits the main socket in the Control Room.',
          '整備棚から取り出したガラス管ヒューズ。フィラメントは無傷で、配電制御室の主電源ソケットに収まりそうだ。'
        ]
      });
    }
    if (hasPunch) {
      items.push({
        id: 'punch',
        name: ['站長驗票鉗', 'Ticket Punch', '駅長の改札鋏'],
        desc: [
          '父親使用了四十年的黃銅驗票鉗，握柄被手掌摩挲得溫潤發亮。在候車大廳或點擊車票即可拿在手上替回程票剪孔。',
          'The brass ticket punch your father used for forty years, its handle worn smooth. Use it in the Waiting Hall or click your ticket to clip the route.',
          '父が四十年使い込んだ真鍮の改札鋏。持ち手は掌になじんで滑らかに光っている。待合室か切符の選択から、帰りの切符に入鋏できる。'
        ]
      });
    }
    if (hasPhoto) {
      items.push({
        id: 'photo',
        name: ['父子合照與黑傘', 'Photo & Umbrella', '親子写真と黒い傘'],
        desc: [
          '皮箱裡留著七年前你賭氣沒拿的黑傘，以及小時候父親在候車廳柱子刻痕前替你拍下的合照。點擊可重溫當年的記憶。',
          'The black umbrella you refused seven years ago, alongside a photo taken by the height mark on the hall pillar. Click to revisit the memory.',
          '七年前に意地を張って受け取らなかった黒い傘と、幼い頃に待合室の背比べの柱の前で父と撮った写真。選ぶと当時の記憶が蘇る。'
        ]
      });
    }
    if (hasSideB) {
      items.push({
        id: 'tapeB',
        name: ['父親的錄音帶', 'Father’s Tape', '父の録音テープ'],
        desc: [
          '手寫標籤寫著：「B 面 · 給回家的你」。將它帶去「廣播室」放進盤式錄音機裡，就能聽見父親留下的聲音。',
          'Labeled in your father’s handwriting: “Side B · For You, Coming Home.” Take it to the Broadcast Room to play it on the reel-to-reel deck.',
          '手書きのラベルに「B面・帰ってきたお前へ」とある。「放送室」のオープンリールに掛ければ、父の残した声が聴けるはずだ。'
        ]
      });
    }
    return items;
  }

  function computeProgress() {
    let score = 1;
    if (clues.has('schedule')) score += 1;
    if (lockerOpen) score += 2;
    if (powered) score += 2;
    if (teaChecked) score += 2;
    if (pianoSolved) score += 1;
    if (suitcaseOpen) score += 2;
    if (ticketPunched) score += 1;
    if (sideBPlayed) score += 1;
    if (trainArrived) score += 1;
    if (ending) score = 15;
    return Math.min(100, Math.round((score / 15) * 100));
  }

  // =========================================================================
  // HDR Volumetric & High-Definition 640x360 Renderer
  // =========================================================================
  function rect(color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }
  function strokeRect(color, x, y, width, height, lw = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  }
  function shape(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }
  function circle(color, cx, cy, r, hollow = false, lw = 1.6) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (hollow) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function radialGlow(cx, cy, rInner, rOuter, colorStart, colorEnd = 'rgba(0,0,0,0)') {
    const grad = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
    grad.addColorStop(0, colorStart);
    grad.addColorStop(1, colorEnd);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.fill();
  }
  function linearRay(x0, y0, x1, y1, points, colorStart, colorEnd = 'rgba(0,0,0,0)') {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, colorStart);
    grad.addColorStop(1, colorEnd);
    shape(grad, points);
  }
  function grain(seed, count) {
    for (let i = 0; i < count; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = (seed % 640) * 0.5;
      const y = ((seed >>> 10) % 360) * 0.5;
      rect(i % 5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)', x, y, (i % 2) + 0.5, 0.5);
    }
  }

  function drawSymbolIcon(type, cx, cy, color = '#f0efed', bgColor = '#141416') {
    if (type === 0) {
      // Crescent Moon (彎月)
      circle(color, cx, cy, 7.5);
      circle(bgColor, cx + 3.5, cy - 2, 6.2);
    } else if (type === 1) {
      // Circle (圓圈)
      circle(color, cx, cy, 7.5, true, 1.8);
      circle(color, cx, cy, 2.2);
    } else if (type === 2) {
      // Wave (水波)
      for (let row = -4; row <= 4; row += 4) {
        for (let dx = -8; dx <= 6; dx += 4) {
          rect(color, cx + dx, cy + row, 2, 1.5);
          rect(color, cx + dx + 2, cy + row + 1.5, 2, 1.5);
        }
      }
    } else if (type === 3) {
      // Star (星芒)
      shape(color, [[cx, cy - 8], [cx + 2.2, cy - 2.2], [cx + 8, cy], [cx + 2.2, cy + 2.2], [cx, cy + 8], [cx - 2.2, cy + 2.2], [cx - 8, cy], [cx - 2.2, cy - 2.2]]);
    } else {
      // Mountain Peak (山稜)
      shape(color, [[cx - 9, cy + 6], [cx - 2, cy - 6], [cx + 3, cy + 1], [cx + 5, cy - 3], [cx + 9, cy + 6]]);
    }
  }

  function getTunerLockPercent() {
    const freqDiff = Math.abs(tunerFreq - tunerTargetFreq);
    const phaseDiff = Math.abs(tunerPhase - tunerTargetPhase);
    return Math.max(12, Math.round(100 - freqDiff * 24 - phaseDiff * 20));
  }

  // =========================================================================
  // Detailed Character, Arched Umbrella & Commuter Train Drawing Helpers
  // =========================================================================
  function drawOpenUmbrella(cx, cy, rx, ry, shaftLen, t = 0, facing = 1) {
    // 1. Central steel shaft descending from canopy apex into the character's hand
    const handY = cy + shaftLen;
    ctx.strokeStyle = '#c4d2e2';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry * 0.3);
    ctx.lineTo(cx, handY);
    ctx.stroke();

    // 2. Curved wooden J-handle at the bottom of the shaft
    ctx.strokeStyle = '#d8b688';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, handY - 3);
    ctx.lineTo(cx, handY + 1.5);
    ctx.arc(cx - facing * 2.6, handY + 1.5, 2.6, facing > 0 ? 0 : Math.PI, facing > 0 ? Math.PI : 0, false);
    ctx.stroke();

    // 3. Top metallic ferrule spike above the canopy dome
    ctx.strokeStyle = '#dce6f4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry - 4.5);
    ctx.lineTo(cx, cy - ry + 1);
    ctx.stroke();
    circle('#eef4fc', cx, cy - ry - 4.5, 1.1);

    // 4. Arched 4-panel umbrella canopy with scalloped bottom rim
    const domeGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + 3);
    domeGrad.addColorStop(0, '#273142');
    domeGrad.addColorStop(0.55, '#141a24');
    domeGrad.addColorStop(1, '#0b0e14');

    const p0 = cx - rx;
    const p1 = cx - rx * 0.5;
    const p2 = cx;
    const p3 = cx + rx * 0.5;
    const p4 = cx + rx;

    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.moveTo(p0, cy);
    // Smooth arched dome top
    ctx.bezierCurveTo(cx - rx * 0.82, cy - ry * 0.98, cx - rx * 0.25, cy - ry, cx, cy - ry);
    ctx.bezierCurveTo(cx + rx * 0.25, cy - ry, cx + rx * 0.82, cy - ry * 0.98, p4, cy);
    // 4 concave scalloped panels along bottom edge
    ctx.quadraticCurveTo((p3 + p4) * 0.5, cy - 3.4, p3, cy + 0.8);
    ctx.quadraticCurveTo((p2 + p3) * 0.5, cy - 3.2, p2, cy + 1.2);
    ctx.quadraticCurveTo((p1 + p2) * 0.5, cy - 3.2, p1, cy + 0.8);
    ctx.quadraticCurveTo((p0 + p1) * 0.5, cy - 3.4, p0, cy);
    ctx.closePath();
    ctx.fill();

    // 5. Crisp wet specular highlight along upper dome arch
    ctx.strokeStyle = 'rgba(218, 236, 255, 0.86)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(p0, cy);
    ctx.bezierCurveTo(cx - rx * 0.82, cy - ry * 0.98, cx - rx * 0.25, cy - ry, cx, cy - ry);
    ctx.bezierCurveTo(cx + rx * 0.25, cy - ry, cx + rx * 0.82, cy - ry * 0.98, p4, cy);
    ctx.stroke();

    // 6. Curved internal umbrella ribs & metallic rib tips
    ctx.strokeStyle = 'rgba(180, 206, 236, 0.42)';
    ctx.lineWidth = 0.9;
    for (const [rxPt, ryPt] of [[p1, cy + 0.8], [p2, cy + 1.2], [p3, cy + 0.8]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.quadraticCurveTo((cx + rxPt) * 0.5, cy - ry * 0.55, rxPt, ryPt);
      ctx.stroke();
    }
    for (const [tipX, tipY] of [[p0, cy], [p1, cy + 0.8], [p2, cy + 1.2], [p3, cy + 0.8], [p4, cy]]) {
      circle('#d8e4f2', tipX, tipY, 0.9);
    }

    // 7. Animated raindrop splashes bouncing off the dome & dripping from rib tips
    for (let s = 0; s < 5; s++) {
      const phase = (t * 3.2 + s * 0.21) % 1;
      const sx = cx + (s - 2) * (rx * 0.38);
      const baseArcY = cy - ry * (1 - Math.pow((s - 2) / 2.4, 2) * 0.78);
      const splashY = baseArcY - phase * 4.5;
      circle(`rgba(205, 232, 255, ${(1 - phase) * 0.85})`, sx + (phase - 0.5) * 3, splashY, 0.9);
    }
  }

  function drawFoldedUmbrella(handX, handY, tipX, tipY) {
    const dx = tipX - handX;
    const dy = tipY - handY;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    ctx.save();
    ctx.translate(handX, handY);
    // Rotate so +Y points along the umbrella shaft from (handX, handY) to (tipX, tipY), and -Y points straight UP out of the handle
    ctx.rotate(Math.atan2(uy, ux) - Math.PI / 2);

    const collarY = Math.min(7.5, len * 0.13);
    const hookR = Math.min(3.5, Math.max(2.4, len * 0.062));
    const ferruleY = len * 0.88;
    const strapY = len * 0.48;

    // 1. Curved Wooden J-Handle: straight shaft from collarY up to 0, then 180-deg semicircular hook over the top (y < 0)!
    for (const [col, lw] of [['#4a301c', 3.0], ['#e2be8c', 1.9]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, collarY);
      ctx.lineTo(0, 0);
      ctx.arc(-hookR, 0, hookR, 0, Math.PI, true);
      ctx.lineTo(-hookR * 2, hookR * 0.55);
      ctx.stroke();
    }

    // 2. Folded Black Canopy Fabric (gathered at collar, gently pleated at middle strap, tapered toward ferrule)
    shape('#121720', [
      [-1.5, collarY],
      [1.5, collarY],
      [2.6, strapY],
      [1.1, ferruleY],
      [-1.1, ferruleY],
      [-2.6, strapY],
    ]);

    // Subtle longitudinal pleat highlights along the folded black cloth
    ctx.strokeStyle = 'rgba(200, 222, 248, 0.42)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-0.8, collarY + 1);
    ctx.lineTo(-1.5, strapY);
    ctx.lineTo(-0.5, ferruleY);
    ctx.moveTo(0.6, collarY + 1);
    ctx.lineTo(1.1, strapY);
    ctx.lineTo(0.4, ferruleY);
    ctx.stroke();

    // 3. Brass Collar Ring at the neck of the canopy
    rect('#dfc078', -1.8, collarY - 0.8, 3.6, 1.8);

    // 4. Horizontal Fabric Tie-Strap & small metallic snap button in the middle
    rect('#283244', -2.7, strapY - 1.1, 5.4, 2.2);
    circle('#dce6f4', 0.9, strapY, 0.7);

    // 5. Sleek Silver Ferrule Tip at the bottom end
    shape('#dce6f4', [
      [-1.0, ferruleY],
      [1.0, ferruleY],
      [0.45, len],
      [-0.45, len],
    ]);

    ctx.restore();
  }

  function drawStationmasterFigure(x, footY, scale = 1, opts = {}) {
    const {
      facing = 1,
      hasUmbrella = true,
      offerUmbrella = false,
      salute = false,
      sepia = false,
      stride = 0,
      t = 0,
    } = opts;
    const coatCol = sepia ? '#382f28' : '#222c3c';
    const coatEdge = sepia ? '#6e5c4e' : '#4e6078';
    const skinCol = sepia ? '#ebd8be' : '#dce6f2';
    const capCol = sepia ? '#28201b' : '#18202c';
    const goldCol = '#e8c67a';

    const isRunning = Math.abs(stride) > 0.001;
    const bob = isRunning ? Math.abs(Math.sin(stride)) * 1.8 * scale : 0;
    const lean = isRunning ? facing * 1.6 * scale : 0;
    const legSwing = isRunning ? Math.sin(stride) * 6.5 * scale : 0;

    const headY = footY - 46 * scale - bob;
    const shoulderY = footY - 38 * scale - bob;
    const hemY = footY - 11 * scale - bob * 0.6;

    // 1. If holding open umbrella overhead, draw canopy & shaft behind/above head
    const umbX = x + lean + facing * 2 * scale;
    const umbY = headY - 9 * scale;
    if (hasUmbrella) {
      drawOpenUmbrella(umbX, umbY, 24 * scale, 13.5 * scale, 22 * scale, t, facing);
    }

    // 2. Animated Striding Legs, Knees & Boots (when running/walking vs standing)
    if (isRunning) {
      const leg1FootX = x - 1.5 * scale - legSwing;
      const leg2FootX = x + 1.5 * scale + legSwing;
      const leg1Lift = Math.max(0, -Math.cos(stride)) * 2.8 * scale;
      const leg2Lift = Math.max(0, Math.cos(stride)) * 2.8 * scale;

      // Back leg & boot
      ctx.strokeStyle = '#12161e';
      ctx.lineWidth = 3.8 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 2 * scale, hemY - 1 * scale);
      ctx.lineTo((x - 2 * scale + leg1FootX) * 0.5 + facing * 1.5 * scale, (hemY + footY - leg1Lift) * 0.5);
      ctx.lineTo(leg1FootX, footY - 1.5 * scale - leg1Lift);
      ctx.stroke();
      rect('#0b0d12', leg1FootX - (facing > 0 ? 1.5 : 4.5) * scale, footY - 2.6 * scale - leg1Lift, 6 * scale, 2.5 * scale);

      // Front leg & boot
      ctx.strokeStyle = '#1c2330';
      ctx.lineWidth = 3.8 * scale;
      ctx.beginPath();
      ctx.moveTo(x + 2 * scale, hemY - 1 * scale);
      ctx.lineTo((x + 2 * scale + leg2FootX) * 0.5 + facing * 1.8 * scale, (hemY + footY - leg2Lift) * 0.5);
      ctx.lineTo(leg2FootX, footY - 1.5 * scale - leg2Lift);
      ctx.stroke();
      rect('#0b0d12', leg2FootX - (facing > 0 ? 1.5 : 4.5) * scale, footY - 2.6 * scale - leg2Lift, 6 * scale, 2.5 * scale);
      ctx.lineCap = 'butt';

      // Water splash droplets kicked up behind boots on the wet platform
      const splashX = Math.min(leg1FootX, leg2FootX) - facing * 4 * scale;
      circle('rgba(195, 224, 255, 0.45)', splashX, footY - 2 * scale - ( bob * 0.8 ), 1.2 * scale);
      circle('rgba(195, 224, 255, 0.35)', splashX - facing * 3 * scale, footY - 4 * scale, 0.9 * scale);
    } else {
      rect('#12161e', x - 5 * scale, hemY, 4 * scale, 11 * scale);
      rect('#1a202c', x + 1.5 * scale, hemY, 4 * scale, 11 * scale);
      rect('#0b0d12', x - 6 * scale, footY - 2.5 * scale, 6 * scale, 2.5 * scale);
      rect('#0b0d12', x + 1 * scale, footY - 2.5 * scale, 6 * scale, 2.5 * scale);
    }

    // 3. Tailored long stationmaster overcoat (swaying with stride when running)
    const hemFlare = isRunning ? Math.abs(legSwing) * 0.35 : 0;
    shape(coatCol, [
      [x + lean - 7.5 * scale, shoulderY],
      [x + lean + 7.5 * scale, shoulderY],
      [x + 9.5 * scale + hemFlare, hemY],
      [x - 9.5 * scale - hemFlare, hemY],
    ]);
    ctx.strokeStyle = coatEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + lean - 7.5 * scale, shoulderY);
    ctx.lineTo(x - 9.5 * scale - hemFlare, hemY);
    ctx.moveTo(x + lean + 7.5 * scale, shoulderY);
    ctx.lineTo(x + 9.5 * scale + hemFlare, hemY);
    ctx.stroke();

    // Brass coat buttons & warm scarf at collar
    rect('#c8a87e', x + lean - 4.5 * scale, shoulderY - 1.5 * scale, 9 * scale, 3 * scale);
    for (let b = 0; b < 3; b++) {
      circle(goldCol, x + lean + facing * 2 * scale, shoulderY + (6 + b * 6) * scale, 0.9 * scale);
    }

    // 4. Head & silver-gray hair
    const hx = x + lean;
    circle(skinCol, hx, headY, 5.8 * scale);
    rect('#c8d4e4', hx - facing * 5.5 * scale, headY - 2 * scale, 3 * scale, 4 * scale);

    // 5. Peaked Stationmaster Cap (Crown, gold band, badge & visor brim)
    shape(capCol, [
      [hx - 6.5 * scale, headY - 3 * scale],
      [hx - 5.5 * scale, headY - 8.5 * scale],
      [hx + 6.5 * scale, headY - 8.5 * scale],
      [hx + 6.5 * scale, headY - 3 * scale],
    ]);
    rect(goldCol, hx - 6 * scale, headY - 4.2 * scale, 12 * scale, 1.4 * scale);
    circle('#fff2c8', hx + facing * 2 * scale, headY - 6 * scale, 1.1 * scale);
    // Visor brim
    shape('#0d1118', [
      [hx + facing * 2 * scale, headY - 3.2 * scale],
      [hx + facing * 10 * scale, headY - 1.8 * scale],
      [hx + facing * 9 * scale, headY - 0.5 * scale],
      [hx + facing * 1 * scale, headY - 1.8 * scale],
    ]);

    // 6. Arm gripping the open umbrella's J-handle
    if (hasUmbrella) {
      const handX = umbX;
      const handY = umbY + 21 * scale;
      ctx.strokeStyle = coatEdge;
      ctx.lineWidth = 3.2 * scale;
      ctx.beginPath();
      ctx.moveTo(hx - facing * 2 * scale, shoulderY + 4 * scale);
      ctx.lineTo(handX, handY);
      ctx.stroke();
      circle(skinCol, handX, handY, 1.8 * scale);
    }

    // 7. Second arm: offering the spare folded umbrella OR saluting cap brim
    if (offerUmbrella) {
      const armWave = isRunning ? Math.sin(stride) * 1.5 * scale : 0;
      const extX = hx + facing * 16 * scale;
      const extY = shoulderY + 5 * scale + armWave;
      ctx.strokeStyle = coatCol;
      ctx.lineWidth = 3.4 * scale;
      ctx.beginPath();
      ctx.moveTo(hx + facing * 4 * scale, shoulderY + 4 * scale);
      ctx.lineTo(extX, extY);
      ctx.stroke();
      circle(skinCol, extX, extY, 2 * scale);
      drawFoldedUmbrella(extX, extY, extX + facing * 18 * scale, extY - 9 * scale);
    } else if (salute) {
      ctx.strokeStyle = coatEdge;
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.moveTo(hx + facing * 4 * scale, shoulderY + 4 * scale);
      ctx.lineTo(hx + facing * 10 * scale, headY - 1 * scale);
      ctx.lineTo(hx + facing * 7 * scale, headY - 3 * scale);
      ctx.stroke();
      circle(skinCol, hx + facing * 7 * scale, headY - 3 * scale, 1.7 * scale);
    }
  }

  function drawTravelerFigure(x, footY, scale = 1, stride = 0) {
    const headY = footY - 43 * scale;
    const shoulderY = footY - 35 * scale;
    const hemY = footY - 12 * scale;
    const legSwing = Math.sin(stride) * 4 * scale;

    // Walking legs
    ctx.strokeStyle = '#1b222e';
    ctx.lineWidth = 3.2 * scale;
    ctx.beginPath();
    ctx.moveTo(x - 2 * scale, hemY);
    ctx.lineTo(x - 2 * scale - legSwing, footY);
    ctx.moveTo(x + 2 * scale, hemY);
    ctx.lineTo(x + 2 * scale + legSwing, footY);
    ctx.stroke();

    // Coat silhouette
    shape('#38465c', [
      [x - 6.5 * scale, shoulderY],
      [x + 6.5 * scale, shoulderY],
      [x + 8.5 * scale, hemY],
      [x - 8.5 * scale, hemY],
    ]);
    // Scarf & head
    rect('#d8ba92', x - 4 * scale, shoulderY - 1.5 * scale, 8 * scale, 2.5 * scale);
    circle('#e6eef8', x, headY, 5.4 * scale);
    shape('#1c222c', [
      [x - 5.6 * scale, headY - 1 * scale],
      [x - 4 * scale, headY - 6.2 * scale],
      [x + 5.6 * scale, headY - 5 * scale],
      [x + 5.8 * scale, headY + 0.5 * scale],
    ]);

    // Arm carrying vintage leather suitcase
    const bagX = x + 7 * scale;
    const bagY = footY - 19 * scale;
    ctx.strokeStyle = '#4c5e78';
    ctx.lineWidth = 2.8 * scale;
    ctx.beginPath();
    ctx.moveTo(x + 3 * scale, shoulderY + 4 * scale);
    ctx.lineTo(bagX + 6 * scale, bagY);
    ctx.stroke();
    rect('#6e523c', bagX, bagY + 2 * scale, 13 * scale, 9 * scale);
    strokeRect('#cbb08e', bagX, bagY + 2 * scale, 13 * scale, 9 * scale);
    rect('#cbb08e', bagX + 4 * scale, bagY, 5 * scale, 2 * scale);
  }

  function drawFinBadge() {
    rect('rgba(8, 9, 12, 0.76)', 248, 152, 60, 18);
    strokeRect('rgba(255, 240, 205, 0.55)', 248, 152, 60, 18);
    ctx.fillStyle = '#fff4d8';
    ctx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FIN · 404', 278, 164);
    ctx.textAlign = 'start';
  }

  // True 1-Point Perspective Platform, Arched Tunnel Portal & Full-Scale Receding Train on Steel Rails
  function drawPerspectiveTunnelAndRecedingTrain(p, t, dawnAmount = 0) {
    // 1. Perspective Track Bed & Ballast on the Right (converging toward tunnel arch at x: 232, y: 114)
    shape('#070a10', [[182, 112], [282, 112], [320, 162], [124, 162]]);

    // 2. Arched Masonry / Concrete Tunnel Portal at the end of the tracks (x: 170..294, y: 20..114)
    rect('#1a2230', 170, 22, 124, 92);
    strokeRect('#3e4c62', 170, 22, 124, 92);
    rect('#2b3648', 166, 18, 132, 5); // tunnel portal coping cornice
    for (let py = 34; py < 110; py += 12) {
      rect('rgba(255, 255, 255, 0.05)', 171, py, 122, 0.8);
    }

    // Semicircular Arched Tunnel Bore (center: 232, 72, radius: 46 -> width 92px, height 88px)
    ctx.fillStyle = '#030508';
    ctx.beginPath();
    ctx.moveTo(186, 114);
    ctx.lineTo(186, 72);
    ctx.arc(232, 72, 46, Math.PI, 0, false);
    ctx.lineTo(278, 114);
    ctx.closePath();
    ctx.fill();

    // Concrete arch ring voussoir highlight
    ctx.strokeStyle = '#5c6c84';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(186, 114);
    ctx.lineTo(186, 72);
    ctx.arc(232, 72, 46, Math.PI, 0, false);
    ctx.lineTo(278, 114);
    ctx.stroke();

    // Optional warm daybreak glow deep inside the tunnel bore (for Ending 2)
    if (dawnAmount > 0) {
      radialGlow(232, 86, 4, 78, `rgba(255, 224, 168, ${dawnAmount})`);
    }

    // Overhead catenary contact wire entering the tunnel arch
    ctx.strokeStyle = 'rgba(150, 172, 200, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(238, 18);
    ctx.lineTo(232, 50);
    ctx.stroke();

    // 3. Perspective Wooden Sleepers & Converging Steel Rails (locked to exact train wheel gauge!)
    const railLeftAtY = (y) => 209 - ((y - 114) / 48) * 12;
    const railRightAtY = (y) => 255 + ((y - 114) / 48) * 20;

    for (let s = 0; s <= 8; s++) {
      const frac = Math.pow(s / 8, 1.35);
      const ry = 114 + frac * 46;
      const rL = railLeftAtY(ry);
      const rR = railRightAtY(ry);
      const overhang = 8 + frac * 14;
      const tieH = Math.max(1.4, 1.4 + frac * 2.2);
      rect('#231e1b', rL - overhang, ry, (rR - rL) + overhang * 2, tieH);
    }

    // Continuous Left & Right Steel Rails converging into the tunnel bore
    shape('#7e8ea6', [[208, 114], [210.5, 114], [199.5, 162], [196, 162]]);
    shape('#7e8ea6', [[253.5, 114], [256, 114], [276, 162], [272.5, 162]]);
    shape('#384252', [[210.5, 114], [212, 114], [201, 162], [199.5, 162]]);
    shape('#384252', [[256, 114], [257.5, 114], [277.5, 162], [276, 162]]);

    // 4. Perspective Platform Surface, Concrete Drop-Wall & Yellow Tactile Line on the Left
    shape('#161e2b', [[182, 112], [186, 116], [134, 162], [122, 162]]);
    shape('#0d131d', [[0, 112], [182, 112], [122, 162], [0, 162]]);
    shape('#4e5c70', [[180, 112], [182, 112], [122, 162], [119, 162]]);
    shape('#d8b458', [[174, 112], [177, 112], [112, 162], [105, 162]]);

    // 5. Full-Scale Rear Car of the Commuter Train riding ON the Steel Rails
    // Scales from massive foreground car (114x98 at p=0) to tunnel-filling car (76x66 at p=1)
    const depth = Math.min(1, Math.max(0, p));
    const railY = Math.round(154 - depth * 38); // moves along the rails from y=154 to y=116
    const rL = railLeftAtY(railY);
    const rR = railRightAtY(railY);
    const gauge = rR - rL; // 46px at tunnel mouth -> 72.5px in foreground
    const tcx = Math.round((rL + rR) * 0.5);
    const cw = Math.round(gauge * 1.62); // 117px in foreground -> 75px at tunnel mouth!
    const ch = Math.round(cw * 0.86);   // 101px in foreground -> 64px at tunnel mouth!
    const sc = cw / 90;
    const cx0 = tcx - Math.round(cw / 2);
    const cy0 = railY - ch;

    // Angled crimson tail-light reflection streaks along the two steel rails behind the train
    const glowAlpha = 0.52 * (1 - depth * 0.35);
    radialGlow(tcx, railY + 4, 3, 44 * sc, `rgba(255, 78, 58, ${glowAlpha})`);
    shape(`rgba(255, 92, 72, ${glowAlpha})`, [
      [rL - 1.5, railY],
      [rL + 1.8, railY],
      [railLeftAtY(162) + 2, 162],
      [railLeftAtY(162) - 2, 162],
    ]);
    shape(`rgba(255, 92, 72, ${glowAlpha})`, [
      [rR - 1.8, railY],
      [rR + 1.5, railY],
      [railRightAtY(162) + 2, 162],
      [railRightAtY(162) - 2, 162],
    ]);

    // Undercarriage bogie frame, central coupler & steel wheels locked directly onto (rL, railY) and (rR, railY)!
    rect('#0b0e14', cx0 + Math.round(cw * 0.10), railY - Math.round(7 * sc), Math.round(cw * 0.80), Math.round(6 * sc));
    circle('#7888a0', rL, railY - Math.round(2 * sc), Math.max(2.5, 4.2 * sc));
    circle('#7888a0', rR, railY - Math.round(2 * sc), Math.max(2.5, 4.2 * sc));
    rect('#2c3546', tcx - Math.round(4.5 * sc), railY - Math.round(5.5 * sc), Math.round(9 * sc), Math.round(4.5 * sc));

    // Arched corrugated silver roof
    shape('#4e586a', [
      [cx0 + Math.round(cw * 0.08), cy0 - Math.round(5.5 * sc)],
      [cx0 + Math.round(cw * 0.92), cy0 - Math.round(5.5 * sc)],
      [cx0 + cw, cy0],
      [cx0, cy0],
    ]);
    // Diamond pantograph on roof
    ctx.strokeStyle = '#92a2ba';
    ctx.lineWidth = Math.max(1.0, 1.3 * sc);
    ctx.beginPath();
    ctx.moveTo(tcx - Math.round(8 * sc), cy0 - Math.round(5.5 * sc));
    ctx.lineTo(tcx, cy0 - Math.round(11 * sc));
    ctx.lineTo(tcx + Math.round(8 * sc), cy0 - Math.round(5.5 * sc));
    ctx.stroke();

    // Main steel rear carriage body
    rect('#1e2636', cx0, cy0, cw, ch - Math.round(4 * sc));
    strokeRect('#8698b2', cx0, cy0, cw, ch - Math.round(4 * sc));

    // Silver & warm-gold waist stripes
    const stripeY = cy0 + Math.round(ch * 0.58);
    rect('#dce4f0', cx0 + 1, stripeY, cw - 2, Math.max(2, Math.round(3.8 * sc)));
    rect('#d8b05c', cx0 + 1, stripeY + Math.max(2.2, Math.round(4.2 * sc)), cw - 2, Math.max(1.2, Math.round(2 * sc)));

    // Central rear gangway door & dual rear windows
    const doorW = Math.round(cw * 0.25);
    const doorH = Math.round(ch * 0.72);
    rect('#151b26', tcx - Math.round(doorW / 2), cy0 + Math.round(ch * 0.15), doorW, doorH);
    strokeRect('#687890', tcx - Math.round(doorW / 2), cy0 + Math.round(ch * 0.15), doorW, doorH);
    rect('#e6d8be', tcx - Math.round(doorW * 0.28), cy0 + Math.round(ch * 0.21), Math.round(doorW * 0.56), Math.round(ch * 0.22));

    const winW = Math.round(cw * 0.23);
    const winH = Math.round(ch * 0.26);
    const winY = cy0 + Math.round(ch * 0.19);
    rect('#ffefd0', cx0 + Math.round(cw * 0.08), winY, winW, winH);
    strokeRect('#7a8ca6', cx0 + Math.round(cw * 0.08), winY, winW, winH);
    rect('#ffefd0', cx0 + Math.round(cw * 0.69), winY, winW, winH);
    strokeRect('#7a8ca6', cx0 + Math.round(cw * 0.69), winY, winW, winH);

    // Twin Red Tail-Lights with HDR crimson glow
    const tailY = cy0 + Math.round(ch * 0.72);
    const tailLX = cx0 + Math.round(cw * 0.16);
    const tailRX = cx0 + Math.round(cw * 0.84);
    const tailR = Math.max(2.2, 4.0 * sc);
    radialGlow(tailLX, tailY, 1, 20 * sc, `rgba(255, 72, 52, ${0.82 * (1 - depth * 0.3)})`);
    radialGlow(tailRX, tailY, 1, 20 * sc, `rgba(255, 72, 52, ${0.82 * (1 - depth * 0.3)})`);
    circle('#ff5a44', tailLX, tailY, tailR);
    circle('#ff5a44', tailRX, tailY, tailR);
    circle('#ffd8ce', tailLX, tailY, tailR * 0.48);
    circle('#ffd8ce', tailRX, tailY, tailR * 0.48);
  }

  // Render Hands-Free Cinematic Story Cutscenes (320x180 logical space scaled 2x to 640x360)
  function paintCutscene(name, progress, t) {
    rect('#07070a', 0, 0, 320, 180);

    if (name === 'cutscene-piano') {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, 180);
      bgGrad.addColorStop(0, '#121016');
      bgGrad.addColorStop(1, '#261e18');
      rect(bgGrad, 0, 0, 320, 180);

      if (progress < 0.36) {
        // Shot 1: Father & child sitting together at the upright piano in warm golden light
        radialGlow(160, 75, 10, 145, 'rgba(255, 224, 165, 0.34)');
        linearRay(90, 0, 180, 170, [[70, 0], [135, 0], [230, 180], [95, 180]], 'rgba(255, 236, 195, 0.22)');

        // Waiting hall wooden floor & baseboard
        rect('#1a1412', 0, 140, 320, 40);
        rect('#362b24', 0, 137, 320, 3);

        // Upright Piano body with warm wood paneling, 3D cheek blocks, brass pedals & music stand
        shape('#3a2e28', [[84, 44], [200, 44], [202, 48], [86, 48]]); // top crown lid
        rect('#231d1a', 88, 48, 108, 92);
        strokeRect('rgba(255, 225, 175, 0.48)', 88, 48, 108, 92);
        rect('#181311', 96, 54, 92, 28);
        strokeRect('#4a3c32', 96, 54, 92, 28);
        // Sheet music on stand with staff lines
        rect('#f5ead2', 128, 63, 28, 17);
        for (let sl = 0; sl < 4; sl++) rect('#786a58', 131, 66 + sl * 3, 22, 0.7);
        rect('#5c4a3c', 124, 80, 36, 2); // music stand ledge

        // Ivory & ebony keyboard with 3D cheek blocks
        rect('#342822', 85, 88, 5, 13);
        rect('#342822', 194, 88, 5, 13);
        rect('#f5ebd6', 90, 91, 104, 8);
        for (let k = 1; k < 17; k++) rect('rgba(56, 48, 42, 0.35)', 90 + k * 6, 91, 0.8, 8);
        for (const bk of [0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 14]) {
          rect('#181412', 94 + bk * 6, 91, 3.5, 4.8);
        }
        rect('#2c221c', 85, 99, 114, 3); // keybed lip
        // 3 brass pedals at base of piano
        for (const px of [136, 142, 148]) rect('#e8c878', px, 133, 2.5, 5);

        // Father in stationmaster cap seated on left of bench, reaching his hand over the child's hand on the keys
        rect('#1a1614', 110, 122, 6, 19); // father's left leg
        rect('#221c18', 122, 122, 6, 19); // father's right leg
        shape('#cbb292', [[108, 77], [134, 77], [137, 122], [105, 122]]); // father's coat
        circle('#e6d4b8', 121, 67, 7.8);
        rect('#2b221c', 113, 58, 16, 5);
        rect('#e6c478', 113, 62, 16, 1.5);
        // Father's right arm gently guiding the child's hand on the keyboard
        const keyBounce = Math.sin(t * 7) * 1.2;
        ctx.strokeStyle = '#d8c0a0';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(132, 84);
        ctx.lineTo(148, 92 + keyBounce);
        ctx.stroke();

        // Young child seated on right of bench, feet dangling in the air unable to reach the pedals!
        const legSwing = Math.sin(t * 3.5) * 2;
        rect('#2b2522', 152 + legSwing * 0.4, 122, 4.5, 11); // dangling left leg
        rect('#2b2522', 160 - legSwing * 0.4, 122, 4.5, 11); // dangling right leg
        rect('#141110', 151 + legSwing * 0.4, 132, 6, 3);    // child's left shoe above floor
        rect('#141110', 159 - legSwing * 0.4, 132, 6, 3);    // child's right shoe above floor
        shape('#e8d5b5', [[148, 86], [166, 86], [168, 122], [146, 122]]);
        circle('#f5e6cc', 157, 78, 6.2);
        // Child's dark hair
        shape('#2b231e', [[151, 77], [153, 71], [162, 71], [163, 78]]);
        // Child's left arm reaching to the piano keys beneath father's guiding hand
        ctx.strokeStyle = '#f0dec2';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(150, 90);
        ctx.lineTo(147, 93 + keyBounce);
        ctx.stroke();
        circle('#f5e6cc', 148, 92.5 + keyBounce, 2.2);

        // Wooden piano bench with legs
        rect('#42332a', 98, 121, 78, 5);
        rect('#2b211b', 102, 126, 5, 16);
        rect('#2b211b', 167, 126, 5, 16);

        for (let m = 0; m < 12; m++) {
          const mx = 100 + ((m * 19) % 92);
          const my = 86 - ((t * 18 + m * 11) % 58);
          circle('rgba(255, 242, 210, 0.78)', mx, my, 1.5);
        }
      } else if (progress < 0.72) {
        // Shot 2: Father kneeling beside the tile pillar marking the child's height with a pencil (natural proportions, no stretched arms!)
        const p2 = (progress - 0.36) / 0.36;
        const hText = dialOptions[1][dialTarget[1]][0];
        radialGlow(160, 84, 12, 145, 'rgba(255, 228, 175, 0.34)');

        // Waiting hall floor & baseboard
        rect('#181311', 0, 144, 320, 36);
        rect('#382e26', 0, 141, 320, 3);

        // 3D Station Tile Pillar in center (x: 144..176, y: 12..144) with ruler scale ticks
        rect('#3e3936', 144, 12, 32, 132);
        shape('#292523', [[176, 12], [182, 15], [182, 142], [176, 144]]); // 3D side depth
        strokeRect('rgba(255, 235, 200, 0.42)', 144, 12, 32, 132);
        for (let y = 26; y < 140; y += 16) {
          rect('rgba(255, 255, 255, 0.11)', 145, y, 30, 1);
        }
        // Graduated height ruler ticks along right edge of pillar (next to child)
        for (let ry = 46; ry <= 130; ry += 6) {
          const isMajor = (ry - 46) % 18 === 0;
          rect('rgba(255, 236, 195, 0.35)', 175 - (isMajor ? 6 : 3), ry, isMajor ? 6 : 3, 1);
        }

        // Young child standing tall against the right side of the pillar (x: 186, back touching pillar, crown at y = 86)
        const childX = 186;
        const crownY = 86;
        // Legs & shoes standing on floor y=144
        rect('#322b26', childX - 4, 125, 3.6, 17);
        rect('#322b26', childX + 1, 125, 3.6, 17);
        rect('#181412', childX - 5.5, 141, 5.5, 3);
        rect('#181412', childX + 0.5, 141, 5.5, 3);
        // Child's warm sweater & shorts
        shape('#e6d4b8', [
          [childX - 6, 99],
          [childX + 6.5, 99],
          [childX + 7.5, 125],
          [childX - 6, 125],
        ]);
        rect('#cbb08a', childX - 5.5, 115, 12.5, 10);
        // Child's arm resting naturally at side
        rect('#dfd0b4', childX + 1, 102, 3.2, 15);
        circle('#f5e6cc', childX + 2.5, 118, 1.8);
        // Child's head & dark hair cap (top of head at y = crownY = 86)
        circle('#f5e6cc', childX, crownY + 6.5, 6.4);
        shape('#28201b', [
          [childX - 6.4, crownY + 5],
          [childX - 5, crownY],
          [childX + 6, crownY],
          [childX + 6.6, crownY + 7.5],
          [childX + 1.5, crownY + 4],
        ]);
        circle('#221a16', childX - 3.2, crownY + 6.2, 0.9);

        // Stationmaster Father kneeling right beside the left edge of the pillar (x: 120, only 24px from pillar!)
        const fx = 120;
        // Kneeling legs & boots on the floor (y=144)
        shape('#2b231d', [[fx - 11, 126], [fx + 3, 126], [fx + 1, 142], [fx - 13, 142]]);
        shape('#382e26', [[fx + 1, 122], [fx + 14, 122], [fx + 14, 142], [fx + 7, 142]]);
        rect('#15110e', fx + 7, 141, 10, 3);
        rect('#15110e', fx - 15, 138, 5, 6);
        // Father's warm coat torso
        shape('#c4ad8d', [
          [fx - 8, 88],
          [fx + 8, 88],
          [fx + 11, 126],
          [fx - 10, 126],
        ]);
        for (let b = 0; b < 3; b++) circle('#e8c878', fx + 5, 96 + b * 7, 1);
        // Father's head & stationmaster peaked cap
        circle('#e6d2b5', fx + 1, 77, 7.2);
        circle('#241c18', fx + 5, 77, 1);
        shape('#2b221c', [[fx - 6, 73], [fx - 5, 67], [fx + 9, 67], [fx + 9, 73]]);
        rect('#e6c478', fx - 5.5, 71.5, 14.5, 1.5);
        shape('#161210', [[fx + 5, 71.5], [fx + 13, 73], [fx + 12, 74.5], [fx + 4, 73]]);

        // Father's single, naturally proportioned right arm (upper arm 8px, forearm 10px) holding pencil to the pillar
        const drawSlide = Math.min(1, p2 * 1.45);
        const handX = fx + 16; // x = 136
        const handY = crownY + 3; // y = 89
        const pencilTipX = 148 + drawSlide * 11;
        const pencilTipY = crownY;
        ctx.strokeStyle = '#b8a080';
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx + 3, 93);
        ctx.lineTo(fx + 10, 96);
        ctx.lineTo(handX, handY);
        ctx.stroke();
        ctx.lineCap = 'butt';
        circle('#e6d2b5', handX, handY, 2.2);

        // Short yellow pencil held in Father's hand touching the pillar at (pencilTipX, crownY)
        ctx.strokeStyle = '#e8ba54';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(handX - 2, handY + 1);
        ctx.lineTo(pencilTipX, pencilTipY);
        ctx.stroke();
        circle('#1a1614', pencilTipX, pencilTipY, 0.8);

        // Subtle level guide line across the pillar from child's head crown (x=176..182) & glowing height mark
        rect('rgba(255, 244, 210, 0.28)', 162, crownY - 0.4, 20, 0.8);
        const markW = Math.max(2, Math.round(drawSlide * 12));
        radialGlow(148 + markW * 0.5, crownY, 1, 20, 'rgba(255, 244, 210, 0.72)');
        rect('#fff6dc', 148, crownY - 1, markW, 2);
        if (drawSlide > 0.35) {
          ctx.fillStyle = '#fff4d4';
          ctx.font = '600 7px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(hText, 148, crownY - 4);
        }
      } else {
        // Shot 3: Detailed 3D Close-Up of the Piano's Music Stand & Keyboard as the Hidden Wooden Drawer Slides Open with a Handwritten Note Inside!
        const p3 = (progress - 0.72) / 0.28;
        const slide = Math.min(1, p3 * 1.65); // smooth drawer slide-out animation (0 -> 1)
        const hText = dialOptions[1][dialTarget[1]][0];

        radialGlow(160, 92, 10, 145, 'rgba(255, 228, 175, 0.32)');

        // 1. Close-Up Upright Piano Mahogany Upper Body (x: 52..268, y: 14..166)
        rect('#221a16', 52, 14, 216, 152);
        strokeRect('#7a6452', 52, 14, 216, 152);
        // Recessed acoustic upper panel (x: 66..254, y: 22..84)
        rect('#16110e', 66, 22, 188, 62);
        strokeRect('#4d3e33', 66, 22, 188, 62);

        // 2. Tilted Wooden Music Stand & Vintage Sheet Music Score at Top Center (x: 106..214, y: 26..80)
        shape('#332720', [[102, 26], [218, 26], [222, 80], [98, 80]]);
        strokeRect('#6e5a48', 102, 26, 116, 54);
        // Open double-page sheet music with 5-line staffs & notes
        shape('#f2e5cc', [[112, 30], [159, 30], [159, 76], [110, 76]]);
        shape('#eadbc0', [[161, 30], [208, 30], [210, 76], [161, 76]]);
        for (let st = 0; st < 4; st++) {
          const sy = 38 + st * 9;
          rect('#786a58', 116, sy, 38, 0.7);
          rect('#786a58', 166, sy, 38, 0.7);
          circle('#382e26', 122 + (st * 9) % 26, sy + 1, 1.3);
          circle('#382e26', 172 + (st * 11) % 26, sy - 1, 1.3);
        }
        // Horizontal wooden music stand ledge (x: 92..228, y: 80..85)
        rect('#584638', 92, 80, 136, 5);
        strokeRect('#8c725c', 92, 80, 136, 5);

        // 3. Close-Up 3D Piano Keyboard in Lower Foreground (x: 60..260, y: 122..162) so viewer clearly sees the piano context
        shape('#f5ebd6', [[68, 122], [252, 122], [260, 152], [60, 152]]);
        rect('#d8cbb4', 60, 152, 200, 7); // front vertical faces of white keys
        for (let k = 0; k <= 14; k++) {
          const kxTop = 68 + (k / 14) * 184;
          const kxBot = 60 + (k / 14) * 200;
          ctx.strokeStyle = 'rgba(56, 46, 38, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(kxTop, 122);
          ctx.lineTo(kxBot, 152);
          ctx.lineTo(kxBot, 159);
          ctx.stroke();
        }
        // 3D Raised Ebony Black Keys
        for (const bk of [0, 1, 3, 4, 5, 7, 8, 10, 11, 12]) {
          const bx = 76 + bk * 13.1;
          shape('#161210', [[bx, 122], [bx + 7.5, 122], [bx + 8, 140], [bx - 0.5, 140]]);
          rect('#2e2622', bx + 1, 123, 5.5, 14);
        }

        // 4. Hidden Compartment Cavity & Sliding 3D Wooden Drawer Beneath the Music Stand (x: 114..206, y: 86..120)
        // Dark recessed slot in the piano front panel
        rect('#0b0807', 116, 86, 88, 18);
        strokeRect('#4a3b30', 116, 86, 88, 18);

        // Animated 3D Drawer sliding outward & downward toward the keyboard (slide: 0 -> 1)
        const pullY = Math.round(slide * 15);
        const pullW = Math.round(slide * 6);
        const dLeft = 116 - pullW;
        const dRight = 204 + pullW;
        const dFrontY = 92 + pullY;

        // Drawer 3D wooden side walls & burgundy velvet interior tray
        shape('#4a392e', [[116, 86], [120, 86], [dLeft + 5, dFrontY], [dLeft, dFrontY]]);
        shape('#4a392e', [[200, 86], [204, 86], [dRight, dFrontY], [dRight - 5, dFrontY]]);
        shape('#2b1716', [[120, 86], [200, 86], [dRight - 5, dFrontY], [dLeft + 5, dFrontY]]);

        // 5. Father's Yellowed Handwritten Note Popping Up from Inside the Open Drawer!
        if (slide > 0.15) {
          const noteRise = Math.min(1, (slide - 0.15) / 0.85);
          const noteTopY = Math.round(92 - noteRise * 14);
          const noteBotY = dFrontY + 2;
          radialGlow(160, noteTopY + 12, 3, 46, `rgba(255, 240, 195, ${0.65 * noteRise})`);

          // Slightly angled physical paper note sticking out of the drawer
          shape('#fff6e0', [
            [134, noteTopY + 2],
            [188, noteTopY],
            [192, noteBotY],
            [130, noteBotY],
          ]);
          ctx.strokeStyle = '#cbb48e';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(134, noteTopY + 2);
          ctx.lineTo(188, noteTopY);
          ctx.lineTo(192, noteBotY);
          ctx.lineTo(130, noteBotY);
          ctx.closePath();
          ctx.stroke();

          // Handwritten ink lines, red seal stamp & clearly readable height measurement clue on the note
          rect('#5c4c3e', 138, noteTopY + 6, 34, 1.4);
          rect('#5c4c3e', 137, noteTopY + 11, 42, 1.4);
          rect('#9e4436', 178, noteTopY + 5, 6, 6); // vintage red stamp
          if (noteRise > 0.45) {
            ctx.fillStyle = '#3a2b20';
            ctx.font = '700 7.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(hText, 161, noteTopY + 21);
            ctx.textAlign = 'start';
          }
        }

        // Front Wooden Faceplate of the Drawer & Round Brass Pull Knob (drawn in front of the note bottom!)
        rect('#3b2d24', dLeft, dFrontY, dRight - dLeft, 13);
        strokeRect('#9e8266', dLeft, dFrontY, dRight - dLeft, 13);
        // Brass pull handle plate & round knob in the center of the drawer face
        rect('#786048', 152, dFrontY + 4, 16, 5);
        circle('#f0d286', 160, dFrontY + 6.5, 3.2);
        circle('#fff6dc', 159, dFrontY + 5.8, 1.1);
      }
    } else if (name === 'cutscene-rain') {
      // Cool slate-blue rainy night on Platform 404 with detailed arched black umbrella
      const bgGrad = ctx.createLinearGradient(0, 0, 0, 180);
      bgGrad.addColorStop(0, '#070b12');
      bgGrad.addColorStop(1, '#131c28');
      rect(bgGrad, 0, 0, 320, 180);

      if (progress < 0.35) {
        // Shot 1: Young traveler walking toward the waiting train in the rain while Father hurries behind under his open black umbrella, offering a second umbrella!
        const p1 = progress / 0.35;

        // Waiting commuter train parked along the background track behind the platform (x: 0..320, y: 38..138)
        rect('#465062', 0, 36, 320, 6); // corrugated silver roof
        rect('#1d2534', 0, 42, 320, 96); // steel carriage body
        rect('#dce4f0', 0, 96, 320, 3.5); // silver waist stripe
        rect('#d8b05c', 0, 101, 320, 1.8); // gold pinstripe
        // Passenger windows along the carriage
        for (const wx of [18, 68, 126, 262]) {
          rect('#ffefd0', wx, 56, 36, 24);
          strokeRect('#8a9bb2', wx, 56, 36, 24);
          rect('#b87e52', wx + 5, 72, 10, 8);
          rect('#b87e52', wx + 21, 72, 10, 8);
        }
        // Open warm carriage doorway on the right (x: 204..244, y: 50..136)
        rect('#382b22', 204, 50, 40, 86);
        strokeRect('#9aa8be', 204, 50, 40, 86);
        rect('#fff4d8', 210, 53, 28, 4);
        rect('#e6cf9e', 214, 54, 1.6, 78);
        rect('#e6cf9e', 234, 54, 1.6, 78);
        radialGlow(224, 82, 4, 54, 'rgba(255, 232, 180, 0.38)');

        // Station canopy shelter & warm lamp on the left
        shape('#161f2c', [[0, 18], [132, 18], [116, 34], [0, 34]]);
        rect('#465264', 76, 34, 3, 106);
        circle('#fff2ce', 77.5, 36, 4.5);
        radialGlow(77.5, 38, 3, 85, 'rgba(255, 220, 155, 0.30)');

        // Wet reflective platform floor & yellow safety line in foreground
        rect('#0d131c', 0, 138, 320, 24);
        rect('#d8b458', 0, 140, 320, 1.8);

        // Young traveler walking right toward the open train door carrying suitcase
        const walkX = Math.round(136 + p1 * 56);
        drawTravelerFigure(walkX, 141, 0.92, t * 8);

        // Stationmaster Father hurrying after the traveler under his open arched black umbrella + holding out the spare umbrella!
        const fatherX = Math.round(54 + p1 * 44);
        drawStationmasterFigure(fatherX, 141, 0.96, {
          facing: 1,
          hasUmbrella: true,
          offerUmbrella: true,
          stride: t * 11,
          t,
        });
      } else if (progress < 0.72) {
        // Shot 2: Close-up at the train door — doors sliding shut while Father hurries up under his arched black umbrella holding out the spare umbrella!
        const p2 = (progress - 0.35) / 0.37;

        // Detailed commuter carriage spanning the background behind the platform (x: 0..320)
        rect('#465062', 0, 32, 320, 8); // corrugated roof
        rect('#1e2634', 0, 40, 320, 98);
        rect('#dce4f0', 0, 98, 320, 4);
        rect('#d8b464', 0, 103, 320, 2);

        // Left carriage windows
        for (const wx of [18, 92]) {
          rect('#ffefd0', wx, 58, 56, 34);
          strokeRect('#98a8be', wx, 58, 56, 34);
          rect('#b87e52', wx + 8, 80, 16, 12);
          rect('#b87e52', wx + 32, 80, 16, 12);
        }

        // Pneumatic double doors closing (x: 168..216, y: 52..136)
        rect('#2c241e', 168, 52, 48, 84);
        const doorGap = Math.max(0, Math.round((1 - Math.min(1, p2 * 1.35)) * 20));
        const leafW = 24 - Math.round(doorGap * 0.5);
        rect('#323c4e', 168, 52, leafW, 84);
        strokeRect('#98a8be', 168, 52, leafW, 84);
        if (leafW > 10) rect('#cfe0f2', 168 + 4, 58, Math.max(4, leafW - 8), 26);
        rect('#323c4e', 216 - leafW, 52, leafW, 84);
        strokeRect('#98a8be', 216 - leafW, 52, leafW, 84);
        if (leafW > 10) rect('#cfe0f2', 216 - leafW + 4, 58, Math.max(4, leafW - 8), 26);

        // Warm lit carriage window with young traveler looking back inside (x: 234..298, y: 58..92)
        rect('#ffefd0', 234, 58, 64, 34);
        strokeRect('#98a8be', 234, 58, 64, 34);
        radialGlow(266, 75, 4, 54, 'rgba(255, 230, 180, 0.38)');
        circle('#262d38', 262, 73, 6);
        shape('#262d38', [[253, 80], [271, 80], [274, 92], [250, 92]]);

        // Wet reflective platform floor & yellow safety line in foreground
        rect('#0d131c', 0, 138, 320, 24);
        rect('#d8b458', 0, 140, 320, 1.8);

        // Father running up to the closing doors (while p2 * 1.2 < 1) and stopping at the platform edge
        const runPhase = Math.min(1, p2 * 1.2);
        const fatherX = Math.round(92 + runPhase * 28);
        radialGlow(72, 42, 4, 95, 'rgba(255, 220, 160, 0.25)');
        drawStationmasterFigure(fatherX, 141, 1.08, {
          facing: 1,
          hasUmbrella: true,
          offerUmbrella: true,
          stride: runPhase < 1 ? t * 11 : 0,
          t,
        });
      } else {
        // Shot 3: True 1-Point Perspective Platform, Arched Tunnel Portal & Receding Train on Steel Rails!
        const p3 = (progress - 0.72) / 0.28;
        drawPerspectiveTunnelAndRecedingTrain(p3, t, 0);

        // Warm platform lamp post on the left of the perspective platform
        rect('#586370', 62, 28, 3, 114);
        circle('#fff0cc', 63.5, 28, 5);
        radialGlow(63.5, 32, 4, 108, 'rgba(255, 222, 160, 0.36)');
        radialGlow(86, 150, 4, 48, 'rgba(255, 220, 160, 0.20)');

        // Solitary Stationmaster standing motionless under his large arched black umbrella on the platform
        drawStationmasterFigure(86, 144, 1.06, {
          facing: 1,
          hasUmbrella: true,
          offerUmbrella: false,
          t,
        });
        // Puddle ripples around his boots on the platform
        circle('rgba(195, 224, 255, 0.35)', 86, 146, 10 + (t * 8) % 8, true, 0.8);
      }

      // Slanted rain streaks falling across the entire frame in foreground
      ctx.strokeStyle = 'rgba(185, 216, 255, 0.34)';
      ctx.lineWidth = 0.9;
      for (let r = 0; r < 46; r++) {
        const rx = ((r * 23 - Math.round(t * 36)) % 320 + 320) % 320;
        const ry = (r * 19 + Math.round(t * 118)) % 148;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 2.5, ry + 7.5);
        ctx.stroke();
      }
    } else if (name === 'cutscene-arrival') {
      // Multi-shot architectural train arrival on Platform 404
      rect('#090b10', 0, 0, 320, 180);

      // Station back wall tiles & concrete pillars
      rect('#12151e', 0, 18, 320, 118);
      for (let ty = 32; ty < 132; ty += 16) {
        rect('rgba(255,255,255,0.03)', 0, ty, 320, 0.8);
      }
      for (let px = 48; px < 320; px += 84) {
        rect('#1a1e28', px, 18, 14, 118);
      }
      // Overhead catenary contact wire
      rect('#586274', 0, 35, 320, 1);

      if (progress < 0.38) {
        // Shot 1: Commuter train gliding out of the dark tunnel arch along steel rails with volumetric headlights
        const p1 = progress / 0.38;
        const ease1 = 1 - Math.pow(1 - p1, 2.4);

        // Dark tunnel bore interior on the left edge
        rect('#040508', 0, 26, 62, 114);

        // Track bed, wooden sleepers & steel rails
        rect('#0b0d12', 0, 126, 320, 18);
        for (let sx = 8; sx < 320; sx += 14) {
          shape('#2a2420', [[sx, 132], [sx + 7, 132], [sx + 4, 140], [sx - 3, 140]]);
        }
        rect('#8a94a6', 0, 131, 320, 1.5);
        rect('#a8b2c4', 0, 137, 320, 1.8);

        // Train body advancing along the rails out of the tunnel
        const frontX = Math.round(68 + ease1 * 176);
        const carLeft = frontX - 220;

        // Undercarriage bogies & steel wheels on rails
        for (const bx of [carLeft + 26, carLeft + 158]) {
          rect('#14171f', bx, 122, 38, 12);
          circle('#788294', bx + 8, 132, 4.5);
          circle('#788294', bx + 30, 132, 4.5);
        }

        // Main steel carriage body & sculpted aerodynamic front nose
        shape('#282f3d', [
          [carLeft, 46],
          [frontX - 14, 46],
          [frontX, 74],
          [frontX, 124],
          [carLeft, 124],
        ]);
        // Corrugated silver roof & pantograph
        shape('#525b6c', [
          [carLeft, 40],
          [frontX - 20, 40],
          [frontX - 14, 46],
          [carLeft, 46],
        ]);
        ctx.strokeStyle = '#8892a4';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(carLeft + 74, 40);
        ctx.lineTo(carLeft + 82, 35);
        ctx.lineTo(carLeft + 72, 35);
        ctx.stroke();

        // Silver & warm-amber waist stripes
        rect('#dce4f0', carLeft, 92, Math.max(0, frontX - carLeft - 2), 4);
        rect('#d8b05c', carLeft, 97, Math.max(0, frontX - carLeft - 2), 2);

        // Glowing passenger windows with interior seats & straps
        for (let w = 0; w < 4; w++) {
          const wx = carLeft + 22 + w * 42;
          if (wx + 28 < frontX - 18) {
            rect('#ffefd0', wx, 58, 28, 22);
            strokeRect('#9aa6ba', wx, 58, 28, 22);
            rect('#c89666', wx + 4, 73, 8, 7);
            rect('#c89666', wx + 16, 73, 8, 7);
            radialGlow(wx + 14, 69, 2, 26, 'rgba(255, 236, 190, 0.25)');
          }
        }

        // Sculpted front windshield, '404' destination headmark & cowcatcher skirt
        shape('#d8e6f5', [
          [frontX - 18, 54],
          [frontX - 6, 54],
          [frontX - 1, 74],
          [frontX - 18, 74],
        ]);
        rect('#fff2cc', frontX - 17, 47, 10, 5); // 404 headmark
        shape('#181c24', [
          [frontX - 12, 118],
          [frontX + 4, 124],
          [frontX - 4, 130],
          [frontX - 16, 130],
        ]);

        // Foreground Tunnel Portal Masonry Arch Pillar on the left edge (train emerges from behind this portal!)
        rect('#181e2a', 0, 18, 42, 122);
        shape('#262e3e', [[42, 18], [54, 26], [54, 140], [42, 140]]); // 3D angled portal reveal
        shape('#202836', [[0, 18], [64, 18], [54, 34], [0, 34]]); // top portal lintel arch

        // Twin HDR Volumetric Headlights piercing the mist
        radialGlow(frontX, 96, 2, 46, 'rgba(255, 250, 232, 0.88)');
        linearRay(
          frontX, 96, 320, 118,
          [[frontX, 86], [320, 44], [320, 162], [frontX, 108]],
          'rgba(255, 248, 224, 0.42)',
          'rgba(255, 240, 200, 0.02)'
        );
        circle('#ffffff', frontX - 2, 92, 3.8);
        circle('#ffffff', frontX - 1, 102, 3.8);

        // Foreground platform edge & yellow tactile line
        rect('#1d212a', 0, 140, 320, 22);
        rect('#d8b458', 0, 142, 320, 2);
      } else if (progress < 0.74) {
        // Shot 2: Train braking beside Platform 404 & pneumatic double doors sliding open!
        const p2 = (progress - 0.38) / 0.36;
        const brakeOffset = Math.round(Math.pow(Math.max(0, 1 - p2 * 3.2), 2) * -18);
        const doorRaw = Math.max(0, Math.min(1, (p2 - 0.18) / 0.68));
        const doorOpen = 1 - Math.pow(1 - doorRaw, 3);

        // Corrugated roof & main steel body of the docked carriage
        rect('#4e586a', 0, 36, 320, 8);
        rect('#252c3a', 0, 44, 320, 90);
        rect('#dce4f0', 0, 98, 320, 4.5);
        rect('#d8b05c', 0, 104, 320, 2);

        // Left & Right passenger windows flanking the central double doors
        for (const wx of [22 + brakeOffset, 78 + brakeOffset, 204 + brakeOffset, 260 + brakeOffset]) {
          rect('#ffefd0', wx, 56, 42, 28);
          strokeRect('#9aa6ba', wx, 56, 42, 28);
          rect('#b87e52', wx + 6, 74, 12, 10);
          rect('#b87e52', wx + 24, 74, 12, 10);
          for (let s = 0; s < 3; s++) {
            circle('#d8c8b0', wx + 9 + s * 11, 62, 1.5, true, 0.9);
          }
        }

        // Central Double Doorway Recess (x: 134..186, y: 52..134)
        const doorX = 134 + brakeOffset;
        rect('#382b22', doorX, 52, 52, 82); // warm wooden interior background
        rect('#ffefd2', doorX + 4, 55, 44, 4); // warm interior ceiling light
        rect('#8c583a', doorX + 2, 92, 12, 18); // interior cushioned seats
        rect('#8c583a', doorX + 38, 92, 12, 18);
        rect('#e6cf9e', doorX + 14, 54, 1.8, 78); // vertical brass handrails
        rect('#e6cf9e', doorX + 36, 54, 1.8, 78);
        rect('#261d17', doorX, 124, 52, 10); // wooden carriage floor

        // Sliding Left & Right Pneumatic Door Leaves
        const slidePx = Math.round(doorOpen * 21);
        // Left door leaf
        rect('#323b4c', doorX - slidePx, 52, 26, 82);
        strokeRect('#9aa8be', doorX - slidePx, 52, 26, 82);
        rect('#cfe0f2', doorX - slidePx + 5, 58, 16, 26);
        // Right door leaf
        rect('#323b4c', doorX + 26 + slidePx, 52, 26, 82);
        strokeRect('#9aa8be', doorX + 26 + slidePx, 52, 26, 82);
        rect('#cfe0f2', doorX + 26 + slidePx + 5, 58, 16, 26);

        // Platform floor & expanding golden light spill from the opening doors
        rect('#181c24', 0, 134, 320, 28);
        rect('#d8b458', 0, 136, 320, 2);
        if (doorOpen > 0.02) {
          const halfGap = Math.round(doorOpen * 22);
          linearRay(
            doorX + 26, 134, doorX + 26, 162,
            [
              [doorX + 26 - halfGap, 134],
              [doorX + 26 + halfGap, 134],
              [doorX + 26 + halfGap + 34, 162],
              [doorX + 26 - halfGap - 34, 162],
            ],
            `rgba(255, 238, 192, ${0.46 * doorOpen})`,
            'rgba(255, 230, 175, 0.04)'
          );
        }
      } else {
        // Shot 3: Inviting close-up of the open carriage doorway waiting for the player
        const p3 = (progress - 0.74) / 0.26;
        rect('#222836', 0, 18, 320, 122);
        rect('#dce4f0', 0, 96, 320, 5);
        rect('#d8b05c', 0, 103, 320, 2.5);

        // Wide open warm wooden carriage doorway in center (x: 106..214, y: 28..140)
        rect('#3b2d23', 106, 28, 108, 112);
        strokeRect('#b8c4d8', 104, 28, 112, 112);
        radialGlow(160, 74, 8, 92, 'rgba(255, 232, 180, 0.44)');
        rect('#fff6de', 124, 32, 72, 5); // warm ceiling lamp
        // Cushioned benches & brass handrails inside
        rect('#8f5638', 110, 88, 26, 22);
        rect('#8f5638', 184, 88, 26, 22);
        rect('#ebd29e', 136, 32, 2.5, 104);
        rect('#ebd29e', 181, 32, 2.5, 104);
        for (let s = 0; s < 4; s++) {
          rect('#cbb698', 144 + s * 10, 32, 1, 12);
          circle('#f0e2c8', 144.5 + s * 10, 46, 2.5, true, 1.1);
        }
        rect('#281e18', 106, 126, 108, 14);

        // Platform floor with warm golden light beam & floating motes
        rect('#161922', 0, 140, 320, 22);
        rect('#d8b458', 0, 142, 320, 2);
        linearRay(
          160, 140, 160, 162,
          [[106, 140], [214, 140], [256, 162], [64, 162]],
          'rgba(255, 238, 192, 0.48)',
          'rgba(255, 230, 175, 0.06)'
        );
        for (let m = 0; m < 10; m++) {
          const mx = 116 + ((m * 17) % 88);
          const my = 128 - ((t * 14 + m * 13 + p3 * 12) % 82);
          circle('rgba(255, 245, 215, 0.75)', mx, my, 1.3);
        }
      }
    } else if (name === 'cutscene-ending-board') {
      // TRUE ENDING FINALE CUTSCENE: Boarding the Last Train into Daybreak
      if (progress < 0.34) {
        // Shot 1: Looking back through the closing carriage doors at Platform 404 as Father's memory salutes under the lamp
        const p1 = progress / 0.34;
        const doorClose = Math.min(1, p1 * 1.25);
        const scrollX = Math.round(Math.max(0, p1 - 0.3) * 65);

        rect('#0c1018', 0, 18, 320, 144);
        // Platform lamp & Father's warm memory silhouette saluting farewell outside
        const lampX = 160 - scrollX;
        rect('#586474', lampX - 22, 34, 3, 102);
        circle('#fff2cc', lampX - 20.5, 34, 5);
        radialGlow(lampX - 10, 62, 6, 96, 'rgba(255, 226, 165, 0.36)');
        drawStationmasterFigure(lampX + 4, 136, 0.96, {
          facing: -1,
          hasUmbrella: false,
          salute: true,
          sepia: true,
          t,
        });

        // Interior carriage door frame & closing pneumatic doors in foreground
        rect('#231b16', 0, 18, 76, 144);
        rect('#231b16', 244, 18, 76, 144);
        const leafW = Math.round(22 + doorClose * 62);
        rect('#342a22', 76, 24, leafW, 134);
        strokeRect('#9e8870', 76, 24, leafW, 134);
        rect('#bfe0ff', 86, 38, Math.max(8, leafW - 18), 46);
        rect('#342a22', 244 - leafW, 24, leafW, 134);
        strokeRect('#9e8870', 244 - leafW, 24, leafW, 134);
        rect('#bfe0ff', 244 - leafW + 10, 38, Math.max(8, leafW - 18), 46);
      } else if (progress < 0.67) {
        // Shot 2: Seated by the carriage window with Father's umbrella & punched ticket as tunnel lights streak toward dawn
        const p2 = (progress - 0.34) / 0.33;
        const dawnMix = Math.pow(p2, 2);
        const winGrad = ctx.createLinearGradient(42, 24, 278, 114);
        winGrad.addColorStop(0, '#0c101a');
        winGrad.addColorStop(1, dawnMix > 0.3 ? '#d89b6a' : '#1b2436');
        rect(winGrad, 42, 24, 236, 90);

        // Streaking tunnel lights & blooming sunrise at tunnel exit
        for (let l = 0; l < 6; l++) {
          const lx = 280 - ((Math.round(t * 220) + l * 48) % 250);
          rect('rgba(255, 230, 175, 0.55)', lx, 48, 18, 3);
        }
        radialGlow(248, 68, 4, 30 + dawnMix * 95, `rgba(255, 242, 200, ${0.25 + dawnMix * 0.65})`);

        // Carriage wooden window frame, punched ticket & Father's black umbrella
        rect('#171414', 0, 18, 42, 144);
        rect('#171414', 278, 18, 42, 144);
        rect('#171414', 42, 18, 236, 8);
        shape('#332b26', [[28, 114], [292, 114], [310, 142], [10, 142]]);
        rect('#221d1a', 10, 142, 300, 20);
        strokeRect('#8a7e72', 40, 24, 240, 92);

        // Ticket & Black Umbrella with curved J-handle resting beside knee
        rect('#f5ebd8', 132, 120, 52, 14);
        for (let p = 0; p < 3; p++) circle('#171516', 164 + p * 6, 127, 2);
        drawFoldedUmbrella(72, 98, 66, 158);
      } else {
        // Shot 3: Train emerging into golden-white daybreak over Misty Riverside & Mountain Pass
        const p3 = (progress - 0.67) / 0.33;
        const skyGrad = ctx.createLinearGradient(0, 24, 0, 90);
        skyGrad.addColorStop(0, '#3a4e72');
        skyGrad.addColorStop(0.55, '#d4966c');
        skyGrad.addColorStop(1, '#fff4d6');
        rect(skyGrad, 42, 24, 236, 66);

        radialGlow(218, 52, 6, 105, 'rgba(255, 246, 212, 0.88)');
        circle('#ffffff', 218, 52, 12);
        shape('#44495a', [[42, 88], [95, 50], [148, 88]]);
        shape('#323746', [[120, 88], [182, 42], [252, 88]]);
        shape('#52586c', [[210, 88], [255, 58], [278, 88]]);

        const riverGrad = ctx.createLinearGradient(0, 88, 0, 114);
        riverGrad.addColorStop(0, '#5e6a80');
        riverGrad.addColorStop(1, '#2c3442');
        rect(riverGrad, 42, 88, 236, 26);
        for (let i = 0; i < 18; i++) {
          const wx = 46 + ((i * 22 - Math.round((t * 32 + p3 * 40))) % 228 + 228) % 228;
          rect('#fff4d4', wx, 92 + (i % 4) * 5, 10, 1.5);
        }

        rect('#171516', 0, 18, 42, 144);
        rect('#171516', 278, 18, 42, 144);
        rect('#171516', 42, 18, 236, 8);
        shape('#332b26', [[28, 114], [292, 114], [310, 142], [10, 142]]);
        rect('#221d1a', 10, 142, 300, 20);
        strokeRect('#8a7e72', 40, 24, 240, 92);
        rect('#f5ebd8', 132, 120, 52, 14);
        for (let p = 0; p < 3; p++) circle('#171516', 164 + p * 6, 127, 2);
        drawFoldedUmbrella(72, 98, 66, 158);
        linearRay(218, 52, 140, 162, [[130, 24], [278, 24], [245, 162], [60, 162]], 'rgba(255, 244, 208, 0.34)');
      }
    } else if (name === 'cutscene-ending-send') {
      // ENDING 2 CUTSCENE: Sending Off the Final Train & Walking into Dawn
      if (progress < 0.35) {
        const p1 = progress / 0.35;
        rect('#0b0e15', 0, 18, 320, 144);
        const tx = Math.round(-40 + p1 * 130);
        // Full carriage & tail car gliding along the track behind the platform
        rect('#4a5466', tx, 36, 260, 6);
        rect('#222a38', tx, 42, 260, 92);
        strokeRect('#8896ac', tx, 42, 260, 92);
        rect('#dce4f0', tx, 94, 260, 4);
        rect('#d8b05c', tx, 99, 260, 2);
        for (let w = 0; w < 5; w++) {
          rect('#ffefd0', tx + 16 + w * 48, 56, 34, 24);
          strokeRect('#9aa8be', tx + 16 + w * 48, 56, 34, 24);
        }
        rect('#181c24', 0, 134, 320, 28);
        rect('#d8b458', 0, 136, 320, 2);
        // Player holding brass lantern & Father's umbrella in foreground
        circle('#fff2c8', 84, 118, 6);
        radialGlow(84, 118, 2, 38, 'rgba(255, 225, 160, 0.5)');
        drawFoldedUmbrella(64, 108, 56, 152);
      } else if (progress < 0.70) {
        // Shot 2: 1-Point Perspective Platform, Arched Tunnel & Receding Train heading toward Daybreak!
        const p2 = (progress - 0.35) / 0.35;
        const bgGrad = ctx.createLinearGradient(0, 18, 0, 162);
        bgGrad.addColorStop(0, '#090d16');
        bgGrad.addColorStop(1, '#141d2a');
        rect(bgGrad, 0, 18, 320, 144);
        drawPerspectiveTunnelAndRecedingTrain(p2, t, 0.25 + p2 * 0.55);
      } else {
        const skyGrad = ctx.createLinearGradient(0, 18, 0, 114);
        skyGrad.addColorStop(0, '#2a3548');
        skyGrad.addColorStop(0.6, '#8c6e62');
        skyGrad.addColorStop(1, '#f2d4ae');
        rect(skyGrad, 0, 18, 320, 96);
        radialGlow(225, 42, 4, 78, 'rgba(255, 236, 188, 0.78)');
        circle('#fff9ec', 225, 42, 10);
        shape('#20232b', [[145, 112], [181, 112], [278, 162], [42, 162]]);
      }
    } else if (name === 'cutscene-ending-early') {
      const skyGrad = ctx.createLinearGradient(0, 18, 0, 114);
      skyGrad.addColorStop(0, '#0a0d16');
      skyGrad.addColorStop(1, '#1d2433');
      rect(skyGrad, 0, 18, 320, 96);
      radialGlow(225, 38, 4, 42, 'rgba(220, 235, 255, 0.45)');
      circle('#fff9ec', 225, 38, 9);
      shape('#20232b', [[145, 112], [181, 112], [278, 162], [42, 162]]);
      rect('#111318', 52, 122, 62, 38);
      strokeRect('#7a8290', 52, 122, 62, 38);
      radialGlow(83, 142, 4, 48, 'rgba(255, 224, 165, 0.45)');
    }

    // Cinematic Letterbox Bars & Progress Bar at Bottom
    rect('#000000', 0, 0, 320, 18);
    rect('#000000', 0, 162, 320, 18);
    rect('rgba(255,255,255,0.18)', 40, 170, 240, 2);
    rect('#fff4dc', 40, 170, Math.round(240 * progress), 2);
    grain(31, 1200);
  }

  // Main Scene, HDR Lighting & Interactive Panel Painter
  function paint(sceneEffect = '', progress = 1, now = performance.now()) {
    if (!ctx) return;
    const t = reduced.matches ? 0 : now * 0.001;

    ctx.save();
    ctx.scale(canvas.width / 320, canvas.height / 180);

    // If a hands-free Story Cutscene is playing, render it full-frame
    if (activeCutscene) {
      const cProg = Math.min(1, (now - cutsceneStart) / cutsceneDuration);
      paintCutscene(activeCutscene, cProg, t);
      ctx.restore();
      return;
    }

    rect('#09090c', 0, 0, 320, 180);

    // 1. Street Level (Ending: Send Off or Early Exit)
    if (room === 'outside') {
      const isEarly = ending === 'early' || ending === 'keep';
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 114);
      if (isEarly) {
        skyGrad.addColorStop(0, '#0a0d16');
        skyGrad.addColorStop(1, '#1d2433');
      } else {
        skyGrad.addColorStop(0, '#2a3548');
        skyGrad.addColorStop(0.6, '#7a6860');
        skyGrad.addColorStop(1, '#e8cba8');
      }
      rect(skyGrad, 0, 0, 320, 114);

      // HDR Moon or Rising Dawn Sun
      radialGlow(225, 32, 4, isEarly ? 42 : 76, isEarly ? 'rgba(220,235,255,0.45)' : 'rgba(255,235,185,0.75)');
      circle('#fff9ec', 225, 32, 10);

      for (let i = 0; i < 12; i++) {
        const height = 18 + (i * 31) % 48;
        rect(i % 2 ? (isEarly ? '#1a1e28' : '#323742') : (isEarly ? '#13161f' : '#262a34'), i * 28, 114 - height, 25, height);
        if (i % 3 === 0) rect(isEarly ? '#ffe6b0' : '#ffefc8', i * 28 + 6, 114 - height + 8, 4, 5);
      }
      shape('#20232b', [[145, 112], [181, 112], [278, 180], [42, 180]]);
      shape('#7e8490', [[161, 119], [164, 119], [169, 180], [154, 180]]);

      if (isEarly) {
        rect('#111318', 52, 126, 62, 42);
        strokeRect('#7a8290', 52, 126, 62, 42);
        const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
        radialGlow(83, 148, 4, 48, `rgba(255, 224, 165, ${0.35 + 0.2 * pulse})`);
        rect('#ffe8b8', 62, 118, 42, 5);
      }

      if (ending === 'send') {
        const trainPos = sceneEffect === 'train' ? progress : 0.72;
        const trainX = Math.round(70 + 185 * trainPos);
        if (trainX < 320) {
          rect('#222630', trainX, 98, 92, 18);
          strokeRect('#788498', trainX, 98, 92, 18);
          rect('#dce4f0', trainX, 110, 92, 2);
          for (let i = 0; i < 5; i++) rect('#fff0cc', trainX + 8 + i * 16, 102, 11, 6);
          radialGlow(trainX + 46, 107, 4, 45, 'rgba(255, 235, 190, 0.28)');
        }
      }
      drawFinBadge();
      grain(41, 1400);
      ctx.restore();
      return;
    }

    // 2. Last Train Carriage (True Ending - HDR Daybreak Journey)
    if (room === 'carriage') {
      const scroll = sceneEffect === 'journey' ? progress * 120 : (t * 24) % 240;
      const skyGrad = ctx.createLinearGradient(0, 22, 0, 92);
      skyGrad.addColorStop(0, '#3a4c6e');
      skyGrad.addColorStop(0.55, '#c48d68');
      skyGrad.addColorStop(1, '#fff2d2');
      rect(skyGrad, 42, 22, 236, 70);

      // HDR Rising Sun & Mountain Pass
      radialGlow(218, 52, 6, 95, 'rgba(255, 245, 210, 0.85)');
      circle('#ffffff', 218, 52, 11);
      shape('#44495a', [[42, 88], [95, 50], [148, 88]]);
      shape('#323746', [[120, 88], [182, 42], [252, 88]]);
      shape('#52586c', [[210, 88], [255, 58], [278, 88]]);

      // Misty Riverside with shimmering golden-white water reflections
      const riverGrad = ctx.createLinearGradient(0, 88, 0, 114);
      riverGrad.addColorStop(0, '#5a6478');
      riverGrad.addColorStop(1, '#2c3340');
      rect(riverGrad, 42, 88, 236, 26);
      for (let i = 0; i < 18; i++) {
        const wx = 46 + ((i * 22 - Math.round(scroll * 1.4)) % 228 + 228) % 228;
        const wy = 92 + (i % 4) * 5;
        rect('#fff4d4', wx, wy, 10, 1.5);
      }

      // Interior Wooden Carriage Frame
      rect('#171516', 0, 0, 320, 22);
      rect('#171516', 0, 114, 320, 66);
      rect('#171516', 0, 22, 42, 92);
      rect('#171516', 278, 22, 42, 92);
      strokeRect('#8a7e72', 40, 20, 240, 96);
      shape('#332b26', [[28, 116], [292, 116], [310, 142], [10, 142]]);
      rect('#221d1a', 10, 142, 300, 38);

      // Punched Return Ticket & Father's Black Umbrella with curved J-handle
      rect('#f5ebd8', 132, 122, 52, 14);
      rect('#2a2420', 136, 125, 26, 2);
      for (let p = 0; p < 3; p++) circle('#171516', 164 + p * 6, 129, 2);
      drawFoldedUmbrella(72, 100, 66, 164);

      // Volumetric HDR Sunbeams pouring into the carriage
      linearRay(218, 52, 140, 175, [[140, 22], [278, 22], [240, 180], [65, 180]], 'rgba(255, 242, 204, 0.30)');
      drawFinBadge();
      grain(19, 1200);
      ctx.restore();
      return;
    }

    // 3. Base Underground Architecture with Perspective-Correct Room Geometry (Rooms 01-07)
    const floorGrad = ctx.createLinearGradient(0, 114, 0, 180);
    floorGrad.addColorStop(0, '#18191e');
    floorGrad.addColorStop(1, '#262830');
    rect(floorGrad, 0, 96, 320, 84);
    for (let f = 1; f < 6; f++) {
      const fy = 118 + f * 11;
      rect('rgba(255,255,255,0.035)', 0, fy, 320, 0.7);
    }

    if (room === 'station') {
      // Long 1-Point Perspective Platform Corridor (back wall x: 114..206, y: 49..118)
      shape('#23252c', [[0, 0], [114, 49], [114, 118], [0, 180]]);
      shape('#1c1e24', [[320, 0], [206, 49], [206, 118], [320, 180]]);
      rect('#14161b', 114, 49, 92, 70);
      // Right wall baseboard only outside the Waiting Hall doorway (x: 206..236 and 286..320)
      shape('#2c2f37', [[206, 111], [236, 122.3], [236, 134.3], [206, 118]]);
      shape('#2c2f37', [[286, 141.2], [320, 154], [320, 180], [286, 161.5]]);
    } else {
      // Wide Interior Room Architecture (back wall x: 38..282, y: 28..126) so furniture never clips side walls!
      shape('#23252c', [[0, 0], [38, 28], [38, 126], [0, 180]]);
      shape('#1c1e24', [[320, 0], [282, 28], [282, 126], [320, 180]]);
      rect('#16181f', 38, 28, 244, 98);
      // Subtle architectural wall wainscoting line & continuous room baseboard
      rect('rgba(255, 255, 255, 0.03)', 38, 92, 244, 1);
      rect('#2c2f38', 38, 120, 244, 6);
      shape('#383b44', [[0, 166], [38, 120], [38, 126], [0, 180]]);
      shape('#252830', [[320, 166], [282, 120], [282, 126], [320, 180]]);
    }

    // Ceiling Fluorescent Lights & Volumetric Light Cones
    const ceilingFixtures = room === 'station'
      ? [[131, 5, 58], [140, 25, 40], [147, 41, 26]]
      : [[124, 6, 72], [136, 19, 48]];
    for (const [i, [x, y, w]] of ceilingFixtures.entries()) {
      const lit = powered && (sceneEffect !== 'power' || progress > (i + 1) * 0.22);
      rect('#2a2c32', x - 3, y - 2, w + 6, 7);
      rect(lit ? '#fff9ee' : '#525560', x, y, w, 2.5);
      if (lit) {
        radialGlow(x + w / 2, y + 1, 2, w * 0.9, 'rgba(255, 248, 232, 0.28)');
        linearRay(
          x + w / 2, y + 3, x + w / 2, y + 72,
          [[x - 4, y + 3], [x + w + 4, y + 3], [x + w + 28, y + 72], [x - 28, y + 72]],
          'rgba(240, 246, 255, 0.08)'
        );
      }
    }

    if (room === 'station') {
      // Bilinear 1-point perspective helper for the Left Wall (x: 0..114, ceiling: 0->49, floor: 180->118)
      const lWallY = (x, v) => {
        const yCeil = (49 / 114) * x;
        const yFloor = 180 - (62 / 114) * x;
        return yCeil + v * (yFloor - yCeil);
      };
      const lWallQuad = (color, x0, x1, v0, v1) => {
        shape(color, [
          [x0, lWallY(x0, v0)],
          [x1, lWallY(x1, v0)],
          [x1, lWallY(x1, v1)],
          [x0, lWallY(x0, v1)],
        ]);
      };

      // Left Wall: Trackside Platform Opening flush with the platform floor (v: 0.20..1.00, x: 10..106)
      lWallQuad('#07090e', 10, 106, 0.20, 1.00);
      // 3D concrete wall reveal on the left edge (x: 7..10) & top lintel
      shape('#525866', [
        [7, lWallY(10, 0.20) - 1],
        [10, lWallY(10, 0.20)],
        [10, lWallY(10, 1.00)],
        [7, lWallY(10, 1.00) + 1],
      ]);
      // Platform curb edge & perspective Yellow Tactile Safety Line on the platform floor!
      shape('#646c7c', [[10, lWallY(10, 1.00)], [106, lWallY(106, 1.00)], [108, lWallY(106, 1.00) + 1], [12, lWallY(10, 1.00) + 2]]);
      shape('#d8b458', [[18, 176], [112, 121], [115, 122], [23, 178]]);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(10, lWallY(10, 0.20));
      ctx.lineTo(106, lWallY(106, 0.20));
      ctx.lineTo(106, lWallY(106, 1.00));
      ctx.lineTo(10, lWallY(10, 1.00));
      ctx.closePath();
      ctx.clip();

      // Perspective rails inside the track recess
      lWallQuad('#485060', 10, 106, 0.94, 0.96);
      lWallQuad('#363c48', 10, 106, 0.88, 0.90);

      if (trainApproaching && !trainArrived && puzzle !== 'lanternGame') {
        const glow = 0.55 + 0.35 * Math.sin(t * 3.5);
        // Approaching locomotive silhouette deep in the tunnel portal
        rect('#1d2330', 74, 76, 24, 32);
        strokeRect('#6e7b90', 74, 76, 24, 32);
        rect('#cfe0f5', 77, 81, 18, 8);
        radialGlow(86, 98, 1, 28, `rgba(255, 242, 200, ${glow * 0.75})`);
        linearRay(86, 98, 12, 156, [[80, 96], [92, 98], [32, 162], [12, 148]], `rgba(255, 244, 210, ${glow * 0.32})`);
        circle('#fff9ec', 80, 98, 2.8);
        circle('#fff9ec', 92, 99, 2.5);
      }

      if (trainArrived || sceneEffect === 'arrival') {
        // True 1-Point Perspective Docked Commuter Train along Left Track Wall (x: 10..104)
        // Every horizontal line uses lWallQuad so it converges to the exact room vanishing point!
        // 1. Perspective corrugated silver roof & upper trim
        lWallQuad('#505868', 10, 104, 0.24, 0.30);
        lWallQuad('#9aa4b6', 10, 104, 0.30, 0.315);
        // 2. Perspective steel carriage body down to the platform edge
        lWallQuad('#252c3a', 10, 104, 0.315, 0.98);
        // 3. Perspective silver & warm-gold waist stripes
        lWallQuad('#dce4f0', 10, 104, 0.64, 0.675);
        lWallQuad('#d8b05c', 10, 104, 0.685, 0.70);

        // 4. Perspective glowing passenger windows (front, mid-back, rear)
        for (const [wx0, wx1] of [[14, 34], [66, 82], [86, 100]]) {
          lWallQuad('#ffefd0', wx0, wx1, 0.37, 0.59);
          lWallQuad('#b87e52', wx0 + 2, wx1 - 2, 0.52, 0.59);
        }

        // 5. Perspective Open Double Doorway (x: 38..62) flush with the platform floor!
        lWallQuad('#3b2d23', 38, 62, 0.35, 0.98);
        lWallQuad('#fff6de', 40, 60, 0.36, 0.39); // interior ceiling light
        lWallQuad('#e6cf9e', 49, 51, 0.38, 0.95); // interior brass handrail pole
        lWallQuad('#281e18', 38, 62, 0.91, 0.98); // wooden carriage floor
      }
      ctx.restore();

      // Warm golden light spilling from the open train doorway across the platform floor
      if (trainArrived) {
        linearRay(
          48, 142, 134, 178,
          [[38, 158], [62, 145], [148, 168], [76, 180]],
          'rgba(255, 238, 192, 0.36)',
          'rgba(255, 230, 175, 0.02)'
        );
      }

      // Back Wall: Service Room Door & Schedule Board
      rect('#585c66', 143, 61, 34, 57);
      rect('#14161a', 146, 64, 28, 54);
      for (let x = 149; x < 174; x += 6) rect('#484c56', x, 65, 2, 52);
      rect('#e6dfd3', 156, 82, 7, 9);
      // Schedule plaque on back wall left of door
      rect('#282b32', 120, 74, 16, 22);
      strokeRect('#7a808c', 120, 74, 16, 22);

      // Right Wall: Waiting Hall Double Door in True 1-Point Perspective (flush with floor v=1.00!)
      const rWallY = (x, v) => {
        const yCeil = 49 - (49 / 114) * (x - 206);
        const yFloor = 118 + (62 / 114) * (x - 206);
        return yCeil + v * (yFloor - yCeil);
      };
      const rWallQuad = (color, x0, x1, v0, v1) => {
        shape(color, [
          [x0, rWallY(x0, v0)],
          [x1, rWallY(x1, v0)],
          [x1, rWallY(x1, v1)],
          [x0, rWallY(x0, v1)],
        ]);
      };

      // Overhead "WAITING HALL" sign plaque above the door (v: 0.14..0.20)
      rWallQuad('#282c36', 248, 274, 0.14, 0.20);
      rWallQuad(powered ? '#ffefc4' : '#646a78', 250, 272, 0.155, 0.185);

      // Outer steel door casing reaching all the way down to the floor (v: 0.24..1.00, x: 236..286)
      rWallQuad('#5a606e', 236, 286, 0.24, 1.00);
      // 3D recessed right door jamb wall thickness (4.5px deep at x: 282..286) & stone threshold
      shape('#3a3e48', [
        [282, rWallY(286, 0.25)],
        [286, rWallY(286, 0.24)],
        [286, rWallY(286, 1.00)],
        [282, rWallY(286, 0.99)],
      ]);
      shape('#788090', [
        [236, rWallY(236, 1.00)],
        [286, rWallY(286, 1.00)],
        [282, rWallY(286, 0.99)],
        [238, rWallY(238, 0.99)],
      ]);

      // Recessed door leafs background (x: 238..282, v: 0.26..0.99)
      rWallQuad('#232730', 238, 282, 0.26, 0.99);

      // Upper Transom Window (v: 0.28..0.37)
      rWallQuad(powered ? '#ffebb8' : '#151922', 240, 280, 0.28, 0.37);

      // Left Door Leaf (x: 240..258) & Right Door Leaf (x: 260..280) Upper Glass Windows (v: 0.41..0.68)
      rWallQuad(powered ? '#ffebb8' : '#151922', 240, 257, 0.41, 0.68);
      rWallQuad(powered ? '#ffebb8' : '#151922', 260, 280, 0.41, 0.68);
      if (!powered) {
        // Subtle diagonal glass reflections when unpowered so it reads clearly as glass panes
        rWallQuad('rgba(190, 214, 245, 0.10)', 243, 248, 0.43, 0.66);
        rWallQuad('rgba(190, 214, 245, 0.10)', 265, 271, 0.43, 0.66);
      }

      // Lower Solid Recessed Kick-Panels on both door leaves (v: 0.73..0.95)
      rWallQuad('#181b22', 240, 257, 0.73, 0.95);
      rWallQuad('#3e4350', 241, 256, 0.75, 0.93);
      rWallQuad('#181b22', 260, 280, 0.73, 0.95);
      rWallQuad('#3e4350', 261, 279, 0.75, 0.93);

      // Center vertical meeting stile & twin brass vertical push-handles (v: 0.62..0.72)
      rWallQuad('#14161c', 257.5, 259.5, 0.39, 0.99);
      rWallQuad('#e2c892', 254.5, 256, 0.63, 0.71);
      rWallQuad('#e2c892', 261, 262.5, 0.63, 0.71);

      if (powered) {
        radialGlow(262, 102, 4, 58, 'rgba(255, 215, 140, 0.34)');
        linearRay(
          262, 146, 208, 178,
          [[238, rWallY(238, 1.00)], [282, rWallY(282, 1.00)], [244, 180], [186, 152]],
          'rgba(255, 220, 150, 0.26)'
        );
      }

      shape('#888d98', [[126, 121], [130, 121], [67, 180], [54, 180]]);
      shape('#888d98', [[191, 121], [195, 121], [266, 180], [253, 180]]);
    } else if (room === 'service') {
      // Floor shadow under heavy workbench
      shape('rgba(0, 0, 0, 0.36)', [[74, 126], [246, 126], [254, 168], [66, 168]]);
      // Back wall tool pegboard & hanging wrench/pliers silhouettes
      rect('#2f323a', 81, 56, 98, 48);
      strokeRect('#525662', 81, 56, 98, 48);
      for (let py = 62; py < 100; py += 8) {
        for (let px = 88; px < 174; px += 10) {
          rect('rgba(15, 17, 22, 0.55)', px, py, 1.5, 1.5);
        }
      }
      // Hanging tools on pegboard (wrench, screwdriver, calibration gauge)
      rect('#9aa2b0', 96, 66, 3, 20);
      circle('#9aa2b0', 97.5, 65, 3.5, true);
      rect('#c8824e', 114, 65, 3.5, 8);
      rect('#a2aab8', 115, 73, 1.5, 14);
      circle('#22262e', 142, 74, 8);
      circle('#8a92a0', 142, 74, 8, true);
      rect('#ffefc4', 141, 69, 1.5, 6);

      // 3D Perspective Workbench Top, Front Apron, Heavy Bench Vise & Legs
      shape('#787e8c', [[72, 106], [248, 106], [255, 113], [65, 113]]);
      rect('#5c616e', 65, 113, 190, 8);
      rect('#32353d', 73, 121, 174, 9);
      rect('#525660', 76, 130, 9, 37);
      rect('#525660', 234, 130, 9, 37);
      // Heavy steel bench vise on left corner of workbench
      rect('#424854', 78, 99, 14, 9);
      rect('#8a92a2', 75, 97, 18, 3);
      rect('#abb4c4', 72, 102, 6, 2);
      // Warm articulated work lamp & glow over bench
      rect('#484e5a', 102, 84, 2, 24);
      shape('#cbb694', [[104, 82], [116, 82], [120, 89], [100, 89]]);
      radialGlow(112, 92, 3, 62, 'rgba(255, 226, 170, 0.25)');

      // Wall Cabinet (188, 61, 47, 44) - Properly layered
      rect('#32353d', 188, 61, 47, 44);
      strokeRect('#686e7c', 188, 61, 47, 44);
      rect('#121317', 191, 64, 41, 38);
      rect('#2c2f36', 191, 89, 41, 2);
      if (!hasFuse && !powered) {
        rect('#fff4d8', 202, 82, 18, 6);
        rect('#7c8290', 205, 82, 12, 6);
        radialGlow(211, 85, 1, 14, 'rgba(255, 240, 200, 0.38)');
      }
      const openAmt = sceneEffect === 'unlock' ? progress : (lockerOpen ? 1 : 0);
      if (openAmt < 1) {
        const doorW = Math.max(4, Math.round(41 * (1 - openAmt * 0.9)));
        rect('#585d68', 191, 64, doorW, 38);
        if (doorW > 12) {
          rect('#d8c8a8', 191 + doorW - 8, 82, 5, 4);
        }
      } else {
        rect('#444852', 191, 64, 4, 38);
      }
    } else if (room === 'archive') {
      // Cool moonlight ray from high left window
      linearRay(60, 15, 155, 150, [[45, 20], [95, 20], [190, 165], [95, 165]], 'rgba(190, 215, 255, 0.10)');
      for (let i = 0; i < 3; i++) {
        const y = 46 + i * 26;
        rect('#3d404a', 52, y + 18, 216, 4);
        for (let j = 0; j < 19; j++) {
          const height = 8 + (i * 13 + j * 7) % 10;
          rect(j % 3 ? '#686e7c' : '#444854', 60 + j * 10, y + 18 - height, 7, height);
        }
      }
      // Foreground Reading Table resting on the floor
      shape('rgba(0, 0, 0, 0.38)', [[102, 164], [218, 164], [228, 178], [92, 178]]);
      shape('#3d3530', [[106, 140], [214, 140], [226, 150], [94, 150]]);
      rect('#28221f', 94, 150, 132, 6);
      rect('#1e1a18', 104, 156, 8, 20);
      rect('#1e1a18', 208, 156, 8, 20);
      // Bound manual ledger on left side of reading table
      shape('#523a2e', [[108, 142], [126, 142], [128, 147], [106, 147]]);
      rect('#e6dcc8', 107, 147, 21, 1.5);
      // Porcelain teacup & coaster (unlit white without glow/steam before power is restored; warm & steaming once powered!)
      rect('#f0e6d2', 136, 143, 20, 4); // Father's letter
      rect(powered ? '#d87a56' : '#525660', 166, 144, 16, 2); // Coaster (glows warm orange only when powered)
      rect(powered ? '#fff9f0' : '#dce0e8', 169, 137, 10, 7);
      rect(powered ? '#fff9f0' : '#dce0e8', 179, 139, 2, 3);
      if (powered) {
        radialGlow(174, 142, 2, 28, 'rgba(255, 200, 130, 0.34)');
        for (let s = 0; s < 3; s++) {
          const phase = (t * 1.3 + s * 0.33) % 1;
          const sy = 134 - Math.round(phase * 14);
          const sx = 173 + Math.round(Math.sin(phase * 6 + s) * 2);
          ctx.fillStyle = `rgba(255, 248, 235, ${(1 - phase) * 0.55})`;
          ctx.fillRect(sx, sy, 2, 2.5);
        }
      }
    } else if (room === 'lounge') {
      // 1. High Recessed Window with 3D sill & cool silver-blue rain (x: 124..192, y: 40..72)
      rect('#0d121c', 124, 40, 68, 32);
      strokeRect('#687282', 124, 40, 68, 32);
      ctx.save();
      ctx.beginPath();
      ctx.rect(125, 41, 66, 30);
      ctx.clip();
      for (let r = 0; r < 14; r++) {
        const rx = 128 + (r * 13) % 60;
        const ry = 41 + Math.round((t * 38 + r * 7) % 28);
        rect('rgba(195, 220, 255, 0.65)', rx, ry, 1, 4.5);
      }
      ctx.restore();
      rect('#454c58', 157, 40, 2, 32);
      rect('#454c58', 124, 55, 68, 2);
      shape('#525a68', [[122, 72], [194, 72], [197, 75], [119, 75]]); // 3D protruding window sill

      // 2. 3D Upright Piano standing against the back wall on the left (x: 48..102, y: 60..136)
      // Floor shadow under the piano
      shape('rgba(0, 0, 0, 0.42)', [[48, 126], [102, 126], [106, 138], [44, 138]]);
      // Top overhanging lid & crown molding
      shape('#3a2e28', [[50, 60], [100, 60], [102, 64], [48, 64]]);
      // Main upper & lower cabinet body resting on the floor (y: 64..128)
      rect('#221b18', 50, 64, 50, 64);
      strokeRect('#6e5c4c', 50, 64, 50, 64);
      // Recessed upper acoustic panel & tilted music desk with sheet music
      rect('#161210', 54, 68, 42, 22);
      strokeRect('#483c32', 54, 68, 42, 22);
      shape('#cbb48e', [[68, 79], [82, 79], [83, 88], [67, 88]]); // tilted sheet music
      rect('#524438', 65, 88, 20, 1.8); // music desk ledge
      radialGlow(75, 86, 2, 34, 'rgba(255, 220, 155, 0.25)');

      // Protruding 3D Keybed (Cheek blocks + Perspective Angled Keyboard + Front Keyslip)
      rect('#322722', 47, 90, 4, 11); // left cheek block
      rect('#322722', 99, 90, 4, 11); // right cheek block
      shape('#f5ebd6', [[51, 92], [99, 92], [101, 98], [49, 98]]); // angled ivory keys
      for (let k = 1; k < 10; k++) {
        const kx = 50 + k * 5;
        rect('rgba(56, 48, 42, 0.35)', kx, 92, 0.6, 6);
      }
      for (const bk of [0, 1, 3, 4, 5, 7, 8]) {
        rect('#161210', 52.8 + bk * 5, 92, 2.6, 3.6);
      }
      rect('#2c221d', 47, 98, 56, 3.5); // front keybed lip

      // Lower kneeboard panel, 3 brass foot pedals & 2 front support legs with toe-blocks on the floor
      rect('#181311', 55, 104, 40, 19);
      strokeRect('#44382f', 55, 104, 40, 19);
      rect('#2e241f', 48, 101, 4, 34); // left front support leg down to y=135
      rect('#2e241f', 98, 101, 4, 34); // right front support leg down to y=135
      rect('#42342c', 47, 132, 6, 4);  // left toe block on floor
      rect('#42342c', 97, 132, 6, 4);  // right toe block on floor
      for (const px of [71, 75, 79]) {
        rect('#e2c478', px, 125, 2, 4.5); // 3 brass pedals
      }

      // 3. 3D Architectural Tile Pillar with childhood height mark (x: 210..228, y: 28..128)
      rect('#363942', 210, 28, 14, 100);
      shape('#262830', [[224, 28], [228, 30], [228, 126], [224, 128]]); // 3D right side return
      for (let ty = 42; ty < 122; ty += 16) {
        rect('rgba(255, 255, 255, 0.06)', 210, ty, 14, 0.8);
      }
      rect('#ffe8b8', 212, 88, 9, 1.6); // Childhood height mark notch

      // 4. Right-Wall Perspective Corridor Side Door to Broadcast Room (x: 286..312, flush with right wall floor!)
      const loungeRWallY = (x, v) => {
        const tX = (x - 282) / 38;
        const yCeil = 28 * (1 - tX);
        const yFloor = 126 + 54 * tX;
        return yCeil + v * (yFloor - yCeil);
      };
      const loungeRQuad = (color, x0, x1, v0, v1) => {
        shape(color, [
          [x0, loungeRWallY(x0, v0)],
          [x1, loungeRWallY(x1, v0)],
          [x1, loungeRWallY(x1, v1)],
          [x0, loungeRWallY(x0, v1)],
        ]);
      };
      loungeRQuad('#484e5c', 289, 312, 0.30, 1.00);
      loungeRQuad('#1b1f27', 291, 310, 0.32, 0.99);
      loungeRQuad(suitcaseOpen ? '#ffebb8' : '#141820', 293, 308, 0.36, 0.62);
      loungeRQuad('#262b35', 293, 308, 0.66, 0.95);
      loungeRQuad('#e2c892', 293.5, 295, 0.63, 0.69);
      if (suitcaseOpen) {
        radialGlow(300, 92, 2, 36, 'rgba(255, 220, 150, 0.28)');
      }

      // 5. Vintage Amber Standing Lamp on Right resting on the floor (x: 244..268, y: 58..138)
      shape('rgba(0, 0, 0, 0.38)', [[244, 134], [268, 134], [272, 140], [240, 140]]);
      shape('#9a8870', [[248, 133], [264, 133], [267, 137], [245, 137]]); // 3D lamp base on floor
      rect('#786a58', 255, 64, 2, 70);
      shape('#ffefc8', [[245, 60], [267, 60], [273, 72], [239, 72]]);
      radialGlow(256, 68, 3, 72, 'rgba(255, 215, 140, 0.42)');
      linearRay(256, 70, 180, 165, [[239, 72], [273, 72], [288, 168], [112, 168]], 'rgba(255, 218, 145, 0.18)');

      // 6. 3D Wooden Waiting Bench & Vintage Leather Suitcase (x: 112..202, y: 94..140)
      // Floor shadow beneath bench
      shape('rgba(0, 0, 0, 0.40)', [[116, 126], [198, 126], [204, 141], [110, 141]]);
      // Rear bench legs against back wall & front bench legs on foreground floor
      rect('#221b18', 118, 120, 5, 11);
      rect('#221b18', 191, 120, 5, 11);
      rect('#2e2520', 113, 123, 6, 17);
      rect('#2e2520', 195, 123, 6, 17);
      // Slatted wooden backrest (x: 116..198, y: 96..113)
      rect('#342a24', 116, 96, 82, 4);
      rect('#3d322b', 116, 102, 82, 4);
      rect('#342a24', 116, 108, 82, 5);
      rect('#4a3c34', 116, 95, 4, 19);
      rect('#4a3c34', 194, 95, 4, 19);
      // Perspective trapezoidal wooden seat & front apron
      shape('#5c4c42', [[116, 113], [198, 113], [204, 121], [110, 121]]);
      rect('#3d312a', 110, 121, 94, 4);
      // Sculpted wooden armrests on left & right ends
      shape('#4e4038', [[112, 106], [117, 106], [115, 121], [110, 121]]);
      shape('#4e4038', [[197, 106], [202, 106], [204, 121], [199, 121]]);

      // Father's 3D Vintage Leather Suitcase resting on the perspective bench seat (x: 135..181)
      if (suitcaseOpen) {
        // Open upper lid tilted back against the bench backrest with burgundy velvet lining
        shape('#2b221d', [[137, 89], [179, 89], [181, 105], [135, 105]]);
        strokeRect('#8e7862', 136, 90, 44, 15);
        rect('#3d2220', 139, 92, 38, 11);
        // Open lower suitcase tray on the bench seat
        shape('#332822', [[137, 105], [179, 105], [181, 110], [135, 110]]);
        rect('#221b17', 135, 110, 46, 9);
        strokeRect('#9e866e', 135, 110, 46, 9);
        // Keepsakes inside tray (sepia photo, brass punch, Side-B cassette)
        rect('#fff2d6', 140, 106, 10, 5);
        rect('#cbb292', 153, 107, 9, 4);
        rect('#9a8872', 165, 106, 10, 5);
      } else {
        // Closed 3D Leather Suitcase: Top perspective lid + Front vertical face + Leather straps + Delicate brass locks
        shape('#3b2e26', [[138, 103], [178, 103], [181, 108], [135, 108]]);
        rect('#241c18', 135, 108, 46, 11);
        strokeRect('#9a826a', 135, 108, 46, 11);
        // Top leather carrying handle
        strokeRect('#7a6450', 153, 100, 10, 4);
        // Two vertical leather cinch straps wrapping over top and front
        shape('#5c4738', [[142, 103], [145, 103], [144, 119], [141, 119]]);
        shape('#5c4738', [[171, 103], [174, 103], [175, 119], [172, 119]]);
        // Three subtle recessed brass combination dial slots in the center
        for (let d = 0; d < 3; d++) {
          const dx = 149 + d * 7;
          rect('#d8be92', dx, 111, 3.5, 4.5);
          rect('#1c1612', dx + 1, 112, 1.5, 2.5);
        }
      }
    } else if (room === 'booth' || room === 'radio') {
      // 3D Floor shadow & heavy steel console cabinet resting on the floor
      shape('rgba(0, 0, 0, 0.38)', [[66, 128], [254, 128], [262, 152], [58, 152]]);
      rect('#383b44', 69, 52, 182, 82);
      strokeRect('#5e6472', 69, 52, 182, 82);
      rect('#121418', 80, 60, 160, 48);
      strokeRect('#484e5a', 80, 60, 160, 48);
      // 3D Angled Console Desk Shelf & Lower Cabinet Panels
      shape('#4e5360', [[69, 108], [251, 108], [258, 116], [62, 116]]);
      rect('#282b32', 62, 116, 196, 18);
      strokeRect('#454a56', 68, 119, 88, 12);
      strokeRect('#454a56', 164, 119, 88, 12);
      if (room === 'booth') {
        for (let i = 0; i < 3; i++) {
          const x = 98 + i * 55;
          const lit = powered && (sceneEffect !== 'power' || progress > (i + 1) * 0.22);
          circle('#0d0f14', x + 5.5, 69, 5);
          circle(lit ? '#ffefc4' : '#525660', x + 5.5, 69, 5, true);
          rect(lit ? '#ffefc4' : '#585c66', x, 77, 11, 4);
          if (lit) radialGlow(x + 5.5, 76.5, 1, 18, 'rgba(255, 230, 170, 0.38)');
          rect('#888d98', x + 3, lit ? 83 : 89, 5, 15);
          rect(lit ? '#fff2d0' : '#9aa0ac', x + 1, lit ? 83 : 99, 9, 3);
        }
      } else {
        const spin = (sideBPlayed ? 0 : t * 2.2) + (sceneEffect === 'tapeB' ? progress * 8 : 0);
        for (const [idx, x] of [102, 150].entries()) {
          rect('#484c56', x, 67, 27, 27);
          circle('#9a9fa8', x + 13.5, 80.5, 10.5);
          circle('#1e2026', x + 13.5, 80.5, 3.5);
          for (let sp = 0; sp < 3; sp++) {
            const angle = spin + idx * 1.2 + (sp * Math.PI * 2) / 3;
            const sx = x + 13.5 + Math.cos(angle) * 6.5;
            const sy = 80.5 + Math.sin(angle) * 6.5;
            circle('#1e2026', sx, sy, 1.4);
          }
        }
        rect('#b8bcc6', 129, 89, 21, 1.8);
        // Dual Warm Analog VU Meters below tape reels
        for (const vx of [104, 152]) {
          rect('#221e1a', vx, 96, 23, 8);
          rect('#ffefc4', vx + 2, 98, 19, 4);
          const vNeedle = vx + 11 + Math.round(Math.sin(t * 5 + vx) * (sideBPlayed ? 2 : 6));
          rect('#b84a38', vNeedle, 98, 1.2, 4);
        }
        // Phosphor-warm Oscilloscope Monitor
        rect('#0a0d10', 192, 67, 40, 29);
        strokeRect('#78808e', 192, 67, 40, 29);
        radialGlow(212, 81, 2, 26, 'rgba(255, 230, 175, 0.24)');
        for (let wx = 0; wx < 34; wx += 2) {
          const amp = sceneEffect === 'tapeB' ? 8 : (sideBPlayed ? 2 : 5);
          const wy = 81 + Math.round(Math.sin(t * 7 + wx * 0.45) * amp * Math.sin((wx / 34) * Math.PI));
          rect('#fff0cc', 195 + wx, wy, 2, 2);
        }
        // Vintage Gooseneck Broadcast Microphone on Desk Left
        shape('#2c3038', [[80, 113], [90, 113], [92, 116], [78, 116]]);
        rect('#78808e', 84, 96, 1.8, 17);
        rect('#9aa4b4', 82, 91, 6, 7);
      }
    } else if (room === 'gate') {
      rect('#525660', 94, 37, 130, 111);
      rect('#0e1218', 99, 42, 120, 106);
      // Perspective ascending stone staircase visible behind the iron gate
      for (let st = 0; st < 8; st++) {
        const sy = 140 - st * 11;
        const inset = st * 3.5;
        rect(st % 2 === 0 ? '#282d38' : '#20242e', 102 + inset, sy, 114 - inset * 2, 6);
        rect('rgba(200, 220, 255, 0.08)', 102 + inset, sy, 114 - inset * 2, 1.2);
      }
      if (powered) {
        // Cool pre-dawn street mist & distant amber streetlamp glow at the top of the stairs
        radialGlow(159, 54, 4, 64, 'rgba(185, 212, 255, 0.22)');
        radialGlow(172, 48, 2, 24, 'rgba(255, 224, 165, 0.28)');
      }
      const gateHeight = powered ? Math.round(106 * (1 - progress)) : 106;
      if (gateHeight > 0) {
        rect('rgba(18, 20, 26, 0.88)', 99, 42, 120, gateHeight);
        for (let y = 50; y < 42 + gateHeight - 6; y += 9) {
          rect('#3e424c', 104, y, 110, 3);
        }
        for (let x = 106; x < 220; x += 13) rect('#888d98', x, 42, 4, gateHeight);
        rect('#888d98', 99, 42 + gateHeight - 4, 120, 4);
      }
      rect('#525660', 240, 76, 23, 31);
      rect('#16181d', 243, 79, 17, 25);
      rect(powered ? '#ffefc4' : '#585c66', 248, 85, 7, 4);
      if (powered) radialGlow(251.5, 87, 1, 16, 'rgba(255, 225, 160, 0.38)');
    }

    // =====================================================================
    // 4. Interactive Close-Up Panels (Piano, Cursor Ticket Punch, Locks)
    // =====================================================================
    if (puzzle === 'locker') {
      rect('rgba(5, 6, 8, 0.82)', 0, 0, 320, 180);
      rect('#18191e', 28, 26, 264, 128);
      strokeRect('#c8bca8', 28, 26, 264, 128);
      // 5 Brass Symbol Keys (Always in fixed positions, never disappearing!)
      for (let i = 0; i < 5; i++) {
        const bx = 42 + i * 48;
        const used = input.includes(i);
        const hovered = !used && mouseX >= bx && mouseX <= bx + 42 && mouseY >= 44 && mouseY <= 96;
        const bg = used ? '#2e2b26' : (hovered ? '#1d1f26' : '#111216');
        rect(bg, bx, 44, 42, 52);
        strokeRect(used ? '#fff0cc' : (hovered ? '#d8c8a8' : '#787268'), bx, 44, 42, 52);
        if (used) radialGlow(bx + 21, 70, 2, 24, 'rgba(255, 230, 175, 0.25)');
        drawSymbolIcon(i, bx + 21, 70, used ? '#fff4d8' : '#d0ccc4', bg);
      }
      // 3 Entered Sequence Slots at Bottom
      for (let s = 0; s < 3; s++) {
        const sx = 88 + s * 52;
        rect('#0d0e11', sx, 110, 40, 30);
        strokeRect(input[s] !== undefined ? '#fff0cc' : '#52545c', sx, 110, 40, 30);
        if (input[s] !== undefined) drawSymbolIcon(input[s], sx + 20, 125, '#fff4d8', '#0d0e11');
      }
    } else if (puzzle === 'circuits') {
      rect('rgba(5, 6, 8, 0.82)', 0, 0, 320, 180);
      rect('#16181d', 30, 26, 260, 128);
      strokeRect('#b8c0cc', 30, 26, 260, 128);
      for (let i = 0; i < 4; i++) {
        const bx = 46 + i * 58;
        const engaged = input.includes(i);
        const hovered = !engaged && mouseX >= bx && mouseX <= bx + 44 && mouseY >= 40 && mouseY <= 134;
        circle('#0e1014', bx + 22, 54, 13);
        circle(engaged ? '#ffefc4' : (hovered ? '#9aa2b0' : '#525660'), bx + 22, 54, 13, true);
        if (engaged) radialGlow(bx + 22, 54, 2, 18, 'rgba(255, 230, 170, 0.3)');
        const needleX = bx + 22 + (engaged ? 6 : -5);
        rect(engaged ? '#fff6dc' : '#787c86', needleX, 46, 2, 9);

        rect('#22252c', bx + 6, 76, 32, 52);
        strokeRect(hovered ? '#b8c0cc' : '#626670', bx + 6, 76, 32, 52);
        rect(engaged ? '#ffefc4' : '#3e424a', bx + 18, 82, 8, 4);
        const handleY = engaged ? 92 : 112;
        rect('#888d98', bx + 20, 94, 4, 22);
        rect(engaged ? '#fff4d4' : '#9a9fa8', bx + 12, handleY, 20, 7);
      }
    } else if (puzzle === 'pianoGame') {
      // INTERACTIVE UPRIGHT PIANO KEYBOARD
      rect('rgba(6, 5, 5, 0.84)', 0, 0, 320, 180);
      rect('#201916', 32, 20, 256, 140);
      strokeRect('#cbb292', 32, 20, 256, 140);
      radialGlow(160, 50, 8, 125, 'rgba(255, 220, 155, 0.25)');

      // Music Stand at Top showing the 4-note progression slots
      rect('#15110f', 78, 28, 164, 34);
      strokeRect('#9a8468', 78, 28, 164, 34);
      for (let m = 0; m < 4; m++) {
        const mx = 96 + m * 36;
        const entered = pianoInput[m];
        rect('#241e1a', mx, 34, 24, 22);
        strokeRect(entered !== undefined ? '#ffefc4' : '#584c40', mx, 34, 24, 22);
        if (entered !== undefined) {
          circle('#fff4d8', mx + 12, 45, 4);
        }
      }

      // 7 White Ivory Keys (1 Do .. 7 Si)
      const isKeyRecent = (now - pianoActiveTime) < 300;
      for (let k = 0; k < 7; k++) {
        const kx = 50 + k * 31;
        const pressed = isKeyRecent && pianoActiveKey === k;
        const ky = pressed ? 72 : 70;
        rect(pressed ? '#ffe8b8' : '#f4ece0', kx, ky, 29, 76);
        strokeRect('#38302a', kx, ky, 29, 76);
        if (pressed) {
          radialGlow(kx + 14.5, ky + 50, 2, 28, 'rgba(255, 225, 160, 0.55)');
        }
        // Key number dot indicator near bottom of key
        circle('#584c40', kx + 14.5, ky + 64, 2);
      }
      // 5 Playable Black Ebony Sharp/Flat Keys (W, E, T, Y, U or direct click)
      pianoBlackNotes.forEach((bNote, bIdx) => {
        const bx = 72 + bNote.slot * 31;
        const bPressed = isKeyRecent && pianoActiveBlackKey === bIdx;
        const by = bPressed ? 72 : 70;
        rect(bPressed ? '#4a3d32' : '#181412', bx, by, 16, 44);
        strokeRect(bPressed ? '#ffefc4' : '#52463c', bx, by, 16, 44);
        rect(bPressed ? '#ffe8b8' : '#2e2622', bx + 2, by + 2, 12, 34);
        if (bPressed) {
          radialGlow(bx + 8, by + 26, 2, 22, 'rgba(255, 225, 160, 0.50)');
        }
      });
    } else if (puzzle === 'suitcase') {
      rect('rgba(6, 5, 5, 0.84)', 0, 0, 320, 180);
      rect('#1e1916', 44, 28, 232, 124);
      strokeRect('#cbb292', 44, 28, 232, 124);
      rect('#9a8468', 58, 22, 18, 10);
      rect('#9a8468', 244, 22, 18, 10);
      for (let i = 0; i < 3; i++) {
        const dx = 68 + i * 68;
        const hovered = mouseX >= dx && mouseX <= dx + 48 && mouseY >= 48 && mouseY <= 130;
        rect('#110e0c', dx, 50, 48, 76);
        strokeRect(hovered ? '#fff2d0' : '#e6d2b0', dx, 50, 48, 76);
        radialGlow(dx + 24, 88, 2, 32, 'rgba(255, 225, 165, 0.18)');
        // 5-position scale indicator bar inside each brass wheel
        for (let p = 0; p < 5; p++) {
          const py = 60 + p * 13;
          const active = dials[i] === p;
          rect(active ? '#fff2d0' : '#3d342c', dx + 10, py, 28, active ? 7 : 4);
        }
      }
    } else if (puzzle === 'punchGame') {
      // CURSOR-FOLLOWING BRASS TICKET PUNCH
      rect('rgba(6, 6, 8, 0.84)', 0, 0, 320, 180);
      rect('#16181d', 26, 22, 268, 136);
      strokeRect('#c8bca8', 26, 22, 268, 136);

      // The Return Ticket Centered on Table (52..268, 56..126)
      rect('#f2eadc', 52, 56, 216, 70);
      strokeRect('#38322c', 56, 60, 208, 62);
      rect('#685e54', 66, 66, 96, 3);

      // 5 Emblem Boxes on the Ticket (0=彎月, 1=圓圈, 2=水波, 3=星芒, 4=山稜)
      ticketBoxes.forEach((box, idx) => {
        const isHovered = Math.hypot(mouseX - box.x, mouseY - box.y) <= 16;
        rect(isHovered ? '#e6d8be' : '#eae0d0', box.x - 16, box.y - 16, 32, 32);
        strokeRect(isHovered ? '#111111' : '#786e62', box.x - 16, box.y - 16, 32, 32);
        drawSymbolIcon(idx, box.x, box.y, '#2b2622', isHovered ? '#e6d8be' : '#eae0d0');
      });

      // Render all physical holes already punched by the player at exact (x, y)
      punchedHoles.forEach((h) => {
        circle('#16181d', h.x, h.y, 7);
        circle('#8a7e70', h.x, h.y, 7.5, true, 1);
      });

      // Hand-Held Brass Ticket Punch Following the Player's Cursor (mouseX, mouseY)!
      const px = Math.max(48, Math.min(272, mouseX));
      const py = Math.max(44, Math.min(138, mouseY));
      const clipAnim = Math.max(0, 1 - (now - punchFlash) / 240);
      const jawOffset = Math.round(clipAnim * 4);

      // Soft drop shadow of the punch tool on the ticket
      circle('rgba(0, 0, 0, 0.28)', px + 6, py + 8, 12);
      // Aiming reticle ring at punch head tip
      circle('#d85a40', px, py, 9 - jawOffset * 0.4, true, 1.5);
      // Brass Punch Jaws & Handle extending to bottom-right like held in right hand
      shape('#cbb28c', [
        [px - 6, py + 6 - jawOffset],
        [px + 8, py - 4 + jawOffset],
        [px + 58, py + 48],
        [px + 38, py + 62],
      ]);
      shape('#9e8664', [
        [px + 2, py + 12],
        [px + 14, py + 4],
        [px + 72, py + 38],
        [px + 62, py + 52],
      ]);
      circle('#383028', px + 16, py + 16, 3); // brass pivot screw

      // Flying paper chad when punched
      if (clipAnim > 0) {
        circle('#f2eadc', px + (1 - clipAnim) * 10, py + (1 - clipAnim) * 24, 4);
      }
    } else if (puzzle === 'tunerGame') {
      rect('rgba(5, 6, 8, 0.85)', 0, 0, 320, 180);
      rect('#15171c', 28, 18, 264, 144);
      strokeRect('#b8c0cc', 28, 18, 264, 144);

      const scrX = 42, scrY = 30, scrW = 158, scrH = 98;
      rect('#070a0d', scrX, scrY, scrW, scrH);
      strokeRect('#687280', scrX, scrY, scrW, scrH);
      radialGlow(scrX + scrW / 2, scrY + scrH / 2, 4, 84, 'rgba(255, 228, 170, 0.18)');

      // CRT Graticule Grid & Center Crosshair Ticks
      for (let gx = scrX + 26; gx < scrX + scrW - 10; gx += 26) {
        rect('rgba(160, 185, 210, 0.08)', gx, scrY + 2, 0.7, scrH - 4);
      }
      for (let gy = scrY + 24; gy < scrY + scrH - 10; gy += 24) {
        rect('rgba(160, 185, 210, 0.08)', scrX + 2, gy, scrW - 4, 0.7);
      }
      rect('rgba(255, 232, 185, 0.16)', scrX + 2, scrY + scrH / 2, scrW - 4, 0.8);

      // Reference Target Waveform (Warm Amber Continuous Sine Curve)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 216, 148, 0.46)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 3; x <= scrW - 3; x += 2) {
        const norm = x / scrW;
        const env = Math.sin(norm * Math.PI);
        const yTarget = scrY + scrH / 2 + Math.sin(norm * (tunerTargetFreq + 1.5) * Math.PI * 2 + tunerTargetPhase * 0.9 + t * 2.2) * 30 * env;
        if (x === 3) ctx.moveTo(scrX + x, yTarget);
        else ctx.lineTo(scrX + x, yTarget);
      }
      ctx.stroke();

      // Live Tuned Waveform (Crisp Phosphor Curve with Dynamic Static Jitter)
      const lockPct = getTunerLockPercent();
      const noiseAmt = (100 - lockPct) * 0.12;
      ctx.strokeStyle = lockPct === 100 ? '#fff9e8' : '#e6e2d8';
      ctx.lineWidth = lockPct === 100 ? 2.4 : 1.8;
      ctx.beginPath();
      for (let x = 3; x <= scrW - 3; x += 2) {
        const norm = x / scrW;
        const env = Math.sin(norm * Math.PI);
        const jitter = noiseAmt ? Math.sin(x * 13.7 + t * 35) * noiseAmt : 0;
        const yLive = scrY + scrH / 2 + Math.sin(norm * (tunerFreq + 1.5) * Math.PI * 2 + tunerPhase * 0.9 + t * 2.2) * 30 * env + jitter;
        if (x === 3) ctx.moveTo(scrX + x, yLive);
        else ctx.lineTo(scrX + x, yLive);
      }
      ctx.stroke();
      ctx.restore();

      // Signal Lock Meter Bar below CRT Screen
      rect('#22252c', scrX, 136, scrW, 10);
      strokeRect('#484e5a', scrX, 136, scrW, 10);
      rect(lockPct === 100 ? '#ffefc4' : '#9a9fa8', scrX + 2, 138, Math.round((scrW - 4) * (lockPct / 100)), 6);

      // Two Rotary Knobs (Frequency & Phase) with 5 Scale Ticks & Hover Feedback
      const knobs = [
        { cx: 244, cy: 58, val: tunerFreq, target: tunerTargetFreq },
        { cx: 244, cy: 118, val: tunerPhase, target: tunerTargetPhase },
      ];
      knobs.forEach(({ cx, cy, val, target }) => {
        const matched = val === target;
        const hovered = Math.hypot(mouseX - cx, mouseY - cy) <= 26;
        // 5 scale position ticks around each rotary dial
        for (let p = 0; p < 5; p++) {
          const tickAng = (-0.75 + p * 0.375) * Math.PI;
          const tx = cx + Math.round(Math.cos(tickAng) * 24);
          const ty = cy + Math.round(Math.sin(tickAng) * 24);
          circle(p === val ? '#ffefc4' : '#58606e', tx, ty, p === val ? 2.2 : 1.4);
        }
        circle('#0d0f13', cx, cy, 20);
        circle(matched ? '#ffefc4' : (hovered ? '#c8d0de' : '#78808e'), cx, cy, 20, true);
        if (matched) radialGlow(cx, cy, 2, 26, 'rgba(255, 230, 175, 0.32)');
        circle('#22262e', cx, cy, 14);
        const angle = (-0.75 + val * 0.375) * Math.PI;
        const ix = cx + Math.round(Math.cos(angle) * 11);
        const iy = cy + Math.round(Math.sin(angle) * 11);
        circle('#fff6dc', ix, iy, 2.5);
      });
    } else if (puzzle === 'lanternGame') {
      if (!reduced.matches) {
        lanternPulse = (t * 0.58) % 1;
      } else {
        lanternPulse = 0.62;
      }
      rect('rgba(5, 6, 9, 0.88)', 0, 0, 320, 180);

      // Semicircular Arched Masonry Tunnel Portal & Perspective Steel Rails on the Left (x: 28..148)
      rect('#1a212e', 28, 22, 120, 126);
      strokeRect('#3e4a5e', 28, 22, 120, 126);
      rect('#2a3446', 24, 18, 128, 5); // portal cornice

      ctx.fillStyle = '#04060a';
      ctx.beginPath();
      ctx.moveTo(40, 148);
      ctx.lineTo(40, 76);
      ctx.arc(88, 76, 48, Math.PI, 0, false);
      ctx.lineTo(136, 148);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#5c6c84';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 148);
      ctx.lineTo(40, 76);
      ctx.arc(88, 76, 48, Math.PI, 0, false);
      ctx.lineTo(136, 148);
      ctx.stroke();

      // Perspective rails & wooden sleepers approaching from the tunnel bore
      const lanRailL = (y) => 70 - ((y - 110) / 38) * 16;
      const lanRailR = (y) => 106 + ((y - 110) / 38) * 16;
      for (let r = 0; r < 6; r++) {
        const frac = Math.pow(r / 5, 1.35);
        const ry = 110 + frac * 36;
        const rL = lanRailL(ry);
        const rR = lanRailR(ry);
        rect('#28221e', rL - 8, ry, (rR - rL) + 16, 2.2);
      }
      shape('#7e8ea6', [[69, 110], [71.5, 110], [55.5, 148], [52.5, 148]]);
      shape('#7e8ea6', [[104.5, 110], [107, 110], [123.5, 148], [120.5, 148]]);

      // Full-Scale Front Profile of Approaching Commuter Train riding ON the Steel Rails
      const stageProgress = lanternStage / 3;
      const railBaseY = Math.round(118 + stageProgress * 24);
      const rL = lanRailL(railBaseY);
      const rR = lanRailR(railBaseY);
      const gauge = rR - rL;
      const trainCX = 88;
      const w = Math.round(gauge * 1.56); // 64px at stage 0 -> 88px at stage 3 (fills the 96px tunnel arch!)
      const h = Math.round(w * 0.96);
      const trainScale = w / 72;
      const tx0 = trainCX - Math.round(w / 2);
      const ty0 = railBaseY - h;
      const trainCY = ty0 + Math.round(h / 2);

      // Undercarriage bogie wheels locked directly onto the steel rails
      circle('#7888a0', rL, railBaseY - Math.round(2 * trainScale), Math.max(2.5, 4 * trainScale));
      circle('#7888a0', rR, railBaseY - Math.round(2 * trainScale), Math.max(2.5, 4 * trainScale));

      // Corrugated roof & main locomotive body
      shape('#4e586a', [
        [tx0 + Math.round(w * 0.1), ty0 - Math.round(5 * trainScale)],
        [tx0 + Math.round(w * 0.9), ty0 - Math.round(5 * trainScale)],
        [tx0 + w, ty0],
        [tx0, ty0],
      ]);
      rect('#222836', tx0, ty0, w, h);
      strokeRect('#98a6bc', tx0, ty0, w, h);
      // Illuminated '404' headmark box at top center
      rect('#fff2cc', trainCX - Math.round(w * 0.18), ty0 + Math.round(h * 0.06), Math.round(w * 0.36), Math.round(h * 0.1));
      // Dual front windshields with center pillar
      const winY = ty0 + Math.round(h * 0.20);
      const winW = Math.round(w * 0.38);
      const winH = Math.round(h * 0.26);
      rect('#cfe2f6', tx0 + Math.round(w * 0.08), winY, winW, winH);
      rect('#cfe2f6', tx0 + Math.round(w * 0.54), winY, winW, winH);
      // Silver & amber waist stripes
      rect('#dce4f0', tx0, ty0 + Math.round(h * 0.56), w, Math.max(1.5, Math.round(3.5 * trainScale)));
      rect('#d8b05c', tx0, ty0 + Math.round(h * 0.62), w, Math.max(1, Math.round(2 * trainScale)));
      // Lower skirt / cowcatcher resting just above the rails
      shape('#151922', [
        [tx0 - 2, ty0 + h - Math.round(3 * trainScale)],
        [tx0 + w + 2, ty0 + h - Math.round(3 * trainScale)],
        [tx0 + w - 4, ty0 + h + Math.round(3 * trainScale)],
        [tx0 + 4, ty0 + h + Math.round(3 * trainScale)],
      ]);

      // Twin HDR Headlights & mist glow
      const hlY = ty0 + Math.round(h * 0.74);
      const hlRadius = Math.max(2.2, Math.round(4.5 * trainScale));
      radialGlow(trainCX, hlY, 2, 38 * trainScale, 'rgba(255, 244, 205, 0.65)');
      circle('#ffffff', trainCX - Math.round(w * 0.28), hlY, hlRadius);
      circle('#ffffff', trainCX + Math.round(w * 0.28), hlY, hlRadius);

      const beamFade = Math.max(0, 1 - (now - lanternBeamTime) / 450);
      if (beamFade > 0) {
        linearRay(222, 92, trainCX, trainCY, [[222, 92], [trainCX - 24, trainCY - 30], [trainCX + 24, trainCY + 30]], `rgba(255, 235, 180, ${beamFade * 0.55})`);
        circle('#ffefc4', trainCX, trainCY, Math.round((1 - beamFade) * 48), true);
      }

      const lanX = 222, lanY = 92;
      circle('#9a8870', lanX, lanY - 42, 10, true);
      rect('#3d342c', lanX - 18, lanY - 34, 36, 8);
      rect('#2e2620', lanX - 24, lanY + 32, 48, 10);
      rect('#12100e', lanX - 20, lanY - 26, 40, 58);
      strokeRect('#cbb292', lanX - 20, lanY - 26, 40, 58);

      const inSweetSpot = lanternPulse >= 0.42 && lanternPulse <= 0.85;
      radialGlow(lanX, lanY + 2, 2, 36, inSweetSpot ? 'rgba(255, 225, 155, 0.55)' : 'rgba(255, 210, 135, 0.24)');
      circle(inSweetSpot ? '#fff4d4' : '#786c5e', lanX, lanY + 2, 14, true);
      circle('#484038', lanX, lanY + 2, 10, true);

      const ringRadius = Math.max(6, Math.round(36 * (1 - lanternPulse * 0.82)));
      circle(inSweetSpot ? '#ffffff' : '#cbb292', lanX, lanY + 2, ringRadius, true);
      circle('#fff6dc', lanX, lanY + 2, inSweetSpot ? 6 : 4);

      for (let s = 0; s < 3; s++) {
        const sx = 194 + s * 22;
        rect(s < lanternStage ? '#ffefc4' : '#242220', sx, 142, 14, 8);
        strokeRect('#9a8870', sx, 142, 14, 8);
      }
    }

    // 5. Centered Item Inspection Modal (Detailed Keepsake Illustrations)
    if (inspectedItem && !puzzle && !activeCutscene) {
      rect('rgba(5, 6, 8, 0.82)', 0, 0, 320, 180);
      rect('#16171b', 88, 38, 144, 104);
      strokeRect('#cbb292', 88, 38, 144, 104);
      strokeRect('rgba(203, 178, 146, 0.32)', 91, 41, 138, 98);
      radialGlow(160, 90, 4, 62, 'rgba(255, 230, 180, 0.20)');
      if (inspectedItem === 'ticket') {
        rect('#f2eadc', 108, 62, 104, 56);
        strokeRect('#38322c', 111, 65, 98, 50);
        rect('#222222', 118, 71, 54, 3);
        rect('#8c4638', 180, 71, 20, 3); // vintage red serial stamp
        rect('#787066', 118, 78, 38, 2);
        for (let b = 0; b < 5; b++) {
          const bx = 117 + b * 17;
          rect('#e6dcc8', bx, 87, 14, 14);
          strokeRect('#786e62', bx, 87, 14, 14);
        }
        if (ticketPunched) {
          for (let p = 0; p < 3; p++) {
            const hIdx = lockerTarget[p];
            circle('#16171b', 124 + hIdx * 17, 94, 3.5);
          }
        }
      } else if (inspectedItem === 'fuse') {
        // Ceramic cylinder with ridged brass end-caps & sight window
        rect('#b89b72', 118, 81, 16, 18);
        rect('#d8be92', 120, 81, 4, 18);
        rect('#fff6e0', 134, 83, 52, 14);
        strokeRect('#8a8278', 134, 83, 52, 14);
        rect('#24262c', 148, 87, 24, 6);
        rect('#ffefc4', 148, 89.5, 24, 1.2);
        rect('#b89b72', 186, 81, 16, 18);
        rect('#d8be92', 196, 81, 4, 18);
      } else if (inspectedItem === 'punch') {
        // Two-jawed brass conductor's ticket punch with pivot screw & return spring
        shape('#cbb28c', [[128, 76], [146, 68], [188, 100], [174, 110]]);
        shape('#9e8664', [[134, 86], [150, 74], [194, 90], [182, 102]]);
        rect('#16171b', 128, 79, 9, 3); // punch jaw slot
        circle('#383028', 148, 80, 3);  // brass pivot screw
        rect('#786852', 166, 92, 14, 2); // leaf spring
      } else if (inspectedItem === 'photo') {
        rect('#e6dfd3', 108, 56, 68, 66);
        rect('#22242a', 113, 61, 58, 48);
        // Subtle diagonal glass highlight across the photo
        shape('rgba(255, 250, 235, 0.08)', [[113, 61], [132, 61], [113, 88]]);
        // Father in stationmaster cap & child beside him
        rect('#383028', 128, 73, 12, 3);
        circle('#dcd4c6', 134, 79, 5);
        rect('#dcd4c6', 129, 86, 10, 22);
        circle('#b8b0a2', 152, 83, 4.5);
        rect('#b8b0a2', 147, 89, 9, 19);
        drawFoldedUmbrella(194, 64, 206, 122);
      } else if (inspectedItem === 'tapeB') {
        rect('#2c2a28', 112, 62, 96, 56);
        strokeRect('#d8c8b0', 112, 62, 96, 56);
        rect('#f0e6d2', 120, 68, 80, 14);
        rect('#8c4638', 124, 72, 18, 2.5);
        rect('#38322c', 146, 72, 46, 2);
        rect('#18191d', 124, 86, 72, 20);
        strokeRect('#58544e', 124, 86, 72, 20);
        circle('#d8c8b0', 140, 96, 6.5, true);
        circle('#d8c8b0', 180, 96, 6.5, true);
        rect('#3d2c24', 148, 91, 24, 10);
      }
    }

    grain(23, 1400);
    ctx.restore();
  }

  // =========================================================================
  // Animation Loop, Cutscene Progression & Interactive Puzzle Handlers
  // =========================================================================
  let frameId = 0;

  function needsContinuousLoop() {
    if (reduced.matches) return false;
    if (document.body.dataset.phase !== 'playing') return false;
    return Boolean(
      activeCutscene ||
      room === 'archive' ||
      room === 'lounge' ||
      room === 'radio' ||
      room === 'outside' ||
      room === 'carriage' ||
      (room === 'station' && (trainApproaching || trainArrived)) ||
      puzzle === 'pianoGame' ||
      puzzle === 'punchGame' ||
      puzzle === 'tunerGame' ||
      puzzle === 'lanternGame'
    );
  }

  function triggerEffect(name, nextCaption, duration = 900) {
    caption = nextCaption;
    if (reduced.matches) {
      effect = '';
      effectProgress = 1;
      paint('', 1, performance.now());
      scheduleAmbient();
      return;
    }
    effect = name;
    effectStart = performance.now();
    effectDuration = duration;
    effectProgress = 0;
    cancelAnimationFrame(frameId);
    frameId = 0;
    startLoop();
  }

  function startLoop() {
    if (frameId) return;
    const step = (now) => {
      frameId = 0;
      if (effect) {
        effectProgress = Math.min(1, (now - effectStart) / effectDuration);
        paint(effect, effectProgress, now);
        if (effectProgress < 1) {
          frameId = requestAnimationFrame(step);
          return;
        }
        effect = '';
        effectProgress = 1;
      }

      if (activeCutscene) {
        const cProg = Math.min(1, (now - cutsceneStart) / cutsceneDuration);
        const stageText = getCutsceneStageText(activeCutscene, cProg);
        if (stageText && stageText !== cutsceneSubtitle) {
          cutsceneSubtitle = stageText;
          get('description').textContent = stageText;
          get('scene-caption').hidden = true;
        }
        paint('', 1, now);
        if (cProg < 1) {
          frameId = requestAnimationFrame(step);
          return;
        }
        // Cutscene finished naturally
        finishCutscene();
        return;
      }

      paint('', 1, now);
      if (needsContinuousLoop()) {
        frameId = requestAnimationFrame(step);
      }
    };
    frameId = requestAnimationFrame(step);
  }

  function finishCutscene() {
    const finished = activeCutscene;
    activeCutscene = '';
    cutsceneSubtitle = '';
    if (finished === 'cutscene-piano') {
      pillarChecked = true;
      const heightText = dialOptions[1][dialTarget[1]][0];
      feedback = [
        `琴譜架下的暗格已經打開，泛黃的琴譜邊緣寫著老站長當年的筆跡：「你小時候在柱子上留下的身高刻痕是 ${heightText}。」`,
        `The hidden compartment under the music stand lies open. On the margin of the sheet music is your father’s handwriting: “Your childhood height mark on the pillar is ${heightText}.”`,
        `譜面台の下の隠し扉が開いた。黄ばんだ楽譜の余白に、老駅長の当時の筆跡がある。「幼い頃、柱に残した背比べの印は ${heightText} だ。」`
      ];
    } else if (finished === 'cutscene-rain') {
      feedback = [
        '你握緊了皮箱裡的黑傘，還有驗票鉗、合照與那捲寫著你名字的《B 面》磁帶。大廳盡頭通往「廣播室」的側門已經亮起，可以去那裡播放這捲磁帶了。',
        'You hold fast to the black umbrella inside the suitcase, along with the punch, the photo, and the Side-B cassette. The side door to the Broadcast Room at the end of the hall is open—head there to play the tape.',
        'トランクの中の黒い傘を強く握りしめた。改札鋏、写真、そしてあなたの名が記された《B面》テープも手にした。待合室の奥にある「放送室」への脇戸が灯っている――そこでこのテープを聴こう。'
      ];
    } else if (finished === 'cutscene-arrival') {
      feedback = [
        '末班列車的車門敞開著，暖黃的燈光灑在月台上。站在車門與出口之間，你終於明白自己為什麼會醒在這裡了。',
        'The doors of the last train stand open, spilling warm light across the platform. Standing between the carriage and the exit, you finally understand why you woke here.',
        '最終列車の扉が開かれ、温かな琥珀色の灯りがホームに溢れている。客車と出口の間に立ち、自分がなぜここで目覚めたのかを、ようやく理解した。'
      ];
    } else if (
      finished === 'cutscene-ending-board' ||
      finished === 'cutscene-ending-send' ||
      finished === 'cutscene-ending-early'
    ) {
      feedback = [
        '——《失落訊號 Lost Signal》 · 劇終 ——',
        '— LOST SIGNAL · FIN —',
        '――《ロスト・シグナル Lost Signal》・終 ――'
      ];
    }
    render();
  }

  function scheduleAmbient() {
    if (!effect && needsContinuousLoop()) {
      startLoop();
    }
  }

  // Cursor-Following Ticket Punch Handler
  function attemptTicketPunchAt(x, y) {
    initAudio();
    punchFlash = performance.now();
    const hitBox = ticketBoxes.find((b) => Math.hypot(x - b.x, y - b.y) <= 17);
    if (!hitBox) {
      punchedHoles.push({ x, y, stIdx: -1 });
      if (punchedHoles.length > 8) punchedHoles.shift();
      playSFX('click');
      feedback = [
        '驗票鉗在車票空白處剪下了一個小圓孔。請將驗票鉗移到車票中央的五格印記上方再剪孔。',
        'The punch clipped a hole in the blank margin. Move the punch over one of the five emblem boxes on the ticket and clip.',
        '切符の余白に小さな丸穴が開いた。改札鋏を切符中央の五つの紋章枠の上へ合わせて入鋏しよう。'
      ];
      render();
      return;
    }

    const expectedSymbolIdx = lockerTarget[punchStep];
    if (hitBox.stIdx === expectedSymbolIdx) {
      punchedHoles.push({ x: hitBox.x, y: hitBox.y, stIdx: hitBox.stIdx });
      punchStep++;
      playSFX('punchHit');
      if (punchStep >= 3) {
        ticketPunched = true;
        puzzle = '';
        inspectedItem = '';
        playSFX('punchDone');
        feedback = [
          '第三聲清脆的「喀嚓」落定。三枚圓孔連成歸途的軌跡，車票背面浮現出老站長用鉛筆寫的一行小字：「無論走得多遠，這張車票永遠有效。」',
          'With a third crisp snap, the three holes align along your homeward route. Pencil writing appears on the back: “No matter how far you go, this ticket is always valid.”',
          '三度目の小気味よい「パチン」という音が響いた。三つの丸穴が帰路の軌跡を結び、切符の裏に老駅長の鉛筆書きが浮かび上がる。「どれほど遠くへ行こうとも、この切符は永久に有効だ。」'
        ];
        triggerEffect('unlock', [
          '車票已剪下完整的三枚歸途印記',
          'Return ticket validated with all three route emblems',
          '帰りの切符に三つの帰路の印が入鋏された'
        ], 900);
      } else {
        feedback = [
          `清脆的「喀嚓」一聲，第${cnNums[punchStep]}枚驗票孔已剪下。請依〈夜車行〉詩意繼續剪下下一枚印記。`,
          `A crisp snap! Emblem ${punchStep} is clipped. Continue to the next emblem in the poem.`,
          `小気味よい音とともに、${punchStep}つ目の入鋏が完了した。〈夜汽車の詩〉に従って次の紋章へ進もう。`
        ];
      }
    } else {
      playSFX('error');
      punchedHoles = [];
      punchStep = 0;
      feedback = [
        '剪下的印記與月台古詩〈夜車行〉所載的順序不符。你撫平票面，準備重新從初發之印開始剪孔。',
        'That emblem does not match the sequence in the platform poem. Start over from the first emblem.',
        '選んだ紋章はホームの〈夜汽車の詩〉の順序と異なるようだ。切符を撫で直し、最初の紋章からやり直そう。'
      ];
    }
    render();
  }

  function checkTunerSuccess() {
    if (tunerFreq === tunerTargetFreq && tunerPhase === tunerTargetPhase) {
      sideBPlayed = true;
      trainApproaching = true;
      puzzle = '';
      playSFX('tapeB');
      updateAmbience();
      feedback = [
        '兩道波形完全重合，嘶嘶的底噪瞬間退去。老站長溫厚卻微微沙啞的聲音從喇叭裡傳來：「小時候你總問我，為什麼這座小站叫四〇四。因為有些迷路的人，需要一個不會催他們離開的地方……每個起霧的夜裡，我都會在檔案室桌上泡好一杯溫熱的茶。別怪自己回來得太晚，末班車我已經替你調好號誌了，去月台吧。」',
        'As the waveforms lock together, the static melts away. Your father’s warm, slightly hoarse voice fills the room: “When you were little, you always asked why this station was called 404. Because some lost people need a place that won’t rush them away... Every misty night, I left a cup of warm tea waiting on the archive desk. Don’t blame yourself for coming back late. I’ve set the signal for the last train—head to the platform.”',
        '二つの波形がぴったり重なり、砂嵐のようなノイズがすっと退いた。スピーカーから、老駅長の温かく少し嗄れた声が流れ出す。「小さい頃、なぜこの小さな駅が404なのかとよく訊いたな。道に迷った誰かには、急かさず迎えてくれる場所が要るからだよ……霧の出る夜はいつも、資料室の机に温かいお茶を淹れて待っていた。帰るのが遅くなったことを責めるな。最終列車の信号はもう切り替えておいた。ホームへ行っておいで。」'
      ];
      triggerEffect('tapeB', [
        'B 面磁帶播放完畢 · 父親留下的最後訊號已送達',
        'Side B finished playing · Father’s final signal received',
        'B面テープ再生完了 · 父が残した最後の信号が届いた'
      ], 1450);
      render();
      return true;
    }
    return false;
  }

  function attemptLanternFlash() {
    initAudio();
    const inSweetSpot = reduced.matches || (lanternPulse >= 0.40 && lanternPulse <= 0.88);
    lanternBeamTime = performance.now();
    if (inSweetSpot) {
      lanternStage++;
      if (lanternStage >= 3) {
        trainArrived = true;
        trainApproaching = false;
        puzzle = '';
        playSFX('arrival');
        updateAmbience();
        startCutscene('cutscene-arrival', 11000);
      } else {
        playSFX('lantern');
        feedback = [
          `你高舉提燈，金黃色的光束穿透濃霧！隧道深處傳來第${cnNums[lanternStage]}聲低沉的鳴笛回應，車頭燈越來越近了。`,
          `You raise the lantern and golden light pierces the fog! A deep horn answers from the tunnel as the headlights draw closer.`,
          `合図灯を高く掲げると、黄金色の光条が濃霧を貫いた！　トンネルの奥から${lanternStage}度目の低い汽笛が応え、前照灯がぐっと近づいてくる。`
        ];
      }
    } else {
      playSFX('error');
      feedback = [
        '光束舉起的時機偏了一點，被濃霧吞沒了。等光環收攏到提燈中央時再舉燈。',
        'The beam was raised slightly off-timing and swallowed by the fog. Wait until the ring converges on the lantern center.',
        '掲げるタイミングが少しずれ、光は濃霧に呑まれてしまった。光の輪が中央に収束する瞬間を待って掲げよう。'
      ];
    }
    render();
  }

  // Track mouse/pointer coordinates in 320x180 logical space for interactive hover & cursor-following ticket punch
  canvas.addEventListener('pointermove', (event) => {
    const rectBounds = canvas.getBoundingClientRect();
    if (!rectBounds.width || !rectBounds.height) return;
    mouseX = ((event.clientX - rectBounds.left) / rectBounds.width) * 320;
    mouseY = ((event.clientY - rectBounds.top) / rectBounds.height) * 180;
    const isInteractiveHover = Boolean(
      activeCutscene ||
      inspectedItem ||
      puzzle === 'punchGame' ||
      puzzle === 'lanternGame' ||
      (puzzle === 'tunerGame' && (Math.hypot(mouseX - 244, mouseY - 58) <= 26 || Math.hypot(mouseX - 244, mouseY - 118) <= 26)) ||
      (puzzle === 'locker' && mouseY >= 44 && mouseY <= 96 && mouseX >= 42 && mouseX <= 278) ||
      (puzzle === 'circuits' && mouseY >= 40 && mouseY <= 134 && mouseX >= 46 && mouseX <= 264) ||
      (puzzle === 'pianoGame' && mouseY >= 68 && mouseY <= 148 && mouseX >= 50 && mouseX <= 267) ||
      (puzzle === 'suitcase' && mouseY >= 48 && mouseY <= 130 && mouseX >= 68 && mouseX <= 252)
    );
    canvas.dataset.interactive = String(isInteractiveHover);
    if ((puzzle === 'punchGame' || puzzle === 'locker' || puzzle === 'circuits' || puzzle === 'suitcase') && !effect) {
      paint('', 1, performance.now());
    }
  });

  // Direct Canvas Pointer Interaction
  canvas.addEventListener('pointerdown', (event) => {
    if (document.body.dataset.phase !== 'playing') return;
    initAudio();
    const rectBounds = canvas.getBoundingClientRect();
    if (!rectBounds.width || !rectBounds.height) return;
    const x = ((event.clientX - rectBounds.left) / rectBounds.width) * 320;
    const y = ((event.clientY - rectBounds.top) / rectBounds.height) * 180;
    mouseX = x;
    mouseY = y;

    if (activeCutscene) {
      finishCutscene();
      return;
    }

    if (puzzle === 'locker') {
      for (let i = 0; i < 5; i++) {
        const bx = 42 + i * 48;
        if (x >= bx && x <= bx + 42 && y >= 44 && y <= 96) {
          if (!input.includes(i) && input.length < 3) {
            input = [...input, i];
            if (input.length === 3) {
              if (input.every((v, idx) => v === lockerTarget[idx])) {
                lockerOpen = true;
                hasFuse = true;
                puzzle = '';
                input = [];
                playSFX('unlock');
                feedback = [
                  '三枚符號對準，鐵櫃鎖舌彈開。你取出了裡面的備用陶瓷保險絲。',
                  'With the three symbols aligned, the latch springs open. You take the spare ceramic fuse inside.',
                  '三つの紋章が揃い、鉄製ロッカーの錠が外れた。中から予備のセラミックヒューズを取り出した。'
                ];
                triggerEffect('unlock', [
                  '工具鐵櫃已解鎖 · 取得備用保險絲',
                  'Cabinet unlocked · Spare fuse acquired',
                  '工具ロッカー解錠 · 予備ヒューズを入手'
                ], 820);
              } else {
                input = [];
                playSFX('error');
                feedback = [
                  '鎖芯彈回原位。請對照筆記本裡的古詩〈夜車行〉查出初發、中渡、終歸的三枚印記。',
                  'The pins reset. Cross-reference the platform poem in your notebook.',
                  '錠前が元に戻った。手元のノートにある〈夜汽車の詩〉を見返し、三つの紋章の順を確かめよう。'
                ];
              }
            } else {
              playSFX('click');
            }
            render();
          }
          return;
        }
      }
    } else if (puzzle === 'circuits') {
      for (let i = 0; i < 4; i++) {
        const bx = 46 + i * 58;
        if (x >= bx && x <= bx + 44 && y >= 40 && y <= 134) {
          if (!input.includes(i) && input.length < 3) {
            input = [...input, i];
            if (input.length === 3) {
              if (input.every((v, idx) => v === circuitTarget[idx])) {
                powered = true;
                hasFuse = false;
                puzzle = '';
                input = [];
                playSFX('power');
                updateAmbience();
                feedback = [
                  '三道主迴路依序合上！整座車站的日光燈與候車大廳的暖黃立燈同時亮起，出口鐵捲門也緩緩升起。',
                  'All three main circuits engage! The station lights and the warm standing lamp in the Waiting Hall flare on, and the exit shutter rises.',
                  '三つの主回路が順に繋がった！　駅構内の蛍光灯と待合室の温かなスタンドライトが一斉に灯り、出口の鉄格子シャッターもゆっくりと上がってゆく。'
                ];
                triggerEffect('power', [
                  '全站電力恢復 · 候車大廳與出口閘門已開啟',
                  'Station power restored · Waiting Hall & Exit Gate open',
                  '構内電力復旧 · 待合室と出口改札が開放された'
                ], 960);
              } else {
                input = [];
                playSFX('error');
                feedback = [
                  '過載保護跳脫，開關彈回原位。請對照手札上的古詩〈送電吟〉查出先、繼、終三道迴路。',
                  'Overload protection tripped. Check the startup order in the manual poem.',
                  '過負荷保護が作動し、レバーが跳ね戻った。手帖の〈送電の歌〉を見返し、投入順を確かめよう。'
                ];
              }
            } else {
              playSFX('click');
            }
            render();
          }
          return;
        }
      }
    } else if (puzzle === 'pianoGame') {
      for (let bIdx = 0; bIdx < pianoBlackNotes.length; bIdx++) {
        const bx = 72 + pianoBlackNotes[bIdx].slot * 31;
        if (x >= bx && x <= bx + 16 && y >= 68 && y <= 115) {
          playPianoBlackKey(bIdx);
          return;
        }
      }
      for (let k = 0; k < 7; k++) {
        const kx = 50 + k * 31;
        if (x >= kx && x <= kx + 29 && y >= 68 && y <= 148) {
          playPianoKey(k);
          return;
        }
      }
    } else if (puzzle === 'suitcase') {
      for (let i = 0; i < 3; i++) {
        const dx = 68 + i * 68;
        if (x >= dx && x <= dx + 48 && y >= 48 && y <= 130) {
          dials[i] = (dials[i] + 1) % 5;
          activeDial = i;
          playSFX('click');
          feedback = [
            `第${cnNums[i + 1]}轉輪已轉至「${dialOptions[i][dials[i]][0]}」。`,
            `Wheel ${i + 1} turned to “${dialOptions[i][dials[i]][1]}”.`,
            `第${i + 1}ダイヤルを「${dialOptions[i][dials[i]][2]}」に回した。`
          ];
          render();
          return;
        }
      }
    } else if (puzzle === 'punchGame') {
      attemptTicketPunchAt(x, y);
    } else if (puzzle === 'tunerGame') {
      if (Math.hypot(x - 244, y - 58) <= 26) {
        tunerFreq = (tunerFreq + 1) % 5;
        playSFX('click');
        playSFX('tune');
        if (!checkTunerSuccess()) {
          feedback = [
            `頻率波段已轉至第${cnNums[tunerFreq + 1]}道，目前訊號契合度為 ${getTunerLockPercent()}%。`,
            `Frequency channel set to ${tunerFreq + 1}. Signal lock: ${getTunerLockPercent()}%.`,
            `波段を第${tunerFreq + 1}波段へ合わせた。現在の同調率は ${getTunerLockPercent()}%。`
          ];
          render();
        }
      } else if (Math.hypot(x - 244, y - 118) <= 26) {
        tunerPhase = (tunerPhase + 1) % 5;
        playSFX('click');
        playSFX('tune');
        if (!checkTunerSuccess()) {
          feedback = [
            `相位微調已轉至第${cnNums[tunerPhase + 1]}相，目前訊號契合度為 ${getTunerLockPercent()}%。`,
            `Phase set to ${tunerPhase + 1}. Signal lock: ${getTunerLockPercent()}%.`,
            `位相を第${tunerPhase + 1}位相へ合わせた。現在の同調率は ${getTunerLockPercent()}%。`
          ];
          render();
        }
      }
    } else if (puzzle === 'lanternGame') {
      attemptLanternFlash();
    } else if (inspectedItem) {
      inspectedItem = '';
      feedback = [];
      playSFX('click');
      render();
    }
  });

  // =========================================================================
  // Scene Transitions with Full-Screen Black Act Intertitle Cards
  // =========================================================================
  function computeActForTransition(targetRoom) {
    if (sideBPlayed && (targetRoom === 'station' || targetRoom === 'carriage' || targetRoom === 'outside')) {
      return 4;
    }
    if (suitcaseOpen && targetRoom === 'radio') {
      return 3;
    }
    if (powered) {
      return 2;
    }
    return 1;
  }

  function travel(next) {
    const nextAct = computeActForTransition(next);
    room = next;
    puzzle = '';
    input = [];
    activeDial = -1;
    inspectedItem = '';
    feedback = [];
    playSFX('step');
    updateAmbience();

    if (nextAct > currentAct && !seenActs.has(nextAct)) {
      currentAct = nextAct;
      seenActs.add(nextAct);
      showActCard(nextAct);
    }
    render();
    get('location').focus({ preventScroll: true });
  }

  function resetAllState() {
    room = 'station';
    currentAct = 1;
    seenActs = new Set([1]);
    hasFuse = false;
    powered = false;
    teaChecked = false;
    lockerOpen = false;
    suitcaseOpen = false;
    pillarChecked = false;
    hasPunch = false;
    hasPhoto = false;
    hasSideB = false;
    ticketPunched = false;
    sideBPlayed = false;
    trainApproaching = false;
    trainArrived = false;
    ending = '';
    puzzle = '';
    input = [];
    activeDial = -1;
    inspectedItem = '';
    feedback = [];
    caption = [];
    effect = '';
    effectProgress = 1;
    punchStep = 0;
    lanternStage = 0;
    pianoSolved = false;
    activeCutscene = '';
    completionCountedThisRun = false;
    delete document.body.dataset.ending;
    clues.clear();
    randomizePuzzles();
    randomizeExtras();
    updateAmbience();
  }

  function getRoomActions(key) {
    if (key === 'station') {
      const list = [
        {
          label: ['查看牆上的木牌題詩〈夜車行〉', 'Read Platform Poem “Verse of the Night Train”', '壁の木札に書かれた〈夜汽車の詩〉を読む'],
          run() {
            clues.add('schedule');
            playSFX('click');
            feedback = getNoteText('schedule');
            render();
          },
        },
        {
          label: ['走進維修室', 'Enter Service Room', '整備室へ入る'],
          run: () => travel('service'),
        },
      ];
      if (powered) {
        list.push({
          label: ['推門進入候車大廳', 'Enter Waiting Hall', '扉を押して待合室へ入る'],
          run: () => travel('lounge'),
        });
        if (suitcaseOpen) {
          list.push({
            label: ['前往廣播室', 'Go to Broadcast Room', '放送室へ向かう'],
            run: () => travel('radio'),
          });
        }
      }
      if (trainApproaching && !trainArrived) {
        list.unshift({
          label: ['拿起月台柱旁的號誌提燈', 'Pick Up Signal Lantern', 'ホーム柱の合図灯を手に取る'],
          run() {
            puzzle = 'lanternGame';
            feedback = [];
            playSFX('click');
            render();
          },
        });
      }
      if (trainArrived) {
        if (ticketPunched) {
          list.unshift({
            label: ['持驗訖車票與黑傘，踏上末班列車', 'Board the Last Train with Ticket & Umbrella', '入鋏済みの切符と黒い傘を手に、最終列車へ乗る'],
            run() {
              ending = 'board';
              room = 'carriage';
              puzzle = '';
              inspectedItem = '';
              caption = [
                '終章 · 破曉歸途',
                'FINALE · HOMEWARD AT DAYBREAK',
                '終章 · 夜明けの帰路'
              ];
              recordEndingCompletion('board');
              updateAmbience();
              startCutscene('cutscene-ending-board', 15000);
            },
          });
        }
        list.push({
          label: ['站在月台目送列車，轉身走上地面街口', 'Send Off the Train & Walk Up to Street', 'ホームで列車を見送り、地上の街角へ上がる'],
          run() {
            ending = 'send';
            room = 'outside';
            puzzle = '';
            inspectedItem = '';
            caption = [
              '終章 · 目送黎明',
              'FINALE · SENDING OFF THE DAWN',
              '終章 · 夜明けを見送る'
            ];
            recordEndingCompletion('send');
            updateAmbience();
            startCutscene('cutscene-ending-send', 13500);
          },
        });
      }
      return list;
    }

    if (key === 'service') {
      const list = [];
      if (!lockerOpen) {
        list.push({
          label: ['走近角落的工具鐵櫃', 'Approach the Corner Tool Cabinet', '隅の鉄製工具ロッカーに近づく'],
          run() {
            puzzle = 'locker';
            input = [];
            feedback = [];
            playSFX('click');
            render();
          },
        });
      }
      list.push(
        {
          label: ['進入站務檔案室', 'Enter Station Archive', '駅務資料室へ入る'],
          run: () => travel('archive'),
        },
        {
          label: ['前往配電控制室', 'Go to Control Room', '配電制御室へ向かう'],
          run: () => travel('booth'),
        },
        {
          label: ['返回第四〇四號月台', 'Return to Platform 404', '404番ホームへ戻る'],
          run: () => travel('station'),
        }
      );
      return list;
    }

    if (key === 'archive') {
      const list = [
        {
          label: ['翻閱桌上手札的題詩〈送電吟〉', 'Read Power Manual Poem “Verse of the Circuits”', '机上の手帖にある〈送電の歌〉を読む'],
          run() {
            clues.add('manual');
            playSFX('click');
            feedback = getNoteText('manual');
            render();
          },
        },
      ];
      if (powered) {
        list.unshift({
          label: teaChecked
            ? ['重讀家書背面的古詩〈寄遠人〉', 'Re-read Father’s Poem “Poem for the Traveler”', '手紙の裏の詩〈遠き人へ〉を読み返す']
            : ['端起那杯溫熱的茶，展讀壓在杯底的家書〈寄遠人〉', 'Touch the Warm Tea & Read the Letter Beneath', '温かいお茶を手に取り、下に敷かれた手紙〈遠き人へ〉を読む'],
          run() {
            teaChecked = true;
            clues.add('letter');
            playSFX('memory');
            feedback = getNoteText('letter');
            render();
          },
        });
      } else {
        list.push({
          label: ['觸碰桌上的白瓷茶杯', 'Touch the Porcelain Teacup', '机上の白磁の湯呑みに触れる'],
          run() {
            playSFX('click');
            feedback = [
              '茶杯裡的水目前還是微涼的。先把車站的電源接通後再回來看看吧。',
              'The tea in the cup is still cool. Restore station power first and come back.',
              '湯呑みの中のお茶はまだぬるい。まずは駅の電気を復旧させてから戻ってこよう。'
            ];
            render();
          },
        });
      }
      list.push({
        label: ['返回維修室', 'Return to Service Room', '整備室へ戻る'],
        run: () => travel('service'),
      });
      return list;
    }

    if (key === 'booth') {
      const list = [];
      if (!powered) {
        if (hasFuse) {
          list.push({
            label: ['裝上備用保險絲，操作主配電盤', 'Insert Spare Fuse & Operate Breakers', '予備ヒューズを挿し、主配電盤を操作する'],
            run() {
              puzzle = 'circuits';
              input = [];
              feedback = [];
              playSFX('click');
              render();
            },
          });
        } else {
          list.push({
            label: ['查看斷電的主配電盤', 'Inspect Unpowered Breaker Panel', '停電した主配電盤を調べる'],
            run() {
              playSFX('click');
              feedback = [
                '保險絲座空著。得先去維修室打開角落的工具櫃，取出備用陶瓷保險絲。',
                'The fuse socket is empty. Unlock the corner cabinet in the Service Room first to get the spare ceramic fuse.',
                'ヒューズソケットが空になっている。先に整備室の隅にある工具ロッカーを開け、予備のセラミックヒューズを取り出そう。'
              ];
              render();
            },
          });
        }
      }
      list.push(
        {
          label: ['前往出口閘門', 'Go to Exit Gate', '出口改札へ向かう'],
          run: () => travel('gate'),
        },
        {
          label: ['返回維修室', 'Return to Service Room', '整備室へ戻る'],
          run: () => travel('service'),
        }
      );
      return list;
    }

    if (key === 'lounge') {
      const list = [
        {
          label: pianoSolved
            ? ['再次彈奏角落的立式鋼琴', 'Play the Upright Piano Again', '隅のアップライトピアノをもう一度弾く']
            : ['走近角落的立式鋼琴', 'Approach the Upright Piano', '隅のアップライトピアノに近づく'],
          run() {
            puzzle = 'pianoGame';
            pianoInput = [];
            feedback = [];
            playSFX('click');
            render();
          },
        },
        {
          label: ['查看磁磚柱上的童年身高刻痕', 'Inspect Childhood Height Mark on Pillar', 'タイル柱に残る幼い頃の背比べの印を見る'],
          run() {
            pillarChecked = true;
            playSFX('click');
            const hStr = dialOptions[1][dialTarget[1]][0];
            feedback = [
              `你蹲下身，指尖撫過磁磚柱上的鉛筆刻痕——最清晰的那道刻在「${hStr}」，旁邊寫著：「等你長過這道線，就能自己搭車去遠方了。」`,
              `You trace the pencil notch on the tile pillar—marked clearly at “${hStr}”, beside your father’s note: “Once you grow past this line, you can ride the train anywhere.”`,
              `しゃがみ込んでタイル柱の鉛筆のしるしをなぞる――一番くっきり残った線は「${hStr}」。その脇に父の文字がある。「この線より大きくなったら、一人で遠くまで汽車に乗れるぞ。」`
            ];
            render();
          },
        },
      ];
      if (!suitcaseOpen) {
        list.unshift({
          label: ['查看長椅上的老站長舊皮箱', 'Inspect Father’s Leather Suitcase', 'ベンチの老駅長の古い革トランクを調べる'],
          run() {
            puzzle = 'suitcase';
            feedback = [];
            playSFX('click');
            render();
          },
        });
      } else {
        list.unshift({
          label: ['推開走廊側門，前往「廣播室」播放父親的錄音帶', 'Enter Broadcast Room to Play Father’s Tape', '脇戸を開けて「放送室」へ向かい、父のテープを聴く'],
          run: () => travel('radio'),
        });
        if (!ticketPunched) {
          list.unshift({
            label: ['拿起黃銅驗票鉗，替口袋裡的回程票剪孔', 'Hold Brass Ticket Punch to Validate Return Ticket', '真鍮の改札鋏を手に取り、帰りの切符に入鋏する'],
            run() {
              puzzle = 'punchGame';
              punchStep = 0;
              punchedHoles = [];
              feedback = [];
              playSFX('click');
              render();
            },
          });
        }
        list.push({
          label: ['靜靜回想七年前那個雨夜', 'Recall the Rainy Night Seven Years Ago', '七年前のあの雨夜を静かに思い返す'],
          run() {
            startCutscene('cutscene-rain', 14000);
          },
        });
      }
      if (pianoSolved) {
        list.push({
          label: ['靜靜回想童年雨天的練琴午後', 'Recall the Rainy Afternoon Piano Lesson', '幼い日の雨の午後のピアノを思い返す'],
          run() {
            startCutscene('cutscene-piano', 13500);
          },
        });
      }
      list.push({
        label: ['返回第四〇四號月台', 'Return to Platform 404', '404番ホームへ戻る'],
        run: () => travel('station'),
      });
      return list;
    }

    if (key === 'gate') {
      const list = [];
      if (powered) {
        list.push(
          {
            label: ['推門進入廣播室', 'Enter Broadcast Room', '扉を開けて放送室へ入る'],
            run: () => travel('radio'),
          },
          {
            label: ['拾級走上地面無名街口', 'Walk Up the Stairs to the Street', '石段を昇って地上の街角へ出る'],
            run() {
              ending = 'early';
              room = 'outside';
              puzzle = '';
              inspectedItem = '';
              caption = [
                '終章 · 未竟之夜',
                'EPILOGUE · THE UNFINISHED NIGHT',
                '終章 · 終わらぬ夜'
              ];
              recordEndingCompletion('early');
              updateAmbience();
              startCutscene('cutscene-ending-early', 9500);
            },
          }
        );
      }
      list.push({
        label: ['返回配電控制室', 'Return to Control Room', '配電制御室へ戻る'],
        run: () => travel('booth'),
      });
      return list;
    }

    if (key === 'radio') {
      const list = [];
      if (!sideBPlayed) {
        if (hasSideB) {
          list.push({
            label: ['放入《B 面》磁帶，操作真空管示波器調頻', 'Insert Side B Tape & Tune Vacuum-Tube Receiver', '《B面》テープを掛け、真空管オシロスコープで同調する'],
            run() {
              puzzle = 'tunerGame';
              feedback = [];
              playSFX('click');
              render();
            },
          });
        } else {
          list.push({
            label: ['查看桌上的盤式錄音機', 'Inspect Reel-to-Reel Tape Deck', '机上のオープンリール録音機を調べる'],
            run() {
              playSFX('click');
              feedback = [
                '機器裡只有例行廣播的 A 面。老站長留給你的《B 面》磁帶應該收在候車大廳長椅的舊皮箱裡。',
                'Only the routine Side A tape is loaded. The Side B tape your father recorded for you must be inside the suitcase in the Waiting Hall.',
                '掛かっているのは定時放送のA面だけだ。老駅長が残した《B面》のテープは、待合室のベンチの古い革トランクに納められているはずだ。'
              ];
              render();
            },
          });
        }
      } else {
        list.push({
          label: ['重聽老站長的《B 面》錄音', 'Replay Father’s Side B Recording', '老駅長の《B面》録音をもう一度聴く'],
          run() {
            playSFX('tapeB');
            feedback = [
              '「小時候你總問我，為什麼這座小站叫四〇四。因為有些迷路的人，需要一個不會催他們離開的地方……每個起霧的夜裡，我都會在檔案室桌上泡好一杯溫熱的茶。別怪自己回來得太晚，末班車我已經替你調好號誌了，去月台吧。」',
              '“When you were little, you always asked why this station was called 404. Because some lost people need a place that won’t rush them away... Every misty night, I left a cup of warm tea waiting on the archive desk. Don’t blame yourself for coming back late. I’ve set the signal for the last train—head to the platform.”',
              '「小さい頃、なぜこの小さな駅が404なのかとよく訊いたな。道に迷った誰かには、急かさず迎えてくれる場所が要るからだよ……霧の出る夜はいつも、資料室の机に温かいお茶を淹れて待っていた。帰るのが遅くなったことを責めるな。最終列車の信号はもう切り替えておいた。ホームへ行っておいで。」'
            ];
            render();
          },
        });
      }
      list.push(
        {
          label: ['返回第四〇四號月台', 'Return to Platform 404', '404番ホームへ戻る'],
          run: () => travel('station'),
        },
        {
          label: ['返回候車大廳', 'Return to Waiting Hall', '待合室へ戻る'],
          run: () => travel('lounge'),
        },
        {
          label: ['前往出口閘門', 'Go to Exit Gate', '出口改札へ向かう'],
          run: () => travel('gate'),
        }
      );
      return list;
    }

    // Endings: outside or carriage
    const finaleCutsceneName = ending === 'board'
      ? 'cutscene-ending-board'
      : (ending === 'send' ? 'cutscene-ending-send' : 'cutscene-ending-early');
    return [
      {
        label: ['再次回到第四〇四號月台', 'Return to Platform 404', 'もう一度404番ホームへ戻る'],
        run() {
          resetAllState();
          showActCard(1);
          render();
        },
      },
      {
        label: ['重溫終章畫面', 'Replay Finale', '終章の記憶をもう一度見る'],
        run() {
          startCutscene(finaleCutsceneName, ending === 'board' ? 15000 : 12000);
        },
      },
      {
        label: ['返回 MAKOTO LAB 首頁', 'Return to MAKOTO LAB', 'MAKOTO LAB ホームへ戻る'],
        run() {
          window.location.href = '/';
        },
      },
    ];
  }

  function render() {
    const [roomName, roomDesc] = getRoomText(room);
    const puzzleConfig = puzzle ? getPuzzleConfig(puzzle) : null;
    const pct = computeProgress();

    if (ending) {
      document.body.dataset.ending = ending;
    } else {
      delete document.body.dataset.ending;
    }

    // Update Header & HUD
    get('language').textContent = language === 'zh' ? 'EN' : (language === 'en' ? '日本語' : '中文');
    get('language').setAttribute(
      'aria-label',
      say('切換為英文', 'Switch to Japanese', '中国語に切り替え')
    );
    if (get('sound')) {
      get('sound').textContent = soundEnabled
        ? say('聲音 · 開', 'SOUND · ON', '音声 · ON')
        : say('聲音 · 關', 'SOUND · OFF', '音声 · OFF');
      get('sound').setAttribute('aria-pressed', String(soundEnabled));
    }

    const actInfo = actCards[currentAct] || actCards[1];
    get('chapter-hud').textContent = ending
      ? say('FINALE · 終章結局', 'FINALE · EPILOGUE', 'FINALE · 終章')
      : `${say(...actInfo.eyebrow)} · ${say(...actInfo.title)}`;
    get('status-hud').textContent = ending
      ? say('第四〇四號月台 · 黎明破曉', 'PLATFORM 404 · DAYBREAK', '404番ホーム · 夜明け')
      : (trainArrived
        ? say('末班車 · 已進站停靠', 'LAST TRAIN · DOCKED', '最終列車 · 停車中')
        : (trainApproaching
          ? say('末班車 · 進站號誌待發', 'LAST TRAIN · APPROACHING', '最終列車 · 進入接近')
          : (powered
            ? say('全站電力 · 已恢復', 'POWER · ONLINE', '構内電力 · 復旧')
            : say('全站電力 · 待復電', 'POWER · OFFLINE', '構内電力 · 停電中'))));

    get('room-code').textContent = ending
      ? say('FIN / 終章銘記', 'FIN / EPILOGUE', 'FIN / 終章の記録')
      : say(...roomMeta[room].code);
    get('location').textContent = say(...roomName);
    get('progress-text').textContent = `${pct}%`;
    get('progress-fill').style.width = `${pct}%`;

    // Epilogue Banner in Narrative Panel when an Ending is active
    const epilogueBanner = get('epilogue-banner');
    if (epilogueBanner) {
      if (ending && !activeCutscene) {
        epilogueBanner.hidden = false;
        const epilogueMeta = ending === 'board'
          ? {
              eyebrow: ['TRUE ENDING · 終章結局', 'TRUE ENDING · EPILOGUE', 'TRUE ENDING · 終章'],
              title: ['破曉歸途', 'Homeward at Daybreak', '夜明けの帰路'],
            }
          : (ending === 'send'
            ? {
                eyebrow: ['ENDING · 終章結局', 'ENDING · EPILOGUE', 'ENDING · 終章'],
                title: ['目送黎明', 'Sending Off the Dawn', '夜明けを見送る'],
              }
            : {
                eyebrow: ['ENDING · 結局', 'ENDING · EPILOGUE', 'ENDING · 結末'],
                title: ['未竟之夜', 'The Unfinished Night', '終わらぬ夜'],
              });
        get('epilogue-eyebrow').textContent = say(...epilogueMeta.eyebrow);
        get('epilogue-title').textContent = say(...epilogueMeta.title);
        updateEpilogueCounterDOM();
      } else {
        epilogueBanner.hidden = true;
        updateEpilogueCounterDOM();
      }
    }

    // Main Narrative Description & Feedback
    if (activeCutscene) {
      const cProg = Math.min(1, (performance.now() - cutsceneStart) / cutsceneDuration);
      get('description').textContent = getCutsceneStageText(activeCutscene, cProg);
      get('feedback').textContent = '';
    } else if (puzzleConfig && puzzleConfig.prompt) {
      get('description').textContent = say(...puzzleConfig.prompt);
      get('feedback').textContent = feedback.length
        ? say(...feedback)
        : (puzzleConfig.hint ? say(...puzzleConfig.hint) : '');
    } else {
      get('description').textContent = say(...roomDesc);
      if (ending && !feedback.length) {
        get('feedback').textContent = say(
          '——《失落訊號 Lost Signal》 · 劇終 ——',
          '— LOST SIGNAL · FIN —',
          '――《ロスト・シグナル Lost Signal》・終 ――'
        );
      } else {
        get('feedback').textContent = feedback.length ? say(...feedback) : '';
      }
    }

    // Sequence Display (for locker, circuits, piano, punch)
    const seqEl = get('sequence');
    if (puzzle === 'locker') {
      seqEl.textContent = input.length
        ? say(
          `已按下印記：${input.map((i) => symbolDefs[i][0]).join(' → ')}`,
          `Pressed: ${input.map((i) => symbolDefs[i][1]).join(' → ')}`,
          `押した紋章：${input.map((i) => symbolDefs[i][2]).join(' → ')}`
        )
        : '';
    } else if (puzzle === 'circuits') {
      seqEl.textContent = input.length
        ? say(
          `已推上閘刀：${input.map((i) => circuitDefs[i][0]).join(' → ')}`,
          `Engaged: ${input.map((i) => circuitDefs[i][1]).join(' → ')}`,
          `投入した回路：${input.map((i) => circuitDefs[i][2]).join(' → ')}`
        )
        : '';
    } else if (puzzle === 'pianoGame') {
      seqEl.textContent = pianoInput.length
        ? say(
          `目前彈奏音階：${pianoInput.map((n) => cnNums[n + 1]).join(' · ')}`,
          `Played notes: ${pianoInput.map((n) => n + 1).join(' - ')}`,
          `弾いた音階：${pianoInput.map((n) => n + 1).join('・')}`
        )
        : '';
    } else if (puzzle === 'punchGame') {
      seqEl.textContent = say(
        `已剪下驗票孔：第${cnNums[punchStep]}枚`,
        `Emblems clipped: ${punchStep} of 3`,
        `入鋏済み：${punchStep} / 3`
      );
    } else if (puzzle === 'tunerGame') {
      seqEl.textContent = say(
        `目前調頻：第${cnNums[tunerFreq + 1]}道 · 第${cnNums[tunerPhase + 1]}相 · 訊號契合度 ${getTunerLockPercent()}%`,
        `Tuner: Channel ${tunerFreq + 1} · Phase ${tunerPhase + 1} · Lock ${getTunerLockPercent()}%`,
        `同調状態：第${tunerFreq + 1}波段 · 第${tunerPhase + 1}位相 · 同調率 ${getTunerLockPercent()}%`
      );
    } else {
      seqEl.textContent = '';
    }

    // Scene Caption Overlay
    const capEl = get('scene-caption');
    if (activeCutscene) {
      capEl.hidden = true;
      capEl.textContent = '';
    } else if (puzzleConfig && puzzleConfig.title) {
      capEl.hidden = false;
      capEl.textContent = say(...puzzleConfig.title);
    } else if (caption.length) {
      capEl.hidden = false;
      capEl.textContent = say(...caption);
    } else {
      capEl.hidden = true;
      capEl.textContent = '';
    }

    // Render Interactive Inventory (#inventory & #inventory-items)
    const items = getInventoryList();
    get('inventory').textContent = ending
      ? say('旅途信物', 'KEEPSAKES', '旅の形見')
      : say('隨身行囊', 'BELONGINGS', '持ち物');
    const invContainer = get('inventory-items');
    invContainer.replaceChildren();
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'item-chip';
      btn.dataset.active = String(inspectedItem === item.id);
      btn.textContent = say(...item.name);
      btn.addEventListener('click', () => {
        initAudio();
        playSFX('click');
        if (item.id === 'ticket' && hasPunch && !ticketPunched && !ending) {
          puzzle = 'punchGame';
          inspectedItem = '';
          punchStep = 0;
          punchedHoles = [];
          feedback = [
            '你把回程車票平鋪在桌面上，右手拿起父親留下的黃銅驗票鉗。將驗票鉗移至車票上的印記方格上方，即可剪下驗票孔。',
            'You lay the return ticket flat and hold your father’s brass punch. Position the punch over an emblem box to clip a hole.',
            '帰りの切符を机に広げ、右手に父の残した真鍮の改札鋏を握った。切符の紋章枠に鋏を合わせて入鋏しよう。'
          ];
          render();
          return;
        }
        if (item.id === 'photo' && suitcaseOpen && !ending) {
          startCutscene('cutscene-rain', 14000);
          return;
        }
        if (inspectedItem === item.id) {
          inspectedItem = '';
          feedback = [];
        } else {
          inspectedItem = item.id;
          feedback = item.desc;
        }
        render();
      });
      invContainer.append(btn);
    });

    // Render Focused 3-Clue Notebook (#notebook, #note-count, #notes)
    const notebookEl = get('notebook');
    const notesEl = get('notes');
    notesEl.replaceChildren();
    const noteKeys = [...clues];
    if (!noteKeys.length || ending) {
      notebookEl.hidden = true;
    } else {
      notebookEl.hidden = false;
      notebookEl.open = true;
      get('note-count').textContent = `${noteKeys.length} / 3`;
      noteKeys.forEach((key) => {
        const li = document.createElement('li');
        li.textContent = say(...getNoteText(key));
        notesEl.append(li);
      });
    }

    // Render Action / Puzzle Choices (#choices)
    const choicesEl = get('choices');
    choicesEl.replaceChildren();

    if (activeCutscene) {
      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.textContent = say('收起思緒，回到當下', 'Return to the Present', '記憶をしまい、いまへ戻る');
      skipBtn.addEventListener('click', () => {
        initAudio();
        playSFX('click');
        finishCutscene();
      });
      choicesEl.append(skipBtn);
    } else if (puzzle === 'locker') {
      symbolDefs.forEach((sym, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        const pos = input.indexOf(index);
        button.textContent = pos !== -1
          ? say(
            `${sym[0]} · 第${cnNums[pos + 1]}印`,
            `${sym[1]} · #${pos + 1}`,
            `${sym[2]} · 第${pos + 1}印`
          )
          : say(...sym);
        button.disabled = pos !== -1;
        button.addEventListener('click', () => {
          initAudio();
          if (input.includes(index)) return;
          input = [...input, index];
          if (input.length < 3) {
            playSFX('click');
            feedback = [
              `已按下第${cnNums[input.length]}枚印記：${sym[0]}。`,
              `Pressed emblem ${input.length}: ${sym[1]}.`,
              `第${input.length}印を押した：${sym[2]}。`
            ];
            render();
            return;
          }
          if (input.every((val, i) => val === lockerTarget[i])) {
            lockerOpen = true;
            hasFuse = true;
            puzzle = '';
            input = [];
            playSFX('unlock');
            feedback = [
              '三枚符號對準，鐵櫃鎖舌彈開。你取出了裡面的備用陶瓷保險絲。',
              'With the three symbols aligned, the latch springs open. You take the spare ceramic fuse inside.',
              '三つの紋章が揃い、鉄製ロッカーの錠が外れた。中から予備のセラミックヒューズを取り出した。'
            ];
            triggerEffect('unlock', [
              '工具鐵櫃已解鎖 · 取得備用保險絲',
              'Cabinet unlocked · Spare fuse acquired',
              '工具ロッカー解錠 · 予備ヒューズを入手'
            ], 820);
          } else {
            input = [];
            playSFX('error');
            feedback = [
              '鎖芯彈回原位。請對照筆記本裡的古詩〈夜車行〉查出初發、中渡、終歸的三枚印記。',
              'The pins reset. Cross-reference the platform poem in your notebook.',
              '錠前が元に戻った。手元のノートにある〈夜汽車の詩〉を見返し、三つの紋章の順を確かめよう。'
            ];
          }
          render();
        });
        choicesEl.append(button);
      });
    } else if (puzzle === 'circuits') {
      circuitDefs.forEach((cDef, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        const pos = input.indexOf(index);
        button.textContent = pos !== -1
          ? say(
            `${cDef[0]} · 第${cnNums[pos + 1]}道`,
            `${cDef[1]} · #${pos + 1}`,
            `${cDef[2]} · ${pos + 1}番目`
          )
          : say(...cDef);
        button.disabled = pos !== -1;
        button.addEventListener('click', () => {
          initAudio();
          if (input.includes(index)) return;
          input = [...input, index];
          if (input.length < 3) {
            playSFX('click');
            feedback = [
              `已推上第${cnNums[input.length]}道閘刀：${cDef[0]}。`,
              `Engaged switch ${input.length}: ${cDef[1]}.`,
              `${input.length}番目のレバーを投入した：${cDef[2]}。`
            ];
            render();
            return;
          }
          if (input.every((val, i) => val === circuitTarget[i])) {
            powered = true;
            hasFuse = false;
            puzzle = '';
            input = [];
            playSFX('power');
            updateAmbience();
            feedback = [
              '三道主迴路依序合上！整座車站的日光燈與候車大廳的暖黃立燈同時亮起，出口鐵捲門也緩緩升起。',
              'All three main circuits engage! The station lights and the warm standing lamp in the Waiting Hall flare on, and the exit shutter rises.',
              '三つの主回路が順に繋がった！　駅構内の蛍光灯と待合室の温かなスタンドライトが一斉に灯り、出口の鉄格子シャッターもゆっくりと上がってゆく。'
            ];
            triggerEffect('power', [
              '全站電力恢復 · 候車大廳與出口閘門已開啟',
              'Station power restored · Waiting Hall & Exit Gate open',
              '構内電力復旧 · 待合室と出口改札が開放された'
            ], 960);
          } else {
            input = [];
            playSFX('error');
            feedback = [
              '過載保護跳脫，開關彈回原位。請對照手札上的古詩〈送電吟〉查出先、繼、終三道迴路。',
              'Overload protection tripped. Check the startup order in the manual poem.',
              '過負荷保護が作動し、レバーが跳ね戻った。手帖の〈送電の歌〉を見返し、投入順を確かめよう。'
            ];
          }
          render();
        });
        choicesEl.append(button);
      });
    } else if (puzzle === 'pianoGame') {
      pianoNotes.forEach((n, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = say(...n.label);
        btn.addEventListener('click', () => playPianoKey(idx));
        choicesEl.append(btn);
      });
      pianoBlackNotes.forEach((bNote, bIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = say(...bNote.label);
        btn.addEventListener('click', () => playPianoBlackKey(bIdx));
        choicesEl.append(btn);
      });
    } else if (puzzle === 'suitcase') {
      const wheelNames = [
        ['左輪 · 季節', 'Left Wheel · Season', '左ダイヤル · 季節'],
        ['中輪 · 刻痕', 'Middle Wheel · Mark', '中央ダイヤル · 印'],
        ['右輪 · 番號', 'Right Wheel · Track', '右ダイヤル · 番線'],
      ];
      for (let i = 0; i < 3; i++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `${say(...wheelNames[i])}：${say(...dialOptions[i][dials[i]])}`;
        button.addEventListener('click', () => {
          initAudio();
          playSFX('click');
          dials[i] = (dials[i] + 1) % 5;
          activeDial = i;
          feedback = [
            `已將${wheelNames[i][0]}轉至「${dialOptions[i][dials[i]][0]}」。`,
            `Turned ${wheelNames[i][1]} to “${dialOptions[i][dials[i]][1]}”.`,
            `${wheelNames[i][2]}を「${dialOptions[i][dials[i]][2]}」に回した。`
          ];
          render();
        });
        choicesEl.append(button);
      }

      const unlockButton = document.createElement('button');
      unlockButton.type = 'button';
      unlockButton.textContent = say('壓下兩側銅扣開鎖', 'Press Brass Latches', '両側の真鍮留め金を押し込む');
      unlockButton.addEventListener('click', () => {
        initAudio();
        if (dials.every((val, idx) => val === dialTarget[idx])) {
          suitcaseOpen = true;
          hasPunch = true;
          hasPhoto = true;
          hasSideB = true;
          puzzle = '';
          activeDial = -1;
          playSFX('unlock');
          startCutscene('cutscene-rain', 14000);
        } else {
          playSFX('error');
          feedback = [
            '銅扣紋絲不動。請參照家書背面的〈寄遠人〉詩句，對準季節、身高與車票番號三組轉輪。',
            'The latches hold fast. Consult your father’s poem to align the Season, Height, and Track wheels.',
            '留め金はびくともしない。手紙の裏の詩〈遠き人へ〉を辿り、季節・背比べの印・番線の三つを合わせよう。'
          ];
          render();
        }
      });
      choicesEl.append(unlockButton);
    } else if (puzzle === 'punchGame') {
      ticketBoxes.forEach((box, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = say(
          `移至「${symbolDefs[idx][0]}」格剪孔`,
          `Clip “${symbolDefs[idx][1]}” Emblem`,
          `「${symbolDefs[idx][2]}」の枠に入鋏する`
        );
        btn.addEventListener('click', () => {
          mouseX = box.x;
          mouseY = box.y;
          attemptTicketPunchAt(box.x, box.y);
        });
        choicesEl.append(btn);
      });
    } else if (puzzle === 'tunerGame') {
      const freqBtn = document.createElement('button');
      freqBtn.type = 'button';
      freqBtn.textContent = say(
        `轉動頻率波段旋鈕 · 第${cnNums[tunerFreq + 1]}道`,
        `Turn Frequency Knob · Channel ${tunerFreq + 1}`,
        `波段つまみを回す · 第${tunerFreq + 1}波段`
      );
      freqBtn.addEventListener('click', () => {
        initAudio();
        tunerFreq = (tunerFreq + 1) % 5;
        playSFX('click');
        playSFX('tune');
        if (!checkTunerSuccess()) {
          feedback = [
            `頻率波段已切換至第${cnNums[tunerFreq + 1]}道，目前訊號契合度為 ${getTunerLockPercent()}%。`,
            `Frequency channel set to ${tunerFreq + 1}. Signal lock: ${getTunerLockPercent()}%.`,
            `波段を第${tunerFreq + 1}波段へ切り替えた。現在の同調率は ${getTunerLockPercent()}%。`
          ];
          render();
        }
      });
      choicesEl.append(freqBtn);

      const phaseBtn = document.createElement('button');
      phaseBtn.type = 'button';
      phaseBtn.textContent = say(
        `轉動相位微調旋鈕 · 第${cnNums[tunerPhase + 1]}相`,
        `Turn Phase Knob · Phase ${tunerPhase + 1}`,
        `位相つまみを回す · 第${tunerPhase + 1}位相`
      );
      phaseBtn.addEventListener('click', () => {
        initAudio();
        tunerPhase = (tunerPhase + 1) % 5;
        playSFX('click');
        playSFX('tune');
        if (!checkTunerSuccess()) {
          feedback = [
            `相位微調已切換至第${cnNums[tunerPhase + 1]}相，目前訊號契合度為 ${getTunerLockPercent()}%。`,
            `Phase set to ${tunerPhase + 1}. Signal lock: ${getTunerLockPercent()}%.`,
            `位相を第${tunerPhase + 1}位相へ切り替えた。現在の同調率は ${getTunerLockPercent()}%。`
          ];
          render();
        }
      });
      choicesEl.append(phaseBtn);
    } else if (puzzle === 'lanternGame') {
      const flashBtn = document.createElement('button');
      flashBtn.type = 'button';
      flashBtn.textContent = say(
        '高舉號誌提燈揮動光束',
        'Raise Signal Lantern',
        '手提げ合図灯を高く掲げる'
      );
      flashBtn.addEventListener('click', () => attemptLanternFlash());
      choicesEl.append(flashBtn);
    }

    if (puzzle && !activeCutscene) {
      const leaveButton = document.createElement('button');
      leaveButton.type = 'button';
      leaveButton.textContent = say('退開一步', 'Step Back', '一歩下がる');
      leaveButton.addEventListener('click', () => {
        initAudio();
        playSFX('click');
        puzzle = '';
        input = [];
        activeDial = -1;
        feedback = [];
        render();
      });
      choicesEl.append(leaveButton);
    } else if (!activeCutscene) {
      getRoomActions(room).forEach((action) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = say(...action.label);
        button.addEventListener('click', () => {
          initAudio();
          action.run();
        });
        choicesEl.append(button);
      });
    }

    if (!effect) {
      paint('', 1, performance.now());
      scheduleAmbient();
    }
  }

  // =========================================================================
  // Confirmed 404 Opening Sequence (Preserved Unchanged)
  // =========================================================================
  let timer = 0;
  let noiseFrame = 0;
  let typingTimer = 0;

  function drawStatic() {
    const { width, height } = get('noise');
    const image = noise.createImageData(width, height);
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      const value = Math.random() > 0.72 ? 210 : Math.random() * 45;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
    noise.putImageData(image, 0, 0);
    if (document.body.dataset.phase === 'static' && !reduced.matches) {
      noiseFrame = requestAnimationFrame(drawStatic);
    }
  }

  function typeText(element, text, done) {
    clearInterval(typingTimer);
    if (reduced.matches) {
      element.textContent = text;
      done?.();
      return;
    }
    element.textContent = '';
    let index = 0;
    typingTimer = window.setInterval(() => {
      index += 1;
      element.textContent = text.slice(0, index);
      if (index >= text.length) {
        clearInterval(typingTimer);
        done?.();
      }
    }, 85);
  }

  function showQuestion() {
    cancelAnimationFrame(noiseFrame);
    document.body.dataset.phase = 'question';
    get('static').hidden = true;
    get('error').hidden = true;
    get('question').hidden = false;
    get('answers').hidden = true;
    get('destinations').hidden = true;
    get('yes').textContent = say('是', 'Yes', 'はい');
    get('unsure').textContent = say('不知道', "I don't know", 'わからない');
    get('back').textContent = say('返回', 'Back', '戻る');
    typeText(
      get('prompt-title'),
      say('你在找什麼嗎？', 'Are you looking for something?', '何かお探しですか？'),
      () => {
        get('answers').hidden = false;
        get('yes').focus();
      }
    );
  }

  function transition(next) {
    clearTimeout(timer);
    clearInterval(typingTimer);
    cancelAnimationFrame(noiseFrame);
    document.body.dataset.phase = 'static';
    get('static').hidden = false;
    drawStatic();
    timer = window.setTimeout(next, reduced.matches ? 80 : 520);
  }

  function setLanguage(next, persist = false) {
    language = SUPPORTED_LANGS.includes(next) ? next : 'en';
    document.documentElement.lang = language === 'zh' ? 'zh-Hant' : (language === 'ja' ? 'ja' : 'en');
    document.documentElement.dataset.lang = language;
    document.title = say(
      '404 — 失落訊號 | MAKOTO LAB',
      '404 — Lost Signal | MAKOTO LAB',
      '404 — ロスト・シグナル | MAKOTO LAB'
    );
    if (persist) {
      try { localStorage.setItem('portfolio-language', language); } catch {}
    }
    document.querySelectorAll('[data-zh]').forEach((el) => {
      if (el.id === 'prompt-title' || el.id === 'sound') return;
      el.textContent = language === 'zh'
        ? el.dataset.zh
        : (language === 'ja' ? (el.dataset.ja || el.dataset.en) : el.dataset.en);
    });
    render();
    if (!get('act-card').hidden && actCards[currentAct]) {
      const info = actCards[currentAct];
      get('act-eyebrow').textContent = say(...info.eyebrow);
      get('act-title').textContent = say(...info.title);
      get('act-sub').textContent = say(...info.sub);
    }
    if (document.body.dataset.phase === 'question') {
      get('prompt-title').textContent = get('answers').hidden && get('destinations').hidden
        ? say('那為什麼你會在這？', 'Then why are you here?', 'では、なぜここにいるのですか？')
        : say('你在找什麼嗎？', 'Are you looking for something?', '何かお探しですか？');
    }
  }

  get('yes').addEventListener('click', () => {
    initAudio();
    playSFX('click');
    get('answers').hidden = true;
    get('destinations').hidden = false;
    get('destinations').querySelector('a')?.focus();
  });

  get('back').addEventListener('click', () => {
    initAudio();
    playSFX('click');
    get('destinations').hidden = true;
    get('answers').hidden = false;
    get('yes').focus();
  });

  get('unsure').addEventListener('click', () => {
    initAudio();
    playSFX('click');
    get('answers').hidden = true;
    typeText(
      get('prompt-title'),
      say('那為什麼你會在這？', 'Then why are you here?', 'では、なぜここにいるのですか？'),
      () => {
        timer = window.setTimeout(() => {
          transition(() => {
            get('static').hidden = true;
            get('question').hidden = true;
            get('adventure').hidden = false;
            document.body.dataset.phase = 'opening';
            updateAmbience();
            render();
            timer = window.setTimeout(() => {
              document.body.dataset.phase = 'playing';
              updateAmbience();
              showActCard(1);
              scheduleAmbient();
            }, reduced.matches ? 40 : 2300);
          });
        }, reduced.matches ? 80 : 900);
      }
    );
  });

  get('language').addEventListener('click', () => {
    initAudio();
    playSFX('click');
    const nextLang = language === 'zh' ? 'en' : (language === 'en' ? 'ja' : 'zh');
    setLanguage(nextLang, true);
  });

  if (get('sound')) {
    get('sound').addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      try {
        localStorage.setItem('lost-signal-sound', soundEnabled ? 'on' : 'off');
      } catch {}
      initAudio();
      if (masterGain && audioCtx) {
        masterGain.gain.setTargetAtTime(soundEnabled ? 1 : 0, audioCtx.currentTime, 0.08);
      }
      updateAmbience();
      if (soundEnabled) playSFX('click');
      render();
    });
  }

  setLanguage(language, false);
  timer = window.setTimeout(() => transition(showQuestion), reduced.matches ? 120 : 3000);
})();
