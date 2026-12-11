// 가계부 위젯 (Scriptable)
// 설치: Scriptable 앱 → 새 스크립트에 이 파일 내용을 붙여넣고, 앱 안에서 한 번 실행해 토큰을 등록한 뒤
//       홈 화면에 Scriptable 위젯(작게/중간/크게)을 추가해 이 스크립트를 선택한다.
// 토큰은 이 기기의 키체인에만 저장된다. 토큰을 지우려면 아래 RESET_TOKEN 을 true 로 바꿔 한 번 실행.
//
// 테마: 앱에서 실행할 때 기본/쿠로미/아기호빵맨 중 고르면 위젯에도 적용
//       (위젯 Parameter 에 basic/kuromi/hobbang 또는 기본/쿠로미/아기호빵맨 을 쓰면 그 위젯만 따로 지정)
//
// 예산(data.json 의 budget)이 있으면 변동비 예산 중심으로 보여준다:
// 작게: 변동비 / 전체 지출 + 예산 상태(초과 금액 또는 오늘 쓸 수 있는 돈) + 예산 소진 막대 + 어제/오늘 지출
// 중간: 변동비 / 전체 지출 + 예산 상태 + 누적 변동비 vs 예산선 + 카테고리 도넛
// 크게: 중간 + 일별 지출 막대 + 예산 소진 막대 + 카테고리 한도
// (예산이 없으면 예전처럼 이번 달 지출 / 지난달 비교 / 카테고리 순위)

const DATA_URL = 'https://api.github.com/repos/whysosary-dot/finance-data/contents/data.json?ref=main';
const SITE_URL = 'https://whysosary-dot.github.io/finance-tracker/';
const KEY = 'ft_github_pat';
const RESET_TOKEN = false;
const VERSION = '2026-12-11.6';

// 캐릭터 테마 이미지는 비공개 finance-data 저장소 assets/ 에만 있다 (개인용). 한 번 받으면 기기에 캐시.
const ASSET_URL = 'https://api.github.com/repos/whysosary-dot/finance-data/contents/assets/';
const THEME_KEY = 'ft_widget_theme';

const DARK = Device.isUsingDarkAppearance();
// 테마: [라이트, 다크]
const THEMES = {
  basic: {
    bg: ['#FFFFFF', '#17191C'],
    ink: ['#191F28', '#F2F4F6'], sub: ['#6B7684', '#9AA4B0'],
    track: ['#EEF0F3', '#2C3138'], prev: ['#D1D6DB', '#4A515B'],
    barSoft: ['#C5D7F7', '#2E4A7A'], accent: ['#2B6DE8', '#2B6DE8'], up: ['#E5484D', '#E5484D'],
    rest: ['#C9CFD6', '#4A515B']
  },
  kuromi: {
    bg: ['#FBF4F9', '#211B29'],
    ink: ['#2E2436', '#F7EEF8'], sub: ['#8E7D9C', '#AC9BBB'],
    track: ['#EFE4F1', '#322A3C'], prev: ['#DACBE3', '#54485F'],
    barSoft: ['#E3C9EE', '#5A4373'], accent: ['#8F5BD6', '#C298F5'], up: ['#E0508E', '#FF7FB0'],
    rest: ['#D9CEE0', '#4F4559'],
    badge: ['#F6DDEB', '#EBDDF6'], icon: 'kuromi.png', iconScale: 1.62, iconDy: 0.06,
    cats: ['#8F5BD6', '#F07EB2', '#5E4B7A', '#C9A3F2', '#E0508E', '#7F8BE0', '#F6B4D2', '#A983C9', '#B0A4BC']
  },
  hobbang: {
    bg: ['#FFF8EC', '#2A211C'],
    ink: ['#3B2A22', '#FBF1E8'], sub: ['#9A8577', '#B8A595'],
    track: ['#F3E8DA', '#3A2F28'], prev: ['#E2D3C2', '#5C4E44'],
    barSoft: ['#F7CBD6', '#7A4B57'], accent: ['#E0677F', '#F59AAE'], up: ['#D9483B', '#FF7A6B'],
    rest: ['#E4D8CB', '#5A4C42'],
    badge: ['#FBE7A6', '#F3DB8A'], icon: 'hobbang.png', iconScale: 1.82, iconDy: 0,
    cats: ['#E8604C', '#F29CB4', '#E5B84B', '#A8735A', '#7FC4BC', '#B98AA0', '#F4B48E', '#F3DB8A', '#CDB89C']
  }
};
const THEME_NAMES = [['basic', '기본'], ['kuromi', '쿠로미'], ['hobbang', '아기호빵맨']];
let THEME = 'basic', T, HEX, C, REST_COLOR;
function applyTheme(name) {
  THEME = THEMES[name] ? name : 'basic';
  T = THEMES[THEME];
  const pick = k => T[k][DARK ? 1 : 0];
  HEX = { ink: pick('ink'), sub: pick('sub'), track: pick('track'), prev: pick('prev'), barSoft: pick('barSoft'), accent: pick('accent'), up: pick('up') };
  C = {
    bg: Color.dynamic(new Color(T.bg[0]), new Color(T.bg[1])),
    ink: new Color(HEX.ink), sub: new Color(HEX.sub), accent: new Color(HEX.accent), up: new Color(HEX.up)
  };
  REST_COLOR = pick('rest');
}
applyTheme('basic');
const CAT_COLOR = {
  '식비': '#3B7DED', '카페/음료': '#A9743A', '육아용품': '#E8669B', '생활용품': '#14A89A',
  '주방용품': '#2FA4C4', '의료/건강': '#EC5B5B', '교통비': '#8468E8', '보험료': '#4E9A64',
  '보험': '#4E9A64', '문화/여가': '#F27F3D', '구독서비스': '#3AA0DC', '구독/멤버십': '#3AA0DC',
  '경조사': '#C95FA8', '쇼핑': '#F0A21E', '통신비': '#5B7AE6', '주거비': '#6F8296',
  '미용/뷰티': '#D9739B', '전자제품': '#5E6E82', '가전/가구': '#5E6E82', '교육': '#7A9B2E',
  '반려동물': '#D97757', '기부': '#E0565B', '기타지출': '#9AA4B0'
};
// 쿠로미 테마는 카테고리 이름 대신 순위대로 보라·핑크 팔레트를 쓴다
const catColor = (n, i) => T.cats ? T.cats[i % T.cats.length] : (CAT_COLOR[n] || '#8B95A1');

