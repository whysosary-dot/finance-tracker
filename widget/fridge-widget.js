// 냉장고 위젯 (Scriptable)
// 설치: Scriptable 앱 → 새 스크립트에 이 파일 내용을 붙여넣고 앱 안에서 한 번 실행한 뒤
//       홈 화면에 Scriptable 위젯(작게/중간/크게)을 추가해 이 스크립트를 선택한다.
// 토큰은 가계부 위젯과 같은 것을 쓴다(이 기기의 키체인). 가계부 위젯을 이미 쓰고 있으면 다시 넣을 필요 없다.
//
// 작게: 오늘 저녁 + 먼저 먹을 것 + 살 것 개수
// 중간: 오늘 저녁·내일 + 먼저 먹을 것 목록
// 크게: 오늘 저녁 + 이번 주 저녁 + 먼저 먹을 것 + 살 것

const DATA_URL = 'https://api.github.com/repos/whysosary-dot/finance-data/contents/fridge.json?ref=main';
const SITE_URL = 'https://whysosary-dot.github.io/finance-tracker/fridge.html';
const KEY = 'ft_github_pat';
const RESET_TOKEN = false;
const VERSION = '2026-12-20.1';
const SOON = 4;   // 며칠 안에 먹어야 '먼저 먹을 것'에 올리는가 (사이트와 같은 값)

const dyn = (l, d) => Color.dynamic(new Color(l), new Color(d));
const C = {
  bg: dyn('#FFFFFF', '#14201D'),
  panel: dyn('#EEF5F3', '#1E2D29'),
  ink: dyn('#16302B', '#EAF4F1'),
  text: dyn('#35514B', '#C3D5D0'),
  sub: dyn('#6B8580', '#8FA7A1'),
  accent: dyn('#0C7A68', '#4FD1B8'),
  warn: dyn('#B86A00', '#F0B45A'),
  over: dyn('#C93A2E', '#FF8275')
};
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseDate = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const md = s => (+s.slice(5, 7)) + '/' + (+s.slice(8, 10));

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
  const days = ((fr.plan && fr.plan.days) || []).map(d => ({
    date: d.date, dish: d.dish, side: d.side || '', done: !!d.done,
    need: (d.ings || []).filter(i => !has(i))
  }));
  const dated = items.map(it => ({ name: it.name, d: dday(it) })).filter(x => x.d != null);
  const soon = dated.filter(x => x.d >= 0 && x.d <= SOON).sort((a, b) => a.d - b.d);
  const over = dated.filter(x => x.d < 0);
  const need = [];
  days.forEach(d => { if (d.date >= today && !d.done) d.need.forEach(i => { if (!need.includes(i)) need.push(i); }); });
  const low = items.filter(it => it.low).map(it => it.name);
  return {
    today, count: items.length, soon, over,
    tonight: days.find(d => d.date === today) || null,
    next: days.filter(d => d.date > today),
    need, low, shop: need.concat(low.filter(n => !need.includes(n))),
    pending: (fr.pending || []).length
  };
}
const dlabel = d => d === 0 ? '오늘' : 'D-' + d;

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
function panel(parent, title, url) {
  const p = vstack(parent, 3);
  p.backgroundColor = C.panel;
  p.cornerRadius = 14;
  p.setPadding(9, 11, 9, 11);
  if (url) p.url = url;
  const h = hstack(p);
  text(h, title, Font.semiboldSystemFont(11), C.sub);
  h.addSpacer();
  p.addSpacer(1);
  return p;
}
// 이름 … 꼬리표 한 줄
function pair(parent, name, tag, tagColor, size) {
  const r = hstack(parent, 6);
  text(r, name, Font.mediumSystemFont(size || 12.5), C.ink, 1, 0.8);
  r.addSpacer();
  if (tag) text(r, tag, Font.semiboldSystemFont((size || 12.5) - 1), tagColor || C.sub);
  return r;
}
function firstRows(p, s, max, size) {
  // 줄 수가 넘치면 마지막 줄을 '외 N가지'로 바꾼다. 기한 지난 것이 있으면 한 줄을 그 몫으로 남긴다
  let room = max - (s.over.length ? 1 : 0);
  const cut = s.soon.length > room;
  const list = s.soon.slice(0, cut ? room - 1 : room);
  list.forEach(x => pair(p, x.name, dlabel(x.d), x.d <= 2 ? C.warn : C.sub, size));
  if (cut) text(p, '외 ' + (s.soon.length - list.length) + '가지', Font.systemFont(size || 12.5), C.sub);
  if (s.over.length) pair(p, '기한 지남', s.over.length + '가지', C.over, size);
  if (!list.length && !s.over.length) text(p, '급한 것 없어요', Font.systemFont(size || 12.5), C.sub);
}
function shopLine(s) {
  if (!s.shop.length) return '살 것 없음';
  return '살 것 ' + s.shop.length + ' · ' + s.shop.slice(0, 3).join(', ') + (s.shop.length > 3 ? '…' : '');
}
function tonightBlock(parent, s, big) {
  const t = s.tonight;
  text(parent, '오늘 저녁', Font.semiboldSystemFont(12), C.accent);
  parent.addSpacer(2);
  if (!t) {
    text(parent, s.next.length ? '식단 없는 날' : '식단 준비 중', Font.boldSystemFont(big - 3), C.ink, 2, 0.7);
    return;
  }
  text(parent, t.dish + (t.done ? ' ✓' : ''), Font.boldSystemFont(big), C.ink, 2, 0.65);
  if (t.side) { parent.addSpacer(1); text(parent, '+ ' + t.side, Font.systemFont(12), C.sub, 1, 0.8); }
}

