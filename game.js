// 패링 프로토타입 — 네모 박스로 손맛만 검증한다.
const W = 320, H = 180, GROUND = 140;

// ── 튜닝 값: 손맛은 여기 숫자를 바꿔가며 잡는다 (시간 단위: 초) ──
const T = {
  parryWindow: 0.12,     // 일반 패링 판정 시간 (0.25 → 0.18 → 0.12: 패링 자체가 쉽다는 의견으로 다시 좁힘)
  lockPush: 0.10,        // 힘겨루기: 한 번 누를 때 밀어내는 양 (0.5에서 시작해 1이면 이기고 0이면 진다)
  lockDrain: 0.18,       // 힘겨루기: 초당 밀리는 양. 시간이 갈수록, 적의 단계가 높을수록 세진다
  lockGauge: 40,         // 힘겨루기를 이기면 차는 게이지
  execTime: 2.5,         // 게이지가 가득 차 무너진 적이 그대로 있는 최소 시간(멀면 걸어갈 수 있게 더 길어진다). 이 안에 다가가 패링 키를 눌러 처형한다
  execRange: 42,         // 처형할 수 있는 거리
  spamRecover: [0.30, 0.45],   // 연타 벌칙: 헛친 뒤 곧바로 또 헛치면 빈틈이 이만큼 길어진다 (두 번째, 세 번째부터). 한 번 틀린 것은 봐준다
  spamFree: 0.6,         // 패링에 성공한 뒤 이 시간 동안은 연타해도 벌칙이 없다 (연속 공격은 연타로 받아낼 수 있어야 한다)
  spamMemory: 0.7,       // 이 시간 안에 다시 헛치면 연타로 본다
  parryRecover: 0.08,    // 패링 실패 후 빈틈 (0.18에서 줄임: 한 번 빗나가도 연속 공격의 다음 타는 다시 누를 수 있다)
  holdMul: 0.6,          // 준비 자세를 잡는 시간 배율. 패턴에 적힌 0.3~0.8초짜리에 곱한다. 낮출수록 템포가 빨라진다 (휘두르는 시간은 안 바뀐다)
  playerSpeed: 95,
  playerHP: 5,
  enemyHP: 3,            // 카운터를 몇 번 넣어야 이기는가
  gaugeMul: 0.7,         // 게이지가 차는 속도 배율. 적마다 정한 값(gaugePer)에 곱한다. 낮출수록 한 판이 길어진다
  gaugeDecay: 5,         // 초당 게이지 감소
  gaugeDecayDelay: 1.5,  // 마지막 패링 후 감소 시작까지
  gaugeLossOnHit: 15,    // 맞았을 때 게이지 손실
  reach: 40,             // 적 공격 사거리
  hitstopParry: 0.11,
  hitstopCounter: 0.28,
  hitstopHurt: 0.10,
  signal: false,         // 이지 모드: 패링 가능한 공격이 닿기 직전에 노란 섬광을 준다 (메뉴 또는 9 키로 전환)
  flashFreeze: 0.05,     // 섬광이 켜지는 순간의 짧은 멈춤
  easyWindow: 0.32,      // 이지 모드의 패링 판정. 섬광(닿기 0.30초 전)을 보자마자 눌러도 막혀야 한다
  easyGrace: 0.10,       // 이지 모드의 늦은 입력 구제
  flashLead: 0.30,       // 공격이 닿기 몇 초 전에 섬광 신호가 켜지는가
  hopRange: 64,          // 궁수: 이 거리 안으로 들어오면 뒤로 뛰며 쏜다
  hopWait: 2.5,          // 궁수: 뛰며 쏜 뒤 다시 뛰기까지의 시간
  bossHeavyGap: 12,      // 보스: 주황색 강공격을 낸 뒤 다른 콤보를 이만큼 내야 다시 나온다
  swapTime: 0.4,         // 보스: 무기를 바꿔 쥐는 시간. 무엇을 들었는지 알아볼 틈
  inputBuffer: 0.18,     // 못 누르는 상태(피격, 빈틈)에서 누른 입력을 이 시간 동안 기억했다가 풀리는 즉시 실행
  hurtStun: 0.20,        // 맞았을 때 굳는 시간
  lateGrace: 0.04,       // 맞은 직후 이 시간 안에 눌러도 패링으로 인정 (살짝 늦은 입력 구제)
  dashTime: 0.18,        // 대시 지속 시간 (이 동안 무적)
  dashInvTail: 0.08,     // 대시가 끝난 뒤에도 잠깐 이어지는 무적
  dashSpeed: 230,
  dashCooldown: 0.45,
  focusTime: 1.2,        // 저스트 회피 후 슬로모션 길이 (실제 시간). 2.5는 길게 늘어진다는 의견으로 줄임
  focusSlow: 0.45,       // 슬로모션 중 적의 속도 배율
  focusGaugeMul: 2,      // 슬로모션 중 패링 게이지 배율
};

// 공격 종류. 준비 자세(hold)는 길이가 제각각이지만, 휘두르는 동작(release)은 종류마다 항상 같다.
// → 자세를 얼마나 오래 잡든, 검이 움직이기 시작하면 닿기까지의 시간은 일정하다. 이걸 몸으로 익히는 게임.
// 찌르기는 휘두르기와 달리 "웅크렸다가 한순간에 꽂는다": 휘두르는 시간의 마지막 이만큼(비율)에 몸과 날이 한꺼번에 튀어나간다.
// 닿기까지의 시간은 그대로다. 움찔(신호)은 같은 때에 나오고, 그 뒤에 멈춰 있다가 꽂힌다
const THRUST_SNAP = 0.35;
const RELEASE = { h: 0.40, d: 0.50, n: 0.26, z: 0.34, c: 0.27, k: 0.45, o: 0.30, t: 0.28, u: 0.30, f: 0.28, j: 0.55, s: 0.34, a: 0.30, l: 0.30, p: 0.36, r: 0.29 };
// r 올려치기: 몸을 낮추고 검끝을 땅으로 내렸다가 아래에서 위로 올려 벤다
// w 회전베기(대검 전용): 검을 옆으로 젖혔다가 팽이처럼 돌며 세 번 벤다. 도는 동안 계속 쫓아온다
const W_GAP = 0.45;   // 한 바퀴 도는 시간 = 다음 타까지의 간격
const W_CUE = 0.30;   // 돌던 검이 등 뒤에서 번뜩인 뒤 닿기까지의 시간 (다른 공격의 "휘두르는 시간"에 해당)
const Wh = (h) => ({ k: 'w', h });
// v 수레베기(대검 전용): 내려친 검을 멈추지 않고 수레바퀴처럼 세로로 돌려 세 번 내리찍는다
const Vh = (h) => ({ k: 'v', h });
// Z 돌아베기(검객): 앞 공격의 흐름을 타고 몸을 한 바퀴 돌려 가로로 벤다. 연계의 이음매로 쓴다 (예: 내려치기 → 돌아베기)
const Z = (h) => ({ k: 'z', h });
// 박자가 다른 베기. 모든 공격이 "움찔 뒤 0.3초"면 한 가지 박자만 익히면 되므로, 닿는 순간이 다른 종류를 섞는다.
// 무작위가 아니라 자세로 구분된다. 같은 종류는 항상 같은 시간이다.
// D 엇박 베기: 발돋움해 검을 높이 치켜들고, 움찔한 뒤 한 박자 멈칫했다가 내리꽂는다 (평소 박자로 누르면 일찍 눌러 맞는다)
// N 빠른 베기: 몸을 낮추고 검을 어깨까지만 들었다가 짧게 벤다 (움찔을 보자마자 눌러야 한다)
const D = (h) => ({ k: 'd', h }), N = (h) => ({ k: 'n', h });
// E 엇박 찌르기(창): 창을 어깨 높이로 길게 당겨 버티다가 꽂는다 / G 묵직한 화살(궁수): 굵고 느리게 날아와, 빠른 화살과 섞이면 박자가 어긋난다
const E = (h) => ({ k: 't', h, rel: 0.50, slow: true }), G = (h) => ({ k: 'a', h, v: 165, big: true });
const SLOW_SNAP = 0.22;    // 엇박 찌르기가 튀어나가는 구간(비율)
const DELAY_SNAP = 0.28;   // 엇박 베기는 휘두르는 시간의 마지막 이만큼(비율)에 한꺼번에 내려온다
// HV 강공격: 주황빛으로 기를 모았다가 크게 친다. 받아내면 힘겨루기가 벌어지고, 패링 키를 연타해 밀어내야 한다
// HA 강한 화살(궁수): 주황빛 화살. 받아내면 화살을 밀어내는 힘겨루기 / RN 화살비(궁수): 세 발이 내 자리와 앞뒤에 차례로 떨어진다
const HV = (h) => ({ k: 'h', h }), HA = (h) => ({ k: 'a', h, v: 230, big: true, clash: true }), RN = (h) => ({ k: 'l', h, rain: true });
const SPIN = { w: 1, v: 1 };   // 돌면서 여러 번 치는 공격
const R = (h) => ({ k: 'r', h });   // o 내려치기(느림) / t 찌르기(빠름) / u 패링 불가(빨강, 대시로 회피)
// f 연속 찌르기(한 번 준비하고 세 번 찌른다) / j 점프 내려찍기(떨어지는 걸 보고 맞춘다) / s 검기(날아오는 걸 쳐내면 되돌아가 적을 맞힌다)
const O = (h) => ({ k: 'o', h }), Th = (h) => ({ k: 't', h }), U = (h) => ({ k: 'u', h });
// C 번갈아 베기(쌍검 전용): 두 검으로 위, 아래, 위… 번갈아 n번 벤다. 간격이 일정해서 박자로 받는다
const C = (h, n = 3) => ({ k: 'c', h, n });
const F = (h) => ({ k: 'f', h }), J = (h) => ({ k: 'j', h }), S = (h) => ({ k: 's', h });
// 활 전용: a 화살(n발 연사 가능) / l 곡사(높이 쏘아 머리 위로 떨어진다) / p 관통 화살(빨강, 패링 불가)
const A = (h, n = 1) => ({ k: 'a', h, n }), L = (h) => ({ k: 'l', h }), P = (h) => ({ k: 'p', h });
// LH 높은 곡사: 더 높이, 더 오래 뜬다. 떨어지기 전에 속사(Q)가 먼저 날아온다 → "화살을 받고, 떨어지는 화살을 또 받는다"
// Q 속사: 메기자마자 쏘는 빠른 화살 / K 점프 사격: 뛰어올라 꼭대기에서 내가 선 자리로 내리꽂는다
const LH = (h) => ({ k: 'l', h, T: 1.15 }), Q = (h) => ({ k: 'a', h, rel: 0.20, v: 400 }), K = (h) => ({ k: 'k', h });
const JUMP_SHOT_H = 40, JUMP_SHOT_FALL = 0.3;
const SHOT = { s: 1, a: 1, l: 1, p: 1, k: 1 };   // 근접 판정 대신 무언가를 날리는 공격
// 허를 찌르는 변칙. 속임수는 "자세"에만 있고, 휘두르는 시간과 움찔 신호는 그대로다. 반드시 진짜 공격으로 끝난다.
// M 변초: pre 자세를 ph초 동안 잡다가, 자세를 바꿔 to 공격을 한다 (내려칠 듯하다가 찌르기)
// X 넘어치기: 머리 위를 스쳐 반대편으로 넘어간 뒤 공격한다
const M = (pre, ph, to) => ({ ...to, pre, ph });
const X = (a) => ({ ...a, cross: true });
// B 물러났다 치기: 연속 공격 도중 뒤로 훌쩍 빠졌다가, 다시 파고들며 공격한다. 박자가 한 번 끊긴다
const B = (a) => ({ ...a, back: true });

// 단계별 공격 패턴. 괄호 안 숫자는 준비 자세를 잡고 있는 시간.
// 첫 타는 0.3~0.45로 자세를 보여주고, 이어지는 타격은 0.08~0.15로 짧게 → "샥, 샥, 샥" 하는 일정한 박자.
// 0.9 이상은 일부러 길게 모으는 엇박 — 모으는 동안 몸을 떤다.
// 단계(페이즈)마다 성격이 다르다. 체력이 한 칸 깎일 때마다 넘어간다.
//   1단계 기본기: 정직한 공격을 짧게. 자세와 박자를 익히는 구간
//   2단계 변칙: 변초, 넘어치기, 물러났다 치기. 자세를 믿으면 속는다
//   3단계 몰아치기: 길고 빠른 연속 공격에 전부 섞여 나온다
const PHASE_NAMES = ['기본기', '변칙', '몰아치기'];
const PATTERNS = [
  [[O(0.45), O(0.15)], [Th(0.45), Th(0.12), Th(0.12)], [O(0.45), R(0.15)], [O(0.45), U(0.35), O(0.15)], [O(0.95), Th(0.12)],
   [F(0.45)], [J(0.35), O(0.15)], [S(0.45), O(0.50)], [R(0.45), O(0.15)], [O(0.45), Z(0.12)], [Th(0.45), Z(0.15), O(0.15)],
   [D(0.50)], [N(0.45), N(0.15)], [O(0.45), D(0.15)], [N(0.45), D(0.15)], [HV(0.70)]],
  [[M('o', 0.50, Th(0.15))], [M('o', 0.45, R(0.15)), Th(0.12)], [M('r', 0.45, O(0.15))], [M('t', 0.40, O(0.15)), Th(0.12)], [X(O(0.40)), Th(0.12)], [O(0.35), M('o', 0.45, U(0.25))],
   [O(0.35), B(Th(0.40))], [Th(0.35), Th(0.10), B(J(0.30))], [O(0.35), B(S(0.30)), Th(0.30)],
   [O(0.35), O(0.12), O(0.90), Th(0.10)], [X(Th(0.40)), B(O(0.40))],
   [O(0.35), Z(0.12), M('o', 0.35, Th(0.12))], [R(0.40), Z(0.12), B(Th(0.35))], [X(O(0.40)), Z(0.12)],
   [N(0.40), D(0.12), N(0.12)], [D(0.40), B(Th(0.35))], [O(0.35), N(0.10), D(0.12)], [X(D(0.40)), N(0.12)], [O(0.35), HV(0.45)]],
  [[Th(0.25), Th(0.08), Th(0.08), Th(0.08), O(0.12)], [O(1.00), Th(0.08), O(0.90), Th(0.08)], [U(0.30), Th(0.08), Th(0.08), O(0.12)], [O(0.25), O(0.10), Th(0.90), Th(0.08), Th(0.08)], [O(0.30), Th(0.08), U(0.30), O(0.10), Th(0.08)],
   [S(0.30), J(0.10), F(0.12)], [F(0.25), F(0.15)], [J(0.25), U(0.30), F(0.10)], [S(0.25), S(0.15), S(0.15), J(0.20)],
   [M('o', 0.40, Th(0.10)), M('t', 0.30, O(0.10))], [X(Th(0.35)), X(O(0.35))], [M('o', 0.50, F(0.12))],
   [Th(0.25), Th(0.08), B(O(0.35)), Th(0.08)], [O(0.30), B(J(0.25)), B(Th(0.35))], [O(0.30), R(0.10), Th(0.08), O(0.12)],
   [O(0.30), Z(0.10), R(0.10), Z(0.10), O(0.12)], [J(0.25), Z(0.10), Th(0.08), Th(0.08)], [Th(0.25), Z(0.10), U(0.30), Z(0.12)],
   [N(0.25), N(0.08), D(0.10), N(0.08)], [D(0.30), Z(0.10), N(0.08)], [Th(0.25), D(0.10), Th(0.08), N(0.08)], [N(0.25), D(0.08), N(0.08), D(0.10), O(0.12)], [N(0.25), N(0.08), HV(0.40)]],
];