const pad = n => String(n).padStart(2, '0');
const won = n => Math.abs(Math.round(n)).toLocaleString('ko-KR') + '원';
function man(n) {
  n = Math.abs(n);
  if (n >= 1000000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만';
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '만';
  return Math.round(n).toLocaleString('ko-KR');
}
const sum = a => a.reduce((s, d) => s + d.amount, 0);

// ===== 데이터 =====
async function getToken() {
  if (RESET_TOKEN && Keychain.contains(KEY)) Keychain.remove(KEY);
  if (Keychain.contains(KEY)) return Keychain.get(KEY);
  if (config.runsInWidget) return null;
  const a = new Alert();
  a.title = 'GitHub 토큰';
  a.message = 'finance-data 저장소 Contents 읽기 권한이 있는 토큰을 붙여넣으세요.';
  a.addSecureTextField('github_pat_…');
  a.addAction('저장');
  a.addCancelAction('취소');
  if ((await a.presentAlert()) === -1) return null;
  const v = a.textFieldValue(0).trim();
  if (!v) return null;
  Keychain.set(KEY, v);
  return v;
}

async function loadData(token) {
  const req = new Request(DATA_URL);
  req.headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' };
  const j = await req.loadJSON();
  if (!j || !Array.isArray(j.finance)) throw new Error('데이터를 읽지 못했습니다');
  return j;
}

async function loadIcon(token) {
  if (!T.icon) return null;
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), 'gagyebu-' + T.icon);
  if (fm.fileExists(path)) return fm.readImage(path);
  try {
    const req = new Request(ASSET_URL + T.icon + '?ref=main');
    req.headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' };
    const img = await req.loadImage();
    fm.writeImage(path, img);
    return img;
  } catch (e) {
    return null;
  }
}

