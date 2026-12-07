// 패링 프로토타입 — 네모 박스로 손맛만 검증한다.
const W = 320, H = 180, GROUND = 140;

// ── 튜닝 값: 손맛은 여기 숫자를 바꿔가며 잡는다 (시간 단위: 초) ──
const T = {
  parryWindow: 0.25,     // 일반 패링 판정 시간
  heavyWindow: 0.14,     // 결정타 패링 판정 시간 (더 좁음)
  parryRecover: 0.18,    // 패링 실패 후 빈틈
  playerSpeed: 70,
  playerHP: 5,
  enemyHP: 3,            // 카운터를 몇 번 넣어야 이기는가
  gaugePerParry: 20,     // 패링 1회당 자세 게이지
  gaugeDecay: 5,         // 초당 게이지 감소
  gaugeDecayDelay: 1.5,  // 마지막 패링 후 감소 시작까지
  gaugeLossOnHit: 15,    // 맞았을 때 게이지 손실
  reach: 40,             // 적 공격 사거리
  hitstopParry: 0.11,
  hitstopCounter: 0.28,
  hitstopHurt: 0.10,
  signal: false,         // 패링 가능한 공격에 노란 섬광 신호를 줄 것인가 (1 키로 전환)
  flashFreeze: 0.05,     // 섬광이 켜지는 순간의 짧은 멈춤
  flashLead: 0.28,       // 공격이 닿기 몇 초 전에 섬광 신호가 켜지는가
  inputBuffer: 0.18,     // 못 누르는 상태(피격, 빈틈)에서 누른 입력을 이 시간 동안 기억했다가 풀리는 즉시 실행
  hurtStun: 0.20,        // 맞았을 때 굳는 시간
  lateGrace: 0.08,       // 맞은 직후 이 시간 안에 눌러도 패링으로 인정 (살짝 늦은 입력 구제)
  dashTime: 0.18,        // 대시 지속 시간 (이 동안 무적)
  dashInvTail: 0.08,     // 대시가 끝난 뒤에도 잠깐 이어지는 무적
  dashSpeed: 230,
  dashCooldown: 0.45,
  focusTime: 2.5,        // 저스트 회피 후 슬로모션 길이 (실제 시간)
  focusSlow: 0.45,       // 슬로모션 중 적의 속도 배율
  focusGaugeMul: 2,      // 슬로모션 중 패링 게이지 배율
};

// 공격 종류. 준비 자세(hold)는 길이가 제각각이지만, 휘두르는 동작(release)은 종류마다 항상 같다.
// → 자세를 얼마나 오래 잡든, 검이 움직이기 시작하면 닿기까지의 시간은 일정하다. 이걸 몸으로 익히는 게임.
const RELEASE = { o: 0.30, t: 0.28, u: 0.30, f: 0.28, j: 0.55, s: 0.34 };   // o 내려치기(느림) / t 찌르기(빠름) / u 패링 불가(보라, 대시로 회피)
// f 연속 찌르기(한 번 준비하고 세 번 찌른다) / j 점프 내려찍기(떨어지는 걸 보고 맞춘다) / s 검기(날아오는 걸 쳐내면 되돌아가 적을 맞힌다)
const O = (h) => ({ k: 'o', h }), Th = (h) => ({ k: 't', h }), U = (h) => ({ k: 'u', h });
const F = (h) => ({ k: 'f', h }), J = (h) => ({ k: 'j', h }), S = (h) => ({ k: 's', h });

// 단계별 공격 패턴. 괄호 안 숫자는 준비 자세를 잡고 있는 시간.
// 첫 타는 0.3~0.45로 자세를 보여주고, 이어지는 타격은 0.08~0.15로 짧게 → "샥, 샥, 샥" 하는 일정한 박자.
// 0.9 이상은 일부러 길게 모으는 엇박 — 모으는 동안 몸을 떤다.
const PATTERNS = [
  [[O(0.45), O(0.15)], [Th(0.45), Th(0.12), Th(0.12)], [O(0.45), Th(0.12), O(0.15)], [O(0.45), U(0.35), O(0.15)], [O(0.95), Th(0.12)],
   [F(0.45)], [J(0.35), O(0.15)], [S(0.45), O(0.50)]],
  [[Th(0.35), Th(0.10), Th(0.10), O(0.15)], [O(0.95), O(0.12), Th(0.10)], [O(0.35), Th(0.10), U(0.35), Th(0.12)], [O(0.35), O(0.12), O(0.90), Th(0.10)], [U(0.40), Th(0.10), Th(0.10)],
   [S(0.35), S(0.20), Th(0.30)], [F(0.35), O(0.12)], [J(0.30), Th(0.10), Th(0.10)], [O(0.35), J(0.15)]],
  [[Th(0.25), Th(0.08), Th(0.08), Th(0.08), O(0.12)], [O(1.00), Th(0.08), O(0.90), Th(0.08)], [U(0.30), Th(0.08), Th(0.08), O(0.12)], [O(0.25), O(0.10), Th(0.90), Th(0.08), Th(0.08)], [O(0.30), Th(0.08), U(0.30), O(0.10), Th(0.08)],
   [S(0.30), J(0.10), F(0.12)], [F(0.25), F(0.15)], [J(0.25), U(0.30), F(0.10)], [S(0.25), S(0.15), S(0.15), J(0.20)]],
];