// ── 적 목록. 무기마다 "받아내는 느낌"과 규칙이 다르다 ──
// far/near: 유지하려는 거리 / stop: 파고들어 멈추는 거리 / reach: 공격이 닿는 거리 / rel: 이 적만의 휘두르는 시간
// feel: 패링했을 때의 감각 — stop 멈춤 배율 / shake 흔들림 / pitch 소리 높이 / ekx 적이 밀리는 힘 / defl 적이 다음 동작으로 넘어가는 시간
//   검객: 기준. 받아내면 적이 밀려난다
//   쌍검: 가볍다. 받아내도 거의 안 밀리고 바로 다음 타가 온다. 손이 바빠진다
//   창병: 멀리서 찌르고 빠진다(hitRun). 한 번 찌를 때마다 뒤로 빠졌다가 다시 길게 파고든다
//   대검: 무겁다(heft). 받아내면 내가 밀리고, 손이 저려서(numb) 잠깐 패링을 못 한다 → 바로 이어지는 타격은 대시로 피해야 한다
const ENEMIES = [
  { name: '검객', desc: '기본기. 베기, 찌르기, 올려치기, 검기', col: 0xb13e53, w: 14, h: 26, weapon: 'sword', len: 18, bw: 1,
    hp: 3, far: 72, near: 44, stop: 26, reach: 40, gaugePer: 20, rel: {}, patterns: PATTERNS },
  { name: '쌍검', desc: '가볍고 빠르다. 두 검으로 번갈아 베며 계속 붙는다', col: 0x38b764, w: 12, h: 24, weapon: 'dual', len: 13, bw: 1,
    hp: 3, far: 64, near: 40, stop: 24, reach: 38, gaugePer: 12, flGap: 0.24, rel: { o: 0.27, t: 0.26, f: 0.26, r: 0.26, c: 0.26, d: 0.44 },
    feel: { stop: 0.55, shake: 0.006, pitch: 1.5, ekx: 50, defl: 0.06 }, patterns: [
      [[C(0.40, 3)], [O(0.40), R(0.08)], [C(0.35, 2), O(0.28)], [Th(0.40), C(0.10, 2)], [U(0.40), C(0.15, 2)], [O(0.35), R(0.08), O(0.08), R(0.08)], [F(0.40)], [C(0.35, 2), D(0.28)], [D(0.40), C(0.10, 2)], [HV(0.70)]],
      [[X(C(0.35, 3))], [C(0.30, 2), B(C(0.35, 3))], [O(0.90), C(0.08, 2)], [M('o', 0.40, Th(0.15)), C(0.10, 2)], [C(0.30, 2), U(0.30), R(0.10)], [J(0.25), B(C(0.30, 3))], [Th(0.30), X(O(0.30)), R(0.08)], [X(D(0.40)), C(0.10, 2)], [C(0.30, 3), D(0.28), R(0.08)], [C(0.30, 2), HV(0.40)]],
      [[C(0.30, 4), O(0.28)], [C(0.25, 3), F(0.10)], [O(0.30), R(0.08), C(0.08, 3)], [C(0.20, 2), U(0.30), C(0.10, 3)], [J(0.20), C(0.08, 4)], [C(0.20, 3), O(0.85), C(0.08, 2)], [X(C(0.30, 2)), X(C(0.30, 2)), O(0.10)], [Th(0.20), C(0.06, 3), B(J(0.25)), C(0.08, 2)], [F(0.25), C(0.10, 4)], [C(0.25, 3), D(0.28), C(0.08, 3)], [D(0.30), C(0.08, 2), D(0.10)], [C(0.25, 3), HV(0.35)]],
    ] },
  { name: '창병', desc: '멀리서 찌르고 빠진다. 찌를 때마다 물러났다가 다시 파고든다', col: 0xef7d57, w: 14, h: 28, weapon: 'spear', len: 34, bw: 1,
    hp: 3, far: 104, near: 72, stop: 46, reach: 60, gaugePer: 22, rel: { t: 0.28, f: 0.28, o: 0.34, u: 0.34, j: 0.60, r: 0.32 },
    hitRun: true, feel: { pitch: 1.15, ekx: 90 }, patterns: [
      [[Th(0.50)], [Th(0.50), Th(0.30)], [O(0.50), Th(0.20)], [U(0.50), Th(0.30)], [Th(1.00), Th(0.15)], [Th(0.50), R(0.30)], [E(0.50)], [Th(0.50), E(0.20)], [HV(0.70)]],
      [[M('t', 0.50, O(0.20))], [Th(0.40), B(Th(0.45))], [O(1.00), F(0.15)], [M('o', 0.50, Th(0.15)), Th(0.20)], [Th(0.35), U(0.35), B(Th(0.40))], [B(J(0.35)), Th(0.20)], [O(0.40), E(0.20), Th(0.20)], [E(0.40), B(Th(0.40))], [Th(0.40), HV(0.45)]],
      [[F(0.40), Th(0.15)], [Th(0.40), O(0.20), Th(0.15)], [F(0.30), Th(0.90)], [J(0.30), F(0.15)], [Th(0.30), Th(0.12), U(0.30), Th(0.15)], [O(0.30), Th(0.10), O(0.95), Th(0.10)], [U(0.35), J(0.20), Th(0.15)], [M('o', 0.50, Th(0.12)), Th(0.12)], [F(0.30), B(J(0.30)), Th(0.15)], [Th(0.30), E(0.15), Th(0.12), E(0.15)], [F(0.30), E(0.15)], [E(0.30), J(0.25), E(0.15)], [F(0.30), HV(0.40)]],
    ] },
  { name: '궁수', desc: '거리를 벌리고 쏜다. 화살을 쳐내 되돌려야 게이지가 찬다', col: 0x3b8ea5, w: 12, h: 24, weapon: 'bow', len: 0, bw: 1,
    hp: 3, far: 170, near: 110, stop: 26, reach: 40, gaugePer: 20, reflectGauge: 14, rel: {}, patterns: [
      [[A(0.50)], [A(0.50), A(0.40)], [L(0.50)], [A(0.45, 3)], [P(0.60), A(0.40)], [K(0.50)], [G(0.50)], [Q(0.45), G(0.25)], [HA(0.70)]],
      [[X(A(0.50))], [A(0.35), X(A(0.45))], [L(0.40), A(0.25)], [A(0.35), P(0.40), A(0.30)], [L(0.35), X(A(0.80))], [A(0.90), A(0.15, 2)], [LH(0.40), Q(0.05)], [K(0.40), A(0.30)], [G(0.40), A(0.29)], [X(G(0.45)), Q(0.30)], [A(0.35, 2), HA(0.45)], [RN(0.40)], [LH(0.35), Q(0.15), Q(0.65)]],
      [[A(0.35, 3)], [L(0.35), L(0.30)], [A(0.30, 3), P(0.35)], [L(0.30), A(0.65, 2), L(0.55)], [P(0.35), A(0.20, 3)], [L(0.25), L(0.20), A(0.65)], [A(0.90), A(0.12, 3)], [LH(0.30), Q(0.05), A(0.25)], [K(0.30), A(0.20, 2)], [A(0.30), K(0.20), P(0.35)], [G(0.30), A(0.29, 2)], [Q(0.30), G(0.20), K(0.20)], [HA(0.40), A(0.29, 2)], [RN(0.30)], [X(RN(0.35))], [LH(0.35), Q(0.05), Q(0.90), Q(0.05)], [LH(0.35), Q(0.10), K(0.05), Q(0.05)], [LH(0.35), Q(0.05), L(0.05), Q(0.80)]],
    ] },
  // 대검은 "무게"로 다르다. 오래 버티다가(매번 길이가 다르다) 빠르게 내리꽂고, 받아내도 내가 크게 밀린다.
  // heft: 패링해도 버티고 서서 플레이어를 밀어낸다 / pwin: 패링 판정이 좁다 / jit: 모으는 시간이 최대 이 비율만큼 더 길어진다
  // 빨간색 내려치기를 피하면 땅을 가른 충격파(흰색)가 뒤따른다. 이건 쳐내서 되돌릴 수 있다.
  // 찌르기는 없다. 내려치기와 올려치기(내려친 검을 그대로 끌어올린다), 회전으로만 싸운다.
  // 짧게 이어지는 타격(0.12~0.15)은 손이 저린 동안 들어오므로 대시로 피한다. 길게 다시 드는 타격(0.5 이상)은 다시 받아낼 수 있다.
  { name: '대검', desc: '묵직하다. 받아내면 밀리고 손이 저려 잠깐 패링을 못 한다. 이어지는 타격은 피할 것', col: 0x8b9bb4, w: 20, h: 32, weapon: 'great', len: 34, bw: 3,
    hp: 3, far: 80, near: 50, stop: 32, reach: 48, gaugePer: 28, dmg: 2, wave: true, heft: true, numb: 1.0, pwin: 0.10, jit: 0.5, holdMul: 0.8, 
    rel: { o: 0.34, u: 0.36, j: 0.60, r: 0.34, w: 0.36, v: 0.34, d: 0.58, h: 0.46 }, patterns: [
      [[Wh(0.60)], [Vh(0.60)], [O(0.60)], [O(0.60), R(0.15)], [J(0.50)], [U(0.60)], [O(0.90)], [R(0.60)], [O(0.60), O(0.60)], [R(0.55), O(0.15)], [D(0.60)], [O(0.60), D(0.30)], [HV(0.80)]],
      [[M('o', 0.70, R(0.20))], [O(0.50), B(J(0.40))], [O(0.90), R(0.12)], [M('o', 0.60, U(0.30))], [R(0.50), B(O(0.50))], [U(0.50), J(0.30)], [X(O(0.55)), R(0.12)], [M('r', 0.60, O(0.20))], [Wh(0.50), O(0.55)], [O(0.50), B(Wh(0.50))], [M('o', 0.60, Wh(0.25))], [Vh(0.50), R(0.55)], [O(0.50), B(Vh(0.50))], [D(0.50), R(0.30)], [R(0.50), D(0.30)], [M('o', 0.60, D(0.20))], [HV(0.55), R(0.30)]],
      [[O(0.50), R(0.15), O(0.55)], [J(0.40), R(0.15), O(0.55)], [O(0.40), O(0.55), U(0.40)], [X(O(0.45)), X(R(0.45))], [U(0.45), O(0.12), R(0.55)], [J(0.35), J(0.30)], [O(1.30), R(0.15), O(1.00)], [U(0.40), O(0.20), J(0.30)], [R(0.40), O(0.15), R(0.55), O(0.15)], [M('o', 0.60, U(0.30)), R(0.20)], [O(0.40), B(O(0.50)), R(0.15)], [Wh(0.45), Wh(0.55)], [J(0.40), Wh(0.50)], [X(Wh(0.50)), O(0.55)], [Wh(0.45), Vh(0.55)], [X(Vh(0.50)), R(0.55)], [D(0.40), R(0.25), D(0.30)], [O(0.40), D(0.20), J(0.30)], [O(0.40), HV(0.50)], [HV(0.45), R(0.25), O(0.50)]],
    ] },
];

// 보스: 무기를 바꿔 든다. 지금 든 무기의 거리, 속도를 그대로 써서, 앞에서 익힌 타이밍이 통한다.
// 콤보를 한두 번 낸 뒤 뒤로 뛰며 무기를 돌려 바꿔 쥔다(T.swapTime). 검 → 창 → 쌍검 순서.
// 1단계 복습(원래 패턴) / 2단계 기출변형(아는 시작, 다른 끝) / 3단계 급습 교체(콤보 중간에 무기가 바뀐다)
// at(무기, 타): 그 타를 치기 직전에 무기를 바꾼다. 0 검, 1 창, 2 쌍검, 3 대검(마무리에만 잠깐 꺼낸다)
// 바꾸는 타의 준비 시간은 0.18. 0.29는 여유가 남는다는 의견이었다. 휘두르는 시간과 합쳐 사람이 보고 누를 수 있어야 한다.
const at = (arm, c) => ({ ...c, arm });
const BOSS_VAR = [
  [[O(0.45), R(0.15), D(0.29)], [Th(0.45), Th(0.12), M('t', 0.40, O(0.15))], [O(0.45), Z(0.12), B(Th(0.40))], [J(0.35), O(0.15), U(0.40)]],
  [[Th(0.50), Th(0.30), E(0.29)], [Th(0.50), M('t', 0.45, O(0.20))], [E(0.50), R(0.30)], [Th(0.50), Th(0.30), U(0.40)]],
  [[C(0.40, 3), at(3, O(0.40))], [C(0.35, 2), D(0.28)], [C(0.40, 3), U(0.35)], [F(0.40), B(J(0.30))]],
];
const BOSS_RAID = [
  [[O(0.40), R(0.12), at(1, Th(0.18))], [Th(0.35), at(2, C(0.18, 3))], [O(0.35), Z(0.12), at(3, O(0.40))], [R(0.40), at(2, C(0.18, 2)), at(0, D(0.18))]],
  [[Th(0.40), at(2, C(0.18, 3))], [E(0.35), at(0, Z(0.18))], [Th(0.35), Th(0.12), at(3, R(0.40))], [Th(0.40), at(0, O(0.18)), R(0.12)]],
  [[C(0.35, 3), at(1, E(0.18))], [C(0.30, 2), at(0, D(0.18))], [C(0.30, 3), at(3, J(0.35))], [F(0.30), at(1, Th(0.18)), at(2, C(0.18, 2))]],
];
const BOSS_LOOK = { name: '보스', desc: '무기를 바꿔 든다. 검, 창, 쌍검', col: 0x7a5c9e, w: 15, h: 28, hp: 3, boss: true };
const BOSS = [0, 2, 1].map((src, arm) => {
  const p = ENEMIES[src].patterns;
  return { ...ENEMIES[src], ...BOSS_LOOK, patterns: [p[0], [...BOSS_VAR[arm], ...p[1].slice(0, 3)], [...BOSS_RAID[arm], ...p[2].slice(0, 3)]] };
});
// 대검: 마무리 한 방용. 두 칸 피해와 들쭉날쭉한 모으기는 뺀다
BOSS.push({ ...ENEMIES[4], ...BOSS_LOOK, dmg: undefined, jit: 0, patterns: BOSS[0].patterns });
const BOSS_CYCLE = 3;   // 돌아가며 드는 무기 수 (대검 제외)
ENEMIES.push(BOSS[0]);

// 쳐내기 궤적: [시작 각, 끝 각] (도). 0은 적 쪽, 90은 위. 같은 종류가 이어지면 두 궤적을 번갈아 쓴다
const SWINGS = {
  up:   [[-60, 70], [-25, 112]],    // 내려치기를 올려 쳐낸다
  down: [[80, -45], [115, -15]],    // 올려치기를 눌러 쳐낸다
  side: [[-15, 65], [20, -55]],     // 찌르기와 화살을 옆으로 흘린다
};
const SWING_SHOW = 0.2;             // 쳐낸 자세가 남는 시간
// 공격 종류를 보고 어떤 궤적으로 받을지 고른다
const cutKind = (e) => (e.kind === 'c' ? ((e.cn || 0) % 2 ? 'r' : 'o') : e.kind);   // 번갈아 베기는 위, 아래가 번갈아 온다
const swingStyle = (k) => (k === 'o' || k === 'h' || k === 'd' || k === 'n' || k === 'j' || k === 'u' || k === 'v' ? 'up' : k === 'r' ? 'down' : 'side');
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
  clang() { this.tone(900, 0.09, 'square', 0.18, 500); this.tone(1500, 0.14, 'triangle', 0.14, 1100); },   // 무기를 바꿔 쥐는 쇳소리
  jump() { this.tone(220, 0.18, 'triangle', 0.2, 520); },
  arrow() { this.noise(0.05, 0.35, 2500); this.tone(1100, 0.07, 'triangle', 0.12, 500); },
  shot() { this.noise(0.14, 0.3, 900, 5000); this.tone(700, 0.14, 'sawtooth', 0.1, 300); },
  warn() { this.tone(700, 0.16, 'square', 0.16, 1400); },
};