function summarize(data, now, budget) {
  now = now || new Date();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const key = y + '-' + pad(m + 1);
  const p = new Date(y, m - 1, 1);
  const pkey = p.getFullYear() + '-' + pad(p.getMonth() + 1);
  const dim = new Date(y, m + 1, 0).getDate();
  const prevDim = new Date(y, m, 0).getDate();
  const exp = data.filter(x => x.type === 'expense' && x.date.slice(0, 7) === key);
  const prev = data.filter(x => x.type === 'expense' && x.date.slice(0, 7) === pkey);
  const byDay = new Array(dim + 1).fill(0);
  exp.forEach(x => { byDay[+x.date.slice(8, 10)] += x.amount; });
  const prevByDay = new Array(prevDim + 1).fill(0);
  prev.forEach(x => { prevByDay[+x.date.slice(8, 10)] += x.amount; });
  const cats = {};
  exp.forEach(x => { cats[x.category] = (cats[x.category] || 0) + x.amount; });
  const total = sum(exp);
  const dayCats = (list, day) => {
    const o = {};
    list.forEach(x => { if (+x.date.slice(8, 10) === day) o[x.category] = (o[x.category] || 0) + x.amount; });
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  };
  const prevSame = prevByDay.slice(1, Math.min(d, prevDim) + 1).reduce((s, v) => s + v, 0);
  // 예산은 변동비만 센다: 고정비(budget.exclude 의 카테고리·키워드)와 일회성(oneoff)은
  // 총지출에는 들어가지만 예산 계산에서는 뺀다. 달마다 다른 예산은 budget.months['2026-12']
  let bud = null;
  if (budget && budget.monthly > 0) {
    const monthly = (budget.months && budget.months[key]) || budget.monthly;
    const ex = budget.exclude || {};
    const exCats = ex.categories || [], exKeys = ex.keywords || [];
    const countsForBudget = x => !x.oneoff && !exCats.includes(x.category) && !exKeys.some(k => x.description.includes(k));
    const counted = exp.filter(countsForBudget);
    const byDayB = new Array(dim + 1).fill(0);
    counted.forEach(x => { byDayB[+x.date.slice(8, 10)] += x.amount; });
    const spent = sum(counted);
    const before = byDayB.slice(1, d).reduce((a, v) => a + v, 0);
    const daysLeft = dim - d + 1;
    // 오늘 쓸 수 있는 돈 = (예산 - 어제까지 쓴 돈) ÷ 남은 일수 - 오늘 쓴 돈
    const daily = (monthly - before) / daysLeft;
    const caps = (budget.caps || []).slice(0, 4).map(c => ({
      name: c.name, limit: c.limit,
      used: sum(counted.filter(x => x.category === c.category && (!c.sub || x.sub === c.sub)))
    }));
    // '그 외' = 한도를 따로 안 건 나머지 변동비. 한도는 월 예산에서 위 한도들을 뺀 금액
    const restLimit = monthly - caps.reduce((a, c) => a + c.limit, 0);
    if (caps.length && restLimit > 0) caps.push({ name: '그 외', limit: restLimit, used: spent - caps.reduce((a, c) => a + c.used, 0) });
    bud = {
      monthly, spent, left: monthly - spent, daysLeft, byDayB,
      daily, todayLeft: daily - byDayB[d],
      usedPct: spent / monthly, datePct: d / dim,
      oneoff: total - spent,
      caps
    };
  }
  return {
    month: m + 1, today: d, dim, prevDim, byDay, prevByDay,
    total, todayAmt: byDay[d],
    // 가계부는 3시간마다 반영되므로 오늘 금액은 늦게 찰 수 있다 → 어제와 오늘을 함께 보여준다. 1일의 어제는 지난달 말일
    yesterdayAmt: d > 1 ? byDay[d - 1] : prevByDay[prevDim],
    todayCats: dayCats(exp, d),
    yesterdayCats: d > 1 ? dayCats(exp, d - 1) : dayCats(prev, prevDim),
    hasPrev: prev.length > 0,
    diff: total - prevSame,
    bud,
    cats: Object.entries(cats).sort((a, b) => b[1] - a[1])
  };
}

// ===== 그리기 =====
function canvas(w, h) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  return ctx;
}

function fillRound(ctx, x, y, w, h, r, hex) {
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), r, r);
  ctx.addPath(p);
  ctx.setFillColor(new Color(hex));
  ctx.fillPath();
}

// 일별 지출 막대 (오늘 막대 강조. 오늘 지출이 아직 없으면 어제 막대)
function drawDailyBars(s, w, h) {
  const ctx = canvas(w, h);
  const gap = s.dim > 28 ? 2 : 3;
  const bw = (w - gap * (s.dim - 1)) / s.dim;
  const max = Math.max(1, ...s.byDay.slice(1));
  const mark = s.todayAmt > 0 ? s.today : s.today - 1;
  for (let d = 1; d <= s.dim; d++) {
    const x = (d - 1) * (bw + gap);
    const v = s.byDay[d];
    if (d > s.today || v === 0) {
      fillRound(ctx, x, h - 3, bw, 3, Math.min(1.5, bw / 2), HEX.track);
      continue;
    }
    const bh = Math.max(3, v / max * h);
    fillRound(ctx, x, h - bh, bw, bh, Math.min(2, bw / 2), d === mark ? HEX.accent : HEX.barSoft);
  }
  return ctx.getImage();
}