const sign = (v) => (v < 0 ? -1 : 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── 효과음: 파일 없이 WebAudio로 합성 ──
const Sfx = {
  ctx: null, out: null,
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.5;
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type = 'square', vol = 0.2, slide = null) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, hp = 0, lp = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    let node = src;
    if (hp) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
    if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    node.connect(g); g.connect(this.out);
    src.start(t);
  },
  cue() { this.noise(0.05, 0.3, 3500); this.tone(900, 0.06, 'triangle', 0.14, 1500); },   // 휘두르기 시작: 슉
  swish() { this.noise(0.06, 0.12, 2500); },
  swing() { this.noise(0.10, 0.18, 600, 3000); },
  blip() { this.tone(1500, 0.06, 'sine', 0.15); },
  ting() { this.tone(2400, 0.16, 'sine', 0.30); this.tone(3600, 0.10, 'sine', 0.18); this.noise(0.02, 0.2, 5000); },   // 섬광: 맑고 날카로운 소리
  clang(pitch = 1) {           // 패링 성공: 게이지가 찰수록 음이 높아진다
    this.noise(0.03, 0.4, 3000);
    this.tone(1900 * pitch, 0.18, 'square', 0.12);
    this.tone(2850 * pitch, 0.14, 'triangle', 0.10);
    this.tone(170, 0.12, 'sine', 0.5, 70);   // 묵직한 저음
  },
  bigClang() {                 // 카운터 패링
    this.noise(0.07, 0.6, 1500);
    this.tone(1200, 0.55, 'square', 0.14);
    this.tone(1810, 0.50, 'triangle', 0.12);
    this.tone(80, 0.40, 'sine', 0.6, 35);
  },
  slash() { this.noise(0.18, 0.5, 1200); this.tone(90, 0.30, 'sine', 0.6, 30); },
  hurt() { this.noise(0.15, 0.5, 0, 700); this.tone(140, 0.20, 'sawtooth', 0.25, 60); },
  rage() { this.tone(110, 0.60, 'sawtooth', 0.22, 330); },
  dash() { this.noise(0.12, 0.2, 1500, 6000); },
  focus() { this.tone(1400, 0.5, 'sine', 0.25, 300); this.noise(0.25, 0.15, 0, 900); },
  lowBlip() { this.tone(300, 0.12, 'sawtooth', 0.18, 200); },
  jump() { this.tone(220, 0.18, 'triangle', 0.2, 520); },
  shot() { this.noise(0.14, 0.3, 900, 5000); this.tone(700, 0.14, 'sawtooth', 0.1, 300); },
  warn() { this.tone(700, 0.16, 'square', 0.16, 1400); },
};

const msgEl = document.getElementById('msg');
const setMsg = (s) => { msgEl.textContent = s; };
const showSignal = () => {
  const el = document.getElementById('sig');
  if (el) el.textContent = T.signal ? '켜짐' : '꺼짐';
};
showSignal();

class Duel extends Phaser.Scene {
  create() {
    this.g = this.add.graphics();
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,A,D');
    this.input.keyboard.addCapture('SPACE,LEFT,RIGHT');
    this.input.keyboard.on('keydown', (ev) => {
      if (ev.repeat) return;
      Sfx.init();
      if (ev.code === 'Digit1') { T.signal = !T.signal; showSignal(); return; }
      if (!this.started) { this.start(); return; }
      if (ev.code === 'KeyR') this.reset(true);
      else if (ev.code === 'Space' || ev.code === 'KeyJ' || ev.code === 'KeyK') this.tryParry();
      else if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight' || ev.code === 'KeyL') this.tryDash();
    });
    this.input.on('pointerdown', () => {
      Sfx.init();
      if (!this.started) this.start(); else this.tryParry();
    });
    this.reset(false);
    window.__scene = this; // 디버깅용
  }

  reset(started) {
    this.started = started;
    this.clock = 0; this.freeze = 0; this.focus = 0;
    this.sparks = []; this.rings = []; this.streaks = []; this.ghosts = [];
    this.cine = null; this.over = null; this.pending = null; this.buf = null;
    this.impacts = []; this.arcs = []; this.eghosts = []; this.projs = []; this.whiteT = 0;
    this.p = { x: 110, hp: T.playerHP, state: 'idle', t: 0, parryAt: -9, flash: 0, kx: 0, cd: 0, dashDir: 1, okT: 0, inv: 0 };
    this.e = { x: 215, hp: T.enemyHP, state: 'approach', t: 0, gauge: 0, flash: 0, kx: 0,
               combo: [], ci: 0, wind: 1, lastParry: -9, glinted: false, heavy: false, unb: false, kind: 'o', rel: 0.26, relCue: false, fa: 0, bag: [], bagPhase: -1, stepT: 0, lost: false, multi: 0 };
    const cam = this.cameras.main;
    cam.resetFX(); cam.setZoom(1); cam.centerOn(W / 2, H / 2);
    setMsg(started ? '' : '아무 키나 눌러 시작');
  }

  start() { this.started = true; setMsg(''); }

  // ── 입력 ──
  tryParry() {
    if (!this.started || this.over || this.cine) return;
    const p = this.p;
    if (p.state !== 'idle') { this.buf = { kind: 'parry', t: T.inputBuffer }; return; }   // 지금은 못 누르지만 입력은 기억해 둔다
    const gq = this.projs.find((q) => q.grace > 0);
    if (gq) { this.reflect(gq); return; }
    if (this.pending && !this.e.unb) {   // 살짝 늦게 눌렀지만 인정
      const h = this.pending.heavy; this.pending = null;
      if (h) this.counter(); else this.deflect();
      return;
    }
    p.state = 'parry'; p.parryAt = this.clock;
    Sfx.swish();
  }

  tryDash() {
    if (!this.started || this.over || this.cine) return;
    const p = this.p, k = this.keys;
    if (p.state !== 'idle' || p.cd > 0) { this.buf = { kind: 'dash', t: T.inputBuffer }; return; }
    const mv = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    p.dashDir = mv !== 0 ? mv : -sign(this.e.x - p.x);   // 방향키가 없으면 뒤로
    p.state = 'dash'; p.t = T.dashTime; p.cd = T.dashTime + T.dashCooldown;
    p.inv = T.dashTime + T.dashInvTail;
    if (this.e.state === 'windup') this.e.lost = true;
    Sfx.dash();
    if (this.pending) { const h = this.pending.heavy; this.pending = null; this.dodge(h); }
  }