const msgEl = document.getElementById('msg');
const setMsg = (s) => { msgEl.textContent = s; };
class Duel extends Phaser.Scene {
  create() {
    this.g = this.add.graphics();
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,A,D');
    this.input.keyboard.addCapture('SPACE,LEFT,RIGHT,UP,DOWN,ENTER,ESC');
    this.input.keyboard.on('keydown', (ev) => {
      if (ev.repeat) return;
      Sfx.init();
      if (this.mode !== 'play') {       // 타이틀 메뉴 또는 일시정지 메뉴
        if (ev.code === 'ArrowUp' || ev.code === 'KeyW') this.menuMove(-1);
        else if (ev.code === 'ArrowDown' || ev.code === 'KeyS') this.menuMove(1);
        else if (ev.code === 'Enter' || ev.code === 'Space') this.menuConfirm();
        else if (ev.code === 'Escape' && this.mode === 'pause') this.resume();
        return;
      }
      if (ev.code === 'Escape' || ev.code === 'KeyP') { if (this.over) this.openMenu(); else this.openPause(); return; }
      if (ev.code === 'Digit9') { T.signal = !T.signal; setMsg('이지 모드 ' + (T.signal ? '켜짐' : '꺼짐')); this.msgT = 0.8; return; }
      if (ev.code === 'KeyR') this.begin(this.startStage, this.single);
      else if (ev.code === 'Space' || ev.code === 'KeyJ' || ev.code === 'KeyK') this.tryParry();
      else if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight' || ev.code === 'KeyL') this.tryDash();
    });
    this.input.on('pointerdown', () => { Sfx.init(); if (this.mode === 'play') this.tryParry(); });
    this.single = false; this.startStage = 0;
    this.reset(0);
    this.openMenu();
    window.__scene = this; // 디버깅용
  }

  // ── 메뉴 ──
  // 타이틀: 연속 도전 또는 상대 한 명 골라 연습
  openMenu() {
    this.mode = 'menu'; setMsg('');
    this.showOverlay('패링 프로젝트', '↑↓ 선택 · Enter 결정', [
      { label: '연속 도전', sub: '검객부터 대검까지, 그리고 보스', act: () => this.begin(0, false) },
      ...ENEMIES.map((d, i) => ({ label: d.name, sub: d.desc, act: () => this.begin(i, true) })),
      this.easyItem(() => this.openMenu()),
    ]);
  }

  openPause() {
    this.mode = 'pause';
    this.showOverlay('일시정지', '↑↓ 선택 · Enter 결정 · Esc 계속', [
      { label: '계속하기', act: () => this.resume() },
      { label: '다시 시작', act: () => this.begin(this.startStage, this.single) },
      this.easyItem(() => this.openPause()),
      { label: '메뉴로 돌아가기', act: () => this.openMenu() },
    ]);
  }

  // 이지 모드 켜고 끄기. 바꾼 뒤에도 같은 항목이 선택된 채로 남는다
  easyItem(reopen) {
    return { label: '이지 모드', sub: (T.signal ? '켜짐' : '꺼짐') + ' — 공격이 닿기 직전에 노랗게 빛난다', act: () => {
      const i = this.menuIdx; T.signal = !T.signal; reopen(); this.menuIdx = i; this.menuPaint(); Sfx.blip();
    } };
  }