// 하루 지출의 카테고리 비중 (가로 누적 막대). 색은 아래 '많이 쓴 곳' 범례와 같은 색
function dayCatColor(s, name) {
  if (!T.cats) return CAT_COLOR[name] || REST_COLOR;
  const i = s.cats.findIndex(c => c[0] === name);
  return i >= 0 && i < (s.bud ? 4 : 5) ? T.cats[i] : REST_COLOR;
}

function drawShareBar(s, cats, w, h) {
  const ctx = canvas(w, h);
  const total = cats.reduce((a, c) => a + c[1], 0);
  if (total <= 0) {
    // 지출 없는 날: '그 외' 색과 헷갈리지 않게 하얀 막대. 다크 모드에서는 흰색이 너무 튀어 가는 점선으로
    if (!DARK) {
      fillRound(ctx, 0, 0, w, h, h / 2, '#FFFFFF');
      return ctx.getImage();
    }
    const dw = 5, dg = 3, dh = 3;
    for (let x = 0; x + dw <= w; x += dw + dg) fillRound(ctx, x, (h - dh) / 2, dw, dh, 1.5, HEX.track);
    return ctx.getImage();
  }
  // 같은 색끼리 합치고, 너무 가는 조각(4% 미만)은 '그 외' 색으로 묶는다
  const segs = [];
  let small = 0;
  cats.forEach(([name, v]) => {
    if (v / total < 0.04) { small += v; return; }
    const hex = dayCatColor(s, name);
    const same = segs.find(g => g.hex === hex);
    if (same) same.v += v; else segs.push({ hex, v });
  });
  if (small > 0) {
    const rest = segs.find(g => g.hex === REST_COLOR);
    if (rest) rest.v += small; else segs.push({ hex: REST_COLOR, v: small });
  }
  // '그 외'는 항상 맨 끝에
  segs.sort((a, b) => (a.hex === REST_COLOR) - (b.hex === REST_COLOR));
  const gap = 1.5;
  const usable = w - gap * (segs.length - 1);
  let x = 0;
  segs.forEach(g => {
    const sw = g.v / total * usable;
    fillRound(ctx, x, 0, sw, h, Math.min(h / 2, sw / 2), g.hex);
    x += sw + gap;
  });
  return ctx.getImage();
}

// 예산 소진 막대: 채워진 길이 = 쓴 비율, 세로선 = 오늘 날짜(여기까지 써도 되는 선). 선을 넘으면 빨강
function drawBudgetBar(b, w, h) {
  const ctx = canvas(w, h);
  const bh = h - 6, y = 3;
  fillRound(ctx, 0, y, w, bh, bh / 2, HEX.track);
  const over = b.usedPct > b.datePct + 0.03;
  if (b.spent > 0) fillRound(ctx, 0, y, Math.max(bh, Math.min(1, b.usedPct) * w), bh, bh / 2, over ? HEX.up : HEX.accent);
  fillRound(ctx, Math.min(w - 2, Math.max(0, b.datePct * w - 1)), 0, 2, h, 1, HEX.ink);
  return ctx.getImage();
}

// 카테고리 한도 막대
function drawCapBar(used, limit, w, h) {
  const ctx = canvas(w, h);
  fillRound(ctx, 0, 0, w, h, h / 2, HEX.track);
  if (used > 0) fillRound(ctx, 0, 0, Math.max(h, Math.min(1, used / limit) * w), h, h / 2, used > limit ? HEX.up : HEX.accent);
  return ctx.getImage();
}