  // ── 메인 루프 ──
  update(_time, deltaMs) {
    const real = Math.min(deltaMs / 1000, 0.05);
    if (this.started && !this.over) {
      if (this.cine) this.updateCine(real);
      this.whiteT = Math.max(0, this.whiteT - real);
      if (this.buf) {                 // 기억해 둔 입력: 움직일 수 있게 되는 즉시 실행
        this.buf.t -= real;
        if (this.buf.t <= 0) this.buf = null;
        else if (this.p.state === 'idle' && this.freeze <= 0 && !(this.buf.kind === 'dash' && this.p.cd > 0)) {
          const k = this.buf.kind; this.buf = null;
          if (k === 'parry') this.tryParry(); else this.tryDash();
        }
      }
      if (this.pending) {             // 늦은 입력 구제 시간이 지나면 그때 맞는다
        this.pending.t -= real;
        if (this.pending.t <= 0) { const h = this.pending.heavy; this.pending = null; this.hurt(h); }
      }
      if (this.freeze > 0) {          // 히트스톱: 게임 로직을 통째로 멈춘다
        this.freeze -= real;
      } else {
        // 슬로모션: 카운터 연출 중에는 전부 느려지고,
        // 저스트 회피 후에는 적만 느려지고 플레이어는 평소 속도로 움직인다
        if (this.focus > 0) this.focus -= real;
        const slow = this.cine ? 0.25 : (this.focus > 0 ? T.focusSlow : 1);
        const dt = real * slow;
        this.clock += dt;
        this.updatePlayer(this.cine ? dt : real);
        this.updateEnemy(dt);
        this.updateProjs(dt);
        this.updateFx(dt);
      }
    } else {
      this.updateFx(real);
    }
    this.draw();
  }

  updatePlayer(dt) {
    const p = this.p;
    p.flash = Math.max(0, p.flash - dt);
    p.x += p.kx * dt; p.kx *= Math.exp(-8 * dt);
    p.cd = Math.max(0, p.cd - dt);
    p.inv = Math.max(0, p.inv - dt);
    p.okT = Math.max(0, p.okT - dt);
    if (p.state === 'dash') {
      p.x += p.dashDir * T.dashSpeed * dt;
      this.ghosts.push({ x: p.x, life: 0.18, max: 0.18 });
      p.t -= dt;
      if (p.t <= 0) p.state = 'idle';
    } else if (p.state === 'idle') {
      const k = this.keys;
      const mv = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
      p.x += mv * T.playerSpeed * dt;
    } else if (p.state === 'parry') {
      if (this.clock - p.parryAt > T.parryWindow) { p.state = 'recover'; p.t = T.parryRecover; }
    } else if (p.state === 'recover' || p.state === 'hurt') {
      p.t -= dt;
      if (p.t <= 0) p.state = 'idle';
    }
    p.x = clamp(p.x, 14, W - 14);
  }