function smallWidget(w, s) {
  w.setPadding(14, 14, 13, 14);
  tonightBlock(w, s, 20);
  w.addSpacer();
  const names = s.soon.slice(0, 3).map(x => x.name);
  if (names.length) {
    text(w, '먼저 ' + names.join(' · ') + (s.soon.length > 3 ? ' 외' : ''), Font.mediumSystemFont(12), C.text, 2, 0.85);
  } else if (s.over.length) {
    text(w, '기한 지남 ' + s.over.length + '가지', Font.mediumSystemFont(12), C.over);
  } else {
    text(w, '재고 ' + s.count + '가지', Font.mediumSystemFont(12), C.text);
  }
  w.addSpacer(3);
  text(w, s.shop.length ? '살 것 ' + s.shop.length + '가지' : '살 것 없음', Font.semiboldSystemFont(12), s.shop.length ? C.warn : C.sub);
}

function mediumWidget(w, s) {
  w.setPadding(14, 16, 14, 14);
  const body = w.addStack();
  body.layoutHorizontally();
  const left = vstack(body);
  left.size = new Size(142, 0);
  tonightBlock(left, s, 21);
  left.addSpacer();
  if (s.next.length) text(left, (s.next[0].date === nextDay(s.today) ? '내일 ' : md(s.next[0].date) + ' ') + s.next[0].dish, Font.systemFont(12), C.sub, 1, 0.8);
  left.addSpacer(2);
  text(left, s.shop.length ? '살 것 ' + s.shop.length + '가지' : '살 것 없음', Font.semiboldSystemFont(12), s.shop.length ? C.warn : C.sub);
  body.addSpacer(12);
  const p = panel(body, '먼저 먹을 것');
  firstRows(p, s, 4);
  p.addSpacer();
}
function nextDay(s) { const d = parseDate(s); d.setDate(d.getDate() + 1); return ymd(d); }

function largeWidget(w, s) {
  w.setPadding(15, 16, 14, 16);
  const top = hstack(w);
  const tl = vstack(top);
  tonightBlock(tl, s, 23);
  top.addSpacer();
  text(vstack(top), '재고 ' + s.count, Font.semiboldSystemFont(11), C.sub);
  w.addSpacer(3);
  const t = s.tonight;
  if (t && !t.done) text(w, t.need.length ? '사야 할 재료: ' + t.need.join(', ') : '재료 다 있어요', Font.mediumSystemFont(12), t.need.length ? C.warn : C.accent, 1, 0.8);
  w.addSpacer(10);

  const wk = vstack(w, 5);
  wk.url = SITE_URL + '#plan';
  text(wk, '이번 주 저녁', Font.semiboldSystemFont(11), C.sub);
  const rows = s.next.slice(0, 5);
  if (!rows.length) text(wk, '다음 식단은 일주일치가 끝나면 새로 짭니다', Font.systemFont(12.5), C.sub);
  rows.forEach(d => {
    const r = hstack(wk, 8);
    const dt = parseDate(d.date);
    // 날짜 칸 폭을 고정해 요리 이름이 한 줄로 맞춰 서게 한다
    const dc = hstack(r);
    dc.size = new Size(34, 0);
    text(dc, dt.getDate() + ' ' + WD[dt.getDay()], Font.mediumSystemFont(12), C.sub);
    dc.addSpacer();
    text(r, d.dish, Font.mediumSystemFont(13), C.ink, 1, 0.8);
    r.addSpacer();
    if (d.done) text(r, '✓', Font.semiboldSystemFont(11.5), C.accent);
    else if (d.need.length) text(r, '+' + d.need.length, Font.semiboldSystemFont(11.5), C.warn);
  });
  w.addSpacer();

  const bottom = w.addStack();
  bottom.layoutHorizontally();
  bottom.spacing = 8;
  const p1 = panel(bottom, '먼저 먹을 것');
  firstRows(p1, s, 4, 12);
  p1.addSpacer();
  const p2 = panel(bottom, s.need.length ? '살 것' : (s.low.length ? '떨어져 가요' : '살 것'), SITE_URL + '#shop');
  const shop = s.shop.slice(0, s.shop.length > 4 ? 3 : 4);
  shop.forEach(n => pair(p2, n, s.need.includes(n) ? '식단' : '', C.warn, 12));
  if (s.shop.length > shop.length) text(p2, '외 ' + (s.shop.length - shop.length) + '가지', Font.systemFont(12), C.sub);
  if (!s.shop.length) text(p2, '없어요', Font.systemFont(12), C.sub);
  if (s.pending) text(p2, '영수증 필요 ' + s.pending + '건', Font.systemFont(11), C.sub);
  p2.addSpacer();
}

function buildWidget(s, family) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.url = SITE_URL;
  if (family === 'large') largeWidget(w, s);
  else if (family === 'medium') mediumWidget(w, s);
  else smallWidget(w, s);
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
    return buildWidget(summarize(await loadData(token)), fam);
  } catch (e) {
    return messageWidget('불러오기 실패: ' + e.message);
  }
}

// ===== RUN =====
if (config.runsInWidget) {
  Script.setWidget(await makeWidget(config.widgetFamily || 'small'));
} else {
  const pick = new Alert();
  pick.title = '미리보기 크기';
  pick.message = '버전 ' + VERSION;
  ['작게', '중간', '크게'].forEach(x => pick.addAction(x));
  const fam = ['small', 'medium', 'large'][Math.max(0, await pick.presentAlert())];
  const widget = await makeWidget(fam);
  if (fam === 'small') await widget.presentSmall();
  else if (fam === 'large') await widget.presentLarge();
  else await widget.presentMedium();
}
Script.complete();