// 누적 지출: 이번 달 vs 예산선(예산이 있을 때) 또는 지난달
function drawCumulative(s, w, h) {
  const ctx = canvas(w, h);
  const padX = 3, padY = 4;
  const B = s.bud;
  const day = B ? B.byDayB : s.byDay;
  const cur = [0], prv = [0];
  for (let d = 1; d <= s.dim; d++) cur.push(cur[d - 1] + day[d]);
  if (B) {
    for (let d = 1; d <= s.dim; d++) prv.push(B.monthly * d / s.dim);
  } else {
    for (let d = 1; d <= s.dim; d++) prv.push(prv[d - 1] + (d <= s.prevDim ? s.prevByDay[d] : 0));
    for (let d = s.dim + 1; d <= s.prevDim; d++) prv[s.dim] += s.prevByDay[d];
  }
  const hasLine = B ? true : s.hasPrev;
  const max = Math.max(1, cur[s.today], hasLine ? prv[s.dim] : 0);
  const X = d => padX + (s.dim > 1 ? (d - 1) / (s.dim - 1) : 0) * (w - padX * 2);
  const Y = v => h - padY - v / max * (h - padY * 2);

  // 바닥선
  ctx.setFillColor(new Color(HEX.track));
  ctx.fillRect(new Rect(padX, h - padY, w - padX * 2, 1));

  if (hasLine) {
    const p = new Path();
    p.addLines(Array.from({ length: s.dim }, (_, i) => new Point(X(i + 1), Y(prv[i + 1]))));
    ctx.addPath(p);
    ctx.setStrokeColor(new Color(HEX.prev));
    ctx.setLineWidth(2);
    ctx.strokePath();
  }

  const pts = Array.from({ length: s.today }, (_, i) => new Point(X(i + 1), Y(cur[i + 1])));
  if (pts.length > 1) {
    const area = new Path();
    area.addLines([new Point(X(1), h - padY)].concat(pts, [new Point(X(s.today), h - padY)]));
    area.closeSubpath();
    ctx.addPath(area);
    ctx.setFillColor(new Color(HEX.accent, 0.14));
    ctx.fillPath();
    const line = new Path();
    line.addLines(pts);
    ctx.addPath(line);
    ctx.setStrokeColor(new Color(HEX.accent));
    ctx.setLineWidth(2.5);
    ctx.strokePath();
  }
  const last = pts[pts.length - 1];
  ctx.setFillColor(new Color(HEX.accent));
  ctx.fillEllipse(new Rect(last.x - 3.5, last.y - 3.5, 7, 7));
  return ctx.getImage();
}

function donutSlices(s, n) {
  const top = s.cats.slice(0, n).map(([name, v], i) => ({ name, v, hex: catColor(name, i) }));
  const rest = s.cats.slice(n).reduce((a, x) => a + x[1], 0);
  if (rest > 0) top.push({ name: '그 외', v: rest, hex: REST_COLOR });
  return top;
}

// 동그란 배지 안에 캐릭터 그림
function paintBadge(ctx, icon, cx, cy, r) {
  ctx.setFillColor(new Color(T.badge[DARK ? 1 : 0]));
  ctx.fillEllipse(new Rect(cx - r, cy - r, r * 2, r * 2));
  const s = r * T.iconScale;
  ctx.drawImageInRect(icon, new Rect(cx - s / 2, cy - s / 2 + r * T.iconDy, s, s));
}

function drawBadge(icon, size) {
  const ctx = canvas(size, size);
  paintBadge(ctx, icon, size / 2, size / 2, size / 2);
  return ctx.getImage();
}

// 카테고리 도넛 (icon 이 있으면 가운데에 배지)
function drawDonut(slices, total, size, thick, icon) {
  const ctx = canvas(size, size);
  const cx = size / 2, cy = size / 2, ro = size / 2 - 1, ri = ro - thick;
  if (total <= 0) {
    ring(ctx, cx, cy, ro, ri, 0, Math.PI * 2, HEX.track);
  } else {
    let a = -Math.PI / 2;
    const gap = slices.length > 1 ? 0.035 : 0;
    slices.forEach(sl => {
      const span = sl.v / total * Math.PI * 2;
      const g = span > gap * 3 ? gap : 0;
      ring(ctx, cx, cy, ro, ri, a + g / 2, a + span - g / 2, sl.hex);
      a += span;
    });
  }
  if (icon) paintBadge(ctx, icon, cx, cy, ri - 2.5);
  return ctx.getImage();
}

function ring(ctx, cx, cy, ro, ri, a0, a1, hex) {
  const steps = Math.max(6, Math.ceil((a1 - a0) / 0.06));
  const outer = [], inner = [];
  for (let i = 0; i <= steps; i++) {
    const t = a0 + (a1 - a0) * i / steps;
    outer.push(new Point(cx + ro * Math.cos(t), cy + ro * Math.sin(t)));
    inner.push(new Point(cx + ri * Math.cos(t), cy + ri * Math.sin(t)));
  }
  const p = new Path();
  p.addLines(outer.concat(inner.reverse()));
  p.closeSubpath();
  ctx.addPath(p);
  ctx.setFillColor(new Color(hex));
  ctx.fillPath();
}