  updateEnemy(dt) {
    const e = this.e, p = this.p;
    e.flash = Math.max(0, e.flash - dt);
    e.x += e.kx * dt; e.kx *= Math.exp(-8 * dt);
    e.x = clamp(e.x, 14, W - 14);
    const dir = sign(p.x - e.x), dist = Math.abs(p.x - e.x);
    const calm = () => {
      if (this.clock - e.lastParry > T.gaugeDecayDelay) e.gauge = Math.max(0, e.gauge - T.gaugeDecay * dt);
    };
    switch (e.state) {
      case 'approach':   // 기어오지 않고 짧게 끊어 뛰며 공격 거리(조금 떨어진 곳)를 잡는다
        calm();
        e.stepT -= dt;
        if (dist > 72) { if (e.stepT <= 0) { e.kx = dir * 190; e.stepT = 0.26; } }
        else if (dist < 44) { if (e.stepT <= 0) { e.kx = -dir * 170; e.stepT = 0.26; } }
        else { e.state = 'idle'; e.t = 0.25 + Math.random() * 0.45; }
        break;
      case 'idle':
        calm();
        e.t -= dt;
        e.stepT -= dt;
        if (e.stepT <= 0) { e.kx = (Math.random() < 0.5 ? -1 : 1) * 70; e.stepT = 0.3; }   // 제자리에서 잔발
        if (dist > 88 || dist < 34) e.state = 'approach';
        else if (e.t <= 0) {
          const phase = clamp(T.enemyHP - e.hp, 0, PATTERNS.length - 1);
          // 패턴을 섞어서 하나씩 꺼낸다 → 한 바퀴 안에 모든 패턴을 한 번씩 본다
          if (e.bagPhase !== phase || e.bag.length === 0) {
            e.bag = PATTERNS[phase].slice().sort(() => Math.random() - 0.5); e.bagPhase = phase;
          }
          e.combo = e.bag.pop(); e.ci = -1;
          this.nextStrike();
        }
        break;
      case 'windup':
        e.t -= dt;
        // 공격하면서 이동한다: 자세를 잡는 동안은 거의 제자리에 있다가, 휘두르는 순간 거리를 한 번에 좁히며 파고든다.
        // 걸어서는 못 벗어난다. 대시로 피하면(lost) 조준을 잃고 제자리에서 짧게만 내지른다.
        {
          // 검기는 제자리에서 쏜다. 점프는 뛰는 내내 날아오고, 나머지는 휘두르는 순간에만 파고든다.
          const mv = e.kind === 's' ? 0 : (e.kind === 'j' ? 1 : 0.65), stop = e.kind === 'j' ? 22 : 26;
          if (mv > 0 && e.t <= e.rel * mv) {
            const v = e.lost ? 150 : Math.min(450, (dist - stop) / Math.max(e.t, 0.016));
            if (e.lost || dist > stop) {
              e.x += dir * v * dt;
              this.eghosts.push({ x: e.x, life: 0.12, max: 0.12, air: this.airOf(e) });   // 돌진 잔상
            }
          } else if (!e.lost && dist > 60 && e.kind !== 's') e.x += dir * 60 * dt;
        }
        if (e.glinted) e.fa += dt;
        if (!e.relCue && e.t <= e.rel) {       // 휘두르기 시작: 신호가 꺼져 있으면 바람 가르는 소리만 난다
          e.relCue = true;
          if (e.kind === 'j') Sfx.jump(); else if (!e.unb && !T.signal) Sfx.cue();
        }
        // 색 섬광: 패링 불가 공격은 항상, 일반 공격은 신호를 켰을 때만
        if (!e.glinted && (e.unb || T.signal) && e.t < T.flashLead) {
          e.glinted = true; e.fa = 0;
          this.freeze = T.flashFreeze;
          if (e.unb) Sfx.lowBlip(); else Sfx.ting();
        }
        if (e.t <= 0) this.strike(false);
        break;
      case 'strike':
        e.t -= dt;
        if (e.t <= 0) this.afterHit();
        break;
      case 'flurry':     // 연속 찌르기의 다음 타: 짧게 당겼다가 바로 다시 찌른다
        e.t -= dt;
        if (!e.lost && dist > 26) e.x += dir * Math.min(450, (dist - 26) / Math.max(e.t, 0.016)) * dt;
        if (e.t <= 0) this.strike(false);
        break;
      case 'deflected':
        e.t -= dt;
        if (e.t <= 0) {
          if (e.gauge >= 100) {       // 자세가 무너짐 → 물러났다가 결정타
            e.state = 'enrage'; e.t = 0.7; e.kx = -dir * 150; e.multi = 0; this.projs = [];
            Sfx.rage();
          } else this.afterHit();
        }
        break;
      case 'enrage':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'heavy'; e.t = 0.9; e.wind = 0.9; e.glinted = false; }
        break;
      case 'heavy':
        e.t -= dt;
        if (!e.glinted && e.t < 0.2) { e.glinted = true; Sfx.warn(); }
        if (e.t <= 0) this.strike(true);
        break;
      case 'recover':
        calm();
        e.t -= dt;
        if (e.t <= 0) e.state = 'approach';
        break;
      case 'down':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'recover'; e.t = 0.6; e.kx = -dir * 170; }
        break;
      // 'broken', 'dead': 연출이 제어한다
    }
  }

  afterHit() {
    const e = this.e;
    if (e.multi > 0) { e.multi--; e.state = 'flurry'; e.t = 0.10; }
    else this.nextStrike();
  }

  airOf(e) {   // 점프 중 떠 있는 높이
    if (e.state !== 'windup' || e.kind !== 'j' || e.t > e.rel) return 0;
    return Math.sin((1 - e.t / e.rel) * Math.PI) * 34;
  }

  nextStrike() {
    const e = this.e;
    e.ci++;
    if (e.ci < e.combo.length) {
      const c = e.combo[e.ci];
      e.kind = c.k; e.unb = c.k === 'u'; e.rel = RELEASE[c.k];
      e.state = 'windup'; e.t = e.wind = c.h + e.rel;
      e.glinted = false; e.relCue = false; e.fa = 0; e.lost = false;
      e.multi = c.k === 'f' ? 2 : 0;
      if (c.k === 's') e.kx = -sign(this.p.x - e.x) * 260;   // 검기를 쏘기 전에 뒤로 물러나 거리를 벌린다
    } else {   // 연속 공격이 끝나면 뒤로 뛰어 물러난다
      e.state = 'recover'; e.t = 0.55; e.kx = -sign(this.p.x - e.x) * 220;
    }
  }

  // 공격이 닿는 순간: 패링 중이면 튕겨내고, 아니면 맞는다
  strike(heavy) {
    const e = this.e, p = this.p;
    const dir = sign(p.x - e.x);
    if (!heavy && e.kind === 's') {
      e.state = 'strike'; e.t = 0.12; e.heavy = false;
      this.projs.push({ x: e.x + dir * 12, dir, v: 170, back: false, grace: 0, dodged: false });
      Sfx.shot();
      return;
    }
    if (!heavy && e.kind === 'j') { this.burst(e.x, GROUND - 2, 10, 70, 0x94b0c2); this.cameras.main.shake(80, 0.006); }   // 착지
    if (heavy) {
      e.multi = 0;                      // 결정타는 한 번에 거리를 좁힌다
      const from = e.x;
      e.x = clamp(p.x - dir * 24, 14, W - 14);
      this.streaks.push({ x1: from, y1: GROUND - 13, x2: e.x, y2: GROUND - 13, life: 0.2, max: 0.2, col: 0xff0044, w: 10 });
      e.combo = []; e.ci = 0;
    }
    e.state = 'strike'; e.t = 0.12; e.heavy = heavy;
    this.arcs.push({ x: e.x + dir * 6, dir, kind: !heavy && (e.kind === 't' || e.kind === 'f') ? 't' : 'o', life: 0.1, max: 0.1,
                     col: heavy ? 0xff0044 : (e.kind === 'u' ? 0xc59bff : 0xffffff) });
    if (heavy) { e.unb = false; e.kind = 'o'; }
    Sfx.swing();
    const gap = Math.abs(p.x - e.x);
    // 닿는 순간 대시 중 = 저스트 회피. 대시로 막 벗어난 거리까지는 인정한다
    if (p.inv > 0 && gap <= T.reach + T.dashSpeed * T.dashTime) { this.dodge(heavy); return; }
    if (gap > T.reach) return;                   // 헛침: 미리 걸어서 멀어진 건 보상이 없다
    const since = this.clock - p.parryAt;
    const ok = !e.unb && p.state === 'parry' && since <= (heavy ? T.heavyWindow : T.parryWindow);
    if (!ok) {
      if (p.state === 'idle') this.pending = { heavy, t: T.lateGrace };
      else this.hurt(heavy);
    }
    else if (heavy) this.counter();
    else this.deflect();
  }

  updateProjs(dt) {
    const p = this.p, e = this.e;
    for (const q of this.projs) {
      if (q.grace > 0) {                      // 닿았지만 아직 늦은 패링을 기다리는 중
        q.grace -= dt;
        if (q.grace <= 0) { q.dead = true; this.hurt(false); }
        continue;
      }
      q.x += q.dir * q.v * dt;
      if (!q.back && !q.dodged && Math.abs(q.x - p.x) < 8) {
        if (p.inv > 0) { q.dodged = true; this.dodge(false); }
        else if (p.state === 'parry' && this.clock - p.parryAt <= T.parryWindow) this.reflect(q);
        else if (p.state === 'idle') q.grace = T.lateGrace;
        else { q.dead = true; this.hurt(false); }
      } else if (q.back && Math.abs(q.x - e.x) < 10) {
        q.dead = true; this.projHitsEnemy(q);
      }
      if (q.x < -20 || q.x > W + 20) q.dead = true;
    }
    this.projs = this.projs.filter((q) => !q.dead);
  }

  // 검기를 쳐냈다: 되돌아가 적을 맞힌다
  reflect(q) {
    const p = this.p;
    p.state = 'idle'; p.okT = 0.2;
    q.back = true; q.dir = -q.dir; q.v = 380; q.grace = 0;
    this.freeze = 0.09; this.whiteT = 0.07;
    this.cameras.main.shake(100, 0.01);
    this.impacts.push({ x: q.x, y: GROUND - 15, life: 0.14, max: 0.14, size: 14 });
    this.burst(q.x, GROUND - 15, 12, 130, 0xffffff);
    Sfx.clang(1.25);
  }

  projHitsEnemy(q) {
    const e = this.e;
    if (e.state === 'down' || e.state === 'dead' || e.state === 'broken') return;
    e.gauge = Math.min(100, e.gauge + 30);
    e.lastParry = this.clock; e.flash = 0.14; e.kx = q.dir * 120;
    this.freeze = 0.08;
    this.cameras.main.shake(100, 0.01);
    this.burst(e.x, GROUND - 15, 14, 130, 0xffcd75);
    Sfx.clang(0.7);
    // 맞으면 하던 공격이 끊기고 비틀거린다 (결정타 준비 중일 때는 끊기지 않는다)
    if (e.state !== 'enrage' && e.state !== 'heavy') { e.state = 'deflected'; e.t = 0.3; e.multi = 0; }
  }

  // 저스트 회피: 적만 느려진다. 느려진 공격은 패링하기 쉽고 게이지도 더 쌓인다
  dodge(heavy) {
    const e = this.e, p = this.p;
    this.rings.push({ x: p.x, y: GROUND - 10, r: 4, vr: 140, life: 0.3, max: 0.3, col: 0x9fe3ff });
    if (heavy) { e.gauge = 50; return; }   // 결정타는 피할 수 있지만 카운터 기회를 잃는다
    this.focus = T.focusTime;
    this.freeze = 0.05;
    Sfx.focus();
  }

  deflect() {
    const e = this.e, p = this.p, pd = sign(p.x - e.x);
    p.state = 'idle';                 // 성공하면 빈틈 없이 다음 패링 가능
    p.okT = 0.2;                      // 성공 포즈
    p.kx = pd * 40; e.kx = -pd * 150; // 적이 확실하게 밀려난다
    e.state = 'deflected'; e.t = 0.12; e.flash = 0.10;
    e.gauge = Math.min(100, e.gauge + T.gaugePerParry * (this.focus > 0 ? T.focusGaugeMul : 1));
    e.lastParry = this.clock;
    this.freeze = T.hitstopParry;
    const cam = this.cameras.main;
    cam.shake(110, 0.012);
    cam.setZoom(1.06); cam.zoomTo(1, 140);   // 순간 줌 펀치
    this.whiteT = 0.07;                      // 화면 전체가 한순간 번쩍
    const cx = p.x - pd * 12, cy = GROUND - 15;
    this.impacts.push({ x: cx, y: cy, life: 0.14, max: 0.14, size: 16 });
    this.rings.push({ x: cx, y: cy, r: 3, vr: 200, life: 0.18, max: 0.18, col: 0xffffff });
    this.burst(cx, cy, 16, 150, 0xffffff);
    this.burst(cx, cy, 10, 90, 0xffcd75);
    Sfx.clang(1 + e.gauge / 250);
    if (e.gauge >= 100) this.rings.push({ x: e.x, y: GROUND - 13, r: 6, vr: 160, life: 0.3, max: 0.3, col: 0xffcd75 });
  }

  hurt(heavy) {
    const e = this.e, p = this.p, pd = sign(p.x - e.x);
    p.hp -= heavy ? 2 : 1;
    p.state = 'hurt'; p.t = T.hurtStun; p.flash = 0.2; p.kx = pd * (heavy ? 240 : 130);
    e.gauge = heavy ? 50 : Math.max(0, e.gauge - T.gaugeLossOnHit);
    this.freeze = T.hitstopHurt;
    this.cameras.main.shake(140, heavy ? 0.02 : 0.012);
    this.burst(p.x, GROUND - 10, 8, 90, 0xff5555);
    Sfx.hurt();
    if (p.hp <= 0) { this.over = 'lose'; setMsg('패배\nR 키로 재시작'); }
  }

  // 결정타를 패링했다 → 카운터 연출 시작
  counter() {
    const e = this.e, p = this.p, pd = sign(p.x - e.x);
    p.state = 'counter'; e.state = 'broken'; e.flash = 0.15; this.projs = [];
    p.kx = 0; e.kx = -pd * 60;
    this.freeze = T.hitstopCounter;
    this.focus = 0;
    this.cine = { t: 0, step: 0 };
    const cam = this.cameras.main, cx = (p.x + e.x) / 2, cy = GROUND - 15;
    cam.shake(220, 0.02);
    cam.flash(140, 255, 255, 255);
    cam.zoomTo(1.35, 120);
    cam.pan(cx, GROUND - 28, 120);
    this.impacts.push({ x: cx, y: cy, life: 0.3, max: 0.3, size: 30 });
    this.burst(cx, cy, 28, 170, 0xffffff);
    this.burst(cx, cy, 14, 110, 0xffcd75);
    this.rings.push({ x: cx, y: cy, r: 4, vr: 260, life: 0.35, max: 0.35, col: 0xffffff });
    Sfx.bigClang();
  }

  updateCine(real) {
    const c = this.cine, e = this.e, p = this.p, cam = this.cameras.main;
    c.t += real;
    if (c.step === 0 && c.t >= T.hitstopCounter + 0.4) {
      c.step = 1;                     // 적을 베고 지나간다
      const pd = sign(p.x - e.x), from = p.x;
      p.x = clamp(e.x - pd * 26, 14, W - 14);
      this.streaks.push({ x1: from, y1: GROUND - 12, x2: p.x, y2: GROUND - 12, life: 0.3, max: 0.3, col: 0xffffff, w: 3 });
      e.hp--; e.gauge = 0; e.flash = 0.2;
      e.state = 'down'; e.t = 1.8; e.kx = 0;
      this.freeze = 0.14;
      cam.shake(160, 0.018);
      this.burst(e.x, GROUND - 13, 20, 150, 0xff5555);
      Sfx.slash();
    } else if (c.step === 1 && c.t >= T.hitstopCounter + 1.2) {
      this.cine = null;
      p.state = 'idle';
      cam.zoomTo(1, 250);
      cam.pan(W / 2, H / 2, 250);
      if (e.hp <= 0) { e.state = 'dead'; this.over = 'win'; setMsg('승리!\nR 키로 재시작'); }
    }
  }

  // ── 이펙트 ──
  burst(x, y, n, speed, col) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      const life = 0.15 + Math.random() * 0.25;
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life, max: life, col });
    }
  }

  updateFx(dt) {
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt; s.life -= dt; }
    for (const r of this.rings) { r.r += r.vr * dt; r.life -= dt; }
    for (const s of this.streaks) s.life -= dt;
    for (const s of this.ghosts) s.life -= dt;
    for (const s of this.impacts) s.life -= dt;
    for (const s of this.arcs) s.life -= dt;
    for (const s of this.eghosts) s.life -= dt;
    this.eghosts = this.eghosts.filter((s) => s.life > 0);
    this.arcs = this.arcs.filter((s) => s.life > 0);
    this.impacts = this.impacts.filter((s) => s.life > 0);
    this.ghosts = this.ghosts.filter((s) => s.life > 0);
    this.sparks = this.sparks.filter((s) => s.life > 0);
    this.rings = this.rings.filter((r) => r.life > 0);
    this.streaks = this.streaks.filter((s) => s.life > 0);
  }

  // ── 그리기: 전부 네모와 선 ──
  draw() {
    const g = this.g, p = this.p, e = this.e;
    g.clear();
    g.fillStyle(0x1a1c2c).fillRect(-100, -80, W + 200, H + 160);
    g.fillStyle(0x23263a);
    for (let i = 0; i < 6; i++) g.fillRect(20 + i * 56, 40, 10, GROUND - 40);
    g.fillStyle(0x333c57).fillRect(-100, GROUND, W + 200, H);
    g.fillStyle(0x566c86).fillRect(-100, GROUND, W + 200, 1);

    if (e.state === 'windup' && e.glinted) {   // 섬광 동안 배경이 어두워져 색이 도드라진다
      g.fillStyle(0x000000, 0.35).fillRect(-100, -80, W + 200, H + 160);
    }
    for (const s of this.streaks) {
      g.lineStyle(s.w, s.col, s.life / s.max).lineBetween(s.x1, s.y1, s.x2, s.y2);
    }
    for (const s of this.ghosts) g.fillStyle(0x9fe3ff, 0.45 * s.life / s.max).fillRect(Math.round(s.x - 7), GROUND - 16, 14, 16);
    for (const s of this.eghosts) g.fillStyle(0xb13e53, 0.35 * s.life / s.max).fillRect(Math.round(s.x - 7), GROUND - 26 - (s.air || 0), 14, 26);
    this.drawEnemy(g, e, p);
    for (const q of this.projs) {         // 검기: 초승달 모양. 쳐내면 노랗게 변해 되돌아간다
      const c = q.back ? 0xffe14a : 0x73eff7, y = GROUND - 15;
      g.lineStyle(2, c);
      g.beginPath();
      if (q.dir > 0) g.arc(q.x - 6, y, 9, -1.1, 1.1, false); else g.arc(q.x + 6, y, 9, Math.PI + 1.1, Math.PI - 1.1, true);
      g.strokePath();
      g.fillStyle(c, 0.35).fillRect(Math.round(q.x - q.dir * 14), y - 1, 10, 2);
    }
    for (const a of this.arcs) {          // 베는 궤적: 공격이 "나갔다"는 게 눈에 남는다
      g.lineStyle(3, a.col, a.life / a.max);
      if (a.kind === 't') g.lineBetween(a.x, GROUND - 15, a.x + a.dir * 36, GROUND - 15);
      else {
        g.beginPath();
        if (a.dir > 0) g.arc(a.x, GROUND - 15, 24, -1.9, 0.5, false);
        else g.arc(a.x, GROUND - 15, 24, Math.PI + 1.9, Math.PI - 0.5, true);
        g.strokePath();
      }
    }
    this.drawPlayer(g, p, e);
    for (const r of this.rings) g.lineStyle(1, r.col, r.life / r.max).strokeCircle(r.x, r.y, r.r);
    for (const s of this.sparks) {
      g.fillStyle(s.col, Math.min(1, (s.life / s.max) * 1.5)).fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }

    for (const s of this.impacts) {       // 충돌 지점의 별 모양 섬광 (히트스톱 동안 그대로 멈춰 보인다)
      const k = s.life / s.max, a = s.size * (0.5 + 0.5 * k), b = a * 0.55;
      g.lineStyle(2, 0xffffff, 1)
        .lineBetween(s.x - a, s.y, s.x + a, s.y).lineBetween(s.x, s.y - a, s.x, s.y + a);
      g.lineStyle(1, 0xffcd75, 1)
        .lineBetween(s.x - b, s.y - b, s.x + b, s.y + b).lineBetween(s.x - b, s.y + b, s.x + b, s.y - b);
    }
    if (this.whiteT > 0) g.fillStyle(0xffffff, 0.35 * this.whiteT / 0.07).fillRect(-100, -80, W + 200, H + 160);
    if (this.focus > 0 && !this.cine) {   // 슬로모션 중 화면이 푸르게 물든다
      g.fillStyle(0x3b5dc9, 0.22 * Math.min(1, this.focus / 0.3)).fillRect(-100, -80, W + 200, H + 160);
    }

    // 체력 표시
    for (let i = 0; i < T.playerHP; i++) {
      g.fillStyle(i < p.hp ? 0x41a6f6 : 0x29366f).fillRect(8 + i * 8, 8, 6, 6);
    }
    for (let i = 0; i < T.enemyHP; i++) {
      g.fillStyle(i < e.hp ? 0xb13e53 : 0x5d275d).fillRect(W - 14 - i * 8, 8, 6, 6);
    }
  }

  drawPlayer(g, p, e) {
    const fd = sign(e.x - p.x), top = GROUND - 20;
    let col = 0x41a6f6;
    if (p.state === 'recover') col = 0x2a5f8f;      // 빈틈일 때 어두워진다
    if (p.state === 'parry') col = 0x9fe3ff;
    if (p.okT > 0) col = 0xfff2a8;
    if (p.flash > 0) col = 0xff5555;
    if (p.state === 'dash') {             // 대시: 낮고 넓게 찌그러진다
      g.fillStyle(0x9fe3ff).fillRect(Math.round(p.x - 8), GROUND - 14, 16, 14);
      return;
    }
    g.fillStyle(col).fillRect(Math.round(p.x - 6), top, 12, 20);
    g.fillStyle(0x1a1c2c).fillRect(Math.round(p.x + fd * 2 - 1), top + 4, 3, 2); // 눈
    const hx = p.x + fd * 6, hy = GROUND - 11;
    if (p.okT > 0 && p.state === 'idle') {   // 성공: 검을 크게 쳐올린 자세
      g.lineStyle(2, 0xffffff).lineBetween(hx, hy, hx + fd * 9, hy - 16);
    } else if (p.state === 'parry') {
      g.lineStyle(2, 0xffffff).lineBetween(p.x + fd * 10, GROUND - 25, p.x + fd * 10, GROUND - 3);
    } else {
      let tx = fd * 11, ty = 3;
      if (p.state === 'recover') { tx = fd * 4; ty = 10; }
      if (p.state === 'hurt') { tx = -fd * 6; ty = -8; }
      if (p.state === 'counter') { tx = fd * 14; ty = -7; }
      g.lineStyle(1, 0xdfe7f2).lineBetween(hx, hy, hx + tx, hy + ty);
    }
  }

  drawEnemy(g, e, p) {
    const fd = sign(p.x - e.x);
    if (e.state === 'down' || e.state === 'dead') {
      g.fillStyle(e.flash > 0 ? 0xffffff : (e.state === 'dead' ? 0x5d275d : 0x8a3044));
      g.fillRect(Math.round(e.x - 13), GROUND - 10, 26, 10);
      return;
    }
    let col = 0xb13e53, lean = 0, ang = 0.5, len = 18, bladeCol = 0xdfe7f2, bladeW = 1, jx = 0, hand = 0, squash = 0, twin = false;
    const air = this.airOf(e);
    // 섬광 신호: 노랑 = 패링, 보라 = 대시, 빨강 = 결정타. 페이크는 켜지지 않는다
    const flashOn = (e.state === 'windup' && e.glinted) || (e.state === 'heavy' && e.t < 0.2);
    const flashCol = e.state === 'heavy' ? 0xffffff : (e.unb ? 0xc59bff : 0xffe14a);
    if (e.state === 'windup') {
      const hold = Math.max(0.01, e.wind - e.rel);
      const kh = clamp((e.wind - e.t) / Math.min(0.18, hold), 0, 1);   // 준비 자세로 들어가는 정도
      const kr = e.t <= e.rel ? 1 - e.t / e.rel : 0;                   // 휘두르기 진행 (0 → 1, 1에서 닿는다)
      // 휘두르기는 두 박으로 나뉜다: 앞 35%는 뒤로 한 번 더 움찔(이게 "지금 온다"는 신호),
      // 나머지는 점점 빨라지며 한 번에 끊어 친다. 느릿하게 내려오는 구간이 없다.
      const tell = kr > 0 ? Math.min(1, kr / 0.35) : 0;
      const sw = kr > 0.35 ? Math.pow((kr - 0.35) / 0.65, 2.5) : 0;
      if (e.kind === 't' || e.kind === 'f') {   // 찌르기: 검을 수평으로 뒤로 당겼다가 내지른다
        ang = lerp(0.5, 0, kh); hand = lerp(0, -8, kh) - 3 * tell + 15 * sw; lean = lerp(0, -4, kh) - 2 * tell + 11 * sw;
        twin = e.kind === 'f';   // 연속 찌르기는 검이 두 겹으로 보인다
      } else if (e.kind === 'j') {              // 점프 내려찍기: 웅크렸다가 뛰어올라 떨어지며 찍는다
        squash = kr > 0 ? 0 : 6 * kh;
        ang = kr > 0.7 ? lerp(-2.2, 0.3, (kr - 0.7) / 0.3) : lerp(0.5, -2.2, Math.max(kh, tell));
        lean = kr > 0 ? 3 : -2 * kh;
      } else if (e.kind === 's') {              // 검기: 검을 뒤로 낮게 뺐다가 올려 벤다
        ang = lerp(lerp(0.5, 2.6, kh) + 0.3 * tell, -0.6, sw); lean = lerp(0, -3, kh) + 4 * sw;
        bladeCol = 0x73eff7;
      } else {                                  // 내려치기: 머리 위로 들었다가 내려친다
        ang = lerp(lerp(0.5, -2.2, kh) - 0.35 * tell, 0.3, sw); lean = lerp(0, -3, kh) - 2 * tell + 9 * sw;
      }
      if (kr > 0 && kr < 0.35) { bladeCol = 0xffffff; bladeW = 2; }     // 움찔하는 순간 날이 번뜩인다
      if (kr === 0 && hold >= 0.7 && e.wind - e.t > 0.35) jx = Math.random() * 2 - 1;   // 길게 모으는 중: 떤다
      if (e.unb) { col = 0x7b4fd6; bladeCol = 0xc59bff; bladeW = 2; }   // 패링 불가: 보라색
      else if (flashOn) { bladeCol = 0xffe14a; bladeW = 2; }
    } else if (e.state === 'strike') {
      if (e.kind === 't' || e.kind === 'f') { lean = 5; ang = 0; hand = 4; twin = e.kind === 'f'; }
      else if (e.kind === 's' && !e.heavy) { lean = 2; ang = -0.6; }
      else { lean = 4; ang = 0.3; }
      if (e.heavy) { bladeCol = 0xff0044; bladeW = 2; len = 22; }
      else if (e.unb) { col = 0x7b4fd6; bladeCol = 0xc59bff; bladeW = 2; }
    } else if (e.state === 'flurry') { ang = 0; hand = -7; lean = -3; twin = true;
    } else if (e.state === 'deflected') { lean = -4; ang = -2.7; }
    else if (e.state === 'broken') { lean = -6; ang = -3.0; }
    else if (e.state === 'enrage') { col = 0xef7d57; ang = -1.4; jx = Math.random() * 2 - 1; }
    else if (e.state === 'heavy') {
      col = 0xff0044; lean = -3; ang = -2.4; len = 22; bladeCol = 0xff0044; bladeW = 2;
      jx = Math.random() * 2 - 1;
      // 줄어드는 원: 적에게 닿는 순간이 패링 타이밍
      g.lineStyle(1, 0xff0044, 0.9).strokeCircle(e.x, GROUND - 13, 13 + e.t * 55);
    }
    const pop = e.state === 'windup' ? Math.max(0, 1 - e.fa / 0.12) : 0;   // 섬광이 터진 직후 1 → 0
    if (flashOn && pop > 0.4) col = flashCol;      // 켜지는 순간 몸 전체가 물든다
    if (e.flash > 0) col = 0xffffff;
    const lift = Math.min(3, Math.floor(Math.abs(e.kx) / 50));   // 뛸 때 살짝 뜬다
    const bx = e.x + fd * lean + jx, top = GROUND - 26 - lift - air + squash;
    if (air > 0) g.fillStyle(0x000000, 0.4).fillRect(Math.round(e.x - 6), GROUND - 1, 12, 2);   // 그림자: 떨어질 자리
    g.fillStyle(col).fillRect(Math.round(bx - 7), top, 14, 26 - squash);
    if (flashOn) g.lineStyle(1, flashCol).strokeRect(Math.round(bx - 8) - 0.5, top - 1.5, 17, 28);
    g.fillStyle(0x1a1c2c).fillRect(Math.round(bx + fd * 2 - 1), top + 5, 3, 2);
    const hx = bx + fd * (7 + hand), hy = GROUND - 15 - lift - air;
    const tx = hx + fd * Math.cos(ang) * len, ty = hy + Math.sin(ang) * len;
    g.lineStyle(bladeW, bladeCol).lineBetween(hx, hy, tx, ty);
    if (twin) g.lineStyle(1, bladeCol).lineBetween(hx, hy - 4, tx, ty - 4);
    // 공격 직전 번쩍임
    if (flashOn) {
      const s = 6 + 14 * pop, d = s * 0.5;         // 크게 터졌다가 줄어드는 별
      g.lineStyle(2, flashCol)
        .lineBetween(tx - s, ty, tx + s, ty).lineBetween(tx, ty - s, tx, ty + s);
      g.lineStyle(1, 0xffffff)
        .lineBetween(tx - d, ty - d, tx + d, ty + d).lineBetween(tx - d, ty + d, tx + d, ty - d);
      if (e.state === 'windup' && e.fa < 0.2) {    // 검 끝에서 퍼지는 고리
        g.lineStyle(2, flashCol, 1 - e.fa / 0.2).strokeCircle(tx, ty, 4 + e.fa * 140);
      }
    }
    // 자세 게이지
    if (e.gauge > 0 || e.state === 'enrage' || e.state === 'heavy') {
      const full = e.gauge >= 100;
      g.fillStyle(0x000000, 0.6).fillRect(Math.round(e.x - 16), top - 8, 32, 4);
      g.fillStyle(full ? 0xff0044 : 0xffcd75).fillRect(Math.round(e.x - 15), top - 7, Math.round(30 * e.gauge / 100), 2);
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1a1c2c',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
  scene: Duel,
});
