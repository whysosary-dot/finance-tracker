// 냉장고 위젯 (Scriptable)
// 설치: Scriptable 앱 → 새 스크립트에 이 파일 내용을 붙여넣고 앱 안에서 한 번 실행한 뒤
//       홈 화면에 Scriptable 위젯(작게/중간/크게)을 추가해 이 스크립트를 선택한다.
// 토큰은 가계부 위젯과 같은 것을 쓴다(이 기기의 키체인). 가계부 위젯을 이미 쓰고 있으면 다시 넣을 필요 없다.
//
// 테마: 앱에서 실행할 때 쿠로미/아기호빵맨/기본 중 고르면 위젯에도 적용 (처음에는 쿠로미)
//       (위젯 Parameter 에 kuromi/hobbang/basic 또는 쿠로미/아기호빵맨/기본 을 쓰면 그 위젯만 따로 지정)
//
// 작게: 오늘 저녁 + 먼저 먹을 것 + 살 것
// 중간: 오늘 저녁·내일 + 먼저 먹을 것 목록
// 크게: 오늘 저녁 + 이번 주 저녁 + 먼저 먹을 것·살 것

const DATA_URL = 'https://api.github.com/repos/whysosary-dot/finance-data/contents/fridge.json?ref=main';
const SITE_URL = 'https://whysosary-dot.github.io/finance-tracker/fridge.html';
const KEY = 'ft_github_pat';
const RESET_TOKEN = false;
const VERSION = '2026-12-20.4';
const SOON = 4;   // 며칠 안에 먹어야 '먼저 먹을 것'에 올리는가 (사이트와 같은 값)

// 캐릭터 이미지는 비공개 finance-data 저장소 assets/ 에만 있다 (개인용). 한 번 받으면 기기에 캐시 (가계부 위젯과 같은 캐시).
const ASSET_URL = 'https://api.github.com/repos/whysosary-dot/finance-data/contents/assets/';
const THEME_KEY = 'ft_fridge_theme';
const DARK = Device.isUsingDarkAppearance();
// 테마: [라이트, 다크]
const THEMES = {
  kuromi: {
    bg: ['#FBF4F9', '#211B29'], panel: ['#F4E9F5', '#2D2537'],
    ink: ['#2E2436', '#F7EEF8'], text: ['#57496A', '#D8CBE3'], sub: ['#8E7D9C', '#AC9BBB'],
    accent: ['#8F5BD6', '#C298F5'], accentSoft: ['#EADDF8', '#3D3052'],
    warn: ['#D9458A', '#FF8FBB'], warnSoft: ['#FBE1EE', '#4A2A3D'],
    over: ['#D9304F', '#FF7A8C'], overSoft: ['#FCE0E6', '#4A2630'],
    badge: ['#F6DDEB', '#EBDDF6'], icon: 'kuromi.png', iconScale: 1.62, iconDy: 0.06
  },
  hobbang: {
    bg: ['#FFF8EC', '#2A211C'], panel: ['#F7ECDC', '#3A2F28'],
    ink: ['#3B2A22', '#FBF1E8'], text: ['#5E4A3F', '#DCCBBD'], sub: ['#9A8577', '#B8A595'],
    accent: ['#E0677F', '#F59AAE'], accentSoft: ['#FBE3E8', '#4A2F35'],
    warn: ['#C77A12', '#F0B45A'], warnSoft: ['#FBEBCB', '#40321A'],
    over: ['#D9483B', '#FF7A6B'], overSoft: ['#FBE1DD', '#47261F'],
    badge: ['#FBE7A6', '#F3DB8A'], icon: 'hobbang.png', iconScale: 1.82, iconDy: 0
  },
  basic: {
    bg: ['#FFFFFF', '#14201D'], panel: ['#EEF5F3', '#1E2D29'],
    ink: ['#16302B', '#EAF4F1'], text: ['#35514B', '#C3D5D0'], sub: ['#6B8580', '#8FA7A1'],
    accent: ['#0C7A68', '#4FD1B8'], accentSoft: ['#D7F1EA', '#1F3A34'],
    warn: ['#B86A00', '#F0B45A'], warnSoft: ['#FDEFD6', '#3D3018'],
    over: ['#C93A2E', '#FF8275'], overSoft: ['#FCE4E0', '#44231F']
  }
};
const THEME_NAMES = [['kuromi', '쿠로미'], ['hobbang', '아기호빵맨'], ['basic', '기본']];
let T, C;
function applyTheme(name) {
  T = THEMES[name] || THEMES.kuromi;
  C = {};
  ['bg', 'panel', 'ink', 'text', 'sub', 'accent', 'accentSoft', 'warn', 'warnSoft', 'over', 'overSoft'].forEach(k => {
    C[k] = Color.dynamic(new Color(T[k][0]), new Color(T[k][1]));
  });
}
applyTheme('kuromi');

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseDate = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const md = s => (+s.slice(5, 7)) + '/' + (+s.slice(8, 10));
function nextDay(s) { const d = parseDate(s); d.setDate(d.getDate() + 1); return ymd(d); }