// ===== 위젯 =====
function row(parent) {
  const r = parent.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  return r;
}

function text(parent, str, font, color, scale) {
  const t = parent.addText(str);
  t.font = font; t.textColor = color; t.lineLimit = 1;
  if (scale) t.minimumScaleFactor = scale;
  return t;
}

function header(parent, s, bigSize, icon) {
  if (s.bud) return budgetHeader(parent, s, bigSize, icon);
  let r = row(parent);
  text(r, s.month + '월 지출', Font.mediumSystemFont(12), C.sub);
  r.addSpacer();
  if (icon) {
    const b = r.addImage(drawBadge(icon, 34));
    b.imageSize = new Size(34, 34);
  }
  parent.addSpacer(1);
  r = row(parent);
  text(r, won(s.total), Font.boldSystemFont(bigSize), C.ink, 0.6);
  r.addSpacer();
  parent.addSpacer(2);
  r = row(parent);
  if (s.hasPrev && s.diff !== 0) {
    text(r, '지난달보다 ' + (s.diff > 0 ? '+' : '-') + man(s.diff) + '원', Font.mediumSystemFont(11), s.diff > 0 ? C.up : C.accent, 0.7);
  } else {
    text(r, s.hasPrev ? '지난달과 같은 수준' : '지난달 기록 없음', Font.mediumSystemFont(11), C.sub, 0.7);
  }
  r.addSpacer();
}

// 예산 모드 머리글: 변동비 / 전체 지출을 나란히, 그 아래 예산 상태 한 줄
function budgetHeader(parent, s, bigSize, icon) {
  const B = s.bud;
  const overMonth = B.left < 0, overDay = !overMonth && B.todayLeft < 0;
  let r;
  if (icon) {
    // 작은 위젯: 캐릭터 배지가 있는 제목 줄
    r = row(parent);
    text(r, s.month + '월 지출', Font.mediumSystemFont(12), C.sub);
    r.addSpacer();
    const b = r.addImage(drawBadge(icon, 34));
    b.imageSize = new Size(34, 34);
  }
  r = parent.addStack();
  r.layoutHorizontally();
  const col = (label, value, color) => {
    const c = r.addStack();
    c.layoutVertically();
    text(c, label, Font.mediumSystemFont(10), C.sub);
    c.addSpacer(1);
    text(c, value, Font.boldSystemFont(bigSize), color, 0.6);
  };
  col(icon ? '생활비' : s.month + '월 생활비', man(B.spent), overMonth ? C.up : C.ink);
  r.addSpacer(icon ? 10 : 14);
  col('전체', man(s.total), C.ink);
  r.addSpacer();
  parent.addSpacer(3);
  r = row(parent);
  // 예산 상태: 넘겼으면 초과 금액(빨강), 아니면 오늘 쓸 수 있는 돈
  if (overMonth) text(r, '예산 ' + man(B.monthly) + ' · ' + man(B.left) + '원 초과', Font.mediumSystemFont(11), C.up, 0.7);
  else if (overDay) text(r, '오늘 예산 ' + won(B.todayLeft) + ' 초과', Font.mediumSystemFont(11), C.up, 0.7);
  else text(r, '오늘 ' + won(B.todayLeft) + ' 쓸 수 있음', Font.mediumSystemFont(11), C.accent, 0.7);
  r.addSpacer();
}

function image(parent, img, w, h) {
  const r = row(parent);
  const i = r.addImage(img);
  i.imageSize = new Size(w, h);
  r.addSpacer();
  return i;
}

function legend(parent, slices, total, withAmount) {
  slices.forEach((sl, i) => {
    const r = row(parent);
    const dot = r.addStack();
    dot.size = new Size(7, 7);
    dot.cornerRadius = 3.5;
    dot.backgroundColor = new Color(sl.hex);
    r.addSpacer(5);
    text(r, sl.name, Font.systemFont(11), C.ink, 0.7);
    r.addSpacer();
    text(r, withAmount ? won(sl.v) : Math.round(sl.v / total * 100) + '%', Font.semiboldSystemFont(11), withAmount ? C.ink : C.sub, 0.7);
    if (i < slices.length - 1) parent.addSpacer(withAmount ? 5 : 3);
  });
}

