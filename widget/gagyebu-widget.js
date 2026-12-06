// 가계부 위젯 (Scriptable)
// 설치: Scriptable 앱 → 새 스크립트에 이 파일 내용을 붙여넣고, 앱 안에서 한 번 실행해 토큰을 등록한 뒤
//       홈 화면에 Scriptable 위젯(작게/중간)을 추가해 이 스크립트를 선택한다.
// 토큰은 이 기기의 키체인에만 저장된다. 토큰을 지우려면 아래 RESET_TOKEN 을 true 로 바꿔 한 번 실행.

const DATA_URL = 'https://api.github.com/repos/whysosary-dot/finance-data/contents/data.json?ref=main';
const SITE_URL = 'https://whysosary-dot.github.io/finance-tracker/';
const KEY = 'ft_github_pat';
const RESET_TOKEN = false;

const C = {
  bg: Color.dynamic(new Color('#FFFFFF'), new Color('#17191C')),
  ink: Color.dynamic(new Color('#191F28'), new Color('#F2F4F6')),
  sub: Color.dynamic(new Color('#6B7684'), new Color('#9AA4B0')),
  line: Color.dynamic(new Color('#E5E8EB'), new Color('#2C3138')),
  accent: new Color('#2B6DE8'),
  up: new Color('#E5484D')
};

const pad = n => String(n).padStart(2, '0');
const won = n => Math.abs(Math.round(n)).toLocaleString('ko-KR') + '원';
const sum = a => a.reduce((s, d) => s + d.amount, 0);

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
  return j.finance;
}

function summarize(data) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const key = y + '-' + pad(m + 1);
  const p = new Date(y, m - 1, 1);
  const pkey = p.getFullYear() + '-' + pad(p.getMonth() + 1);
  const exp = data.filter(x => x.type === 'expense' && x.date.slice(0, 7) === key);
  const prev = data.filter(x => x.type === 'expense' && x.date.slice(0, 7) === pkey);
  const prevSame = prev.filter(x => +x.date.slice(8, 10) <= d);
  const today = exp.filter(x => x.date === key + '-' + pad(d));
  const cats = {};
  exp.forEach(x => { cats[x.category] = (cats[x.category] || 0) + x.amount; });
  return {
    month: m + 1,
    total: sum(exp),
    today: sum(today),
    hasPrev: prev.length > 0,
    diff: sum(exp) - sum(prevSame),
    top: Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 4)
  };
}

function text(parent, str, font, color, opts) {
  const t = parent.addText(str);
  t.font = font; t.textColor = color; t.lineLimit = 1;
  if (opts && opts.scale) t.minimumScaleFactor = opts.scale;
  return t;
}

function messageWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  text(w, '가계부', Font.semiboldSystemFont(13), C.sub);
  w.addSpacer(6);
  const t = w.addText(msg);
  t.font = Font.systemFont(13); t.textColor = C.ink;
  return w;
}

function buildWidget(s) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.setPadding(16, 16, 16, 16);
  w.url = SITE_URL;
  const wide = config.widgetFamily === 'medium' || config.widgetFamily === 'large';

  const row = w.addStack();
  row.layoutHorizontally();

  const left = row.addStack();
  left.layoutVertically();
  text(left, s.month + '월 지출', Font.mediumSystemFont(13), C.sub);
  left.addSpacer(2);
  text(left, won(s.total), Font.boldSystemFont(24), C.ink, { scale: 0.6 });
  left.addSpacer();
  text(left, '오늘 ' + won(s.today), Font.mediumSystemFont(13), C.ink, { scale: 0.8 });
  left.addSpacer(2);
  if (s.hasPrev && s.diff !== 0) {
    text(left, '지난달보다 ' + (s.diff > 0 ? '+' : '-') + won(s.diff), Font.systemFont(12), s.diff > 0 ? C.up : C.accent, { scale: 0.7 });
  } else {
    text(left, s.hasPrev ? '지난달과 같은 수준' : '지난달 기록 없음', Font.systemFont(12), C.sub, { scale: 0.7 });
  }

  if (wide) {
    row.addSpacer(16);
    const right = row.addStack();
    right.layoutVertically();
    text(right, '많이 쓴 곳', Font.mediumSystemFont(13), C.sub);
    right.addSpacer(6);
    if (!s.top.length) text(right, '내역 없음', Font.systemFont(13), C.sub);
    s.top.forEach(([name, v]) => {
      const r = right.addStack();
      r.layoutHorizontally();
      text(r, name, Font.systemFont(13), C.ink, { scale: 0.8 });
      r.addSpacer();
      text(r, won(v), Font.semiboldSystemFont(13), C.ink, { scale: 0.8 });
      right.addSpacer(4);
    });
    right.addSpacer();
  }

  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  return w;
}

let widget;
try {
  const token = await getToken();
  if (!token) {
    widget = messageWidget('Scriptable 앱에서 이 스크립트를 한 번 실행해 토큰을 등록하세요.');
  } else {
    widget = buildWidget(summarize(await loadData(token)));
  }
} catch (e) {
  widget = messageWidget('불러오기 실패: ' + e.message);
}

if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
