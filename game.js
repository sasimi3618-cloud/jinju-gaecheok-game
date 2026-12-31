/* 진주개척 로타리클럽: 창립식까지 달려라! — 2027.1.15(금) 18:30 선학컨벤션
   8/16-bit arcade runner · single page · 100% local assets, no external requests except the invite link */
(function(){
'use strict';

/* ============================================================
   1. CONSTANTS & UTILS
   ============================================================ */
var VW = 480, VH = 270;                // 현재 뷰포트(가상 해상도) — 가로/데스크톱 480×270, 세로 폰은 동적
var PORTRAIT = false;                  // 세로 레이아웃(CSS 풀필) 모드 여부
var FILL = false;                      // 뷰가 270보다 세로로 길게 확장된 상태(viewOY>0)
var viewOY = 0;                        // 설계 270 밴드를 아래로 내리는 오프셋 — 세로: max(0, VH-270-GROUND_LIFT), 가로: 0
var SKY_TOP = 0;                       // 화면 맨 위의 월드 y (= -viewOY)
var GROUND_LIFT = 60;                  // 세로 모바일에서만 월드(땅·주인공·아이템…)를 위로 올리는 높이(px) — 그 아래 60px가 지하 돌담
var LIFT = 0;                          // 실제 적용된 지면 올림(px) = 화면 맨 아래에 드러난 지하 지층 높이 (가로 0, 세로 60)
var GROUND_Y = 244;                    // 발바닥이 닿는 지면 y (설계 좌표)
var HUD_H = 30;
var WORLD_W = 5200;                    // 월드 폭(설계 px)
var CAM_MAX = WORLD_W - VW;
var GZ = Math.round(WORLD_W * 0.85);   // 골인 구간 시작(85%)
var GRAV = 0.46;
var JUMP_V = -8.2;
var START_X = 46;
var ARRIVE_FRAC = 0.40;                // 도착 시 주인공 화면 x 비율(카메라가 CAM_MAX에 닿은 순간)
var TIME_LIMIT = 60;                   // 실시간 제한(초) — 60초 = 게임 시계 18:00→18:30
var CLOCK_SPAN = 1800;                 // 게임 시계로 흐르는 초
var RUN_CRUISE = 2.05, RUN_FAST = 2.9, RUN_BACK = -1.4, RUN_CROUCH = 1.5, DASH_V = 5.4;
var H_STAND = 30, H_CROUCH = 18;
var F_KR = "Galmuri11, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
var F_EN = "'Press Start 2P', monospace";
var STEP_MS = 1000 / 60;

function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function rand(a, b){ return a + Math.random() * (b - a); }
function hash(n){ var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }
function rectsOverlap(a, b){ return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function pad6(n){ var s = String(Math.floor(n)); while (s.length < 6) s = '0' + s; return s; }
function fmtTime(sec){ var s = Math.max(0, sec); var m = Math.floor(s / 60); var ss = Math.floor(s % 60); return (m < 10 ? '0' : '') + m + ':' + (ss < 10 ? '0' : '') + ss; }
function clockMin(elapsed){ return Math.min(30, elapsed * 0.5); }          // 0..30 분
function clockStr(elapsed){ var m = Math.floor(clockMin(elapsed) + 0.0001); return '18:' + (m < 10 ? '0' : '') + m; }
function rankOf(elapsed){ return elapsed <= 36 ? 'S' : (elapsed <= 48 ? 'A' : 'B'); }
function arriveX(){ return Math.round(CAM_MAX + VW * ARRIVE_FRAC); }

/* ============================================================
   2. DOM / CANVAS / LAYOUT
   ============================================================ */
var cv = document.getElementById('cv');
var ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

var elems = {
  body: document.body,
  btnSound: document.getElementById('btnSound'),
  btnPause: document.getElementById('btnPause'),
  btnPrimary: document.getElementById('btnPrimary'),
  btnSecondary: document.getElementById('btnSecondary'),
  btnInvite: document.getElementById('btnInvite'),
  btnDash: document.getElementById('btnDash'),
  actionBar: document.getElementById('actionBar'),
  btnTouch: document.getElementById('btnTouch'),
  actionHint: document.getElementById('actionHint')
};

function isWideLayout(){
  return (window.innerWidth >= 900) || (window.innerWidth > window.innerHeight && window.innerHeight < 560);
}
function ovShift(){ return (VH - 270) / 2; }   // 오버레이 세로 중앙 정렬 (가로 480×270에선 0)
var _lastVW = 0, _lastVH = 0;
function applyLayout(){
  var wide = isWideLayout();
  document.body.classList.toggle('wide', wide);
  PORTRAIT = !wide;
  var stage = document.getElementById('stageWrap');
  var r = stage ? stage.getBoundingClientRect() : null;
  var sw = r && r.width > 0 ? r.width : Math.max(1, window.innerWidth);
  var sh = r && r.height > 0 ? r.height : Math.max(1, window.innerHeight);
  var nvw, nvh;
  if (PORTRAIT){
    // 세로: 캔버스가 컨트롤러 바로 위까지 꽉 채움. 가상 가로폭 = 화면 폭(380~440) → 거의 1:1 픽셀
    nvw = clamp(Math.round(sw), 380, 440);
    nvh = nvw * sh / sw;
    if (nvh < 270){ nvh = 270; nvw = Math.max(320, Math.round(270 * sw / sh)); }
    nvw = Math.round(nvw); nvh = Math.round(nvh);
  } else {
    nvw = 480; nvh = 270;
  }
  VW = nvw; VH = nvh;
  viewOY = wide ? 0 : Math.max(0, VH - 270 - GROUND_LIFT);
  LIFT = Math.max(0, VH - 270 - viewOY);
  FILL = viewOY > 0;
  SKY_TOP = -viewOY;
  CAM_MAX = WORLD_W - VW;
  GZ = Math.round(WORLD_W * 0.85);
  if (cv.width !== VW) cv.width = VW;
  if (cv.height !== VH) cv.height = VH;
  ctx.imageSmoothingEnabled = false;
  document.documentElement.style.setProperty('--hud-h', (HUD_H * sw / VW).toFixed(1) + 'px');
  if (typeof SKY !== 'undefined' && SKY && SKY.canvas && (VW !== _lastVW || VH !== _lastVH)) buildSky();
  _lastVW = VW; _lastVH = VH;
  if (typeof state !== 'undefined' && state === 'title' && typeof player !== 'undefined' && player){ player.x = titleHeroX(); cam.x = 0; }
}
window.addEventListener('resize', applyLayout);
window.addEventListener('orientationchange', function(){ setTimeout(applyLayout, 120); setTimeout(applyLayout, 400); });
if (typeof ResizeObserver !== 'undefined'){
  try {
    var _ro = new ResizeObserver(function(){ applyLayout(); });
    var _sw = document.getElementById('stageWrap');
    if (_sw) _ro.observe(_sw);
  } catch (e){}
}
function titleHeroX(){ return PORTRAIT ? Math.round(VW * 0.5) : 56; }

/* ============================================================
   3. STORAGE (localStorage — write only when a value changes)
   ============================================================ */
var LS_KEY = 'gaecheok_run_records';
function lsGet(k){ try { var v = localStorage.getItem(k); return v == null ? null : v; } catch (e){ return null; } }
function lsSet(k, v){ try { localStorage.setItem(k, String(v)); } catch (e){} }
var records = (function(){
  var r = { score: 0, time: null, clears: 0, rice: 0 };
  try {
    var j = JSON.parse(lsGet(LS_KEY) || 'null');
    if (j && typeof j === 'object'){
      if (typeof j.score === 'number' && j.score > 0) r.score = Math.floor(j.score);
      if (typeof j.time === 'number' && j.time > 0) r.time = j.time;
      if (typeof j.clears === 'number' && j.clears >= 0) r.clears = Math.floor(j.clears);
      if (typeof j.rice === 'number' && j.rice >= 0) r.rice = Math.floor(j.rice);
    }
  } catch (e){}
  return r;
})();
function saveRecords(){ lsSet(LS_KEY, JSON.stringify(records)); }

/* ============================================================
   4. AUDIO — Web Audio 레트로 신스 SFX + 가벼운 칩튠 BGM
   ============================================================ */
var AudioSys = (function(){
  var AC = window.AudioContext || window.webkitAudioContext;
  var ac = null, master = null, bgmGain = null;
  var muted = false;
  var bgmNext = 0, bgmStep = 0;
  var STEP_DUR = 60 / 152 / 4;                        // 152 BPM, 16분음표
  // 8마디: C C G Am F C G C
  var ROOTS = [48, 48, 43, 45, 41, 48, 43, 48];
  var CHORDS = [[0,4,7,12],[0,4,7,12],[0,4,7,12],[0,3,7,12],[0,4,7,12],[0,4,7,12],[0,4,7,12],[0,4,7,12]];
  var ARP_SEQ = [0,1,2,3, 2,3,2,1, 0,1,2,3, 2,1,2,3];
  var BASS_OFF = [0,0,0,7, 0,0,7,12];
  var LEAD = [
    [76,0,76,0, 79,0,76,0, 72,0,74,0, 76,0,0,0],
    [79,0,81,0, 79,0,76,0, 74,0,76,0, 72,0,0,0],
    [74,0,74,0, 79,0,74,0, 71,0,74,0, 79,0,0,0],
    [81,0,79,0, 76,0,72,0, 74,0,76,0, 79,0,81,0],
    [81,0,77,0, 81,0,84,0, 81,0,79,0, 77,0,74,0],
    [76,0,79,0, 84,0,79,0, 76,0,74,0, 72,0,76,0],
    [74,0,71,0, 74,0,79,0, 83,0,81,0, 79,0,74,0],
    [72,0,76,0, 79,0,84,0, 84,0,0,0, 0,0,0,0]
  ];
  function N(m){ return 440 * Math.pow(2, (m - 69) / 12); }
  function unlock(){
    if (!AC) return;
    try {
      if (!ac){
        ac = new AC();
        master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
        bgmGain = ac.createGain(); bgmGain.gain.value = 0.16; bgmGain.connect(master);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e){ ac = null; }
  }
  function tone(o){
    if (!ac || muted) return;
    try {
      var t0 = ac.currentTime + (o.t || 0);
      var osc = ac.createOscillator(), g = ac.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(o.f, t0);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + o.d);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, o.v || 0.2), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
      osc.connect(g); g.connect(o.bgm ? bgmGain : master);
      osc.start(t0); osc.stop(t0 + o.d + 0.03);
    } catch (e){}
  }
  function noise(o){
    if (!ac || muted) return;
    try {
      var t0 = ac.currentTime + (o.t || 0), d = o.d || 0.1;
      var len = Math.max(1, Math.floor(ac.sampleRate * d));
      var buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var src = ac.createBufferSource(); src.buffer = buf;
      var fl = ac.createBiquadFilter(); fl.type = o.ft || 'lowpass';
      fl.frequency.setValueAtTime(o.f || 1000, t0);
      if (o.f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t0 + d);
      fl.Q.value = o.q || 0.8;
      var g = ac.createGain(); g.gain.setValueAtTime(Math.max(0.001, o.v || 0.2), t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      src.connect(fl); fl.connect(g); g.connect(o.bgm ? bgmGain : master);
      src.start(t0); src.stop(t0 + d + 0.03);
    } catch (e){}
  }
  function scheduleStep(step, t){
    var bar = Math.floor(step / 16) % 8, s = step % 16;
    var root = ROOTS[bar], ch = CHORDS[bar];
    if (s % 2 === 0){ tone({ type:'triangle', f:N(root + BASS_OFF[s/2]), d:0.13, v:0.24, t:t - ac.currentTime, bgm:true }); }
    tone({ type:'square', f:N(root + 24 + ch[ARP_SEQ[s]]), d:0.055, v:0.032, t:t - ac.currentTime, bgm:true });
    var m = LEAD[bar][s];
    if (m > 0){
      tone({ type:'square', f:N(m), d:0.15, v:0.08, t:t - ac.currentTime, bgm:true });
      tone({ type:'square', f:N(m), d:0.09, v:0.026, t:t - ac.currentTime + 0.12, bgm:true });
    }
    if (s === 0 || s === 8){ noise({ d:0.07, v:0.09, ft:'lowpass', f:180, q:0.7, t:t - ac.currentTime, bgm:true }); tone({ type:'sine', f:110, f2:50, d:0.08, v:0.16, t:t - ac.currentTime, bgm:true }); }
    if (s === 4 || s === 12){ noise({ d:0.06, v:0.07, ft:'bandpass', f:1900, q:0.9, t:t - ac.currentTime, bgm:true }); }
    if (s % 2 === 1){ noise({ d:0.025, v:0.03, ft:'highpass', f:6500, t:t - ac.currentTime, bgm:true }); }
  }
  function bgmUpdate(stateStr){
    if (!ac || muted) return;
    var on = (stateStr === 'title' || stateStr === 'play' || stateStr === 'clear');
    if (!on){ bgmNext = 0; return; }
    if (bgmNext < ac.currentTime) bgmNext = ac.currentTime + 0.06;
    var guard = 0;
    while (bgmNext < ac.currentTime + 0.16 && guard++ < 8){
      scheduleStep(bgmStep, bgmNext);
      bgmStep = (bgmStep + 1) % (16 * 8);
      bgmNext += STEP_DUR;
    }
  }
  var sfx = {
    jump: function(){ tone({type:'square', f:300, f2:640, d:0.09, v:0.17}); },
    jump2: function(){ tone({type:'square', f:430, f2:820, d:0.09, v:0.15}); },
    coin: function(){ tone({type:'square', f:988, d:0.05, v:0.13}); tone({type:'square', f:1319, d:0.09, v:0.13, t:0.05}); },
    rice: function(){ tone({type:'triangle', f:523, d:0.07, v:0.17}); tone({type:'square', f:659, d:0.07, v:0.13, t:0.06}); tone({type:'square', f:784, d:0.13, v:0.14, t:0.12}); tone({type:'square', f:1047, d:0.13, v:0.12, t:0.18}); },
    lantern: function(){ tone({type:'triangle', f:660, f2:990, d:0.16, v:0.16}); tone({type:'square', f:1320, d:0.1, v:0.1, t:0.1}); },
    shieldBreak: function(){ tone({type:'sawtooth', f:420, f2:70, d:0.32, v:0.22}); noise({d:0.26, v:0.18, f:1600, f2:240}); tone({type:'square', f:880, f2:220, d:0.18, v:0.1, t:0.02}); },
    hit: function(){ tone({type:'square', f:240, f2:120, d:0.09, v:0.17}); noise({d:0.05, v:0.12, f:2200, ft:'highpass'}); },
    dash: function(){ noise({d:0.14, v:0.12, ft:'highpass', f:2600, f2:900, q:1.1}); tone({type:'triangle', f:1400, f2:520, d:0.12, v:0.1}); },
    gustWarn: function(){ noise({d:0.42, v:0.09, ft:'bandpass', f:500, f2:1400, q:2}); },
    gust: function(){ noise({d:0.9, v:0.15, ft:'bandpass', f:400, f2:1500, q:1.6}); noise({d:0.7, v:0.07, ft:'highpass', f:1800, t:0.1}); },
    tick: function(){ tone({type:'square', f:880, d:0.04, v:0.09}); },
    start: function(){ var seq=[72,76,79,84]; for (var i=0;i<seq.length;i++) tone({type:'square', f:N(seq[i]), d:0.08, v:0.14, t:i*0.06}); },
    fanfare: function(){ var seq=[72,76,79,84,79,84,88,91]; for (var i=0;i<seq.length;i++){ tone({type:'square', f:N(seq[i]), d:0.14, v:0.15, t:i*0.11}); tone({type:'square', f:N(seq[i]-12), d:0.12, v:0.07, t:i*0.11}); } tone({type:'triangle', f:220, d:0.9, v:0.16}); noise({d:0.3, v:0.1, ft:'highpass', f:5000, t:0.2}); },
    gameover: function(){ var seq=[57,53,50,45]; for (var i=0;i<seq.length;i++) tone({type:'triangle', f:N(seq[i]), d:0.26, v:0.2, t:i*0.24}); }
  };
  return {
    unlock: unlock, sfx: sfx, bgmUpdate: bgmUpdate,
    toggleMute: function(){ muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    isMuted: function(){ return muted; },
    debug: function(){ return { has: !!ac, state: ac ? ac.state : 'none', muted: muted, bgmStep: bgmStep }; }
  };
})();
var sfx = AudioSys.sfx;

/* ============================================================
   5. ASSETS
   ============================================================ */
var IMG = {};
var IMG_SRC = { hero: 'hero.png', rice: 'rice.png', lantern: 'lantern.png', coin: 'coin.png', sign: 'sign.png', logo: 'logo.png', bg: 'bg.webp', goal: 'goal.webp' };
var imgLoaded = 0;
for (var n in IMG_SRC){
  (function(key, file){
    var im = new Image();
    im.onload = function(){ imgLoaded++; };
    im.onerror = function(){ imgLoaded++; };
    im.src = 'assets/img/' + file;
    im.__n = key;
    IMG[key] = im;
  })(n, IMG_SRC[n]);
}

/* prerender buffers */
var SKY = { canvas: null };
var UG = { canvas: null };             // 지하 돌담 타일(480×64) — 세로 모드 지면 아래 60px
var GLOW = { canvas: null };           // 아이템 뒤 따뜻한 후광(64×64)

function buildSky(){
  if (!SKY.canvas) SKY.canvas = document.createElement('canvas');
  var c = SKY.canvas;
  if (c.width !== VW || c.height !== VH){ c.width = VW; c.height = VH; }
  var g = c.getContext('2d');
  g.clearRect(0, 0, VW, VH);
  var top = [5, 10, 23], bot = [10, 22, 44];          // #050a17 → #0a162c (배경 이미지 윗줄 색)
  var end = Math.max(1, viewOY + 40);
  for (var y = 0; y < VH; y++){
    var f = clamp(y / end, 0, 1);
    var r = Math.round(top[0] + (bot[0] - top[0]) * f);
    var gg = Math.round(top[1] + (bot[1] - top[1]) * f);
    var b = Math.round(top[2] + (bot[2] - top[2]) * f);
    g.fillStyle = 'rgb(' + r + ',' + gg + ',' + b + ')';
    g.fillRect(0, y, VW, 1);
  }
}
function buildGlow(){
  var c = document.createElement('canvas'); c.width = 64; c.height = 64;
  var g = c.getContext('2d');
  var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,226,150,0.95)');
  gr.addColorStop(0.35, 'rgba(255,190,96,0.55)');
  gr.addColorStop(0.7, 'rgba(255,150,60,0.16)');
  gr.addColorStop(1, 'rgba(255,140,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  GLOW.canvas = c;
}
function buildUnderground(){
  var c = document.createElement('canvas'); c.width = 480; c.height = 64;
  var g = c.getContext('2d');
  g.fillStyle = '#131a27'; g.fillRect(0, 0, 480, 64);
  g.fillStyle = '#1e2839'; g.fillRect(0, 0, 480, 2);
  // 달빛 아래 흙·자갈 (0~26px)
  for (var y = 2; y < 26; y += 2){
    for (var x = 0; x < 480; x += 2){
      var h = hash(x * 0.113 + y * 0.317 + 41.3);
      if (h < 0.10) g.fillStyle = '#101724';
      else if (h < 0.19) g.fillStyle = '#1a2334';
      else if (h > 0.965) g.fillStyle = '#222d42';
      else continue;
      g.fillRect(x, y, 2, 2);
    }
  }
  // 돌담 블록 3단 (26~62px) — 480px 주기로 이음매 없음
  for (var row = 0; row < 3; row++){
    var y0 = 26 + row * 12;
    for (var bx0 = -16; bx0 < 480; bx0 += 16){
      var bx = bx0 + (row % 2 ? 8 : 0);
      bx = (bx + 480) % 480;
      var hh = hash(bx * 0.37 + row * 3.1 + 5.5);
      var col = hh < 0.33 ? '#232c3e' : (hh < 0.66 ? '#1c2434' : '#283246');
      g.fillStyle = '#0c111b'; g.fillRect(bx, y0, 16, 12);
      g.fillStyle = col; g.fillRect(bx + 1, y0 + 1, 14, 10);
      g.fillStyle = '#33405a'; g.fillRect(bx + 1, y0 + 1, 14, 2);
      g.fillStyle = '#1a2233'; g.fillRect(bx + 1, y0 + 9, 14, 2);
    }
  }
  g.fillStyle = '#080c14'; g.fillRect(0, 62, 480, 2);
  UG.canvas = c;
}
function buildPrerenders(){
  buildSky();
  buildGlow();
  buildUnderground();
}

/* ============================================================
   6. LEVEL DATA
   ============================================================ */
var LEVEL_OBS = [
  { t: 'sign', x: 640 }, { t: 'stone', x: 1000 }, { t: 'sign', x: 1370 },
  { t: 'sign', x: 1800 }, { t: 'stone', x: 2150 }, { t: 'sign', x: 2520 },
  { t: 'stone', x: 2870 }, { t: 'sign', x: 3240 }, { t: 'sign', x: 3620 },
  { t: 'stone', x: 3980 }, { t: 'sign', x: 4310 }
];
var LEVEL_GUSTS = [
  { x0: 1100, x1: 1272 }, { x0: 2300, x1: 2472 }, { x0: 3000, x1: 3150 }, { x0: 3720, x1: 3870 }
];
var LEVEL_RICE = [[420,16],[880,16],[1300,16],[1540,16],[1700,86],[2020,16],[2660,16],[2950,88],[3320,16],[3540,72],[4040,16],[4230,78]];
var LEVEL_LANTERN = [[530,70],[1600,70],[2760,72],[3460,70],[4110,72]];
var LEVEL_GOAL_COINS = [[4470,82],[4500,96],[4530,82],[4560,30],[4620,30],[4680,30]];

var ITEM_DIM = { rice: [23, 28], lantern: [22, 30], coin: [21, 22] };

function buildItems(){
  var list = [], ph = 0;
  function add(type, x, h){
    var d = ITEM_DIM[type];
    list.push({ type: type, x: x, y: GROUND_Y - h, w: d[0], h: d[1], taken: false, ph: (ph++ * 0.83) % 6.283 });
  }
  // 시작 코인 라인
  add('coin', 250, 30); add('coin', 285, 30); add('coin', 320, 30);
  // 장애물 아치 코인 (점프 유도)
  for (var i = 0; i < LEVEL_OBS.length; i++){
    var ox = LEVEL_OBS[i].x;
    add('coin', ox - 28, 50); add('coin', ox, 68); add('coin', ox + 28, 50);
  }
  // 돌풍 구간 코인 (앉아서 통과)
  for (var z = 0; z < LEVEL_GUSTS.length; z++){
    var zz = LEVEL_GUSTS[z];
    for (var k = 0; k < 4; k++) add('coin', Math.round(zz.x0 + 38 + k * 42), 27);
  }
  // 쌀가마 12개 (10kg × 12 = 최대 120kg)
  for (var r = 0; r < LEVEL_RICE.length; r++) add('rice', LEVEL_RICE[r][0], LEVEL_RICE[r][1]);
  // 남강 유등 5개
  for (var l = 0; l < LEVEL_LANTERN.length; l++) add('lantern', LEVEL_LANTERN[l][0], LEVEL_LANTERN[l][1]);
  // 골인 구간 보너스 코인
  for (var c = 0; c < LEVEL_GOAL_COINS.length; c++) add('coin', LEVEL_GOAL_COINS[c][0], LEVEL_GOAL_COINS[c][1]);
  return list;
}
function buildObstacles(){
  var arr = [];
  for (var i = 0; i < LEVEL_OBS.length; i++){
    var o = LEVEL_OBS[i];
    if (o.t === 'sign') arr.push({ t: 'sign', x: o.x, box: { x: o.x - 8, y: GROUND_Y - 34, w: 16, h: 34 } });
    else arr.push({ t: 'stone', x: o.x, box: { x: o.x - 12, y: GROUND_Y - 13, w: 24, h: 13 } });
  }
  return arr;
}

/* ============================================================
   7. GAME STATE
   ============================================================ */
var state = 'title';
var timeF = 0, worldT = 0;
var cam = { x: 0 };
var player = null;
var items = [], obstacles = [];
var floaters = [], sparks = [], confetti = [], windLeaves = [];
var wind = { mode: 'none', zone: null };
var score = 0, riceKg = 0, combo = 0, comboT = 0, hp = 3, maxHp = 3, shield = 0, timeBonus = 0;
var elapsedFrames = 0, overT = 0;
var clearInfo = null, gameOverReason = '';
var shakeT = 0, shakeMag = 0, flashA = 0;
var lastTickSec = -1;
var dashBtnCool = null;

function makePlayer(x){
  return { x: x, y: GROUND_Y, vx: 0, vy: 0, onGround: true, jumps: 0, coyote: 0, jumpBuf: 0,
    crouch: false, iframe: 0, dashT: 0, dashCd: 0, hitT: 0, facing: 1, runDist: 0, jumpCut: false, walking: false };
}
function resetWorld(){
  player = makePlayer(START_X);
  cam.x = 0;
  items = buildItems();
  obstacles = buildObstacles();
  floaters = []; sparks = []; confetti = []; windLeaves = [];
  wind.mode = 'none'; wind.zone = null;
  score = 0; riceKg = 0; combo = 0; comboT = 0; hp = maxHp; shield = 0; timeBonus = 0;
  elapsedFrames = 0; overT = 0; clearInfo = null; gameOverReason = '';
  shakeT = 0; shakeMag = 0; flashA = 0; lastTickSec = -1;
  input.left = input.right = input.down = input.jump = false;
  input.jumpPress = input.dashPress = false; input.jumpBuf = 0;
  dashBtnCool = null;
}

/* ============================================================
   8. INPUT
   ============================================================ */
var input = { left: false, right: false, down: false, jump: false, jumpPress: false, dashPress: false };

function setState(s){
  state = s;
  document.body.setAttribute('data-state', s);
  if (elems.btnPause) elems.btnPause.textContent = (s === 'pause') ? '▶' : 'II';
  syncActionBar();
}
function syncActionBar(){
  var p = elems.btnPrimary, sec = elems.btnSecondary, inv = elems.btnInvite, h = elems.actionHint;
  if (h) h.style.display = (state === 'title') ? '' : 'none';
  if (state === 'title'){ p.textContent = '▶ START'; }
  else if (state === 'pause'){ p.textContent = '▶ 계속하기'; sec.textContent = '타이틀로'; inv.style.display = 'none'; }
  else if (state === 'gameover'){ p.textContent = '↻ 다시 뛰기'; sec.textContent = '타이틀로'; inv.style.display = ''; inv.textContent = '🎟 초청장 바로가기'; }
  else if (state === 'clear'){ p.textContent = '↻ 다시 뛰기'; sec.textContent = '타이틀로'; inv.style.display = ''; inv.textContent = '🎟 초청장 보기 · 참석 회신'; }
  if (state === 'play'){ /* actionBar hidden */ }
}
function firstGesture(){ AudioSys.unlock(); }
window.addEventListener('pointerdown', firstGesture, { passive: true });
window.addEventListener('keydown', firstGesture, { passive: true });

function startGame(){
  resetWorld();
  setState('play');
  addFloater(START_X + 12, GROUND_Y - 62, '출발! 18:00', '#ffd23f', 12);
  sfx.start();
  if (elems.btnPause) elems.btnPause.textContent = 'II';
}
function goTitle(){
  resetWorld();
  cam.x = 0;
  player.x = titleHeroX();
  wind.mode = 'none';
  setState('title');
}
function requestPause(){
  if (state === 'play'){ setState('pause'); }
  else if (state === 'pause'){ setState('play'); }
}
function primaryAction(){
  if (state === 'title'){ startGame(); }
  else if (state === 'gameover' || state === 'clear'){ startGame(); }
  else if (state === 'pause'){ setState('play'); }
}
function secondaryAction(){
  if (state === 'pause' || state === 'gameover' || state === 'clear'){ goTitle(); }
}

/* keyboard */
var KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'jump', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
  KeyX: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash'
};
window.addEventListener('keydown', function(e){
  var code = e.code;
  if (code === 'KeyP' || code === 'Escape'){
    e.preventDefault();
    if (!e.repeat && (state === 'play' || state === 'pause')) requestPause();
    return;
  }
  if (code === 'KeyM'){ if (!e.repeat) toggleSound(); return; }
  if (state === 'title'){
    if ((code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyX') && !e.repeat){ e.preventDefault(); startGame(); }
    return;
  }
  if (state === 'gameover' || state === 'clear'){
    if ((code === 'Enter' || code === 'KeyX' || code === 'KeyZ' || code === 'KeyR') && !e.repeat){ e.preventDefault(); if (overT > 18) startGame(); }
    return;
  }
  if (state === 'pause'){
    if ((code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyX') && !e.repeat){ e.preventDefault(); setState('play'); }
    return;
  }
  var act = KEYMAP[code];
  if (!act) return;
  e.preventDefault();
  if (act === 'left') input.left = true;
  else if (act === 'right') input.right = true;
  else if (act === 'down') input.down = true;
  else if (act === 'jump'){ if (!input.jump && !e.repeat) input.jumpPress = true; input.jump = true; }
  else if (act === 'dash'){ if (!e.repeat) input.dashPress = true; }
}, { passive: false });
window.addEventListener('keyup', function(e){
  var act = KEYMAP[e.code];
  if (!act) return;
  if (act === 'left') input.left = false;
  else if (act === 'right') input.right = false;
  else if (act === 'down') input.down = false;
  else if (act === 'jump') input.jump = false;
});
window.addEventListener('blur', function(){
  input.left = input.right = input.down = input.jump = false;
  if (state === 'play') setState('pause');
});
document.addEventListener('visibilitychange', function(){
  if (!document.hidden) return;
  if (state === 'play') setState('pause');
});

/* touch buttons */
var touchBtns = document.querySelectorAll('.tbtn');
Array.prototype.forEach.call(touchBtns, function(btn){
  var act = btn.getAttribute('data-act');
  function down(ev){
    ev.preventDefault();
    AudioSys.unlock();
    try { btn.setPointerCapture(ev.pointerId); } catch (err) {}
    btn.classList.add('on');
    if (state !== 'play') return;
    if (act === 'left') input.left = true;
    else if (act === 'right') input.right = true;
    else if (act === 'down') input.down = true;
    else if (act === 'jump'){ if (!input.jump) input.jumpPress = true; input.jump = true; }
    else if (act === 'dash'){ input.dashPress = true; }
  }
  function up(ev){
    if (ev) ev.preventDefault();
    btn.classList.remove('on');
    if (act === 'left') input.left = false;
    else if (act === 'right') input.right = false;
    else if (act === 'down') input.down = false;
    else if (act === 'jump') input.jump = false;
  }
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
  btn.addEventListener('contextmenu', function(e){ e.preventDefault(); });
});

cv.addEventListener('pointerdown', function(e){
  e.preventDefault();
  AudioSys.unlock();
  if (state === 'title'){ startGame(); }
  else if (state === 'pause'){ setState('play'); }
  else if ((state === 'gameover' || state === 'clear') && overT > 18){ startGame(); }
});

elems.btnPrimary.addEventListener('click', function(){ AudioSys.unlock(); primaryAction(); });
elems.btnSecondary.addEventListener('click', function(){ secondaryAction(); });
elems.btnPause.addEventListener('click', function(){ requestPause(); });
elems.btnSound.addEventListener('click', function(){ toggleSound(); });
if (elems.btnTouch) elems.btnTouch.addEventListener('click', function(){
  document.body.classList.toggle('touchOn');
  elems.btnTouch.classList.toggle('on');
});
function toggleSound(){
  var m = AudioSys.toggleMute();
  elems.btnSound.textContent = m ? '🔇' : '🔊';
}

/* ============================================================
   9. GAMEPLAY — UPDATE
   ============================================================ */
function playerBox(){
  var h = player.crouch ? H_CROUCH : H_STAND;
  return { x: player.x - 8, y: player.y - h, w: 16, h: h };
}
function addFloater(x, y, text, col, size){
  floaters.push({ x: x, y: y, text: text, col: col || '#ffd23f', size: size || 10, t: 0, life: 46 });
}
function addSparks(x, y, n, col, spd){
  for (var i = 0; i < n; i++){
    var a = rand(0, Math.PI * 2), v = rand(0.6, spd || 2.4);
    sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0, maxLife: Math.round(rand(16, 30)), col: col, size: rand(1, 2.4) });
  }
}
function spawnConfetti(n, y0, y1){
  var cols = ['#ffd23f', '#ffb347', '#fff1c1', '#ffe27a', '#ff9f5a', '#fff8e6'];
  for (var i = 0; i < n; i++){
    confetti.push({
      x: rand(0, VW), y: rand(y0 == null ? -40 : y0, y1 == null ? -6 : y1),
      vx: rand(-0.5, 0.5), vy: rand(0.5, 1.7), w: Math.round(rand(2, 4)), h: Math.round(rand(3, 6)),
      rot: rand(0, 6.28), vr: rand(-0.18, 0.18), sway: rand(0, 6.28), col: cols[Math.floor(Math.random() * cols.length)]
    });
  }
}

function gustInfo(){
  return wind;
}
function updateGust(){
  var z = null;
  for (var i = 0; i < LEVEL_GUSTS.length; i++){
    var g = LEVEL_GUSTS[i];
    if (player.x >= g.x0 - 170 && player.x <= g.x1){ z = g; break; }
  }
  var prevMode = wind.mode;
  if (!z){ wind.mode = 'none'; wind.zone = null; }
  else if (player.x < z.x0){ wind.mode = 'warn'; wind.zone = z; }
  else { wind.mode = 'active'; wind.zone = z; }
  if (wind.mode === 'warn' && prevMode !== 'warn') sfx.gustWarn();
  if (wind.mode === 'active' && prevMode !== 'active'){ sfx.gust(); shakeT = Math.max(shakeT, 8); }
  if (wind.mode === 'active' && !player.crouch && state === 'play'){
    player.x -= player.onGround ? 0.9 : 1.25;
    if (player.x < 4) player.x = 4;
  }
}
function updateWindVisuals(){
  // 낙엽·풍선(돌풍) 파티클
  if (wind.mode === 'active' || wind.mode === 'warn'){
    var want = wind.mode === 'active' ? 3 : 1;
    for (var i = 0; i < want; i++){
      if (Math.random() < 0.6){
        windLeaves.push({ x: VW + 12 + rand(0, 40), y: viewOY + rand(26, GROUND_Y - 6), vx: rand(-7.5, -4.2), vy: rand(-0.5, 0.5), ph: rand(0, 6.28), rot: rand(0, 6.28), col: Math.random() < 0.5 ? '#c8863c' : (Math.random() < 0.5 ? '#8fbf5a' : '#e8c66a'), w: Math.round(rand(3, 5)), h: Math.round(rand(2, 3)) });
      }
    }
  }
  for (var k = windLeaves.length - 1; k >= 0; k--){
    var l = windLeaves[k];
    l.x += l.vx; l.y += l.vy + Math.sin(l.ph + timeF * 0.14) * 0.6; l.rot += 0.16; l.ph += 0.05;
    if (l.x < -20) windLeaves.splice(k, 1);
  }
  if (windLeaves.length > 90) windLeaves.splice(0, windLeaves.length - 90);
}

function collectItem(it){
  it.taken = true;
  if (it.type === 'rice'){
    score += 100; riceKg += 10;
    sfx.rice();
    addFloater(it.x, it.y - 18, '+100 · 쌀 +10kg', '#ffe27a', 10);
    addSparks(it.x, it.y, 10, '#ffe27a', 2.2);
    flashA = Math.max(flashA, 0.10);
  } else if (it.type === 'coin'){
    combo = Math.min(5, combo + 1); comboT = 260;
    score += 50;
    sfx.coin();
    addFloater(it.x, it.y - 16, '+50', '#ffd23f', 9);
    addSparks(it.x, it.y, 6, '#ffd23f', 1.8);
  } else if (it.type === 'lantern'){
    if (shield < 1){
      shield = 1;
      sfx.lantern();
      addFloater(it.x, it.y - 18, '유등 보호막!', '#9be8ff', 11);
      addSparks(it.x, it.y, 12, '#ffd98a', 2.0);
    } else {
      timeBonus += 3;
      sfx.lantern();
      addFloater(it.x, it.y - 18, '시간 +3초!', '#9be8ff', 11);
      addSparks(it.x, it.y, 10, '#9be8ff', 2.0);
    }
  }
}
function updateItems(){
  var pb = playerBox();
  var eb = { x: pb.x - 4, y: pb.y - 4, w: pb.w + 8, h: pb.h + 8 };
  for (var i = 0; i < items.length; i++){
    var it = items[i];
    if (it.taken) continue;
    if (it.x < cam.x - 60 || it.x > cam.x + VW + 60) continue;
    var box = { x: it.x - it.w / 2, y: it.y - it.h / 2, w: it.w, h: it.h };
    if (rectsOverlap(eb, box)) collectItem(it);
  }
}
function damage(){
  if (player.iframe > 0 || player.dashT > 0) return;
  if (shield > 0){
    shield = 0; player.iframe = 70;
    sfx.shieldBreak();
    addFloater(player.x, player.y - 52, '유등이 막아냈다!', '#9be8ff', 11);
    addSparks(player.x, player.y - 22, 16, '#ffd98a', 3.0);
    shakeT = 10; shakeMag = 2.5; flashA = 0.22;
    return;
  }
  hp--; player.iframe = 84; player.hitT = 16;
  player.vy = -3.4; player.onGround = false; player.crouch = false;
  combo = 0;
  sfx.hit();
  shakeT = 16; shakeMag = 3.2; flashA = 0.32;
  addFloater(player.x, player.y - 50, '쿵! ♥ -1', '#ff7a8a', 11);
  addSparks(player.x, player.y - 20, 10, '#ff8a8a', 2.6);
  if (hp <= 0){ triggerGameOver('hp'); }
}
function updateObstacles(){
  var pb = playerBox();
  for (var i = 0; i < obstacles.length; i++){
    var ob = obstacles[i];
    if (ob.x < cam.x - 60 || ob.x > cam.x + VW + 60) continue;
    if (rectsOverlap(pb, ob.box)) damage();
  }
}
function updatePlayer(){
  var p = player;
  var dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  // 앉기 / 급강하
  if (p.onGround){ p.crouch = !!input.down && p.dashT <= 0; }
  else { p.crouch = false; if (input.down) p.vy += 0.55; }
  // 점프 (코요테 타임 + 입력 버퍼 + 2단 점프)
  if (p.onGround) p.coyote = 6; else if (p.coyote > 0) p.coyote--;
  if (input.jumpPress){ p.jumpBuf = 8; input.jumpPress = false; }
  if (p.jumpBuf > 0){
    p.jumpBuf--;
    if (p.onGround || p.coyote > 0){
      p.vy = JUMP_V; p.jumps = 1; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; p.jumpCut = false; p.crouch = false;
      sfx.jump();
      addSparks(p.x, p.y, 3, '#ffffff', 1.0);
    } else if (p.jumps === 1){
      p.vy = JUMP_V * 0.86; p.jumps = 2; p.jumpBuf = 0; p.jumpCut = false;
      sfx.jump2();
      addSparks(p.x, p.y - 6, 6, '#ffe9a8', 1.6);
    }
  }
  // 점프 키를 떼면 상승 컷(가변 점프)
  if (!p.onGround && !input.jump && p.vy < -3.1 && !p.jumpCut){ p.vy = -3.1; p.jumpCut = true; }
  // 대시(부스터)
  if (input.dashPress){
    input.dashPress = false;
    if (p.dashCd <= 0 && p.dashT <= 0 && state === 'play'){
      p.dashT = 16; p.dashCd = 78;
      p.iframe = Math.max(p.iframe, 24);
      sfx.dash();
      addSparks(p.x - 6, p.y - 20, 8, '#9be8ff', 1.8);
    }
  }
  if (p.dashT > 0){
    p.dashT--;
    p.vx = DASH_V * (p.facing < 0 ? -1 : 1);
  } else {
    var target;
    if (p.hitT > 0){ p.hitT--; target = -2.2; }
    else if (p.crouch) target = dir > 0 ? RUN_CROUCH : (dir < 0 ? -1.0 : 0);
    else if (dir > 0) target = RUN_FAST + combo * 0.05;
    else if (dir < 0) target = RUN_BACK;
    else target = RUN_CRUISE + combo * 0.04;      // 아무것도 안 눌러도 알아서 달린다
    p.vx += (target - p.vx) * 0.25;
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
  }
  if (p.dashCd > 0) p.dashCd--;
  if (p.iframe > 0) p.iframe--;
  p.x += p.vx;
  if (p.x < 4) p.x = 4;
  if (p.vx < -0.25) p.facing = -1; else if (p.vx > 0.25) p.facing = 1;
  // 세로 물리
  p.vy += GRAV;
  p.y += p.vy;
  if (p.y >= GROUND_Y){
    if (!p.onGround) addSparks(p.x, GROUND_Y, 3, '#c9d6ee', 0.9);
    p.y = GROUND_Y; p.vy = 0; p.onGround = true; p.jumps = 0;
  } else p.onGround = false;
  p.runDist += Math.abs(p.vx);
  // 콤보 타이머
  if (comboT > 0){ comboT--; if (comboT <= 0) combo = 0; }
}
function updateFloaters(){
  for (var i = floaters.length - 1; i >= 0; i--){
    var f = floaters[i];
    f.t++; f.y -= 0.55;
    if (f.t > f.life) floaters.splice(i, 1);
  }
}
function updateSparks(){
  for (var i = sparks.length - 1; i >= 0; i--){
    var s = sparks[i];
    s.life++; s.x += s.vx; s.y += s.vy; s.vy += 0.06; s.vx *= 0.97;
    if (s.life > s.maxLife) sparks.splice(i, 1);
  }
}
function updateConfetti(){
  for (var i = confetti.length - 1; i >= 0; i--){
    var c = confetti[i];
    c.sway += 0.06;
    c.x += c.vx + Math.sin(c.sway) * 0.5;
    c.y += c.vy; c.rot += c.vr;
    if (c.y > VH + 10){
      if (state === 'clear'){ c.y = -8; c.x = rand(0, VW); c.vy = rand(0.4, 1.2); }
      else confetti.splice(i, 1);
    }
  }
}
function updatePlay(){
  elapsedFrames++;
  updatePlayer();
  cam.x = clamp(player.x - VW * ARRIVE_FRAC, 0, CAM_MAX);
  if (state !== 'play') return;
  updateGust();
  updateItems();
  if (state !== 'play') return;
  updateObstacles();
  if (state !== 'play') return;
  updateWindVisuals();
  updateFloaters();
  updateSparks();
  // 도착 판정
  if (player.x >= arriveX()){ triggerClear(); return; }
  // 시간 초과
  var limit = TIME_LIMIT + timeBonus;
  var elapsed = elapsedFrames / 60;
  if (elapsed >= limit){ triggerGameOver('time'); return; }
  // 마지막 10초 초읽기
  var remain = limit - elapsed;
  if (remain <= 10 && remain > 0){
    var sec = Math.ceil(remain);
    if (sec !== lastTickSec){ lastTickSec = sec; sfx.tick(); }
  }
}
function updateClear(){
  overT++;
  var target = CAM_MAX + VW * (PORTRAIT ? 0.42 : 0.66);
  if (player.x < target){ player.x += 1.35; player.vx = 1.35; player.walking = true; player.runDist += 1.35; }
  else { player.vx = 0; player.walking = false; }
  updateFloaters();
  updateSparks();
  updateConfetti();
  if (overT % 5 === 0) spawnConfetti(1, -14, -6);
  if (flashA > 0) flashA = Math.max(0, flashA - 0.02);
  if (shakeT > 0) shakeT--;
}
function updateGameOver(){
  overT++;
  updateFloaters();
  updateSparks();
  updateConfetti();
  if (flashA > 0) flashA = Math.max(0, flashA - 0.02);
  if (shakeT > 0) shakeT--;
}

function triggerGameOver(reason){
  gameOverReason = reason;
  overT = 0;
  setState('gameover');
  sfx.gameover();
  if (reason === 'time') addFloater(player.x, player.y - 56, '18:30 지각!', '#ff7a8a', 12);
}
function triggerClear(){
  var elapsed = elapsedFrames / 60;
  var rank = rankOf(elapsed);
  var bonus = rank === 'S' ? 500 : (rank === 'A' ? 300 : 100);
  var tleft = Math.max(0, (TIME_LIMIT + timeBonus) - elapsed);
  var finalScore = score + bonus + Math.floor(tleft * 10) + shield * 200;
  var prevBest = records.score;
  var newScore = finalScore > records.score;
  var newTime = records.time == null || elapsed * 1000 < records.time;
  records.score = Math.max(records.score, finalScore);
  records.time = records.time == null ? Math.round(elapsed * 1000) : Math.min(records.time, Math.round(elapsed * 1000));
  records.clears = (records.clears || 0) + 1;
  records.rice = Math.max(records.rice || 0, riceKg);
  saveRecords();
  score = finalScore;
  clearInfo = { rank: rank, elapsed: elapsed, clock: clockStr(elapsed), rawScore: finalScore - bonus - Math.floor(tleft * 10) - shield * 200,
    finalScore: finalScore, riceKg: riceKg, bonus: bonus, tleft: tleft, shieldKept: shield,
    newScore: newScore, newTime: newTime, prevBest: prevBest };
  overT = 0;
  setState('clear');
  sfx.fanfare();
  spawnConfetti(90, -30, -4);
  spawnConfetti(24, VH * 0.15, VH * 0.5);
  shakeT = 8; shakeMag = 1.5; flashA = 0.2;
}

/* ============================================================
   10. STEP
   ============================================================ */
function step(){
  timeF++;
  if (state === 'play'){
    updatePlay();
    if (flashA > 0) flashA = Math.max(0, flashA - 0.03);
    if (shakeT > 0) shakeT--;
  } else if (state === 'clear'){
    updateClear();
  } else if (state === 'gameover'){
    updateGameOver();
  } else if (state === 'title'){
    if (flashA > 0) flashA = Math.max(0, flashA - 0.02);
    if (shakeT > 0) shakeT--;
    updateConfetti();
    // 타이틀 배경 잔잔한 유등 파티클 갱신은 렌더에서 처리
  }
  // DASH 버튼 쿨다운 표시
  if (elems.btnDash){
    var cool = (state === 'play' && player && (player.dashCd > 0 || player.dashT > 0));
    if (cool !== dashBtnCool){ dashBtnCool = cool; elems.btnDash.classList.toggle('cool', !!cool); }
  }
}

/* ============================================================
   11. RENDER HELPERS
   ============================================================ */
function txt(g, s, x, y, size, col, outline, font, align, bold){
  g.font = (bold ? '700 ' : '') + size + 'px ' + (font || F_KR);
  g.textAlign = align || 'center';
  g.textBaseline = 'middle';
  if (outline){
    g.lineWidth = Math.max(1.5, Math.round(size / 5));
    g.lineJoin = 'round';
    g.strokeStyle = outline;
    g.strokeText(s, x, y);
  }
  g.fillStyle = col;
  g.fillText(s, x, y);
}
function rr(g, x, y, w, h, r){
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r);
  g.closePath();
}

/* ============================================================
   12. RENDER — BACKGROUND & WORLD
   ============================================================ */
function goalAlpha(camX){
  return clamp((camX - (GZ - 520)) / 480, 0, 1);
}
function drawExtSky(camX){
  var g = ctx, oy = viewOY;
  if (oy < 30) return;
  var n = Math.round(oy * 0.36) + 12;
  for (var i = 0; i < n; i++){
    var sx = Math.round(hash(i * 3.17 + 1.31) * VW);
    var sy = Math.round(hash(i * 7.71 + 2.13) * (oy - 8) + 4);
    var tw = 0.5 + 0.5 * Math.sin(timeF * 0.05 + i * 1.7);
    g.fillStyle = 'rgba(205,228,255,' + (0.18 + 0.5 * tw).toFixed(2) + ')';
    if (i % 7 === 0) g.fillRect(sx, sy, 2, 2); else g.fillRect(sx, sy, 1, 1);
    if (i % 13 === 0 && tw > 0.66){ g.fillRect(sx - 2, sy, 1, 1); g.fillRect(sx + 2, sy, 1, 1); g.fillRect(sx, sy - 2, 1, 1); g.fillRect(sx, sy + 2, 1, 1); }
  }
  var layers = [
    { yf: 0.14, par: 0.045, n: 4, col: '#0e1a33', hi: '#162645', sp: 0.04 },
    { yf: 0.34, par: 0.07, n: 4, col: '#101d38', hi: '#1a2b4d', sp: 0.06 },
    { yf: 0.58, par: 0.10, n: 3, col: '#122240', hi: '#1c3054', sp: 0.08 },
    { yf: 0.82, par: 0.14, n: 3, col: '#132644', hi: '#1e3459', sp: 0.10 }
  ];
  for (var L = 0; L < layers.length; L++){
    var ly = layers[L], cy = Math.round(oy * ly.yf);
    for (var k = 0; k < ly.n; k++){
      var seed = L * 17.3 + k * 5.9;
      var w = Math.round(74 + hash(seed) * 96);
      var span = VW + 300;
      var x = (hash(seed + 3.1) * span - camX * ly.par - timeF * ly.sp) % span;
      if (x < 0) x += span;
      x = Math.round(x - 150);
      var cy2 = cy + Math.round(hash(seed + 7.7) * 16) - 8;
      g.fillStyle = ly.col;
      g.fillRect(x - Math.round(w * 0.50), cy2, w, 4);
      g.fillRect(x - Math.round(w * 0.36), cy2 - 4, Math.round(w * 0.74), 4);
      g.fillRect(x - Math.round(w * 0.20), cy2 - 8, Math.round(w * 0.46), 4);
      g.fillStyle = ly.hi;
      g.fillRect(x - Math.round(w * 0.18), cy2 - 8, Math.round(w * 0.40), 1);
      g.fillRect(x - Math.round(w * 0.33), cy2 - 4, Math.round(w * 0.62), 1);
      g.fillRect(x - Math.round(w * 0.46), cy2, Math.round(w * 0.84), 1);
    }
  }
  // 슈팅스타 (약 7초마다)
  var per = 420, t = timeF % per, seg = Math.floor(timeF / per);
  if (t < 16 && oy > 100){
    var sx0 = Math.round(hash(seg * 3.7 + 0.9) * VW * 0.6 + VW * 0.2);
    var sy0 = Math.round(oy * (0.12 + hash(seg * 9.1 + 2.3) * 0.36));
    var p = t / 16;
    for (var j = 0; j < 8; j++){
      var kk = p - j * 0.045; if (kk < 0) continue;
      var a = (1 - j / 8) * (1 - p * 0.7) * 0.8;
      g.fillStyle = 'rgba(225,240,255,' + a.toFixed(2) + ')';
      g.fillRect(Math.round(sx0 - kk * 46), Math.round(sy0 + kk * 22), j === 0 ? 2 : 1, j === 0 ? 2 : 1);
    }
  }
}
function drawBandBg(camX){
  var g = ctx;
  if (IMG.bg.complete && IMG.bg.naturalWidth){
    var off = (camX * 0.16) % 960; if (off < 0) off += 960;
    for (var k = Math.floor(off / 480); k * 480 - off < VW; k++){
      var x = k * 480 - off;
      if (k % 2 === 0) g.drawImage(IMG.bg, x, viewOY, 480, 270);
      else { g.save(); g.translate(x + 480, viewOY); g.scale(-1, 1); g.drawImage(IMG.bg, 0, 0, 480, 270); g.restore(); }
    }
  } else {
    g.fillStyle = '#0a162c'; g.fillRect(0, viewOY, VW, 270);
  }
  var ga = goalAlpha(camX);
  if (ga > 0 && IMG.goal.complete && IMG.goal.naturalWidth){
    var gx = VW < 480 ? (VW - 480 - 6) : 0;
    g.save(); g.globalAlpha = ga; g.drawImage(IMG.goal, gx, viewOY, 480, 270); g.restore();
  }
}
function drawAmbient(camX){
  // 남강 위 떠다니는 유등 파티클 (밴드 안, 패럴랙스)
  var g = ctx;
  var span = VW + 280;
  for (var i = 0; i < 9; i++){
    var x0 = hash(i * 5.7 + 1.1) * span;
    var yd = 150 + hash(i * 2.9 + 4.4) * 56;              // 설계 y 150~206 (남강 물 위)
    var sp = 0.1 + hash(i * 7.3 + 2.2) * 0.16;
    var sx = (((x0 - camX * 0.35 - timeF * sp) % span) + span) % span - 140;
    var bob = Math.sin(timeF * 0.045 + i * 1.9) * 1.5;
    var sy = viewOY + yd + bob;
    if (i % 3 !== 0){ g.fillStyle = 'rgba(255,190,90,0.35)'; g.fillRect(Math.round(sx) - 2, Math.round(sy) + 3, 5, 2); }
    if (GLOW.canvas){ g.globalAlpha = 0.55; g.drawImage(GLOW.canvas, Math.round(sx) - 11, Math.round(sy) - 11, 22, 22); g.globalAlpha = 1; }
    g.fillStyle = '#ffd27a'; g.fillRect(Math.round(sx) - 2, Math.round(sy) - 3, 4, 5);
    g.fillStyle = '#ff9a3c'; g.fillRect(Math.round(sx) - 2, Math.round(sy) - 4, 4, 1);
    g.fillStyle = '#fff2c4'; g.fillRect(Math.round(sx) - 1, Math.round(sy) - 2, 2, 2);
  }
}
function drawUnderground(camX){
  if (LIFT <= 0 || !UG.canvas) return;
  var g = ctx;
  var top = 270;
  var uh = Math.min(LIFT, UG.canvas.height);
  var start = Math.floor(camX / 480) * 480;
  for (var gx = start; gx < camX + VW + 480; gx += 480){
    g.drawImage(UG.canvas, 0, 0, 480, uh, gx, top, 480, uh);
  }
}
function drawItems(){
  var g = ctx;
  for (var i = 0; i < items.length; i++){
    var it = items[i];
    if (it.taken) continue;
    if (it.x < cam.x - 40 || it.x > cam.x + VW + 40) continue;
    var bob = Math.sin(timeF * 0.07 + it.ph) * 2.4;
    var cy = Math.round(it.y + bob);
    var im = IMG[it.type];
    if (it.type === 'coin'){
      var k = Math.cos(timeF * 0.09 + it.ph);
      if (Math.abs(k) < 0.22) k = k < 0 ? -0.22 : 0.22;
      if (GLOW.canvas){ g.globalAlpha = 0.45; g.drawImage(GLOW.canvas, Math.round(it.x) - 16, cy - 16, 32, 32); g.globalAlpha = 1; }
      if (im.complete && im.naturalWidth){
        g.save(); g.translate(Math.round(it.x), cy); g.scale(k, 1);
        g.drawImage(im, -Math.round(it.w / 2), -Math.round(it.h / 2), it.w, it.h);
        g.restore();
      }
    } else {
      if (GLOW.canvas){
        var gs = it.type === 'lantern' ? 50 : 42;
        g.globalAlpha = it.type === 'lantern' ? 0.85 : 0.5;
        g.drawImage(GLOW.canvas, Math.round(it.x) - gs / 2, cy - gs / 2, gs, gs);
        g.globalAlpha = 1;
      }
      if (im.complete && im.naturalWidth) g.drawImage(im, Math.round(it.x - it.w / 2), Math.round(cy - it.h / 2), it.w, it.h);
    }
    // 반짝임
    if (it.type !== 'coin' && ((timeF + i * 7) % 60) < 8){
      var sp = ((timeF + i * 7) % 60) / 8;
      g.fillStyle = 'rgba(255,248,214,' + (0.9 - sp).toFixed(2) + ')';
      g.fillRect(Math.round(it.x + it.w * 0.3), Math.round(cy - it.h * 0.45 - sp * 3), 2, 2);
    }
  }
}
function drawStone(g, x){
  var w = 28, h = 16;
  g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x - w / 2 - 2, GROUND_Y - 2, w + 4, 3);
  for (var row = 0; row < h; row += 2){
    var f = row / h;
    var half = Math.round(w * 0.5 * Math.pow(Math.sin(Math.PI * clamp(0.12 + f * 0.86, 0, 0.99)), 0.62) * (0.9 + 0.1 * hash(x + row)));
    var y = GROUND_Y - h + row;
    g.fillStyle = f < 0.12 ? '#8ea3bd' : (f < 0.5 ? '#4c6383' : '#33445f'); g.fillRect(x - half, y, half * 2, 2);
    g.fillStyle = '#6f88a8'; g.fillRect(x - half, y, Math.max(2, Math.round(half * 0.4)), 2);
    if (f >= 0.5){ g.fillStyle = '#27354d'; g.fillRect(x - half, y, Math.max(2, Math.round(half * 0.3)), 2); }
  }
  g.fillStyle = '#b8c8dc'; g.fillRect(x - 5, GROUND_Y - h, 3, 1);
}
function drawObstacles(){
  var g = ctx;
  for (var i = 0; i < obstacles.length; i++){
    var ob = obstacles[i];
    if (ob.x < cam.x - 40 || ob.x > cam.x + VW + 40) continue;
    if (ob.t === 'sign'){
      g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(Math.round(ob.x) - 14, GROUND_Y - 2, 28, 3);
      if (IMG.sign.complete && IMG.sign.naturalWidth){
        g.drawImage(IMG.sign, Math.round(ob.x - 14.5), GROUND_Y - 38, 29, 38);
      }
    } else {
      drawStone(g, Math.round(ob.x));
    }
  }
}
function heroFrame(){
  var p = player;
  if (state === 'title') return Math.floor(timeF / 6) % 4;
  if (state === 'clear' || state === 'gameover'){
    if (p.walking) return 1 + (Math.floor(p.runDist / 8) % 2) * 2;
    return 0;
  }
  if (!p.onGround) return p.vy < 0 ? 1 : 3;
  if (p.crouch) return 1;
  if (Math.abs(p.vx) > 0.3) return Math.floor(p.runDist / 9) % 4;
  return 0;
}
function drawPlayer(){
  var g = ctx;
  var p = player;
  var im = IMG.hero;
  if (!im.complete || !im.naturalWidth) return;
  // 그림자
  var air = clamp((GROUND_Y - p.y) / 80, 0, 1);
  var shW = Math.round(24 - air * 10);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(Math.round(p.x - shW / 2), GROUND_Y - 2, shW, 3);
  var frame = heroFrame();
  var sx = frame * 40;
  var crouchK = p.crouch ? 0.67 : 1;
  var drawW = p.crouch ? 42 : 40, drawH = 48 * crouchK;
  var dy = p.y - 46 * crouchK;
  var blink = (p.iframe > 0 && p.dashT <= 0 && state === 'play' && ((p.iframe >> 2) & 1));
  g.save();
  g.translate(Math.round(p.x), 0);
  // 대시 잔상
  if (p.dashT > 0){
    for (var k = 3; k >= 1; k--){
      g.globalAlpha = 0.10 + 0.06 * (3 - k);
      g.drawImage(im, sx, 0, 40, 48, Math.round(-20 - k * 7 * (p.facing < 0 ? -1 : 1)), Math.round(dy), drawW, drawH);
    }
    g.globalAlpha = 1;
  }
  if (!blink){
    var offX = p.crouch ? -21 : -20;
    if (p.facing < 0){
      g.save(); g.scale(-1, 1);
      g.drawImage(im, sx, 0, 40, 48, offX, Math.round(dy), drawW, drawH);
      g.restore();
    } else {
      g.drawImage(im, sx, 0, 40, 48, offX, Math.round(dy), drawW, drawH);
    }
  }
  // 유등 보호막 링
  if (shield > 0 && state === 'play'){
    var pul = 0.55 + 0.35 * Math.sin(timeF * 0.18);
    g.strokeStyle = 'rgba(255,214,120,' + pul.toFixed(2) + ')';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, -22 * crouchK, 19, 25 * crouchK, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
function drawAtmosphereFX(){
  // 대시 속도선
  var p = player;
  if (p && p.dashT > 0){
    var g = ctx;
    for (var i = 0; i < 6; i++){
      var y = viewOY + 80 + i * 24 + ((timeF * 9) % 18);
      g.fillStyle = 'rgba(200,235,255,0.35)';
      g.fillRect(0, Math.round(y) % (VH - 40) + 10, 14 + i * 6, 1);
    }
  }
}
function drawFloaters(){
  var g = ctx;
  for (var i = 0; i < floaters.length; i++){
    var f = floaters[i];
    var a = clamp(1 - (f.t - f.life * 0.6) / (f.life * 0.4), 0, 1);
    g.globalAlpha = a;
    txt(g, f.text, Math.round(f.x), Math.round(f.y), f.size, f.col, '#0a0e18', F_KR, 'center', true);
    g.globalAlpha = 1;
  }
  for (var s = 0; s < sparks.length; s++){
    var sp = sparks[s];
    var sa = 1 - sp.life / sp.maxLife;
    g.globalAlpha = clamp(sa, 0, 1);
    g.fillStyle = sp.col;
    g.fillRect(Math.round(sp.x), Math.round(sp.y), Math.round(sp.size), Math.round(sp.size));
    g.globalAlpha = 1;
  }
}
function drawWindFX(){
  // 돌풍 바람줄기 + 낙엽 (화면 좌표 · 밴드 안)
  var g = ctx;
  if (wind.mode !== 'none'){
    var n = wind.mode === 'active' ? 20 : 10;
    for (var i = 0; i < n; i++){
      var span = VW + 90;
      var x = (((hash(i * 3.3 + 1.7) * span - timeF * (5 + (i % 4) * 1.6)) % span) + span) % span - 40;
      var y = viewOY + 22 + Math.round(hash(i * 7.1 + 3.3) * 218);
      var len = 12 + Math.round(hash(i * 2.3 + 9.1) * 20);
      g.fillStyle = 'rgba(210,235,255,0.18)';
      g.fillRect(Math.round(x), y, len, 1);
    }
  }
  for (var k = 0; k < windLeaves.length; k++){
    var l = windLeaves[k];
    g.fillStyle = l.col;
    var c = Math.cos(l.rot) * l.w / 2, s = Math.sin(l.rot) * l.h / 2;
    g.fillRect(Math.round(l.x - c), Math.round(l.y - s), Math.max(1, Math.round(l.w * Math.abs(Math.cos(l.rot)) + 1)), Math.max(1, Math.round(l.h)));
  }
}
function drawConfetti(){
  var g = ctx;
  for (var i = 0; i < confetti.length; i++){
    var c = confetti[i];
    g.save();
    g.translate(Math.round(c.x), Math.round(c.y));
    g.rotate(c.rot);
    g.fillStyle = c.col;
    g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    g.restore();
  }
}

/* ============================================================
   13. RENDER — HUD & OVERLAYS
   ============================================================ */
var HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
function drawHeart(g, x, y, full){
  for (var r = 0; r < HEART.length; r++){
    for (var c = 0; c < 7; c++){
      if (HEART[r].charAt(c) === '1'){
        g.fillStyle = full ? (r === 0 ? '#ff8a9a' : '#ff4d64') : 'rgba(120,60,72,0.55)';
        g.fillRect(x + c, y + r, 1, 1);
      }
    }
  }
}
function drawHUD(){
  var g = ctx;
  g.fillStyle = 'rgba(4,8,18,0.88)'; g.fillRect(0, 0, VW, HUD_H);
  g.fillStyle = '#1c2b4a'; g.fillRect(0, HUD_H - 1, VW, 1);
  g.textBaseline = 'middle';
  // --- row 1 (y=8) ---
  g.font = '8px ' + F_EN; g.textAlign = 'left'; g.fillStyle = '#f4f7ff';
  g.fillText('SCORE ' + pad6(score), 6, 8);
  // 시계
  var elapsed = elapsedFrames / 60;
  var limit = TIME_LIMIT + timeBonus;
  var remain = limit - elapsed;
  var ccol = remain > 24 ? '#a8e6a1' : (remain > 12 ? '#ffd23f' : (((timeF >> 2) & 1) ? '#ff6b7a' : '#ffd0d0'));
  var cstr = clockStr(elapsed);
  g.fillStyle = 'rgba(16,26,46,0.92)'; g.fillRect(VW / 2 - 32, 1, 64, 13);
  g.strokeStyle = '#2c4474'; g.lineWidth = 1; g.strokeRect(VW / 2 - 32 + 0.5, 1.5, 63, 12);
  g.font = '8px ' + F_EN; g.textAlign = 'center'; g.fillStyle = ccol;
  g.fillText(cstr, VW / 2, 8);
  // 하트 (우측)
  var hx = VW - 6 - 3 * 9;
  for (var i = 0; i < maxHp; i++) drawHeart(g, hx + i * 9, 5, i < hp);
  // 방어막 표시
  if (shield > 0){
    if (GLOW.canvas){ g.globalAlpha = 0.7 + 0.3 * Math.sin(timeF * 0.2); g.drawImage(GLOW.canvas, hx - 26, -5, 26, 26); g.globalAlpha = 1; }
    g.fillStyle = '#ffd27a'; g.fillRect(hx - 15, 6, 4, 5); g.fillStyle = '#fff2c4'; g.fillRect(hx - 14, 7, 2, 2);
  }
  // --- row 2 (y=21) ---
  if (IMG.rice.complete && IMG.rice.naturalWidth) g.drawImage(IMG.rice, 6, 14, 12, 14);
  txt(g, '쌀 ' + riceKg + 'kg', 22, 22, 9, '#ffe9a8', '#05070f', F_KR, 'left', true);
  var distM = Math.max(0, Math.round((arriveX() - player.x) * 0.25));
  txt(g, '남은 거리 ' + distM + 'm', VW / 2, 22, 9, '#cfe2ff', '#05070f', F_KR, 'center', false);
  if (combo > 0) txt(g, '콤보 x' + combo, VW - 6, 22, 9, '#ffd23f', '#05070f', F_KR, 'right', true);
  else txt(g, '콤보 0', VW - 6, 22, 9, '#5d7196', '#05070f', F_KR, 'right', false);
}
function drawGustBanner(){
  if (state !== 'play') return;
  if (wind.mode === 'none') return;
  var g = ctx;
  var y = HUD_H + 14;
  var msg, col;
  if (wind.mode === 'warn'){ msg = '! 강풍 돌풍! ▼ 눌러 앉아서 버텨!'; col = ((timeF >> 3) & 1) ? '#ff9a7a' : '#ffd8c8'; }
  else if (!player.crouch){ msg = '돌풍에 밀린다! ▼ 눌러 앉아!'; col = ((timeF >> 2) & 1) ? '#ff5d5d' : '#ffffff'; }
  else { msg = '돌풍 방어 중! 잘 버텼어!'; col = '#9be8a1'; }
  g.font = '700 10px ' + F_KR;
  var w = Math.ceil(g.measureText(msg).width) + 22;
  g.fillStyle = 'rgba(4,8,18,0.8)'; g.fillRect(Math.round(VW / 2 - w / 2), y - 9, w, 18);
  g.fillStyle = col; g.fillRect(Math.round(VW / 2 - w / 2), y - 9, w, 1); g.fillRect(Math.round(VW / 2 - w / 2), y + 8, w, 1);
  txt(g, msg, VW / 2, y, 10, col, null, F_KR, 'center', true);
}

/* 크림 배지 위 공식 로고 — 남색 배경에서도 100% 가독 */
function drawLogoBadge(cx, y, w, h){
  var g = ctx;
  var x = Math.round(cx - w / 2);
  // 그림자
  g.fillStyle = 'rgba(0,0,0,0.35)'; rr(g, x + 2, y + 3, w + 2, h, 10); g.fill();
  var grd = g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, '#fffaf0'); grd.addColorStop(1, '#ffeccd');
  rr(g, x, y, w, h, 10); g.fillStyle = '#fff7e8'; g.fill();
  g.fillStyle = grd; rr(g, x + 2, y + 2, w - 4, h - 4, 8); g.fill();
  g.strokeStyle = '#d9b878'; g.lineWidth = 1; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 10); g.stroke();
  // 로고 (부드러운 축소 필요 → 이 부분만 스무딩 ON)
  if (IMG.logo.complete && IMG.logo.naturalWidth){
    var lw = w - 22, lh = lw * 299 / 1029;
    if (lh > h - 8){ lh = h - 8; lw = lh * 1029 / 299; }
    var prev = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(IMG.logo, Math.round(cx - lw / 2), Math.round(y + (h - lh) / 2), Math.round(lw), Math.round(lh));
    g.imageSmoothingEnabled = prev;
  }
}

function drawTitleOverlay(){
  var g = ctx;
  var sy = ovShift();
  var grd = g.createLinearGradient(0, 0, 0, VH);
  if (sy > 0){
    var f = function(y){ return clamp(y / VH, 0, 1); };
    grd.addColorStop(0, 'rgba(3,5,12,0.20)');
    grd.addColorStop(f(sy * 0.62), 'rgba(3,5,12,0.20)');
    grd.addColorStop(f(sy + 6), 'rgba(3,5,12,0.72)');
    grd.addColorStop(f(sy + 150), 'rgba(3,5,12,0.30)');
    grd.addColorStop(f(sy + 200), 'rgba(3,5,12,0.0)');
    grd.addColorStop(f(sy + 270), 'rgba(3,5,12,0.45)');
    grd.addColorStop(1, 'rgba(3,5,12,0.55)');
  } else {
    grd.addColorStop(0, 'rgba(3,5,12,0.55)'); grd.addColorStop(0.42, 'rgba(3,5,12,0.30)');
    grd.addColorStop(0.60, 'rgba(3,5,12,0.0)'); grd.addColorStop(0.80, 'rgba(3,5,12,0.0)'); grd.addColorStop(1, 'rgba(3,5,12,0.5)');
  }
  g.fillStyle = grd; g.fillRect(0, 0, VW, VH);
  g.save(); g.translate(0, sy);

  // 공식 로고 배지
  var bw = Math.min(VW - 40, 304), bh = 76;
  drawLogoBadge(VW / 2, 2, bw, bh);

  // 타이틀
  txt(g, '창립식까지 달려라!', VW / 2, 102, 25, '#ffd23f', '#1c0f00', F_KR, 'center', true);
  txt(g, '2027. 1. 15(금) 18:30 · 선학컨벤션', VW / 2, 124, 11, '#ffe9a8', '#0a0d18', F_KR, 'center', true);
  txt(g, '달빛 아래 촉석루·남강을 따라 달려라!', VW / 2, 139, 10, '#cfe2ff', '#0a0d18', F_KR, 'center', false);

  // 시작 밴드
  g.fillStyle = 'rgba(3,5,12,0.70)'; g.fillRect(0, 147, VW, 54);
  g.fillStyle = '#2a3f68'; g.fillRect(0, 147, VW, 1); g.fillRect(0, 200, VW, 1);
  if ((timeF >> 4) % 2 === 0) txt(g, 'PRESS START', VW / 2, 159, 10, '#ffffff', '#000000', F_EN, 'center', false);
  txt(g, '화면을 탭하거나 START 버튼', VW / 2, 174, 11, '#ffd23f', '#000000', F_KR, 'center', true);
  txt(g, '← → 이동 · JUMP(2단) · ▼ 앉기 · DASH', VW / 2, 189, 9.5, '#cfe2ff', '#000000', F_KR, 'center', false);

  // 기록
  var recStr = '최고 점수 ' + pad6(records.score);
  if (records.time != null) recStr += '  ·  최단 ' + fmtTime(records.time / 1000);
  recStr += '  ·  완주 ' + (records.clears || 0) + '회';
  g.fillStyle = 'rgba(3,5,12,0.72)'; g.fillRect(0, 210, VW, 20);
  txt(g, recStr, VW / 2, 220, 9, '#cfe2ff', '#000000', F_KR, 'center', false);
  g.restore();
}

function drawPauseOverlay(){
  var g = ctx;
  var sy = ovShift();
  g.fillStyle = 'rgba(3,5,12,0.72)'; g.fillRect(0, 0, VW, VH);
  g.save(); g.translate(0, sy);
  txt(g, 'PAUSED', VW / 2, 102, 14, '#ffd23f', '#000', F_EN, 'center', false);
  txt(g, '잠깐 쉬는 중', VW / 2, 130, 20, '#f4f7ff', '#000', F_KR, 'center', true);
  txt(g, 'P / Esc / II 버튼 → 계속', VW / 2, 160, 11, '#cfe2ff', '#000', F_KR, 'center', false);
  g.restore();
}

function drawGameOverOverlay(){
  var g = ctx;
  var sy = ovShift();
  g.fillStyle = 'rgba(20,4,10,0.78)'; g.fillRect(0, 0, VW, VH);
  g.save(); g.translate(0, sy);
  var isTime = gameOverReason === 'time';
  txt(g, isTime ? 'TIME UP!' : 'GAME OVER', VW / 2, 44, 15, '#ff5d6c', '#2a0006', F_EN, 'center', false);
  if (isTime){
    txt(g, '18:30 창립식 시작! 지각이야!', VW / 2, 72, 17, '#ffd23f', '#2a0006', F_KR, 'center', true);
    txt(g, '아쉽다! 식전공연 놓칠 뻔! 다음엔 더 빨리 뛰자', VW / 2, 95, 11, '#ffd7d7', '#2a0006', F_KR, 'center', false);
  } else {
    txt(g, '아쉽다! 식전공연 놓칠 뻔!', VW / 2, 72, 17, '#ffd23f', '#2a0006', F_KR, 'center', true);
    txt(g, '이정표·돌에 부딪혀 기운이 다 빠졌다', VW / 2, 95, 11, '#ffd7d7', '#2a0006', F_KR, 'center', false);
  }
  var x0 = VW / 2 - 128, y0 = 112, w = 256, h = 76;
  g.fillStyle = 'rgba(8,12,24,0.9)'; g.fillRect(x0, y0, w, h);
  g.strokeStyle = '#5a2a34'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  var elapsed = elapsedFrames / 60;
  var distM = Math.max(0, Math.round((arriveX() - player.x) * 0.25));
  var rows = [
    ['점수', pad6(score)],
    ['모은 쌀', riceKg + ' kg'],
    ['도착 지점까지', distM + ' m 남음'],
    ['시각', clockStr(elapsed)]
  ];
  for (var i = 0; i < rows.length; i++){
    var y = y0 + 12 + i * 17;
    txt(g, rows[i][0], x0 + 14, y, 10, '#9fb6dd', null, F_KR, 'left', false);
    txt(g, rows[i][1], x0 + w - 14, y, 9, i === 0 ? '#ffd23f' : '#f4f7ff', null, i === 0 ? F_EN : F_KR, 'right', i === 0);
  }
  txt(g, '아래 [다시 뛰기] 버튼으로 재도전!', VW / 2, 202, 10, '#cfe2ff', '#000', F_KR, 'center', false);
  g.restore();
}

function drawClearOverlay(){
  var g = ctx;
  if (!clearInfo) return;
  var ci = clearInfo;
  var wide = !PORTRAIT;
  var ap = clamp((overT - 8) / 12, 0, 1);        // 0→1 팝 등장
  if (ap <= 0) return;
  var cw = wide ? 296 : Math.min(360, VW - 24);
  var cx0 = wide ? 8 : Math.round(VW / 2 - cw / 2);
  var cy0 = wide ? 6 : 76;
  var ch = 236;
  g.save();
  g.globalAlpha = ap;
  var oyOff = Math.round((1 - ap) * -8);
  g.translate(0, oyOff);

  // 카드
  g.fillStyle = 'rgba(0,0,0,0.4)'; rr(g, cx0 + 2, cy0 + 3, cw, ch, 8); g.fill();
  var grd = g.createLinearGradient(0, cy0, 0, cy0 + ch);
  grd.addColorStop(0, 'rgba(12,22,44,0.95)'); grd.addColorStop(1, 'rgba(6,11,24,0.95)');
  rr(g, cx0, cy0, cw, ch, 8); g.fillStyle = grd; g.fill();
  g.strokeStyle = '#3c5688'; g.lineWidth = 1; rr(g, cx0 + 0.5, cy0 + 0.5, cw - 1, ch - 1, 8); g.stroke();
  g.fillStyle = '#ffd23f';
  g.fillRect(cx0 + 5, cy0 + 5, 4, 4); g.fillRect(cx0 + cw - 9, cy0 + 5, 4, 4);
  g.fillRect(cx0 + 5, cy0 + ch - 9, 4, 4); g.fillRect(cx0 + cw - 9, cy0 + ch - 9, 4, 4);

  // 공식 로고 배지
  var bw = Math.min(cw - 40, 224), bh = 62;
  drawLogoBadge(cx0 + cw / 2, cy0 + 10, bw, bh);

  // 헤드라인
  txt(g, '선학컨벤션 도착! 창립식 참석 완료!', cx0 + cw / 2, cy0 + 86, 12, '#ffd23f', null, F_KR, 'center', true);

  // 스탯
  var rows = [
    ['점수', pad6(ci.finalScore), '#ffd23f', F_EN],
    ['모은 쌀가마 (기부)', ci.riceKg + ' kg', '#ffe9a8', F_KR],
    ['도착 시각', ci.clock + '  세이프!', '#a8e6a1', F_KR],
    ['등급', ci.rank + ' 등급', '#ffd23f', F_KR]
  ];
  for (var i = 0; i < rows.length; i++){
    var y = cy0 + 108 + i * 18;
    txt(g, rows[i][0], cx0 + 16, y, 10, '#9fb6dd', null, F_KR, 'left', false);
    txt(g, rows[i][1], cx0 + cw - 16, y, i === 3 ? 12 : 10, rows[i][2], i === 3 ? '#1c0f00' : null, rows[i][3], 'right', i === 0 || i === 3);
  }
  // 보너스 문구
  var bonusMsg = ci.rank === 'S' ? '이노콰이어 합창단 식전공연 세이프!' :
    (ci.rank === 'A' ? '여유 있게 세이프! 식전공연 볼 만해요!' : '간신히 세이프! 지각 직전이었어요!');
  txt(g, bonusMsg, cx0 + cw / 2, cy0 + 188, 10, '#9be8ff', null, F_KR, 'center', true);
  // 기록
  if (ci.newScore) txt(g, 'NEW RECORD! 최고 점수 갱신!', cx0 + cw / 2, cy0 + 206, 9, ((timeF >> 3) & 1) ? '#ffd23f' : '#fff2b0', null, F_KR, 'center', true);
  else txt(g, '최고 점수 ' + pad6(records.score) + ' · 최단 ' + (records.time != null ? fmtTime(records.time / 1000) : '--:--'), cx0 + cw / 2, cy0 + 206, 9, '#cfe2ff', null, F_KR, 'center', false);
  // 하단 힌트
  txt(g, '↓ 초청장 보기 · 참석 회신 버튼으로 바로 답하기', cx0 + cw / 2, cy0 + 222, 9, '#9fb6dd', null, F_KR, 'center', false);
  g.restore();
}

/* ============================================================
   14. RENDER MAIN
   ============================================================ */
function render(){
  var g = ctx;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, VW, VH);
  var camX = cam.x;

  g.save();
  if (shakeT > 0){
    var m = shakeMag * (shakeT / 22 + 0.3);
    g.translate(Math.round(rand(-m, m)), Math.round(rand(-m, m)));
  }
  if (viewOY > 0) g.drawImage(SKY.canvas, 0, 0);
  drawExtSky(camX);
  drawBandBg(camX);
  drawAmbient(camX);
  g.restore();

  g.save();
  g.translate(-Math.round(camX), viewOY);
  drawUnderground(camX);
  if (state === 'play' || state === 'pause'){
    drawItems();
    drawObstacles();
  }
  drawPlayer();
  drawFloaters();
  g.restore();

  drawWindFX();
  drawConfetti();
  drawAtmosphereFX();
  if (flashA > 0){ g.fillStyle = 'rgba(255,255,255,' + flashA.toFixed(2) + ')'; g.fillRect(0, 0, VW, VH); }

  if (state === 'title'){
    drawTitleOverlay();
  } else {
    if (state !== 'clear') drawHUD();
    drawGustBanner();
    if (state === 'pause') drawPauseOverlay();
    else if (state === 'gameover') drawGameOverOverlay();
    else if (state === 'clear') drawClearOverlay();
  }
}

/* ============================================================
   15. MAIN LOOP & BOOT
   ============================================================ */
buildPrerenders();
resetWorld();
setState('title');
applyLayout();
if (player) player.x = titleHeroX();

var lastT = performance.now();
var acc = 0;
function frame(now){
  requestAnimationFrame(frame);
  var dt = now - lastT;
  lastT = now;
  if (dt > 120) dt = 120;
  acc += dt;
  var guard = 0;
  while (acc >= STEP_MS && guard++ < 5){
    step();
    acc -= STEP_MS;
  }
  if (acc > STEP_MS * 5) acc = 0;
  render();
  AudioSys.bgmUpdate(state);
}
requestAnimationFrame(frame);

/* debug / test hooks (harmless) */
window.__GAECHEOK = {
  start: startGame,
  title: goTitle,
  pause: requestPause,
  step: function(n){ for (var i = 0; i < (n || 1); i++) step(); },
  warp: function(x){ player.x = x; player.y = GROUND_Y; player.vy = 0; player.onGround = true; cam.x = clamp(x - VW * ARRIVE_FRAC, 0, CAM_MAX); },
  arrive: function(){ player.x = arriveX() - 6; cam.x = CAM_MAX; },
  clearNow: function(){ triggerClear(); },
  gameOverNow: function(reason){ triggerGameOver(reason || 'time'); },
  setTime: function(sec){ elapsedFrames = Math.round(sec * 60); },
  setScore: function(s, r, sh){ score = s || 0; if (r != null) riceKg = r; if (sh != null) shield = sh; },
  setHp: function(v){ hp = v; },
  setShield: function(v){ shield = v; },
  setDown: function(on){ input.down = !!on; },
  setRight: function(on){ input.right = !!on; },
  images: function(){ var o = {}; for (var k in IMG) o[k] = [IMG[k].complete, IMG[k].naturalWidth, IMG[k].naturalHeight]; return o; },
  audio: function(){ return AudioSys.debug(); },
  ahead: function(){
    var obsX = null;
    for (var i = 0; i < obstacles.length; i++){ if (obstacles[i].x > player.x - 10){ obsX = obstacles[i].x; break; } }
    var gz = null;
    for (var j = 0; j < LEVEL_GUSTS.length; j++){ if (LEVEL_GUSTS[j].x1 > player.x){ gz = LEVEL_GUSTS[j]; break; } }
    return { obsX: obsX, gust: gz };
  },
  jump: function(){ input.jumpPress = true; input.jump = true; },
  dash: function(){ input.dashPress = true; },
  snapshot: function(){
    return { state: state, vw: VW, vh: VH, viewOY: viewOY, lift: LIFT, groundLift: GROUND_LIFT, portrait: PORTRAIT, fill: FILL,
      camMax: CAM_MAX, wide: document.body.classList.contains('wide'),
      px: Math.round(player.x), py: Math.round(player.y), camx: Math.round(cam.x), arriveX: arriveX(),
      goalAlpha: Math.round(goalAlpha(cam.x) * 100) / 100, score: score, riceKg: riceKg, hp: hp, shield: shield, combo: combo,
      elapsed: Math.round(elapsedFrames / 60 * 100) / 100, clock: clockStr(elapsedFrames / 60), timeBonus: timeBonus,
      wind: wind.mode, overT: overT, clearInfo: clearInfo, gameOverReason: gameOverReason,
      onGround: player.onGround, crouch: player.crouch, dashCd: player.dashCd, dashT: player.dashT,
      timeF: timeF, canvas: [cv.width, cv.height], cssCanvas: (function(){ var r = cv.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()
    };
  }
};

})();