function smallWidget(w, s, icon) {
  header(w, s, s.bud ? 18 : 20, icon);
  w.addSpacer();
  if (s.bud) {
    image(w, drawBudgetBar(s.bud, 128, 12), 128, 12);
  } else {
    image(w, drawDailyBars(s, 128, 30), 128, 30);
  }
  w.addSpacer(5);
  const r1 = row(w);
  text(r1, '어제', Font.systemFont(11), C.sub);
  r1.addSpacer();
  text(r1, won(s.yesterdayAmt), Font.systemFont(11), C.sub, 0.7);
  w.addSpacer(2);
  const r2 = row(w);
  text(r2, '오늘', Font.systemFont(11), C.sub);
  r2.addSpacer();
  text(r2, won(s.todayAmt), Font.semiboldSystemFont(11), C.ink, 0.7);
}

function topSection(w, s, icon) {
  const top = w.addStack();
  top.layoutHorizontally();

  const left = top.addStack();
  left.layoutVertically();
  left.size = new Size(150, 0);
  header(left, s, s.bud ? 20 : 21);
  left.addSpacer();
  image(left, drawCumulative(s, 150, 52), 150, 52);
  left.addSpacer(3);
  const lg = row(left);
  const d1 = lg.addStack(); d1.size = new Size(10, 2.5); d1.backgroundColor = C.accent; d1.cornerRadius = 1;
  lg.addSpacer(4);
  text(lg, '이번 달', Font.systemFont(9), C.sub);
  lg.addSpacer(8);
  const d2 = lg.addStack(); d2.size = new Size(10, 2.5); d2.backgroundColor = new Color(HEX.prev); d2.cornerRadius = 1;
  lg.addSpacer(4);
  text(lg, s.bud ? '예산선' : '지난달', Font.systemFont(9), C.sub);
  lg.addSpacer();

  top.addSpacer(14);

  const right = top.addStack();
  right.layoutHorizontally();
  right.centerAlignContent();
  const slices = donutSlices(s, 4);
  const ds = icon ? 70 : 64;
  const donut = right.addImage(drawDonut(slices, s.total, ds, icon ? 9 : 11, icon));
  donut.imageSize = new Size(ds, ds);
  right.addSpacer(icon ? 6 : 8);
  const lgBox = right.addStack();
  lgBox.layoutVertically();
  if (slices.length) legend(lgBox, slices, s.total, false);
  else text(lgBox, '내역 없음', Font.systemFont(11), C.sub);
}

function mediumWidget(w, s, icon) {
  topSection(w, s, icon);
}

function largeWidget(w, s, icon) {
  // 예산 모드는 줄이 많아 위아래가 잘리므로 간격과 막대 높이를 줄인다
  const tight = !!s.bud;
  topSection(w, s, icon);
  w.addSpacer(tight ? 9 : 14);
  const h1 = row(w);
  text(h1, '일별 지출', Font.semiboldSystemFont(12), C.ink);
  h1.addSpacer();
  // 어제 / 오늘을 두 줄로 (오른쪽 정렬) + 그날 쓴 카테고리 비중 막대
  const days = h1.addStack();
  days.layoutVertically();
  const d1 = row(days);
  d1.addSpacer();
  text(d1, '어제 ' + won(s.yesterdayAmt), Font.systemFont(11), C.sub);
  d1.addSpacer(8);
  d1.addImage(drawShareBar(s, s.yesterdayCats, 104, 7)).imageSize = new Size(104, 7);
  days.addSpacer(2);
  const d2 = row(days);
  d2.addSpacer();
  text(d2, '오늘 ', Font.systemFont(11), C.sub);
  text(d2, won(s.todayAmt), Font.semiboldSystemFont(11), C.ink);
  d2.addSpacer(8);
  d2.addImage(drawShareBar(s, s.todayCats, 104, 7)).imageSize = new Size(104, 7);
  w.addSpacer(tight ? 5 : 6);
  const dh = tight ? 40 : 50;
  image(w, drawDailyBars(s, 306, dh), 306, dh);
  w.addSpacer(tight ? 8 : 12);
  if (s.bud) budgetSection(w, s.bud);
  else {
    const h2 = row(w);
    text(h2, '많이 쓴 곳', Font.semiboldSystemFont(12), C.ink);
    h2.addSpacer();
    w.addSpacer(6);
    const box = w.addStack();
    box.layoutVertically();
    legend(box, donutSlices(s, 5), s.total, true);
  }
  w.addSpacer();
}