async function getToken() {
  if (RESET_TOKEN && Keychain.contains(KEY)) Keychain.remove(KEY);
  if (Keychain.contains(KEY)) return Keychain.get(KEY);
  if (config.runsInWidget) return null;
  const a = new Alert();
  a.title = 'GitHub 토큰';
  a.message = 'finance-data 저장소 Contents 읽기 권한이 있는 토큰을 붙여넣으세요. (가계부와 같은 토큰)';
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
  const r = new Request(DATA_URL);
  r.headers = { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github.raw+json' };
  r.timeoutInterval = 20;
  const j = await r.loadJSON();
  if (!j || !Array.isArray(j.items)) throw new Error((j && j.message) || '데이터 형식 오류');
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

// ===== 계산 (사이트 fridge.html 과 같은 규칙) =====
function sameIng(a, b) {
  a = a.replace(/\s/g, ''); b = b.replace(/\s/g, '');
  if (a === b) return true;
  const s = a.length <= b.length ? a : b, l = a.length <= b.length ? b : a;
  return s.length >= 2 && l.includes(s);
}
function summarize(fr, now) {
  const today = ymd(now || new Date());
  const t0 = parseDate(today);
  const items = fr.items || [];
  const dday = it => it.exp && /^\d{4}-\d{2}-\d{2}$/.test(it.exp) ? Math.round((parseDate(it.exp) - t0) / 86400000) : null;
  const has = ing => items.some(it => sameIng(it.name, ing));
  const skipped = ing => (fr.skip || []).some(x => sameIng(x, ing));   // '안 살래요'로 뺀 재료
  const days = ((fr.plan && fr.plan.days) || []).map(d => ({
    date: d.date, dish: d.dish, side: d.side || '', done: !!d.done,
    need: (d.ings || []).filter(i => !has(i) && !skipped(i))
  }));
  const dated = items.map(it => ({ name: it.name, d: dday(it) })).filter(x => x.d != null);
  const soon = dated.filter(x => x.d >= 0 && x.d <= SOON).sort((a, b) => a.d - b.d);
  const over = dated.filter(x => x.d < 0);
  const need = [];
  days.forEach(d => { if (d.date >= today && !d.done) d.need.forEach(i => { if (!need.includes(i)) need.push(i); }); });
  const low = items.filter(it => it.low).map(it => it.name);
  const shop = need.concat(low.filter(n => !need.includes(n)));
  // 식단에 적힌 예상 가격으로 장보기 합계
  const prices = (fr.plan && fr.plan.prices) || {};
  const priceOf = name => { for (const k in prices) if (sameIng(k, name)) return typeof prices[k] === 'object' ? prices[k].price : prices[k]; return 0; };
  const cost = shop.reduce((a, n) => a + (priceOf(n) || 0), 0);
  return {
    today, count: items.length, soon, over,
    tonight: days.find(d => d.date === today) || null,
    next: days.filter(d => d.date > today),
    need, low, shop, cost,
    pending: (fr.pending || []).length
  };
}
const dlabel = d => d === 0 ? '오늘' : 'D-' + d;
const man = n => (Math.round(n / 1000) / 10) + '만원';
// 이름 여러 개를 한 줄로: 'a · b · c 외 2'
function joinNames(names, max) {
  return names.slice(0, max).join(' · ') + (names.length > max ? ' 외 ' + (names.length - max) : '');
}

// ===== 그리기 =====
function text(parent, str, font, color, lines, scale) {
  const t = parent.addText(String(str));
  t.font = font; t.textColor = color;
  t.lineLimit = lines || 1;
  if (scale) t.minimumScaleFactor = scale;
  return t;
}
function hstack(parent, spacing) {
  const s = parent.addStack();
  s.layoutHorizontally(); s.centerAlignContent();
  if (spacing != null) s.spacing = spacing;
  return s;
}
function vstack(parent, spacing) {
  const s = parent.addStack();
  s.layoutVertically();
  if (spacing != null) s.spacing = spacing;
  return s;
}
// 둥근 꼬리표
function tag(parent, label, fg, bg, size) {
  const s = hstack(parent);
  s.backgroundColor = bg;
  s.cornerRadius = 8;
  s.setPadding(2, 7, 2, 7);
  text(s, label, Font.semiboldSystemFont(size || 10.5), fg);
  return s;
}
function badge(parent, icon, size) {
  if (!icon) return;
  const ctx = new DrawContext();
  ctx.size = new Size(size, size);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const r = size / 2;
  ctx.setFillColor(new Color(T.badge[DARK ? 1 : 0]));
  ctx.fillEllipse(new Rect(0, 0, size, size));
  const s = r * T.iconScale;
  ctx.drawImageInRect(icon, new Rect(r - s / 2, r - s / 2 + r * T.iconDy, s, s));
  const img = parent.addImage(ctx.getImage());
  img.imageSize = new Size(size, size);
}
function panel(parent, url) {
  const p = vstack(parent);
  p.backgroundColor = C.panel;
  p.cornerRadius = 16;
  p.setPadding(10, 12, 10, 12);
  if (url) p.url = url;
  return p;
}
// [꼬리표] 내용 … 한 줄
function line(parent, label, fg, bg, body, bodyColor) {
  const r = hstack(parent, 7);
  tag(r, label, fg, bg);
  text(r, body, Font.mediumSystemFont(12), bodyColor || C.text, 1, 0.8);
  r.addSpacer();
  return r;
}
function firstLine(parent, s, max) {
  if (s.soon.length) line(parent, '먼저', C.accent, C.accentSoft, joinNames(s.soon.map(x => x.name), max));
  else if (s.over.length) line(parent, '기한 지남', C.over, C.overSoft, s.over.length + '가지 확인');
  else line(parent, '재고', C.accent, C.accentSoft, s.count + '가지');
}
function shopLine(parent, s, max) {
  if (!s.shop.length) return line(parent, '살 것', C.sub, C.panel, '없어요', C.sub);
  line(parent, '살 것', C.warn, C.warnSoft, s.shop.length + '가지' + (max && s.cost ? ' · 약 ' + man(s.cost) : ''));
}
function tonightBlock(parent, s, big, lines, status) {
  const t = s.tonight;
  const h = hstack(parent, 6);
  tag(h, '오늘 저녁', C.accent, C.accentSoft, 11);
  if (status && t && !t.done) text(h, t.need.length ? '재료 ' + t.need.length + '가지 사야 해요' : '재료 다 있어요', Font.mediumSystemFont(11), t.need.length ? C.warn : C.sub, 1, 0.8);
  parent.addSpacer(5);
  if (!t) {
    text(parent, s.next.length ? '식단 없는 날' : '식단 준비 중', Font.boldSystemFont(big - 2), C.ink, 1, 0.7);
    return;
  }
  text(parent, t.dish + (t.done ? ' ✓' : ''), Font.boldSystemFont(big), C.ink, lines, 0.65);
  if (t.side) { parent.addSpacer(2); text(parent, '+ ' + t.side, Font.systemFont(12), C.sub, 1, 0.8); }
}

function smallWidget(w, s, icon) {
  w.setPadding(14, 14, 14, 14);
  const top = w.addStack();
  top.layoutHorizontally();
  const tl = vstack(top);
  tonightBlock(tl, s, 19, 2);
  top.addSpacer();
  badge(top, icon, 26);
  w.addSpacer();
  firstLine(w, s, 1);      // 좁아서 이름 하나 + '외 N'
  w.addSpacer(4);
  shopLine(w, s, 0);
}

function mediumWidget(w, s, icon) {
  w.setPadding(14, 16, 14, 14);
  const body = w.addStack();
  body.layoutHorizontally();
  const left = vstack(body);
  left.size = new Size(140, 0);
  tonightBlock(left, s, 20, 2);
  left.addSpacer();
  if (s.next.length) {
    const n = s.next[0];
    line(left, n.date === nextDay(s.today) ? '내일' : md(n.date), C.sub, C.panel, n.dish, C.text);
    left.addSpacer(4);
  }
  shopLine(left, s, 0);
  body.addSpacer(12);

  const p = panel(body);
  const h = hstack(p);
  text(h, '먼저 먹을 것', Font.semiboldSystemFont(11), C.sub);
  h.addSpacer();
  badge(h, icon, 24);
  p.addSpacer(3);
  const rows = vstack(p, 4);
  const room = 4 - (s.over.length ? 1 : 0);
  const cut = s.soon.length > room;
  const list = s.soon.slice(0, cut ? room - 1 : room);
  list.forEach(x => {
    const r = hstack(rows, 6);
    text(r, x.name, Font.mediumSystemFont(12.5), C.ink, 1, 0.8);
    r.addSpacer();
    tag(r, dlabel(x.d), x.d <= 2 ? C.warn : C.accent, x.d <= 2 ? C.warnSoft : C.accentSoft);
  });
  if (cut) text(rows, '외 ' + (s.soon.length - list.length) + '가지', Font.systemFont(12), C.sub);
  if (s.over.length) {
    const r = hstack(rows, 6);
    text(r, '기한 지남', Font.mediumSystemFont(12.5), C.ink);
    r.addSpacer();
    tag(r, s.over.length + '가지', C.over, C.overSoft);
  }
  if (!list.length && !s.over.length) text(rows, '급한 것 없어요', Font.systemFont(12.5), C.sub);
  p.addSpacer();
}

function largeWidget(w, s, icon) {
  w.setPadding(15, 16, 15, 16);
  const top = w.addStack();
  top.layoutHorizontally();
  const tl = vstack(top);
  tonightBlock(tl, s, 24, 1, true);
  top.addSpacer();
  badge(top, icon, 42);
  w.addSpacer();

  // 이번 주: 요일 동그라미 + 메뉴 + 사야 할 재료 수
  const wk = panel(w, SITE_URL + '#plan');
  wk.spacing = 5;
  const rows = s.next.slice(0, 5);
  if (!rows.length) {
    const r = hstack(wk);
    text(r, '다음 식단은 이번 주가 끝나면 새로 짜요', Font.systemFont(12.5), C.sub, 1, 0.8);
    r.addSpacer();
  }
  rows.forEach((d, i) => {
    const r = hstack(wk, 9);
    const dot = hstack(r);
    dot.size = new Size(22, 22);
    dot.cornerRadius = 11;
    dot.backgroundColor = i === 0 ? C.accentSoft : C.bg;
    dot.addSpacer();
    text(dot, WD[parseDate(d.date).getDay()], Font.semiboldSystemFont(11), i === 0 ? C.accent : C.sub);
    dot.addSpacer();
    text(r, d.dish, Font.mediumSystemFont(13.5), C.ink, 1, 0.8);
    r.addSpacer();
    if (d.done) text(r, '✓', Font.semiboldSystemFont(12), C.accent);
    else if (d.need.length) tag(r, '살 것 ' + d.need.length, C.warn, C.warnSoft);   // 이 요리에 사야 하는 재료 수
  });
  w.addSpacer(8);

  const bt = panel(w, SITE_URL + '#shop');
  bt.spacing = 5;
  firstLine(bt, s, 3);
  if (s.soon.length && s.over.length) line(bt, '기한 지남', C.over, C.overSoft, s.over.length + '가지 확인');
  if (s.shop.length) line(bt, '살 것', C.warn, C.warnSoft, s.shop.length + '가지' + (s.cost ? ' · 약 ' + man(s.cost) : '') + ' · ' + joinNames(s.shop, 2));
  else shopLine(bt, s, 0);
}

function buildWidget(s, family, icon) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.url = SITE_URL;
  if (family === 'large') largeWidget(w, s, icon);
  else if (family === 'medium') mediumWidget(w, s, icon);
  else smallWidget(w, s, icon);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  return w;
}
function messageWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  text(w, '냉장고', Font.semiboldSystemFont(13), C.sub);
  w.addSpacer(6);
  text(w, msg, Font.systemFont(13), C.ink, 5);
  return w;
}
async function makeWidget(fam) {
  try {
    const token = await getToken();
    if (!token) return messageWidget('Scriptable 앱에서 이 스크립트를 한 번 실행해 토큰을 등록하세요.');
    const icon = await loadIcon(token);
    return buildWidget(summarize(await loadData(token)), fam, icon);
  } catch (e) {
    return messageWidget('불러오기 실패: ' + e.message);
  }
}

// ===== RUN =====
// 테마: 위젯 Parameter 가 있으면 그것, 없으면 앱에서 마지막으로 고른 테마 (처음에는 쿠로미)
function themeFromParam(p) {
  p = String(p || '').trim().toLowerCase().replace(/\s/g, '');
  if (p === '호빵맨') p = '아기호빵맨';
  const hit = THEME_NAMES.find(([k, label]) => p === k || p === label);
  return hit ? hit[0] : null;
}
const savedTheme = Keychain.contains(THEME_KEY) ? Keychain.get(THEME_KEY) : 'kuromi';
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