  showOverlay(title, hint, items) {
    this.menuItems = items; this.menuIdx = 0;
    const box = document.getElementById('overlay');
    box.hidden = false;
    document.getElementById('ovTitle').textContent = title;
    document.getElementById('ovHint').textContent = hint;
    const list = document.getElementById('ovList');
    list.textContent = '';
    items.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'item';
      const a = document.createElement('span'); a.className = 'label'; a.textContent = it.label; row.appendChild(a);
      if (it.sub) { const b = document.createElement('span'); b.className = 'sub'; b.textContent = it.sub; row.appendChild(b); }
      row.addEventListener('mouseenter', () => { this.menuIdx = i; this.menuPaint(); });
      row.addEventListener('click', () => { Sfx.init(); this.menuIdx = i; this.menuConfirm(); });
      list.appendChild(row);
    });
    this.menuPaint();
  }

  menuPaint() {
    document.querySelectorAll('#ovList .item').forEach((el, i) => el.classList.toggle('sel', i === this.menuIdx));
  }

  menuMove(d) {
    const n = this.menuItems.length;
    this.menuIdx = (this.menuIdx + d + n) % n;
    this.menuPaint(); Sfx.blip();
  }

  menuConfirm() { const it = this.menuItems[this.menuIdx]; if (it) it.act(); }

  resume() { this.mode = 'play'; document.getElementById('overlay').hidden = true; }

  // 대전 시작. single이면 그 상대 한 명만, 아니면 stage부터 끝까지 차례로
  begin(stage, single) {
    this.single = single; this.startStage = stage;
    this.reset(stage);
    this.resume();
    this.announce();
  }

  reset(stage = 0) {
    this.stage = stage;
    this.clock = 0; this.freeze = 0; this.focus = 0;
    this.sparks = []; this.rings = []; this.streaks = []; this.ghosts = [];
    this.cine = null; this.lock = null; this.over = null; this.pending = null; this.buf = null; this.inter = null; this.msgT = 0;
    this.impacts = []; this.arcs = []; this.eghosts = []; this.projs = []; this.whiteT = 0;
    this.p = { x: 90, hp: T.playerHP, state: 'idle', t: 0, parryAt: -9, flash: 0, kx: 0, cd: 0, dashDir: 1, okT: 0, inv: 0 };
    this.spawnEnemy(stage);
    const cam = this.cameras.main;
    cam.resetFX(); cam.setZoom(1); cam.centerOn(W / 2, H / 2);
    setMsg('');
  }

  spawnEnemy(stage) {
    const def = ENEMIES[stage];
    const x = this.p.x < W / 2 ? W - 60 : 60;   // 플레이어 반대편에서 등장
    this.e = { def, x, hp: def.hp, state: 'approach', t: 0, gauge: 0, flash: 0, kx: 0,
               combo: [], ci: 0, wind: 1, lastParry: -9, glinted: false, unb: false, kind: 'o', rel: 0.3,
               relCue: false, arm: 0, combos: 0, swapAfter: 1, noHeavy: 5, fa: 0, bag: [], bagPhase: -1, stepT: 0, lost: false, multi: 0 };
    this.projs = [];
  }

  announce() { setMsg(ENEMIES[this.stage].name); this.msgT = 1.0; }


  // ── 입력 ──
  tryParry() {
    if (this.mode === 'play' && !this.over && this.lock) { this.lockPush(); return; }
    if (this.mode !== 'play' || this.over || this.cine) return;
    const p = this.p;
    // 무너진 적 곁에서 누르면 처형. 손이 저리거나 대시 중이어도 된다
    if (this.e.state === 'stagger' && Math.abs(this.e.x - p.x) <= T.execRange) { this.execute(); return; }
    if (p.numb > 0) { p.numbTry = 0.15; Sfx.lowBlip(); return; }   // 손이 저려서 검을 못 든다 (대검을 받아낸 직후)
    // 방금 받아낸 뒤의 연타: 검을 든 채 다시 누르면 판정이 그 자리에서 이어진다. 연타 주기와 공격 간격이 맞물려 항상 같은 구멍에 걸리던 것을 막는다
    if (p.state === 'parry' && this.clock - (p.okAt || -9) < T.spamFree) { p.parryAt = this.clock; return; }
    if (p.state !== 'idle') { this.buf = { kind: 'parry', t: T.inputBuffer }; return; }   // 지금은 못 누르지만 입력은 기억해 둔다
    const gq = this.projs.find((q) => q.grace > 0 && !q.unb);
    if (gq) { this.reflect(gq); return; }
    if (this.pending && !this.e.unb) {   // 살짝 늦게 눌렀지만 인정
      this.pending = null; this.deflect();
      return;
    }
    p.state = 'parry'; p.parryAt = this.clock;
    this.swing(this.seenStyle());
    p.ox = sign(this.e.x - p.x) * 3;
    Sfx.swish();
  }

  tryDash() {
    if (this.mode !== 'play' || this.over || this.cine || this.lock) return;
    const p = this.p, k = this.keys;
    if (p.state !== 'idle' || p.cd > 0) { this.buf = { kind: 'dash', t: T.inputBuffer }; return; }
    const mv = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    p.dashDir = mv !== 0 ? mv : -sign(this.e.x - p.x);   // 방향키가 없으면 뒤로
    p.state = 'dash'; p.t = T.dashTime; p.cd = T.dashTime + T.dashCooldown;
    p.inv = T.dashTime + T.dashInvTail;
    if (this.e.state === 'windup') this.e.lost = true;
    Sfx.dash();
    if (this.pending) { this.pending = null; this.dodge(); }
    const gq = this.projs.find((q) => q.grace > 0);   // 닿은 직후의 대시도 회피로 인정
    if (gq) { gq.grace = 0; gq.dodged = true; this.dodge(); }
  }

  // ── 메인 루프 ──
  update(_time, deltaMs) {
    const real = Math.min(deltaMs / 1000, 0.05);
    if (this.mode !== 'play') { this.draw(); return; }   // 메뉴나 일시정지 중에는 게임이 멈춘다
    if (!this.over) {
      if (this.cine) this.updateCine(real);
      if (this.lock) this.updateLock(real);
      if (this.msgT > 0) { this.msgT -= real; if (this.msgT <= 0) setMsg(''); }
      if (this.inter) {               // 쓰러뜨린 뒤 다음 상대가 나오기까지
        this.inter.t -= real;
        if (this.inter.t <= 0) {
          this.inter = null; this.stage++;
          this.p.hp = Math.min(T.playerHP, this.p.hp + 2);   // 상대가 바뀔 때 두 칸 회복
          this.spawnEnemy(this.stage); this.announce();
        }
      }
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
        if (this.pending.t <= 0) { this.pending = null; this.hurt(); }
      }
      if (this.lock) {                // 힘겨루기: 둘 다 멈춰 선 채 겨룬다
        this.updateFx(real);
      } else if (this.freeze > 0) {          // 히트스톱: 게임 로직을 통째로 멈춘다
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

  // 쳐내기 모션을 시작한다. 판정과는 상관없는 그림이다
  swing(style) {
    const p = this.p;
    p.alt = p.lastStyle === style ? 1 - (p.alt || 0) : 0;
    p.lastStyle = style;
    p.sw = { t: 0, style, alt: p.alt };
  }

  // 지금 눈에 보이는 공격에 맞는 궤적. 변초의 가짜 자세 동안은 가짜를 따라간다 (누르는 것으로 정체가 드러나지 않게)
  seenStyle() {
    const e = this.e;
    if (this.projs.some((q) => !q.back && !q.dead)) return 'side';
    const pre = e.state === 'windup' && e.pre && e.wind - e.t < e.ph;
    return swingStyle(pre ? e.pre : cutKind(e));
  }

  // 성공한 순간: 맞부딪친 장면에서 멈추도록 궤적 중간으로 맞추고, 몸이 뒤로 튕긴다
  clash(style) {
    const p = this.p, back = sign(p.x - this.e.x);
    if (!p.sw || p.sw.style !== style) this.swing(style);
    p.sw.t = 0.045;
    p.ox = back * 4; p.whiff = 0;
    this.burst(p.x + back * 5, GROUND - 1, 4, 45, 0x94b0c2);   // 발밑 먼지
  }

  updatePlayer(dt) {
    const p = this.p;
    if (p.sw) { p.sw.t += dt; if (p.sw.t >= SWING_SHOW) p.sw = null; }
    p.whiff = Math.max(0, (p.whiff || 0) - dt);
    p.mv = 0;
    p.flash = Math.max(0, p.flash - dt);
    p.x += p.kx * dt; p.kx *= Math.exp(-8 * dt);
    p.cd = Math.max(0, p.cd - dt);
    p.inv = Math.max(0, p.inv - dt);
    p.okT = Math.max(0, p.okT - dt);
    p.numb = Math.max(0, (p.numb || 0) - dt); p.numbTry = Math.max(0, (p.numbTry || 0) - dt);
    if (p.state === 'dash') {
      p.x += p.dashDir * T.dashSpeed * dt;
      this.ghosts.push({ x: p.x, life: 0.18, max: 0.18 });
      p.t -= dt;
      if (p.t <= 0) p.state = 'idle';
    } else if (p.state === 'idle') {
      const k = this.keys;
      const mv = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
      p.x += mv * T.playerSpeed * dt;
      p.mv = mv;
      p.walk = mv ? (p.walk || 0) + dt * T.playerSpeed * 0.16 : 0;
    } else if (p.state === 'parry') {
      if (this.clock - p.parryAt > (T.signal ? T.easyWindow : T.parryWindow)) {
        // 연달아 헛치면 빈틈이 길어진다. 타이밍을 모르고 연타하는 것은 통하지 않는다
        if (this.clock - (p.okAt || -9) < T.spamFree) p.spam = 0;   // 방금 받아냈다면 이어지는 연타는 봐준다
        else { p.spam = this.clock - (p.whiffAt || -9) < T.spamMemory ? (p.spam || 0) + 1 : 1; p.whiffAt = this.clock; }
        const free = p.spam === 0;
        p.state = free ? 'idle' : 'recover'; p.t = free ? 0 : p.spam >= 3 ? T.spamRecover[1] : p.spam === 2 ? T.spamRecover[0] : T.parryRecover; p.whiff = free ? 0 : Math.max(0.14, p.t);
      }   // 헛치면 앞으로 쏠린다
    } else if (p.state === 'recover' || p.state === 'hurt') {
      p.t -= dt;
      if (p.t <= 0) p.state = 'idle';
    }
    p.x = clamp(p.x, 14, W - 14);

    // 몸의 쏠림. 그림만 움직이고 판정 위치(p.x)는 그대로다
    const fd = sign(this.e.x - p.x);
    let lean = p.mv ? p.mv * 1.5 : 0;
    if (p.state === 'parry') lean = fd * 3;
    if (p.okT > 0) lean = -fd * 4;
    if (p.whiff > 0) lean = fd * 5;
    if (p.state === 'hurt') lean = -fd * 4;
    p.ox = (p.ox || 0) + (lean - (p.ox || 0)) * (1 - Math.exp(-30 * dt));
  }

  updateEnemy(dt) {
    const e = this.e, p = this.p;
    e.flash = Math.max(0, e.flash - dt);
    e.x += e.kx * dt; e.kx *= Math.exp(-8 * dt);
    e.x = clamp(e.x, 14, W - 14);
    const dir = sign(p.x - e.x), dist = Math.abs(p.x - e.x), d = e.def;
    const cornered = e.x <= 16 || e.x >= W - 16;   // 벽에 몰리면 더 물러나지 못하고 그 자리에서 싸운다
    const calm = () => {
      if (this.clock - e.lastParry > T.gaugeDecayDelay) e.gauge = Math.max(0, e.gauge - T.gaugeDecay * dt);
    };
    // 궁수(2단계부터): 가까이 다가오면 뒤로 뛰어오르며 바로 쏜다. 등 뒤가 벽이면 플레이어를 넘어가서 쏜다
    if (d.weapon === 'bow' && e.hp < d.hp && (e.state === 'approach' || e.state === 'idle') && dist < T.hopRange && this.clock - (e.hopAt || -9) > T.hopWait) {
      const room = e.x - dir * 50 > 14 && e.x - dir * 50 < W - 14;
      e.hopAt = this.clock; e.combo = [{ k: 'k', h: 0.10, rel: 0.40, back: room, cross: !room, gap: 90 }]; e.ci = -1;
      this.nextStrike();
    }
    switch (e.state) {
      case 'approach':   // 기어오지 않고 짧게 끊어 뛰며 공격 거리(조금 떨어진 곳)를 잡는다
        calm();
        e.stepT -= dt;
        if (dist > d.far) { if (e.stepT <= 0) { e.kx = dir * 190; e.stepT = 0.26; } }
        else if (dist < d.near && !cornered) { if (e.stepT <= 0) { e.kx = -dir * 170; e.stepT = 0.26; } }
        else { e.state = 'idle'; e.t = 0.25 + Math.random() * 0.45; }
        break;
      case 'idle':
        calm();
        e.t -= dt;
        e.stepT -= dt;
        if (e.stepT <= 0) { e.kx = (Math.random() < 0.5 ? -1 : 1) * 70; e.stepT = 0.3; }   // 제자리에서 잔발
        if (dist > d.far + 16 || (dist < d.near - 10 && !cornered)) e.state = 'approach';
        else if (e.t <= 0 && d.boss && e.combos >= e.swapAfter) {   // 보스: 뒤로 뛰며 무기를 바꾼다
          e.state = 'swap'; e.t = T.swapTime; e.swapped = false; e.kx = -dir * 230; Sfx.swish();
        }
        else if (e.t <= 0) {
          if (d.boss && e.arm >= BOSS_CYCLE) { this.raidSwap(0); break; }   // 대검은 마무리에만 쓰고 도로 넣는다
          e.combos = (e.combos || 0) + 1;
          const phase = clamp(d.hp - e.hp, 0, d.patterns.length - 1);
          // 패턴을 섞어서 하나씩 꺼낸다 → 한 바퀴 안에 모든 패턴을 한 번씩 본다
          if (e.bagPhase !== phase || e.bag.length === 0) {
            e.bag = d.patterns[phase].slice().sort(() => Math.random() - 0.5); e.bagPhase = phase;
          }
          e.combo = e.bag.pop(); e.ci = -1;
          if (d.boss) {   // 보스는 무기를 바꿀 때마다 목록을 새로 섞어 강공격이 자주 뽑힌다. 사이를 벌린다
            const heavy = (c) => c.some((x) => x.k === 'h');
            if (heavy(e.combo) && e.noHeavy > 0) e.combo = e.bag.pop() || d.patterns[phase][0];
            e.noHeavy = heavy(e.combo) ? T.bossHeavyGap : e.noHeavy - 1;
          }
          this.nextStrike();
        }
        break;
      case 'swap':
        calm();
        e.t -= dt;
        if (!e.swapped && e.t <= T.swapTime / 2) {   // 한가운데에서 새 무기가 나온다
          e.swapped = true; e.arm = (e.arm + 1) % BOSS_CYCLE; e.def = BOSS[e.arm];
          e.bag = []; e.bagPhase = -1; e.trail = [];
          this.rings.push({ x: e.x, y: GROUND - e.def.h / 2, r: 5, vr: 170, life: 0.25, max: 0.25, col: 0xffffff });
          Sfx.ting();
        }
        if (e.t <= 0) { e.state = 'approach'; e.combos = 0; e.swapAfter = 1 + Math.floor(Math.random() * 2); }
        break;
      case 'windup':
        e.t -= dt;
        // 공격하면서 이동한다: 자세를 잡는 동안은 거의 제자리에 있다가, 휘두르는 순간 거리를 한 번에 좁히며 파고든다.
        // 걸어서는 못 벗어난다. 대시로 피하면(lost) 조준을 잃고 제자리에서 짧게만 내지른다.
        {
          // 검기는 제자리에서 쏜다. 점프는 뛰는 내내 날아오고, 나머지는 휘두르는 순간에만 파고든다.
          const thrust = e.kind === 't' || e.kind === 'f';
          const mv = SHOT[e.kind] ? 0 : (e.kind === 'j' ? 1 : thrust ? (e.c.slow ? SLOW_SNAP : THRUST_SNAP) : e.kind === 'd' ? DELAY_SNAP : 0.65), stop = e.kind === 'j' ? d.stop - 4 : d.stop;
          if (mv > 0 && e.t <= e.rel * mv) {
            const v = e.lost ? 150 : Math.min(thrust || e.kind === 'd' ? 1100 : 450, (dist - stop) / Math.max(e.t, 0.016));
            if (e.lost || dist > stop) {
              e.x += dir * v * dt;
              this.eghosts.push({ x: e.x, life: 0.12, max: 0.12, air: this.airOf(e) });   // 돌진 잔상
            }
          } else if (!e.lost && dist > d.far - 12 && !SHOT[e.kind]) e.x += dir * 60 * dt;
        }
        if (e.pre && !e.swDone && e.wind - e.t >= e.ph) { e.swDone = true; Sfx.swish(); }   // 변초: 자세를 바꾸는 순간
        if (e.glinted) e.fa += dt;
        if (!e.relCue && e.t <= e.rel) {       // 휘두르기 시작: 신호가 꺼져 있으면 바람 가르는 소리만 난다
          e.relCue = true;
          if (e.kind === 'j' || e.kind === 'k') Sfx.jump(); else if (!e.unb && !T.signal) Sfx.cue();
        }
        // 색 섬광: 패링 불가 공격은 항상, 일반 공격은 신호를 켰을 때만
        // 쏘는 동작에는 켜지 않는다. 날아오는 것이 닿기 직전에 켠다(updateProjs)
        if (!e.glinted && (e.unb || (T.signal && !SHOT[e.kind])) && e.t < T.flashLead) {
          e.glinted = true; e.fa = 0; e.noParry = e.unb || this.p.numb > e.t;
          this.freeze = T.flashFreeze;
          if (e.noParry) Sfx.lowBlip(); else Sfx.ting();
        }
        if (e.t <= 0) this.strike();
        break;
      case 'strike':
        e.t -= dt;
        if (e.t <= 0) this.afterHit();
        break;
      case 'flurry':     // 연속 찌르기의 다음 타: 짧게 당겼다가 바로 다시 찌른다
        e.t -= dt;
        if (e.glinted) e.fa += dt;
        if (!e.glinted && T.signal && !e.unb && !SHOT[e.kind] && e.t < T.flashLead) { e.glinted = true; e.fa = 0; e.noParry = this.p.numb > e.t; if (e.noParry) Sfx.lowBlip(); else Sfx.ting(); }   // 이지 모드: 뒷타도 빛난다. 손이 저려 못 받는 타격은 빨강
        // 회전베기: 검이 등 뒤를 지나는 순간이 신호. 거기서 닿기까지는 항상 W_CUE초다
        if (SPIN[e.kind] && !e.spCue && e.t <= W_CUE) { e.spCue = true; Sfx.cue(); }
        if (!SHOT[e.kind] && !e.lost && dist > d.stop) e.x += dir * Math.min(450, (dist - d.stop) / Math.max(e.t, 0.016)) * dt;
        if (e.t <= 0) this.strike();
        break;
      case 'deflected':
        e.t -= dt;
        if (e.t <= 0) {
          if (e.gauge >= 100) {       // 자세가 무너짐 → 그 자리에서 휘청인다. 처형할 기회
            e.state = 'stagger'; e.t = e.stagMax = Math.max(T.execTime, dist / T.playerSpeed + 1.2); e.kx = -dir * 40; e.multi = 0; this.projs = [];
            this.focus = 0; this.pending = null;
            this.rings.push({ x: e.x, y: GROUND - d.h / 2, r: 4, vr: 200, life: 0.35, max: 0.35, col: 0xff0044 });
            this.cameras.main.shake(160, 0.012);
            Sfx.rage();
          } else this.afterHit();
        }
        break;
      case 'stagger':    // 무너짐: 아무것도 못 한다. 시간 안에 처형하지 못하면 자세를 추스른다
        e.t -= dt;
        setMsg(dist <= T.execRange ? '스페이스 — 처형!' : '무너졌다! 다가가라'); this.msgT = 0.1;
        if (e.t <= 0) { e.gauge = 50; e.lastParry = this.clock; e.state = 'recover'; e.t = 0.5; e.kx = -dir * 170; }
        break;
      case 'recover':
        calm();
        e.t -= dt;
        if (e.t <= 0) e.state = 'approach';
        break;
      case 'down':
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 'recover'; e.t = 0.9; e.kx = -dir * 170;
          // 단계가 바뀐다: 일어서며 기세를 터뜨리고, 이름으로 무엇이 달라지는지 알린다
          const ph = clamp(d.hp - e.hp, 0, PHASE_NAMES.length - 1);
          setMsg((ph + 1) + '단계 · ' + PHASE_NAMES[ph]); this.msgT = 1.4;
          const pc = ph >= 2 ? 0xff0044 : 0xffcd75;
          this.rings.push({ x: e.x, y: GROUND - d.h / 2, r: 6, vr: 260, life: 0.45, max: 0.45, col: pc });
          this.burst(e.x, GROUND - d.h / 2, 16, 130, pc);
          this.cameras.main.shake(180, 0.012); e.flash = 0.18; Sfx.rage();
        }
        break;
      // 'broken', 'dead': 연출이 제어한다
    }
  }

  afterHit() {
    const e = this.e;
    if (e.multi > 0) {
      // 다음 타까지의 간격. 눈으로 보고 다시 누를 수 있는 길이여야 한다 (쌍검만 박자로 받아야 할 만큼 빠르다)
      e.multi--; e.state = 'flurry'; e.side = 1 - (e.side || 0); e.cn = (e.cn || 0) + 1;
      e.t = e.flGap = SHOT[e.kind] ? 0.24 : SPIN[e.kind] ? W_GAP : (e.def.flGap || 0.26);
      e.spCue = false; e.glinted = false; e.fa = 0;
      if (!SHOT[e.kind] && !SPIN[e.kind]) Sfx.cue();   // 회전베기는 검이 뒤로 넘어간 순간에 신호가 난다
    }
    else this.nextStrike();
  }

  airOf(e) {   // 점프 중 떠 있는 높이
    if (e.kind === 'k') {   // 점프 사격: 휘두르는 시간 동안 솟아올라, 쏜 뒤에 떨어진다
      if (e.state === 'windup' && e.t <= e.rel) return Math.sin((1 - e.t / e.rel) * Math.PI / 2) * JUMP_SHOT_H;
      if (e.state === 'strike') return Math.sin(clamp(e.t / JUMP_SHOT_FALL, 0, 1) * Math.PI / 2) * JUMP_SHOT_H;
      return 0;
    }
    if (e.state !== 'windup' || e.kind !== 'j' || e.t > e.rel) return 0;
    return Math.sin((1 - e.t / e.rel) * Math.PI) * 34;
  }

  raidSwap(arm) {
    const e = this.e;
    e.arm = arm; e.def = BOSS[arm]; e.trail = []; e.bag = []; e.bagPhase = -1; e.raidAt = this.clock;
    this.rings.push({ x: e.x, y: GROUND - e.def.h / 2, r: 6, vr: 220, life: 0.25, max: 0.25, col: 0xffffff });
    this.burst(e.x, GROUND - e.def.h / 2, 8, 90, 0xdfe7f2);
    Sfx.clang();
  }

  nextStrike() {
    const e = this.e;
    e.ci++;
    if (e.ci < e.combo.length) {
      let c = e.combo[e.ci];
      if (c.arm !== undefined && c.arm !== e.arm) this.raidSwap(c.arm);   // 보스: 콤보 중간에 무기를 바꾼다
      e.kind = c.k; e.unb = c.k === 'u' || c.k === 'p'; e.rel = c.rel || e.def.rel[c.k] || RELEASE[c.k]; e.c = c;
      // 준비 자세 시간: 짧은 연속타(0.3 미만)는 그대로, 보통은 holdMul만큼 줄이고, 일부러 길게 모으는 엇박(0.8 이상)은 조금만 줄인다
      const hm = e.def.holdMul || T.holdMul;
      const sc = (h) => (h < 0.3 ? h : h >= 0.8 ? h * 0.8 : h * hm);
      e.pre = c.pre || null; e.ph = c.ph ? sc(c.ph) : 0; e.swDone = false;
      // 딜레이 스윙: 자세를 충분히 보여주는 공격은 버티는 시간이 매번 달라진다 (짧은 연속타는 박자를 지킨다)
      let hold = e.def.jit && c.h >= 0.3 ? sc(c.h) * (1 + Math.random() * e.def.jit) : sc(c.h);
      // 치고 빠지기(창): 이어지는 공격마다 뒤로 훌쩍 빠졌다가 다시 길게 파고든다. 빠지는 게 보이도록 최소한의 틈을 둔다
      if (e.def.hitRun && e.ci > 0 && c.arm === undefined && !c.cross && !c.back && c.k !== 'j') { c = { ...c, back: true }; hold = Math.max(hold, 0.30); }
      e.state = 'windup'; e.t = e.wind = e.ph + hold + e.rel;
      if (c.cross) {   // 넘어치기: 반대편으로 넘어간다. 벽에 막히면 그냥 제자리에서 친다
        const pd = sign(this.p.x - e.x), tx = this.p.x + pd * (c.gap || e.def.stop + 14);
        if (tx > 20 && tx < W - 20) {
          this.streaks.push({ x1: e.x, y1: GROUND - e.def.h - 6, x2: tx, y2: GROUND - e.def.h - 6, life: 0.25, max: 0.25, col: e.def.col, w: 6 });
          e.x = tx; e.kx = 0; Sfx.dash();
        }
      }
      e.glinted = false; e.relCue = false; e.fa = 0; e.lost = false;
      e.side = 1 - (e.side || 0);   // 쌍검: 치는 손을 바꾼다
      e.cn = 0;
      if (c.k === 'z') Sfx.swish();
      if (c.k === 'h' || c.clash) Sfx.rage();   // 기를 모으는 소리   // 몸을 돌리기 시작하는 소리
      e.multi = c.k === 'f' || SPIN[c.k] ? 2 : (c.n || 1) - 1;
      if (c.back) { e.kx = -sign(this.p.x - e.x) * 340; Sfx.dash(); }   // 물러났다 치기
      else if (SHOT[c.k] && Math.abs(this.p.x - e.x) < 90) e.kx = -sign(this.p.x - e.x) * 260;   // 쏘기 전에 가까우면 뒤로 물러나 거리를 벌린다
    } else {   // 연속 공격이 끝나면 뒤로 뛰어 물러난다
      e.state = 'recover'; e.t = 0.55; e.kx = -sign(this.p.x - e.x) * 220;
    }
  }

  // 공격이 닿는 순간: 패링 중이면 튕겨내고, 아니면 맞는다
  strike() {
    const e = this.e, p = this.p;
    const dir = sign(p.x - e.x);
    if (SHOT[e.kind]) {
      e.state = 'strike'; e.t = 0.12;
      const y = GROUND - 15, x = e.x + dir * 12;
      if (e.kind === 's') { this.projs.push({ shape: 'wave', x, y, dir, v: 170 }); Sfx.shot(); }
      else if (e.kind === 'a') { this.projs.push({ shape: 'arrow', x, y, dir, v: e.c.v || 300, big: e.c.big, clash: e.c.clash }); Sfx.arrow(); }
      else if (e.kind === 'k') {   // 점프 사격: 꼭대기에서, 지금 플레이어가 선 자리로 곧게 내리꽂는다. 쏜 뒤에 떨어진다
        const y0 = y - JUMP_SHOT_H;
        this.projs.push({ shape: 'arrow', x, y: y0, dir, lob: true, line: true, x0: x, y0, x1: p.x, t: 0, T: clamp(Math.hypot(p.x - x, JUMP_SHOT_H) / 300, 0.38, 0.6) });
        e.t = JUMP_SHOT_FALL; Sfx.arrow();
      }
      else if (e.kind === 'p') { this.projs.push({ shape: 'arrow', x, y, dir, v: 230, unb: true }); Sfx.arrow(); }
      else if (e.c.rain) {   // 화살비: 내 자리에 먼저, 이어서 앞뒤에 떨어진다. 한자리에서 다 받거나, 비켜서 피한다
        const offs = Math.random() < 0.5 ? [0, 24, -24] : [0, -24, 24];
        offs.forEach((o, i) => this.projs.push({ shape: 'arrow', x, y, dir, lob: true, x0: x, x1: clamp(p.x + o, 14, W - 14), t: 0, T: 0.9 + i * 0.3, h: 78 + i * 14 }));
        Sfx.arrow();
      }
      else { this.projs.push({ shape: 'arrow', x, y, dir, lob: true, x0: x, x1: p.x, t: 0, T: e.c.T || 0.9, h: e.c.T ? 100 : 78 }); Sfx.arrow(); }   // 곡사: 지금 플레이어가 선 자리로 떨어진다
      return;
    }
    if (e.kind === 'j') { this.burst(e.x, GROUND - 2, 10, 70, 0x94b0c2); this.cameras.main.shake(80, 0.006); }   // 착지
    e.state = 'strike'; e.t = 0.12;
    this.arcs.push({ x: e.x + dir * 6, dir, kind: e.kind === 't' || e.kind === 'f' || e.kind === 'z' ? 't' : cutKind(e) === 'r' ? 'r' : 'o', life: 0.1, max: 0.1,
                     len: e.def.len + 18, r: Math.max(20, e.def.len + 6),
                     col: e.kind === 'u' ? 0xff3b3b : 0xffffff });
    Sfx.swing();
    const gap = Math.abs(p.x - e.x);
    const slam = e.def.heft && (e.kind === 'h' || e.kind === 'o' || e.kind === 'u' || e.kind === 'v' || e.kind === 'd');   // 대검의 내려치기: 땅이 울린다
    if (slam) { this.burst(e.x + dir * 22, GROUND - 2, 12, 90, 0x94b0c2); this.cameras.main.shake(120, 0.012); }
    // 빨간색 내려치기는 맞지 않았다면 땅을 가른 충격파가 뒤따른다. 이건 쳐낼 수 있다(흰색)
    const quakeU = () => { if (slam && e.kind === 'u') this.projs.push({ shape: 'quake', x: e.x + dir * 14, y: GROUND - 6, dir, v: 150 }); };
    // 닿는 순간 대시 중 = 저스트 회피. 대시로 막 벗어난 거리까지는 인정한다
    if (p.inv > 0 && gap <= e.def.reach + T.dashSpeed * T.dashTime) { quakeU(); this.dodge(); return; }
    if (gap > e.def.reach) {                     // 헛침: 미리 걸어서 멀어진 건 보상이 없다
      if (e.kind === 'j' && e.def.wave) {   // 대검의 내려찍기를 피해 달아나면 바닥을 타고 충격파가 온다
        this.projs.push({ shape: 'quake', x: e.x + dir * 14, y: GROUND - 6, dir, v: 210, unb: true });
      }
      quakeU();
      return;
    }
    const since = this.clock - p.parryAt;
    const ok = !e.unb && p.state === 'parry' && since <= (T.signal ? T.easyWindow : e.def.pwin || T.parryWindow);
    if (!ok) {
      if (p.state === 'idle') this.pending = { t: T.signal ? T.easyGrace : T.lateGrace };
      else this.hurt();
    }
    else this.deflect();
  }

  updateProjs(dt) {
    const p = this.p, e = this.e;
    const touch = (q) => {                    // 플레이어에게 닿았을 때
      if (p.inv > 0) { q.dodged = true; if (q.lob) q.dead = true; this.dodge(); }
      else if (!q.unb && p.state === 'parry' && this.clock - p.parryAt <= (T.signal ? T.easyWindow : T.parryWindow)) this.reflect(q);
      else if (p.state === 'idle') q.grace = T.signal ? T.easyGrace : T.lateGrace;
      else { q.dead = true; this.hurt(); }
    };
    for (const q of this.projs) {
      if (q.grace > 0) {                      // 닿았지만 아직 늦은 입력을 기다리는 중
        q.grace -= dt;
        if (q.grace <= 0 && !q.dodged && !q.back) { q.dead = true; this.hurt(); }
        continue;
      }
      if (T.signal && !q.glint && !q.back && (!q.lob || Math.abs(q.x1 - p.x) < 14)) {   // 이지 모드: 닿기 직전의 화살·검기가 빛난다
        const left = q.lob ? q.T - q.t : (Math.abs(q.x - p.x) - 8) / q.v;
        if (left < T.flashLead) { q.glint = true; this.rings.push({ x: q.x, y: q.y, r: 3, vr: 110, life: 0.18, max: 0.18, col: q.unb ? 0xff3b3b : 0xffe14a }); if (q.unb) Sfx.lowBlip(); else Sfx.ting(); }
      }
      if (q.lob) {                            // 곡사: 포물선으로 날아가 정해진 자리에 떨어진다
        q.t += dt;
        const k = Math.min(1, q.t / q.T);
        q.x = lerp(q.x0, q.x1, k); q.y = q.line ? lerp(q.y0, GROUND - 15, k) : GROUND - 15 - Math.sin(k * Math.PI) * q.h;
        if (k >= 1) {
          if (Math.abs(q.x1 - p.x) < 14) touch(q);
          else { q.dead = true; this.burst(q.x1, GROUND - 2, 5, 50, 0x94b0c2); }
        }
        continue;
      }
      q.x += q.dir * q.v * dt;
      // 대시 중에는 스쳐 지나가는 거리까지 회피로 인정한다. 뒤로 대시하면 화살과 같은 방향이라,
      // 이게 없으면 대시가 끝난 직후에 화살이 따라와 맞는다 (근접 공격의 "막 벗어난 거리까지 인정"과 같은 규칙)
      const near = p.inv > 0 ? 8 + T.dashSpeed * T.dashTime * 0.6 : 8;
      if (!q.back && !q.dodged && Math.abs(q.x - p.x) < near) touch(q);
      else if (q.back && Math.abs(q.x - e.x) < 10) { q.dead = true; this.projHitsEnemy(q); }
      if (q.x < -20 || q.x > W + 20) q.dead = true;
    }
    this.projs = this.projs.filter((q) => !q.dead);
  }

  // 검기를 쳐냈다: 되돌아가 적을 맞힌다
  reflect(q) {
    const p = this.p;
    if (q.clash && !q.won) { q.grace = 0; this.startLock(q); return; }
    p.state = 'idle'; p.okT = 0.2; p.spam = 0; p.okAt = this.clock;
    this.clash('side');
    q.back = true; q.lob = false; q.y = GROUND - 15; q.dir = sign(this.e.x - q.x); q.v = 380; q.grace = 0;
    this.freeze = 0.09; this.whiteT = 0.07;
    this.cameras.main.shake(100, 0.01);
    this.impacts.push({ x: q.x, y: GROUND - 15, life: 0.14, max: 0.14, size: 14 });
    this.burst(q.x, GROUND - 15, 12, 130, 0xffffff);
    Sfx.clang(1.25);
  }

  projHitsEnemy(q) {
    const e = this.e;
    if (e.state === 'down' || e.state === 'dead' || e.state === 'broken' || e.state === 'stagger') return;
    e.gauge = Math.min(100, e.gauge + (e.def.reflectGauge || 30) * T.gaugeMul * (q.won ? 3 : 1));
    e.lastParry = this.clock; e.flash = 0.14; e.kx = q.dir * 120;
    this.freeze = 0.08;
    this.cameras.main.shake(100, 0.01);
    this.burst(e.x, GROUND - 15, 14, 130, 0xffcd75);
    Sfx.clang(0.7);
    // 되돌아온 화살에 맞아도 쏘던 것을 멈추지 않는다(연달아 쏜 화살은 전부 받아내야 한다). 게이지가 가득 찼을 때만 무너진다
    if (e.gauge >= 100) { e.state = 'deflected'; e.t = 0.3; e.multi = 0; }
  }

  // 저스트 회피: 적만 느려진다. 느려진 공격은 패링하기 쉽고 게이지도 더 쌓인다
  dodge() {
    const e = this.e, p = this.p;
    this.rings.push({ x: p.x, y: GROUND - 10, r: 4, vr: 140, life: 0.3, max: 0.3, col: 0x9fe3ff });
    this.focus = T.focusTime;
    this.freeze = 0.05;
    Sfx.focus();
  }

  deflect() {
    const e = this.e, p = this.p, pd = sign(p.x - e.x);
    if (e.kind === 'h') { this.startLock(null); return; }   // 강공격은 받아내는 것으로 끝나지 않는다
    p.state = 'idle';                 // 성공하면 빈틈 없이 다음 패링 가능
    p.okT = 0.2;                      // 성공 포즈
    p.spam = 0; p.okAt = this.clock;
    this.clash(swingStyle(cutKind(e)));
    p.kx = pd * 40; e.kx = -pd * 150; // 적이 확실하게 밀려난다
    e.state = 'deflected'; e.t = 0.12; e.flash = 0.10;
    e.gauge = Math.min(100, e.gauge + e.def.gaugePer * T.gaugeMul * (this.focus > 0 ? T.focusGaugeMul : 1));
    e.lastParry = this.clock;
    this.freeze = T.hitstopParry;
    const cam = this.cameras.main;
    cam.shake(110, 0.012);
    if (e.def.heft) {   // 무거운 무기: 받아낸 쪽이 크게 밀리고, 적은 거의 버틴다. 멈춤과 흔들림도 더 크다
      p.kx = pd * 200; e.kx = -pd * 50;
      this.freeze = T.hitstopParry * 1.6; cam.shake(170, 0.022);
      this.burst(p.x, GROUND - 2, 8, 70, 0x94b0c2);
      p.numb = p.numbMax = e.def.numb || 0;   // 손이 저리다: 이 시간 동안은 패링을 못 한다 (대시는 된다)
    }
    const fl = e.def.feel;
    if (fl) {           // 무기마다 다른 손맛
      if (fl.ekx !== undefined) e.kx = -pd * fl.ekx;
      if (fl.defl) e.t = fl.defl;
      if (fl.stop) this.freeze = T.hitstopParry * fl.stop;
      if (fl.shake) { cam.resetFX(); cam.shake(70, fl.shake); }
    }
    cam.setZoom(1.06); cam.zoomTo(1, 140);   // 순간 줌 펀치
    this.whiteT = 0.07;                      // 화면 전체가 한순간 번쩍
    const cx = p.x - pd * 12, cy = GROUND - 15;
    this.impacts.push({ x: cx, y: cy, life: 0.14, max: 0.14, size: 16 });
    this.rings.push({ x: cx, y: cy, r: 3, vr: 200, life: 0.18, max: 0.18, col: 0xffffff });
    this.burst(cx, cy, 16, 150, 0xffffff);
    this.burst(cx, cy, 10, 90, 0xffcd75);
    Sfx.clang((e.def.heft ? 0.6 : (fl && fl.pitch) || 1) + e.gauge / 250);
    if (e.gauge >= 100) this.rings.push({ x: e.x, y: GROUND - 13, r: 6, vr: 160, life: 0.3, max: 0.3, col: 0xffcd75 });
  }

  // ── 힘겨루기 ── q가 있으면 강한 화살을 밀어내는 중이다
  startLock(q) {
    const e = this.e, p = this.p, fd = sign(e.x - p.x), cam = this.cameras.main;
    p.state = 'lock'; p.kx = 0; p.numb = 0; p.sw = null; p.ox = fd * 3; p.okT = 0;
    this.pending = null; this.buf = null; this.focus = 0; this.freeze = 0;
    if (!q) { e.state = 'lock'; e.kx = 0; e.x = clamp(p.x + fd * 26, 14, W - 14); p.x = e.x - fd * 26; }
    else { q.x = p.x + fd * 14; q.y = GROUND - 15; q.lob = false; }
    this.lock = { t: 0, v: 0.5, q, fd, px: p.x, ex: e.x, mx: p.x + fd * 13 };
    cam.zoomTo(1.5, 150); cam.pan(this.lock.mx, GROUND - 24, 150);
    cam.shake(160, 0.016); this.whiteT = 0.07;
    this.impacts.push({ x: this.lock.mx, y: GROUND - 16, life: 0.2, max: 0.2, size: 22 });
    this.burst(this.lock.mx, GROUND - 16, 18, 160, 0xffb347);
    setMsg('스페이스 연타!'); this.msgT = 99;
    Sfx.bigClang();
  }

  lockPush() {
    const L = this.lock;
    L.v += T.lockPush;
    this.burst(L.mx, GROUND - 16, 3, 110, 0xffffff);
    this.cameras.main.shake(50, 0.006);
    Sfx.clang(0.9 + L.v * 0.6);
  }

  updateLock(real) {
    const L = this.lock, e = this.e, p = this.p;
    L.t += real;
    L.v -= (T.lockDrain + 0.06 * L.t + 0.04 * (e.def.hp - e.hp)) * real;
    const off = (L.v - 0.5) * 18 * L.fd;       // 밀고 밀리는 만큼 둘이 함께 움직인다
    p.x = clamp(L.px + off, 14, W - 14); L.mx = p.x + L.fd * 13;
    if (L.q) L.q.x = p.x + L.fd * 14; else e.x = clamp(L.ex + off, 14, W - 14);
    if (Math.random() < 0.5) this.burst(L.mx, GROUND - 16, 1, 90, 0xffcd75);
    if (L.v >= 1) this.endLock(true); else if (L.v <= 0 || L.t >= 3.5) this.endLock(false);   // 오래 끌면 밀린다
  }

  endLock(win) {
    const L = this.lock, e = this.e, p = this.p, cam = this.cameras.main;
    this.lock = null; setMsg(''); this.msgT = 0;
    cam.zoomTo(1, 200); cam.pan(W / 2, H / 2, 200);
    p.state = 'idle';
    if (!win) {                                  // 밀렸다: 맞고 튕겨난다
      if (L.q) { L.q.dead = true; L.q.dodged = true; } else { e.state = 'recover'; e.t = 0.5; }
      this.hurt();
      return;
    }
    p.okT = 0.25; this.swing('up');
    cam.shake(220, 0.024); this.whiteT = 0.1;
    this.rings.push({ x: L.mx, y: GROUND - 16, r: 5, vr: 300, life: 0.3, max: 0.3, col: 0xffb347 });
    this.burst(L.mx, GROUND - 16, 26, 220, 0xffb347);
    this.burst(L.mx, GROUND - 16, 12, 140, 0xffffff);
    if (L.q) { L.q.won = true; this.reflect(L.q); this.freeze = 0.16; return; }   // 화살을 밀어 되돌린다. 게이지가 세 배로 찬다
    e.gauge = Math.min(100, e.gauge + T.lockGauge); e.lastParry = this.clock;
    e.state = 'deflected'; e.t = 0.5; e.flash = 0.2; e.kx = L.fd * 300; p.kx = -L.fd * 40;
    this.freeze = 0.16;
    Sfx.bigClang();
  }

  hurt() {
    const e = this.e, p = this.p, pd = sign(p.x - e.x);
    p.hp -= e.def.dmg || 1;
    p.state = 'hurt'; p.t = T.hurtStun; p.flash = 0.2; p.kx = pd * 130;
    e.gauge = Math.max(0, e.gauge - T.gaugeLossOnHit);
    this.freeze = T.hitstopHurt;
    this.cameras.main.shake(140, 0.012);
    this.burst(p.x, GROUND - 10, 8, 90, 0xff5555);
    Sfx.hurt();
    if (p.hp <= 0) { this.over = 'lose'; setMsg('패배\nR 다시 · Esc 메뉴'); }
  }

  // ── 처형: 파고들어 겨눈다 → 깊이 찌르고 멈춘다 → 뽑아 벤다 ──
  execute() {
    const e = this.e, p = this.p, pd = sign(p.x - e.x), from = p.x;
    p.state = 'counter'; e.state = 'broken'; e.kx = 0; this.projs = [];
    e.x = clamp(e.x, 50, W - 50);                       // 베고 지나갈 자리를 남긴다
    p.x = e.x + pd * 30; p.sw = null; p.ox = 0; p.mv = 0;
    p.kx = 0; p.numb = 0; p.inv = 0; this.pending = null; this.buf = null; this.focus = 0;
    this.cine = { t: 0, step: 0, dir: -pd, x: e.x };   // dir: 베고 지나가는 방향
    setMsg(''); this.msgT = 0;
    this.streaks.push({ x1: from, y1: GROUND - 12, x2: p.x, y2: GROUND - 12, life: 0.2, max: 0.2, col: 0x9fe3ff, w: 8 });
    const cam = this.cameras.main;
    cam.zoomTo(1.6, 220);
    cam.pan((p.x + e.x) / 2, GROUND - 24, 220);
    Sfx.swish();
  }

  updateCine(real) {
    const c = this.cine, e = this.e, p = this.p, cam = this.cameras.main;
    const cutAt = 0.45, bloodAt = cutAt + 0.42;
    const y = GROUND - 13, d = c.dir;
    c.t += real;
    if (c.step === 0 && c.t >= cutAt) {              // 촥: 한순간에 베고 지나간다
      c.step = 1;
      const from = p.x;
      p.x = c.x + d * 34;
      this.streaks.push({ x1: from, y1: y, x2: p.x, y2: y, life: 0.3, max: 0.3, col: 0xffffff, w: 4 });
      this.freeze = T.hitstopCounter; e.flash = 0.2;
      cam.shake(160, 0.025);
      cam.flash(90, 255, 255, 255);
      this.burst(c.x, y, 14, 150, 0xffffff);
      Sfx.slash(); Sfx.bigClang();
    } else if (c.step === 1 && c.t >= bloodAt) {     // 한 박자 뒤에 터진다
      c.step = 2;
      e.hp--; e.gauge = 0; e.flash = 0.2;
      e.state = 'down'; e.t = 1.8; e.kx = d * 60;
      this.freeze = 0.1;
      cam.shake(240, 0.022);
      for (let i = -2; i <= 2; i++) this.burst(c.x + d * i * 9, y - i * 6, 10, 150, 0xff5555);   // 베인 선을 따라 뿜는다
      this.burst(c.x, y, 24, 210, 0xff5555);
      this.rings.push({ x: c.x, y, r: 5, vr: 240, life: 0.3, max: 0.3, col: 0xff5555 });
      Sfx.slash();
    } else if (c.step === 2 && c.t >= bloodAt + 0.75) {
      this.cine = null;
      p.state = 'idle';
      cam.zoomTo(1, 250);
      cam.pan(W / 2, H / 2, 250);
      if (e.hp <= 0) {
        e.state = 'dead';
        if (!this.single && this.stage < ENEMIES.length - 1) { this.inter = { t: 1.8 }; setMsg('다음 상대: ' + ENEMIES[this.stage + 1].name); this.msgT = 0; }
        else { this.over = 'win'; setMsg((this.single ? '승리!' : '모든 상대를 쓰러뜨렸다!') + '\nR 다시 · Esc 메뉴'); }
      }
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

    if ((e.state === 'windup' || e.state === 'flurry') && e.glinted) {   // 섬광 동안 배경이 어두워져 색이 도드라진다
      g.fillStyle(0x000000, 0.35).fillRect(-100, -80, W + 200, H + 160);
    }
    if (this.cine || this.lock) g.fillStyle(0x000000, 0.5).fillRect(-100, -80, W + 200, H + 160);   // 처형: 둘만 남긴다
    for (const s of this.streaks) {
      g.lineStyle(s.w, s.col, s.life / s.max).lineBetween(s.x1, s.y1, s.x2, s.y2);
    }
    for (const s of this.ghosts) g.fillStyle(0x9fe3ff, 0.45 * s.life / s.max).fillRect(Math.round(s.x - 7), GROUND - 16, 14, 16);
    for (const s of this.eghosts) g.fillStyle(e.def.col, 0.35 * s.life / s.max).fillRect(Math.round(s.x - e.def.w / 2), GROUND - e.def.h - (s.air || 0), e.def.w, e.def.h);
    this.drawEnemy(g, e, p);
    for (const q of this.projs) {         // 날아오는 것들. 쳐내면 노랗게 변해 되돌아간다
      const c = q.back || (q.glint && !q.unb) ? 0xffe14a : q.clash ? 0xff8a3d : (q.unb ? 0xff3b3b : (q.shape === 'wave' ? 0x73eff7 : 0xf4f4f4));
      if (q.shape === 'wave') {           // 검기: 초승달
        g.lineStyle(2, c);
        g.beginPath();
        if (q.dir > 0) g.arc(q.x - 6, q.y, 9, -1.1, 1.1, false); else g.arc(q.x + 6, q.y, 9, Math.PI + 1.1, Math.PI - 1.1, true);
        g.strokePath();
        g.fillStyle(c, 0.35).fillRect(Math.round(q.x - q.dir * 14), q.y - 1, 10, 2);
      } else if (q.shape === 'quake') {   // 충격파: 바닥을 타고 오는 빨간색 물결
        g.fillStyle(c).fillRect(Math.round(q.x - 3), GROUND - 12, 6, 12);
        g.fillStyle(c, 0.5).fillRect(Math.round(q.x - q.dir * 9 - 2), GROUND - 7, 5, 7);
      } else if (q.lob && !q.back) {      // 곡사: 화살과, 떨어질 자리 표시
        const k = q.t / q.T, vy = q.line ? (GROUND - 15 - q.y0) / 160 : -Math.cos(k * Math.PI), vx = (q.x1 - q.x0) / 160;
        const n = Math.hypot(vx, vy) || 1;
        g.lineStyle(2, c).lineBetween(q.x - vx / n * 5, q.y - vy / n * 5, q.x + vx / n * 5, q.y + vy / n * 5);
        g.lineStyle(1, 0xdfe7f2, 0.4 + 0.6 * k).lineBetween(q.x1 - 5, GROUND + 2, q.x1 + 5, GROUND + 2);
        g.fillStyle(0xdfe7f2, 0.4 + 0.6 * k).fillRect(Math.round(q.x1) - 1, GROUND - 2 - Math.round(3 * (1 - k)), 2, 2);
      } else {                            // 화살
        g.lineStyle(q.unb || q.big ? 3 : 2, c).lineBetween(q.x - q.dir * (q.big ? 14 : 9), q.y, q.x + q.dir * 3, q.y);
        if (q.big && !q.back) g.fillStyle(0xc8a26a).fillRect(Math.round(q.x - q.dir * 15) - 1, q.y - 3, 3, 6);   // 묵직한 화살: 굵고 깃이 크다
        g.fillStyle(c, 0.3).fillRect(Math.round(Math.min(q.x - q.dir * 9, q.x - q.dir * 22)), q.y - 1, 13, 1);
      }
    }
    for (const q of this.projs) {         // 이지 모드: 빛나는 화살에는 번뜩이는 십자별
      if (!q.glint || q.back || q.dead) continue;
      const col = q.unb ? 0xff3b3b : 0xffe14a;
      g.lineStyle(2, col).lineBetween(q.x - 9, q.y, q.x + 9, q.y).lineBetween(q.x, q.y - 9, q.x, q.y + 9);
      g.fillStyle(0xffffff).fillRect(Math.round(q.x) - 2, Math.round(q.y) - 2, 4, 4);
    }
    for (const a of this.arcs) {          // 베는 궤적: 공격이 "나갔다"는 게 눈에 남는다
      g.lineStyle(3, a.col, a.life / a.max);
      if (a.kind === 't') g.lineBetween(a.x, GROUND - 15, a.x + a.dir * (a.len || 36), GROUND - 15);
      else {
        g.beginPath();
        const r = a.r || 24;
        if (a.kind === 'r') {   // 올려치기: 아래에서 앞으로 올라가는 궤적
          if (a.dir > 0) g.arc(a.x, GROUND - 15, r, -0.9, 1.3, false);
          else g.arc(a.x, GROUND - 15, r, Math.PI + 0.9, Math.PI - 1.3, true);
        }
        else if (a.dir > 0) g.arc(a.x, GROUND - 15, r, -1.9, 0.5, false);
        else g.arc(a.x, GROUND - 15, r, Math.PI + 1.9, Math.PI - 0.5, true);
        g.strokePath();
      }
    }
    this.drawPlayer(g, p, e);
    for (const r of this.rings) g.lineStyle(1, r.col, r.life / r.max).strokeCircle(r.x, r.y, r.r);
    for (const s of this.sparks) {
      g.fillStyle(s.col, Math.min(1, (s.life / s.max) * 1.5)).fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }

    if (this.lock) {   // 힘겨루기 막대: 파란 쪽이 내 힘. 끝까지 밀면 이긴다
      const L = this.lock, bw = 46, x0 = Math.round(L.mx - bw / 2), y0 = GROUND + 7, v = clamp(L.v, 0, 1);
      g.fillStyle(0x000000, 0.7).fillRect(x0 - 1, y0 - 1, bw + 2, 6);
      g.fillStyle(0xff8a3d).fillRect(x0, y0, bw, 4);
      if (L.fd > 0) g.fillStyle(0x41a6f6).fillRect(x0, y0, Math.round(bw * v), 4);
      else g.fillStyle(0x41a6f6).fillRect(x0 + Math.round(bw * (1 - v)), y0, Math.round(bw * v), 4);
      g.fillStyle(0xffffff).fillRect(x0 + Math.round(bw * (L.fd > 0 ? v : 1 - v)) - 1, y0 - 2, 2, 8);
    }
    for (const s of this.impacts) {       // 충돌 지점의 별 모양 섬광 (히트스톱 동안 그대로 멈춰 보인다)
      const k = s.life / s.max, a = s.size * (0.5 + 0.5 * k), b = a * 0.55;
      g.lineStyle(2, 0xffffff, 1)
        .lineBetween(s.x - a, s.y, s.x + a, s.y).lineBetween(s.x, s.y - a, s.x, s.y + a);
      g.lineStyle(1, 0xffcd75, 1)
        .lineBetween(s.x - b, s.y - b, s.x + b, s.y + b).lineBetween(s.x - b, s.y + b, s.x + b, s.y - b);
    }
    const c = this.cine;
    if (c && c.step > 0) {   // 몸을 가로지르는 베인 자국. 처음엔 희고 굵게, 터진 뒤에는 붉게 사라진다
      const since = c.t - 0.87, k = c.step === 1 ? 1 : clamp(1 - since / 0.4, 0, 1), y = GROUND - 14, d = c.dir;
      const blade = (w, col, alpha) => g.fillStyle(col, alpha).fillTriangle(c.x - d * 52, y + 20, c.x + d * 56, y - 30, c.x + d * w, y + w)
        .fillTriangle(c.x - d * 52, y + 20, c.x + d * 56, y - 30, c.x - d * w, y - w);
      blade(5 * k, c.step === 1 ? 0x9fe3ff : 0xff5555, 0.8 * k);
      blade(2 * k, 0xffffff, k);
    }
    if (this.whiteT > 0) g.fillStyle(0xffffff, 0.35 * this.whiteT / 0.07).fillRect(-100, -80, W + 200, H + 160);
    if (this.focus > 0 && !this.cine) {   // 슬로모션 중 화면이 푸르게 물든다
      g.fillStyle(0x3b5dc9, 0.22 * Math.min(1, this.focus / 0.3)).fillRect(-100, -80, W + 200, H + 160);
    }

    // 체력 표시
    for (let i = 0; i < T.playerHP; i++) {
      g.fillStyle(i < p.hp ? 0x41a6f6 : 0x29366f).fillRect(8 + i * 8, 8, 6, 6);
    }
    for (let i = 0; i < e.def.hp; i++) {
      g.fillStyle(i < e.hp ? e.def.col : 0x333c57).fillRect(W - 14 - i * 8, 8, 6, 6);
    }
  }

  drawPlayer(g, p, e) {
    const fd = p.state === 'counter' && this.cine ? this.cine.dir : sign(e.x - p.x), top = GROUND - 20;   // 처형 중에는 베는 방향을 본다
    let col = 0x41a6f6;
    if (p.state === 'recover') col = 0x2a5f8f;      // 빈틈일 때 어두워진다
    if (p.state === 'parry') col = 0x9fe3ff;
    if (p.okT > 0) col = 0xfff2a8;
    if (p.flash > 0) col = 0xff5555;
    if (p.state === 'dash') {             // 대시: 낮고 넓게 찌그러진다
      g.fillStyle(0x9fe3ff).fillRect(Math.round(p.x - 8), GROUND - 14, 16, 14);
      return;
    }
    if (p.numb > 0 && p.okT <= 0 && p.flash <= 0) col = p.numbTry > 0 ? 0xffcd75 : 0x5d7fa3;   // 저린 동안 탁해진다. 눌러도 안 되면 노랗게 깜빡
    const exec = p.state === 'counter';
    const ox = exec ? 0 : (p.ox || 0);
    const step = p.mv ? Math.sin(p.walk || 0) : 0;
    const dip = (p.whiff > 0 ? 2 : 0) + (p.mv && Math.abs(step) > 0.7 ? 1 : 0);   // 헛치면 주저앉고, 걸으면 들썩인다
    const bx = p.x + ox, by = top + dip;
    // 다리: 걸을 때는 번갈아 딛고, 몸이 쏠리면 벌려서 버틴다
    const spread = Math.min(3, Math.abs(ox) * 0.6);
    for (const side of [-1, 1]) {
      const lx = p.x + side * (3 + spread) + side * step * 2.5 + ox * 0.3;
      const lift = side * step > 0.3 ? 2 : 0;
      g.lineStyle(3, col).lineBetween(Math.round(bx + side * 3), by + 13, Math.round(lx), GROUND - lift);
    }
    g.fillStyle(col).fillRect(Math.round(bx - 6), by, 12, 14);
    g.fillStyle(0x1a1c2c).fillRect(Math.round(bx + fd * 2 - 1), by + 4, 3, 2); // 눈
    if (p.numb > 0) {   // 저림이 풀리기까지 남은 시간
      g.fillStyle(0x333c57).fillRect(Math.round(p.x - 7), top - 5, 14, 2);
      g.fillStyle(0xffcd75).fillRect(Math.round(p.x - 7), top - 5, Math.ceil(14 * p.numb / (p.numbMax || 1)), 2);
    }
    const hx = bx + fd * 9, hy = GROUND - 11 + dip;
    if (!exec) this.drawArm(g, bx + fd * 3, by + 6, hx, hy, col);
    if (p.sw && !exec && p.state !== 'hurt') {   // 쳐내기: 검이 빠르게 훑고 지나가며 부채꼴 잔상을 남긴다
      const [from, to] = SWINGS[p.sw.style][p.sw.alt];
      const k = clamp(p.sw.t / 0.07, 0, 1), now = from + (to - from) * (1 - (1 - k) * (1 - k));
      const at = (deg, r) => {
        const rad = deg * Math.PI / 180;
        return [hx + fd * Math.cos(rad) * r, hy - Math.sin(rad) * r];
      };
      const fade = clamp(1 - (p.sw.t - 0.05) / 0.11, 0, 1);
      const col2 = p.okT > 0 ? 0xfff2a8 : 0x9fe3ff;
      for (let n = 0; n < 6 && fade > 0; n++) {
        const a0 = from + (now - from) * n / 6, a1 = from + (now - from) * (n + 1) / 6;
        const [x0, y0] = at(a0, 17), [x1, y1] = at(a1, 17);
        g.fillStyle(col2, fade * (0.15 + 0.55 * (n + 1) / 6)).fillTriangle(hx, hy, x0, y0, x1, y1);
      }
      const [tx2, ty2] = at(now, 17);
      this.drawSword(g, hx, hy, tx2, ty2, 0xffffff, 2);
    } else {
      let tx = fd * 9, ty = -11;   // 평소: 검끝을 상대 쪽 위로 세운 경계 자세
      if (p.numb > 0) { tx = fd * 3 + (Math.random() * 2 - 1); ty = 10; }   // 손이 저리다: 검이 처지고 떨린다
      if (p.state === 'recover') { tx = fd * 4; ty = 10; }
      if (p.state === 'hurt') { tx = -fd * 6; ty = -8; }
      if (p.state === 'lock') { tx = fd * 7 + (Math.random() - 0.5); ty = -13; }   // 힘겨루기: 검을 맞대고 버틴다
      if (p.state === 'counter' && this.cine) {   // 처형: 칼을 뒤로 눕혀 모았다가 → 베고 지나간 자세
        const d = this.cine.dir;
        if (this.cine.step === 0) { this.drawArm(g, bx, by + 6, bx - d * 5, hy + 3, col); this.drawSword(g, bx - d * 5, hy + 3, bx - d * 21, hy + 7, 0xffffff, 2); return; }
        this.drawArm(g, bx + d * 3, by + 6, bx + d * 9, hy - 4, col); this.drawSword(g, bx + d * 9, hy - 4, bx + d * 23, hy - 15, 0xffffff, 2);
        return;
      }
      this.drawSword(g, hx, hy, hx + tx, hy + ty, 0xdfe7f2, 2);
    }
  }

  // 팔과 손: 어깨에서 손까지. 검이 몸에 꽂힌 선이 아니라 "쥐고 있는" 것으로 보이게 한다
  drawArm(g, sx, sy, hx, hy, col) {
    g.lineStyle(2, col).lineBetween(sx, sy, hx, hy);
    g.fillStyle(0xf2d3ab).fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3);
  }

  // 한손검: 손잡이, 코등이, 날
  drawSword(g, hx, hy, tx, ty, col, w) {
    const L = Math.hypot(tx - hx, ty - hy) || 1, ux = (tx - hx) / L, uy = (ty - hy) / L;
    g.lineStyle(2, 0x6b4a2b).lineBetween(hx - ux * 2, hy - uy * 2, hx + ux * 2, hy + uy * 2);
    g.lineStyle(Math.max(2, w), col).lineBetween(hx + ux * 2, hy + uy * 2, tx, ty);
    g.lineStyle(1, 0xc8a26a).lineBetween(hx + ux * 2 - uy * 3, hy + uy * 2 + ux * 3, hx + ux * 2 + uy * 3, hy + uy * 2 - ux * 3);
  }

  // 창: 손 뒤로도 길게 나가는 나무 자루, 잎 모양 창날, 붉은 술, 그리고 자루를 쥔 두 손
  drawSpear(g, hx, hy, tx, ty, col, bx, armCol) {
    const L = Math.hypot(tx - hx, ty - hy) || 1, ux = (tx - hx) / L, uy = (ty - hy) / L;
    const at = (d, side = 0) => [hx + ux * d - uy * side, hy + uy * d + ux * side];
    const butt = at(uy < -0.05 ? -Math.min(20, (GROUND - hy) / -uy) : -20);   // 자루 끝은 땅을 뚫지 않는다
    const neck = at(L - 10), rear = at(-9);
    g.lineStyle(2, 0xa8763e).lineBetween(butt[0], butt[1], neck[0], neck[1]);
    const l = at(L - 7, 3.5), r = at(L - 7, -3.5), tip = at(L + 2);
    g.fillStyle(col).fillTriangle(neck[0], neck[1], l[0], l[1], tip[0], tip[1]).fillTriangle(neck[0], neck[1], r[0], r[1], tip[0], tip[1]);
    const t1 = at(L - 13, 4), t2 = at(L - 15, 1);
    g.lineStyle(2, 0xd93b3b).lineBetween(neck[0], neck[1], t1[0], t1[1] + 2).lineBetween(neck[0], neck[1], t2[0], t2[1] + 4);
    // 두 팔과 손
    g.lineStyle(2, armCol).lineBetween(bx, hy - 5, hx, hy).lineBetween(bx, hy - 5, rear[0], rear[1]);
    g.fillStyle(0xf2d3ab).fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3).fillRect(Math.round(rear[0]) - 1, Math.round(rear[1]) - 1, 3, 3);
  }

  // 대검: 선 하나가 아니라 넓은 날, 가로로 긴 코등이, 두 손으로 쥐는 긴 자루를 그린다
  drawGreat(g, hx, hy, tx, ty, col) {
    const L = Math.hypot(tx - hx, ty - hy) || 1, ux = (tx - hx) / L, uy = (ty - hy) / L, nx = -uy, ny = ux;
    const plain = col === 0xdfe7f2, body = plain ? 0x9aa7ba : col, edge = plain ? 0xeef3fa : 0xffffff;
    const bw = 3.5, gx = hx + ux * 4, gy = hy + uy * 4, sx = tx - ux * 6, sy = ty - uy * 6;   // 코등이 위치, 날이 좁아지기 시작하는 곳
    g.lineStyle(2, 0x6b4a2b).lineBetween(hx - ux * 6, hy - uy * 6, gx, gy);                   // 자루
    g.fillStyle(body);
    g.fillTriangle(gx + nx * bw, gy + ny * bw, gx - nx * bw, gy - ny * bw, sx + nx * bw, sy + ny * bw);
    g.fillTriangle(gx - nx * bw, gy - ny * bw, sx + nx * bw, sy + ny * bw, sx - nx * bw, sy - ny * bw);
    g.fillTriangle(sx + nx * bw, sy + ny * bw, sx - nx * bw, sy - ny * bw, tx, ty);          // 뾰족한 끝
    g.lineStyle(1, edge).lineBetween(gx - nx * bw, gy - ny * bw, sx - nx * bw, sy - ny * bw).lineBetween(sx - nx * bw, sy - ny * bw, tx, ty);   // 날 선
    g.lineStyle(1, 0x5b6678).lineBetween(gx, gy, sx, sy);                                     // 가운데 홈
    g.lineStyle(2, 0xc8a26a).lineBetween(gx + nx * 6, gy + ny * 6, gx - nx * 6, gy - ny * 6); // 코등이
  }

  drawEnemy(g, e, p) {
    const fd = sign(p.x - e.x);
    if (e.state === 'down' || e.state === 'dead') {
      g.fillStyle(e.flash > 0 ? 0xffffff : e.def.col, e.state === 'dead' ? 0.45 : 0.8);
      g.fillRect(Math.round(e.x - e.def.h / 2), GROUND - 10, e.def.h, 10);
      return;
    }
    const d = e.def, bow = d.weapon === 'bow', spear = d.weapon === 'spear';
    const dual = d.weapon === 'dual';
    const sword = d.weapon === 'sword', great = d.weapon === 'great';
    const rest = spear ? 0.1 : dual ? 0.25 : sword ? -0.5 : 0.5;   // 검객은 검끝을 위로 세운 경계 자세          // 평소 검끝 각도. 창은 거의 수평으로 상대를 겨눈다
    let col = d.col, lean = 0, ang = rest, len = d.len, bladeCol = 0xdfe7f2, bladeW = d.bw, jx = 0, hand = 0, squash = 0, twin = false;   // twin: (쌍검이 아닌 무기의) 연속 찌르기는 검이 두 겹으로 보인다
    let nocked = false, pull = 0, aim = 0;   // 활: 화살을 메겼는가, 당긴 정도, 겨눈 각도
    let thrustK = 0;                         // 찌르기가 튀어나간 정도 (속도선을 그린다)
    let vspin = null;                        // 수레베기: 검이 세로로 도는 각도
    let spin = null;                         // 회전베기: 검이 몸 둘레를 도는 각도 (0 = 앞, π = 뒤)
    const air = this.airOf(e);
    // 섬광 신호: 노랑 = 패링, 빨강 = 대시. 페이크는 켜지지 않는다
    const flashOn = (e.state === 'windup' || e.state === 'flurry') && e.glinted;
    const flashCol = e.noParry ? 0xff3b3b : 0xffe14a;
    if (e.state === 'windup') {
      const hold = Math.max(0.01, e.wind - e.rel);
      // 변초: 앞쪽 ph초 동안은 가짜 자세(pre)를 보여주다가, 진짜 자세로 다시 잡는다
      const el = e.wind - e.t, pre = !!e.pre && el < e.ph, pk = pre ? e.pre : e.kind;
      const kh = clamp((pre ? el : el - (e.ph || 0)) / Math.min(0.18, hold), 0, 1);   // 준비 자세로 들어가는 정도
      const kr = e.t <= e.rel ? 1 - e.t / e.rel : 0;                   // 휘두르기 진행 (0 → 1, 1에서 닿는다)
      // 휘두르기는 두 박으로 나뉜다: 앞 35%는 뒤로 한 번 더 움찔(이게 "지금 온다"는 신호),
      // 나머지는 점점 빨라지며 한 번에 끊어 친다. 느릿하게 내려오는 구간이 없다.
      const tell = kr > 0 ? Math.min(1, kr / 0.35) : 0;
      const sw = kr > 0.35 ? Math.pow((kr - 0.35) / 0.65, 2.5) : 0;
      if (pk === 't' || pk === 'f') {   // 찌르기: 검을 수평으로 뒤로 당겼다가 내지른다
        const slow = !pre && e.c && e.c.slow, sr = slow ? SLOW_SNAP : THRUST_SNAP;   // 엇박 찌르기: 더 길게 당겨 버틴다
        const snap = kr > 1 - sr ? Math.pow((kr - (1 - sr)) / sr, 1.5) : 0;   // 마지막 순간에만 튀어나간다
        const far = (spear ? 24 : 17) + (slow ? 7 : 0), tl = slow ? (kr > 0 ? Math.min(1, kr / 0.2) : 0) : tell;
        ang = lerp(rest, slow ? -0.12 : 0, kh) * (1 - snap); hand = lerp(0, slow ? -14 : -8, kh) - 4 * tl + far * snap; lean = lerp(0, slow ? -6 : -4, kh) - 3 * tl + 12 * snap;
        if (slow) { squash = -3 * kh * (1 - snap); if (kr > 0.2 && snap === 0) jx = Math.random() * 1.2 - 0.6; }
        thrustK = snap;
        twin = twin || pk === 'f';   // 연속 찌르기는 검이 두 겹으로 보인다
      } else if (pk === 'j') {             // 점프 내려찍기: 웅크렸다가 뛰어올라 떨어지며 찍는다
        squash = kr > 0 ? 0 : 6 * kh;
        ang = kr > 0.7 ? lerp(-2.2, 0.3, (kr - 0.7) / 0.3) : lerp(rest, -2.2, Math.max(kh, tell));
        lean = kr > 0 ? 3 : -2 * kh;
      } else if (bow) {                         // 활: 시위를 당겼다가 놓는다
        nocked = true; pull = 4 * kh + 3 * tell - 7 * sw; aim = e.kind === 'l' ? -0.95 : e.kind === 'k' ? 0.55 * Math.max(kh * 0.3, tell) : 0; lean = -kh;
        if (e.kind === 'k') squash = kr > 0 ? 0 : 6 * kh;   // 웅크렸다가 뛰어오른다
      } else if (pk === 'v') {              // 수레베기: 검을 머리 위로 곧게 세웠다가 내리찍는다 (내려치기보다 꼿꼿하다)
        ang = lerp(lerp(rest, -1.57, kh) - 0.3 * tell, 0.3, sw); lean = lerp(0, -2, kh) - 2 * tell + 9 * sw;
      } else if (pk === 'w' || pk === 'z') {              // 회전베기: 검을 옆으로 뒤까지 젖혔다가, 반 바퀴 돌려 앞을 벤다
        spin = lerp(lerp(0, Math.PI, kh) + 0.3 * tell, Math.PI * 2, sw); lean = lerp(0, -3, kh) - 2 * tell + 6 * sw;
      } else if (pk === 'r') {              // 올려치기: 몸을 낮추고 검끝을 땅에 댔다가, 아래에서 위로 올려 벤다
        ang = lerp(lerp(rest, 1.5, kh) + 0.25 * tell, -1.3, sw); lean = lerp(0, 2, kh) - 3 * tell + 8 * sw;
        squash = 5 * kh * (1 - sw);
      } else if (pk === 's') {              // 검기: 검을 뒤로 낮게 뺐다가 올려 벤다
        ang = lerp(lerp(rest, 2.6, kh) + 0.3 * tell, -0.6, sw); lean = lerp(0, -3, kh) + 4 * sw;
        bladeCol = 0x73eff7;
      } else if (pk === 'c') {              // 번갈아 베기의 첫 타: 몸을 낮추고 두 검을 앞에서 X자로 엇갈린다. 이 자세가 보이면 연달아 온다
        ang = lerp(lerp(rest, -0.9, kh) - 0.35 * tell, 0.3, sw); lean = lerp(0, -2, kh) - 2 * tell + 9 * sw;
        squash = 3 * kh * (1 - sw); if (kr === 0) jx = Math.random() * 0.8 - 0.4;
      } else if (pk === 'd') {              // 엇박 베기: 발돋움해 높이 치켜들고, 움찔한 뒤 멈칫 버티다가 한 번에 내리꽂는다
        const tl = kr > 0 ? Math.min(1, kr / 0.2) : 0, snap = kr > 1 - DELAY_SNAP ? Math.pow((kr - (1 - DELAY_SNAP)) / DELAY_SNAP, 2) : 0;
        ang = lerp(lerp(rest, -2.75, kh) - 0.3 * tl, 0.3, snap); lean = lerp(0, -5, kh) - 2 * tl + 13 * snap;
        squash = -3 * kh * (1 - snap);
        if (kr > 0.2 && snap === 0) jx = Math.random() * 1.2 - 0.6;   // 버티는 동안 떤다
      } else if (pk === 'n') {              // 빠른 베기: 몸을 낮추고 어깨까지만 들었다가 짧게 벤다
        ang = lerp(lerp(rest, -1.35, kh) - 0.3 * tell, 0.3, sw); lean = lerp(0, 1, kh) - 2 * tell + 8 * sw;
        squash = 4 * kh * (1 - sw);
      } else {                                  // 내려치기: 머리 위로 들었다가 내려친다
        ang = lerp(lerp(rest, -2.2, kh) - 0.35 * tell, 0.3, sw); lean = lerp(0, -3, kh) - 2 * tell + 9 * sw;
      }
      if (this.clock - (e.raidAt ?? -9) < 0.18) { bladeCol = 0xffffff; bladeW = Math.max(2, d.bw) + 1; }   // 방금 바꿔 쥔 무기가 번뜩인다
      if (kr > 0 && kr < (pk === 'd' || (e.c && e.c.slow) ? 0.2 : 0.35)) { bladeCol = 0xffffff; bladeW = Math.max(2, d.bw); }     // 움찔하는 순간 날이 번뜩인다
      if (kr === 0 && hold >= 0.7 && e.wind - e.t > 0.35) jx = Math.random() * 2 - 1;   // 길게 모으는 중: 떤다
      if (e.unb && !pre) { col = 0xe0162b; bladeCol = 0xff3b3b; bladeW = 2; }
      else if ((e.kind === 'h' || (e.c && e.c.clash)) && !pre) { col = 0xff8a3d; bladeCol = 0xffb347; bladeW = Math.max(2, d.bw); }   // 강공격: 주황빛   // 패링 불가: 빨간색 (변초면 자세를 바꾼 뒤부터)
      else if (flashOn) { bladeCol = flashCol; bladeW = 2; }
    } else if (e.state === 'strike') {
      if (e.kind === 't' || e.kind === 'f') { lean = 5; ang = 0; hand = 4; twin = twin || e.kind === 'f'; }
      else if (e.kind === 's') { lean = 2; ang = -0.6; }
      else if (e.kind === 'r') { lean = 5; ang = -1.3; }
      else if (e.kind === 'w' || e.kind === 'z') { lean = 3; spin = 0; }
      else if (cutKind(e) === 'r') { lean = 5; ang = -1.1; }
      else { lean = 4; ang = 0.3; }
      if (e.unb) { col = 0xe0162b; bladeCol = 0xff3b3b; bladeW = 2; }
    } else if (e.state === 'flurry') {
      const kf = 1 - e.t / (e.flGap || 0.26);          // 0 → 1, 1에서 닿는다
      if (bow) { nocked = true; pull = 6 * Math.min(1, kf * 2); }
      else if (e.kind === 'v') {   // 세로로 한 바퀴: 내려친 검이 뒤로 넘어가 머리 위를 지나 다시 내리찍힌다
        vspin = 0.3 + Math.PI * 2 * (kf < 0.5 ? kf : 0.5 + 0.5 * Math.pow((kf - 0.5) / 0.5, 1.8)); lean = 3;
        if (e.t <= W_CUE && e.t > W_CUE - 0.12) { bladeCol = 0xffffff; bladeW = d.bw + 1; }
      }
      else if (e.kind === 'w') {   // 한 바퀴 돈다: 검이 뒤로 넘어가는 앞 절반이 "또 온다"는 신호(날이 번뜩인다)
        spin = Math.PI * 2 * (kf < 0.5 ? kf : 0.5 + 0.5 * Math.pow((kf - 0.5) / 0.5, 1.8)); lean = 2;
        if (e.t <= W_CUE && e.t > W_CUE - 0.12) { bladeCol = 0xffffff; bladeW = d.bw + 1; }
      }
      else if (e.kind === 'c') {   // 번갈아 베기: 다른 손의 검을 젖혔다가(앞 절반, 날이 번뜩인다) 끊어 벤다. 아래에서 위로, 위에서 아래로 번갈아
        const back = Math.min(1, kf / 0.5), out = kf > 0.5 ? Math.pow((kf - 0.5) / 0.5, 2.5) : 0;
        const up = cutKind(e) === 'r';
        ang = up ? lerp(lerp(0.3, 1.5, back), -1.1, out) : lerp(lerp(-1.1, -2.1, back), 0.3, out);
        lean = 4 - 6 * back + 8 * out; hand = -3 * back + 4 * out;
        if (kf < 0.5) { bladeCol = 0xffffff; bladeW = 2; }
      }
      else {   // 당겼다가(앞 절반, 날이 번뜩인다) 내지른다
        const back = Math.min(1, kf / 0.5), out = kf > 0.5 ? Math.pow((kf - 0.5) / 0.5, 2.5) : 0;
        ang = 0; hand = 4 - 12 * back + 15 * out; lean = 5 - 9 * back + 10 * out; twin = true;
        if (kf < 0.5) { bladeCol = 0xffffff; bladeW = 2; }
      }
    } else if (e.state === 'swap') {   // 무기 교체: 크게 돌려 쥔다. 새 무기는 번뜩인다
      ang = rest + (1 - e.t / T.swapTime) * Math.PI * 4; lean = -2; hand = 2;
      if (e.swapped) { bladeCol = 0xffffff; bladeW = Math.max(2, d.bw); }
    } else if (e.state === 'deflected') { lean = -4; ang = -2.7; }
    else if (e.state === 'lock') { lean = 5; ang = -1.0; jx = Math.random() - 0.5; col = 0xff8a3d; }   // 힘겨루기: 몸을 실어 누른다
    else if (e.state === 'stagger') {   // 무너짐: 무릎이 꺾이고 검끝이 땅에 닿은 채 휘청인다
      squash = 7; lean = -3; ang = 1.2; jx = Math.sin(this.clock * 18);
    } else if (e.state === 'broken') { squash = 6; lean = -5; ang = 1.4; }
    const pop = flashOn ? Math.max(0, 1 - e.fa / 0.12) : 0;   // 섬광이 터진 직후 1 → 0
    if (flashOn && pop > 0.4) col = flashCol;      // 켜지는 순간 몸 전체가 물든다
    if (e.flash > 0) col = 0xffffff;
    const lift = Math.min(3, Math.floor(Math.abs(e.kx) / 50));   // 뛸 때 살짝 뜬다
    const bx = e.x + fd * lean + jx, top = GROUND - d.h - lift - air + squash, hw = d.w / 2;
    if (air > 0) g.fillStyle(0x000000, 0.4).fillRect(Math.round(e.x - hw), GROUND - 1, d.w, 2);   // 그림자: 떨어질 자리
    // 다리. 전체 키는 그대로 두고 몸통 아래를 다리로 나눈다. 움직이면 번갈아 딛고, 내지르면 앞발이 따라 나간다
    const legH = Math.round(d.h * 0.3), bodyH = d.h - squash - legH, foot = GROUND - air;
    const moving = Math.abs(e.x - (e.px === undefined ? e.x : e.px)) > 0.15;
    if (this.mode === 'play' && this.freeze <= 0) { e.step = moving ? Math.sin(e.x * 0.35) : 0; e.px = e.x; }
    const step = e.step || 0;
    for (const side of [-1, 1]) {
      const front = side === fd;
      const fx = e.x + side * (hw - 3 + Math.min(3, Math.abs(lean) * 0.4)) + side * step * 3 + (front ? fd * Math.max(0, lean) * 0.8 : 0) + jx;
      const up = (side * step > 0.3 ? 2 : 0) + (air > 0 ? 2 : 0);
      g.lineStyle(d.heft ? 5 : 3, col).lineBetween(Math.round(bx + side * (hw - 3)), top + bodyH - 1, Math.round(fx), foot - up);
    }
    g.fillStyle(col).fillRect(Math.round(bx - hw), top, d.w, bodyH);
    if (flashOn) g.lineStyle(1, flashCol).strokeRect(Math.round(bx - hw - 1) - 0.5, top - 1.5, d.w + 3, d.h + 2);
    // 단계 표시: 눈빛이 바뀌고(2단계 노랑, 3단계 빨강), 3단계에는 몸에서 붉은 기운이 피어오른다
    const eph = e.state === 'dead' ? 0 : d.hp - e.hp;
    if (e.state === 'windup' && (e.kind === 'h' || (e.c && e.c.clash))) {   // 기를 모은다: 고리가 몸으로 모여든다
      for (let i = 0; i < 2; i++) g.lineStyle(1, 0xffb347, 0.7).strokeCircle(bx, top + d.h / 2, 26 - ((this.clock * 34 + i * 9) % 18));
    }
    if (eph >= 2) {   // 몸에서 위로 피어오르는 붉은 기운
      for (let i = 0; i < 14; i++) {
        const k = (this.clock * 1.3 + i * 0.37) % 1;
        const ex = bx - hw - 5 + ((i * 11) % (d.w + 10)) + Math.sin(this.clock * 6 + i * 2);   // 몸 바깥까지 퍼져야 보인다
        g.fillStyle(i % 3 ? 0xff0044 : 0xff8a3d, 1 - k * k).fillRect(Math.round(ex), Math.round(top + d.h * 0.5 - squash - k * (d.h * 0.5 + 16)), 2, k < 0.5 ? 4 : 2);
      }
    }
    g.fillStyle(eph >= 2 ? 0xff0044 : eph === 1 ? 0xffcd75 : 0x1a1c2c).fillRect(Math.round(bx + fd * (spin !== null && e.kind === 'z' && Math.cos(spin) < 0 ? -2 : 2) - 1), top + 5, 3, 2);   // 돌아베기: 몸이 도는 동안 등을 보인다
    let hx = bx + fd * (hw + hand + (sword || dual ? 3 : great ? 2 : 0)), hy = GROUND - Math.round(d.h * 0.58) - lift - air;
    // 쌍검: 두 손에 한 자루씩. 치는 손이 공격마다 바뀌고(e.side), 높이도 달라서 번갈아 치는 게 보인다
    const side = e.side || 0, offY = hy + (side ? 0 : -5);
    if (dual) { twin = false; hy += side ? -5 : 0; }
    let tx = hx + fd * Math.cos(ang) * len, ty = hy + Math.sin(ang) * len;
    if (spin !== null) {   // 몸을 축으로 수평으로 도는 검: 옆에서 보면 납작한 타원을 그린다
      hx = bx; tx = bx + fd * Math.cos(spin) * (len + hw + 2); ty = hy + Math.sin(spin) * 9;
    }
    if (vspin !== null) {  // 몸을 축으로 세로로 도는 검. 땅 아래로는 내려가지 않는다
      hx = bx; tx = bx + fd * Math.cos(vspin) * (len + 4); ty = hy + Math.sin(vspin) * (len + 4);
      if (ty > GROUND) { const k = (GROUND - hy) / (ty - hy); tx = hx + (tx - hx) * k; ty = GROUND; }
    }
    if (spear) {   // 창: 몸 가까이에서 두 손으로 쥐고 길게 내민다
      hx = bx + fd * (hand + 3); hy += 2;
      if (e.state !== 'swap' && ang > 0.5 && ang < 2) ang = 0.5 + (ang - 0.5) * 0.25;   // 아래를 겨눌 때 긴 자루가 몸을 세로로 꿰지 않게, 앞쪽 땅을 찍듯 눕힌다
      tx = hx + fd * Math.cos(ang) * (len + 9); ty = hy + Math.sin(ang) * (len + 9);
      if (ty > GROUND) { const k = (GROUND - hy) / (ty - hy); tx = hx + (tx - hx) * k; ty = GROUND; }
    }
    if (bow) {
      // 활: 몸 앞의 활대와, 메긴 화살
      const cx = bx + fd * (hw + 4);
      g.lineStyle(2, 0xc8a26a);
      g.beginPath();
      if (fd > 0) g.arc(cx - 5, hy, 9, -1.15, 1.15, false); else g.arc(cx + 5, hy, 9, Math.PI + 1.15, Math.PI - 1.15, true);
      g.strokePath();
      if (nocked) {
        const ac = e.unb ? 0xff3b3b : 0xf4f4f4, ca = Math.cos(aim), sa = Math.sin(aim);
        const ax = cx - fd * pull, bx2 = ax + fd * 13 * ca, by2 = hy + 13 * sa;
        g.lineStyle(e.unb ? 3 : 2, ac).lineBetween(ax, hy, bx2, by2);
      }
    } else {
      // 검 잔상: 휘두르는 동안 검이 지나간 자리를 부채꼴로 남긴다. 움찔(앞 35%)에는 남기지 않고, 끊어 치는 구간부터 남긴다.
      // 히트스톱 중에는 흐려지지 않아서, 패링한 순간 궤적이 화면에 박힌 채 멈춘다.
      const swinging = (e.state === 'windup' && e.t <= e.rel * (e.kind === 'd' ? DELAY_SNAP : 0.65)) || e.state === 'strike'
        || (e.state === 'flurry' && (SPIN[e.kind] || e.t <= (e.flGap || 0.26) * 0.5));
      const tr = e.trail || (e.trail = []);
      const maxN = SPIN[e.kind] || e.kind === 'z' ? 13 : 7;   // 회전베기는 잔상이 길게 남아 팽이처럼 원을 그린다
      if (this.mode === 'play' && this.freeze <= 0) {
        for (const s of tr) s.n++;
        while (tr.length && tr[0].n > maxN) tr.shift();
      }
      if (swinging) {
        const last = tr[tr.length - 1];
        const tc = e.unb ? 0xff3b3b : e.kind === 's' ? 0x73eff7 : 0xffffff;
        if (!last || Math.abs(last.tx - tx) + Math.abs(last.ty - ty) > 0.5) tr.push({ hx, hy, tx, ty, n: 0, col: tc, brk: !e.wasSwing });
      }
      e.wasSwing = swinging;
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i];
        if (b.brk) continue;   // 다른 휘두르기와는 잇지 않는다
        g.fillStyle(b.col, 0.55 * (1 - b.n / (maxN + 1)));
        g.fillTriangle(a.hx, a.hy, a.tx, a.ty, b.tx, b.ty);
        g.fillTriangle(a.hx, a.hy, b.tx, b.ty, b.hx, b.hy);
        if (twin) { g.fillTriangle(a.hx, a.hy - 4, a.tx, a.ty - 4, b.tx, b.ty - 4); g.fillTriangle(a.hx, a.hy - 4, b.tx, b.ty - 4, b.hx, b.hy - 4); }
      }
      if (thrustK > 0 && this.freeze <= 0) {   // 찌르기 속도선: 날 끝 뒤로 길게 끌린다
        const n = 26 * thrustK + 8;
        g.lineStyle(1, 0xffffff, 0.8).lineBetween(tx - fd * n, ty, tx, ty);
        g.lineStyle(1, 0xffffff, 0.4).lineBetween(tx - fd * n * 0.7, ty - 3, tx - fd * 4, ty - 3).lineBetween(tx - fd * n * 0.8, ty + 3, tx - fd * 4, ty + 3);
      }
      const shx = bx + fd * (hw - 3), shy = top + 9;
      if (sword || great) this.drawArm(g, shx, shy, hx, hy, col);
      if (great) this.drawArm(g, shx - fd * 3, shy + 1, hx - (tx - hx) / (Math.hypot(tx - hx, ty - hy) || 1) * 5, hy - (ty - hy) / (Math.hypot(tx - hx, ty - hy) || 1) * 5, col);   // 대검은 두 손으로 쥔다
      if (d.weapon === 'great') this.drawGreat(g, hx, hy, tx, ty, bladeCol);
      else if (sword) this.drawSword(g, hx, hy, tx, ty, bladeCol, bladeW);
      else if (dual) { /* 아래에서 두 자루를 따로 그린다 */ }
      else if (spear) this.drawSpear(g, hx, hy, tx, ty, bladeCol, bx, col);
      else g.lineStyle(bladeW, bladeCol).lineBetween(hx, hy, tx, ty);
      if (twin) g.lineStyle(1, bladeCol).lineBetween(hx, hy - 4, tx, ty - 4);
      if (dual) {
        const k = e.kind, atk = e.state === 'windup' || e.state === 'strike' || e.state === 'flurry';
        let oa = -1.0, oh = -3, oy = offY;                                             // 평소: 한 자루는 앞으로 겨누고, 다른 한 자루는 세워 든다
        // 연타 뒤의 마무리: 두 자루를 나란히 머리 위로 치켜든다. 이 자세가 보이면 연타를 멈추고 한 박자 기다린다
        if (e.state === 'windup' && e.ci > 0 && (k === 'o' || k === 'd') && ['c', 'f'].includes(e.combo[e.ci - 1].k)) { oa = ang + 0.1; oh = hand - 7; }
        else if (atk && (k === 'o' || k === 'u' || k === 'j' || k === 'd' || k === 'h')) { oa = ang + 0.45; oh = hand - 3; }   // 내려치기: 두 자루가 함께 X자로 내려온다
        else if (k === 'c' && e.state === 'windup' && e.t > e.rel * 0.65) { oa = -2.25; oh = 6; }   // 번갈아 베기 준비: 엇갈려 든다
        else if (atk && k === 'f') { oa = 0; oh = -11; oy = hy + 8; }       // 연속 찌르기: 쉬는 검은 뒤로 당긴 채 다음 차례를 기다린다
        else if (atk) { oa = -1.35; oh = -4; }                              // 한 손으로 칠 때: 다른 검은 몸 가까이 세워 막는다
        else if (e.state === 'swap') { oa = ang + Math.PI; oh = -2; }
        else if (e.state === 'deflected' || e.state === 'stagger' || e.state === 'broken') { oa = ang + 0.6; oh = -2; }
        const ox = bx + fd * (hw + oh + 3), ex = ox + fd * Math.cos(oa) * len, ey = oy + Math.sin(oa) * len;
        const hilt = (x, y, a) => g.lineStyle(1, 0xc8a26a).lineBetween(x + Math.sin(a) * 2.5, y - fd * Math.cos(a) * 2.5, x - Math.sin(a) * 2.5, y + fd * Math.cos(a) * 2.5);
        this.drawArm(g, shx - fd * 3, shy, ox, oy, col); this.drawArm(g, shx, shy, hx, hy, col);
        g.lineStyle(2, e.unb && atk ? 0xff3b3b : 0xaebfd0).lineBetween(ox, oy, ex, ey);
        hilt(ox, oy, oa);
        g.lineStyle(2, bladeCol).lineBetween(hx, hy, tx, ty);
        hilt(hx, hy, Math.atan2(ty - hy, (tx - hx) * fd));
      }
    }
    // 공격 직전 번쩍임
    if (flashOn && pop > 0) {   // 머리를 가로지르는 날카로운 빛줄기
      const w = 20 + 60 * pop, y = top + 6;
      g.fillStyle(flashCol, 0.9 * pop).fillTriangle(bx - w, y, bx, y - 4, bx + w, y).fillTriangle(bx - w, y, bx, y + 4, bx + w, y);
      g.fillStyle(0xffffff, pop).fillRect(bx - w * 0.5, y - 0.5, w, 1);
    }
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
    if (e.state === 'stagger') {   // 급소 표시(가까우면 커진다)와 남은 처형 시간
      const near = Math.abs(p.x - e.x) <= T.execRange, r = (near ? 4 : 2) + Math.abs(Math.sin(this.clock * 8)) * 2;
      g.fillStyle(0xff0044).fillCircle(bx, top + (d.h - squash) / 2, r);
      g.lineStyle(1, 0xffffff, near ? 1 : 0.5).strokeCircle(bx, top + (d.h - squash) / 2, r + 3);
      g.fillStyle(0x000000, 0.6).fillRect(Math.round(e.x - 16), top - 8, 32, 4);
      g.fillStyle(0xff0044).fillRect(Math.round(e.x - 15), top - 7, Math.ceil(30 * e.t / e.stagMax), 2);
    } else if (e.gauge > 0) {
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