// 큰 위젯: 이번 달 예산 소진 + 카테고리 한도
function budgetSection(w, B) {
  const h2 = row(w);
  text(h2, '이번 달 생활비 예산', Font.semiboldSystemFont(12), C.ink);
  h2.addSpacer();
  text(h2, B.left >= 0 ? '남은 ' + man(B.left) + '원 · ' + B.daysLeft + '일' : man(B.left) + '원 초과',
    Font.systemFont(11), B.left >= 0 ? C.sub : C.up);
  w.addSpacer(4);
  image(w, drawBudgetBar(B, 306, 12), 306, 12);
  w.addSpacer(1);
  const cap = row(w);
  text(cap, '세로선 = 오늘 날짜', Font.systemFont(9), C.sub);
  cap.addSpacer();
  if (B.oneoff > 0) text(cap, '고정비·일회성 ' + man(B.oneoff) + '원 제외', Font.systemFont(9), C.sub);
  w.addSpacer(B.caps.length > 4 ? 5 : 8);
  B.caps.forEach((c, i) => {
    const r = row(w);
    const nm = r.addStack();
    nm.layoutHorizontally();
    nm.size = new Size(66, 14);
    text(nm, c.name, Font.systemFont(11), C.ink, 0.7);
    nm.addSpacer();
    r.addSpacer(6);
    r.addImage(drawCapBar(c.used, c.limit, 130, 6)).imageSize = new Size(130, 6);
    r.addSpacer();
    const over = c.used > c.limit;
    text(r, man(c.used) + ' / ' + man(c.limit), over ? Font.semiboldSystemFont(11) : Font.systemFont(11), over ? C.up : C.sub, 0.7);
    if (i < B.caps.length - 1) w.addSpacer(B.caps.length > 4 ? 3 : 5);
  });
}

function buildWidget(s, family, icon) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.setPadding(15, 16, 15, 16);
  w.url = SITE_URL;
  if (family === 'large' || family === 'extraLarge') largeWidget(w, s, icon);
  else if (family === 'medium') mediumWidget(w, s, icon);
  else smallWidget(w, s, icon);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  return w;
}

function messageWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  const r = row(w);
  text(r, '가계부', Font.semiboldSystemFont(13), C.sub);
  r.addSpacer();
  w.addSpacer(6);
  const t = w.addText(msg);
  t.font = Font.systemFont(13); t.textColor = C.ink;
  return w;
}

async function makeWidget(fam) {
  try {
    const token = await getToken();
    if (!token) return messageWidget('Scriptable 앱에서 이 스크립트를 한 번 실행해 토큰을 등록하세요.');
    const icon = await loadIcon(token);
    const j = await loadData(token);
    return buildWidget(summarize(j.finance, null, j.budget), fam, icon);
  } catch (e) {
    return messageWidget('불러오기 실패: ' + e.message);
  }
}

// ===== RUN =====
// 테마: 위젯 Parameter 가 있으면 그것, 없으면 앱에서 마지막으로 고른 테마
function themeFromParam(p) {
  p = String(p || '').trim().toLowerCase().replace(/\s/g, '');
  if (p === '호빵맨') p = '아기호빵맨';
  const hit = THEME_NAMES.find(([k, label]) => p === k || p === label);
  return hit ? hit[0] : null;
}
const savedTheme = Keychain.contains(THEME_KEY) ? Keychain.get(THEME_KEY) : 'basic';
if (config.runsInWidget) {
  applyTheme(themeFromParam(args.widgetParameter) || savedTheme);
  Script.setWidget(await makeWidget(config.widgetFamily || 'small'));
} else {
  const tp = new Alert();
  tp.title = '테마';
  tp.message = '고른 테마가 홈 화면 위젯에도 적용됩니다.\n(버전 ' + VERSION + ')';
  THEME_NAMES.forEach(([, label]) => tp.addAction(label));
  const th = THEME_NAMES[Math.max(0, await tp.presentAlert())][0];
  Keychain.set(THEME_KEY, th);
  applyTheme(th);
  const pick = new Alert();
  pick.title = '미리보기 크기';
  ['작게', '중간', '크게'].forEach(x => pick.addAction(x));
  const fam = ['small', 'medium', 'large'][Math.max(0, await pick.presentAlert())];
  const widget = await makeWidget(fam);
  if (fam === 'small') await widget.presentSmall();
  else if (fam === 'large') await widget.presentLarge();
  else await widget.presentMedium();
}
Script.complete();
