// The two 1.6 screenshots for the iPhone-only Pro features: the prayer card on
// the Lock Screen and the "Your path" widget on the Home Screen (2026-12-01).
//
// Unlike _compose-real.js there are no phone captures for these: 1.6 went
// straight to review without TestFlight. The screens are DRAWN here from the
// card's and the widget's own layout (targets/live-activity/SakinaLiveActivity.swift
// and PathWidgetView.swift): the same sizes in points, Georgia for titles, the
// bundled Amiri Quran for the verse, the Palette colours. The verse is read from
// the app's own data (docs/superpowers/previews/live-activity/mood-verses.json),
// never typed. Replace them with real captures once 1.6 is on a phone.
//
// Run from the repo root with the bundled Arabic font visible to the renderer:
//   FONTCONFIG_FILE=<a fonts.conf that lists targets/live-activity and the
//   system font folder> node store-assets/app-store/_compose-features.js
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const { renderDevice, layout } = require('../_device');

const ROOT = path.join(__dirname, '..', '..');
const CANVAS_W = 1290;
const CANVAS_H = 2796;
const DEVICE_Y = 680;
const DERIVED = [
  ['6.7-inch-1284x2778', 1284, 2778],
  ['6.5-inch-1242x2688', 1242, 2688],
];

// The screen area the device frame shows below its status band, in px, and the
// iOS point size (393 pt wide) it stands for.
const L = layout({ canvasW: CANVAS_W, canvasH: CANVAS_H, y: DEVICE_Y, scale: 1 });
const SW = L.screenW;
const SH = L.visibleScreenH - L.statusH;
const pt = SW / 393;

const C = {
  night: '#07111E', dusk: '#0F1F30', cream: '#F5EDE3', gold: '#D4AF37',
  cream2: 'rgba(245,237,227,0.7)', verse: 'rgba(245,237,227,0.88)',
  future: 'rgba(245,237,227,0.8)', past: 'rgba(245,237,227,0.55)',
  track: 'rgba(245,237,227,0.14)', divider: 'rgba(245,237,227,0.12)',
};
const SYS = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p = (n) => (n * pt).toFixed(1);

const VERSE = require(path.join(ROOT, 'docs/superpowers/previews/live-activity/mood-verses.json')).find((v) => v.ref === 'Ad-Duha 93:4');
if (!VERSE) throw new Error('Ad-Duha 93:4 missing from mood-verses.json');
const LANTERN = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'src/assets/brand/lantern.png')).toString('base64')}`;
const ICON = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'assets/icon.png')).toString('base64')}`;

function mandala(cx, cy, size, opacity) {
  const R = size / 2 * 0.96;
  const web = (step) => { let d = ''; for (let i = 0; i < 12; i++) {
    const a1 = (i * Math.PI * 2) / 12 - Math.PI / 2, a2 = ((i + step) * Math.PI * 2) / 12 - Math.PI / 2;
    d += `M ${(cx + R * Math.cos(a1)).toFixed(1)},${(cy + R * Math.sin(a1)).toFixed(1)} L ${(cx + R * Math.cos(a2)).toFixed(1)},${(cy + R * Math.sin(a2)).toFixed(1)} `; } return d; };
  return `<g fill="none" stroke="${C.gold}" opacity="${opacity}"><circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" stroke-width="${p(0.5)}" opacity="0.5"/>
    <path d="${web(3)}" stroke-width="${p(0.3)}" opacity="0.24"/><path d="${web(4)}" stroke-width="${p(0.3)}" opacity="0.34"/>
    <circle cx="${cx}" cy="${cy}" r="${(R * 0.5).toFixed(1)}" stroke-width="${p(0.3)}" opacity="0.2"/><circle cx="${cx}" cy="${cy}" r="${(R * 0.18).toFixed(1)}" stroke-width="${p(0.5)}" opacity="0.5"/></g>`;
}
const wallpaper = (withStars) => `<defs><radialGradient id="wall" cx="50%" cy="115%" r="120%"><stop offset="0" stop-color="#1d3a5f"/><stop offset="0.55" stop-color="#0b1626"/><stop offset="1" stop-color="#04070c"/></radialGradient>
  <linearGradient id="card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.night}"/><stop offset="1" stop-color="${C.dusk}"/></linearGradient>
  <linearGradient id="hair" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.gold}" stop-opacity="0"/><stop offset="0.5" stop-color="${C.gold}"/><stop offset="1" stop-color="${C.gold}" stop-opacity="0"/></linearGradient></defs>
  <rect width="${SW}" height="${SH}" fill="url(#wall)"/>
  ${withStars ? [[0.2, 0.06], [0.7, 0.03], [0.85, 0.12], [0.35, 0.2], [0.6, 0.27], [0.12, 0.33]].map(([x, y]) => `<circle cx="${(x * SW).toFixed(0)}" cy="${(y * SH).toFixed(0)}" r="${p(0.8)}" fill="#fff" opacity="0.6"/>`).join('') : ''}`;

/* ── Lock Screen with the prayer card (LockScreenCard) ── */
function lockScreen() {
  const NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const TIMES = ['05:01', '12:08', '15:22', '17:44', '19:01'];
  // 9:41, the time the device frame's status bar shows: the next prayer is
  // Dhuhr, and the line fills from Fajr to Dhuhr (PrayerClock.progressRange).
  const NEXT = 1;
  const FILL = (9 * 60 + 41 - (5 * 60 + 1)) / ((12 * 60 + 8) - (5 * 60 + 1));
  const PHRASE = 'Alhamdulillah'; // VerseStore.phrases, by the next prayer's index
  const cardX = 11, cardW = 371, cardY = 438, cardH = 170;
  const padX = 14, top = cardY + 16;
  const boardY = cardY + cardH - 14 - 40;
  const lanternW = 78, colW = (cardW - 2 * padX - lanternW) / 5;
  const cols = NAMES.map((n, i) => {
    const cx = cardX + padX + colW * (i + 0.5);
    const col = i === NEXT ? C.gold : i < NEXT ? C.past : C.future;
    const bar = i === NEXT
      ? `<rect x="${p(cx - 15)}" y="${p(boardY + 33)}" width="${p(30)}" height="${p(3)}" rx="${p(1.5)}" fill="${C.track}"/><rect x="${p(cx - 15)}" y="${p(boardY + 33)}" width="${p(30 * FILL)}" height="${p(3)}" rx="${p(1.5)}" fill="${C.gold}"/>`
      : '';
    return `<text x="${p(cx)}" y="${p(boardY + 11)}" text-anchor="middle" font-family="${SYS}" font-weight="600" font-size="${p(11)}" fill="${col}">${n}</text>
      <text x="${p(cx)}" y="${p(boardY + 28)}" text-anchor="middle" font-family="${SYS}" font-weight="600" font-size="${p(13)}" fill="${col}">${TIMES[i]}</text>${bar}`;
  }).join('');
  const lx = cardX + cardW - padX - lanternW;
  const content = `
    <defs><clipPath id="cardClip"><rect x="${p(cardX)}" y="${p(cardY)}" width="${p(cardW)}" height="${p(cardH)}" rx="${p(22)}"/></clipPath></defs>
    <text x="${SW / 2}" y="${p(26)}" text-anchor="middle" font-family="${SYS}" font-weight="600" font-size="${p(19)}" fill="#fff" opacity="0.9">Monday 1 December</text>
    <text x="${SW / 2}" y="${p(112)}" text-anchor="middle" font-family="${SYS}" font-weight="700" font-size="${p(92)}" fill="#fff" letter-spacing="${p(-2)}">9:41</text>
    <g clip-path="url(#cardClip)">
      <rect x="${p(cardX)}" y="${p(cardY)}" width="${p(cardW)}" height="${p(cardH)}" fill="url(#card)"/>
      ${mandala(+p(cardX + cardW + 55), +p(cardY + cardH / 2), +p(250), 0.35)}
      <rect x="${p(cardX + 28)}" y="${p(cardY)}" width="${p(cardW - 56)}" height="${p(1)}" fill="url(#hair)"/>
    </g>
    <text x="${p(cardX + cardW - padX)}" y="${p(top + 20)}" text-anchor="end" font-family="Amiri Quran" font-size="${p(16)}" fill="${C.cream}">${esc(VERSE.arabic)}</text>
    <text font-family="Georgia" font-size="${p(13)}" fill="${C.verse}"><tspan x="${p(cardX + padX)}" y="${p(top + 42)}">And surely the Hereafter is better for you</tspan><tspan x="${p(cardX + padX)}" y="${p(top + 58)}">than the first.</tspan></text>
    <text x="${p(cardX + padX)}" y="${p(top + 74)}" font-family="Georgia" font-style="italic" font-size="${p(12)}" fill="${C.cream2}">— ${esc(VERSE.ref)}</text>
    ${cols}
    <rect x="${p(lx)}" y="${p(boardY + 4)}" width="${p(1)}" height="${p(32)}" fill="${C.divider}"/>
    <image href="${LANTERN}" x="${p(lx + lanternW / 2 - 8)}" y="${p(boardY + 2)}" width="${p(16)}" height="${p(18)}" preserveAspectRatio="xMidYMid meet" opacity="0.45"/>
    <text x="${p(lx + lanternW / 2)}" y="${p(boardY + 33)}" text-anchor="middle" font-family="${SYS}" font-weight="600" font-size="${p(10.5)}" fill="${C.cream2}">${PHRASE}</text>
    <circle cx="${p(70)}" cy="${p(708)}" r="${p(25)}" fill="#ffffff" fill-opacity="0.15"/>
    <circle cx="${p(323)}" cy="${p(708)}" r="${p(25)}" fill="#ffffff" fill-opacity="0.15"/>`;
  if (VERSE.english !== 'And surely the Hereafter is better for you than the first.') throw new Error('verse English changed: update the line break above');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}">${wallpaper(true)}${content}</svg>`;
}

/* ── Home Screen with the "Your path" widget, Journey state (PathWidgetView) ── */
function homeScreen() {
  // A row is the icon plus its label, ~96 pt; the small widget spans two rows.
  const W = 162, gx = 27, gy = 14, icon = 62, gap = 34;
  const colX = (c) => gx + c * (icon + (393 - 2 * gx - 4 * icon) / 3);
  const apps = [];
  const label = (x, y, t) => `<text x="${p(x + icon / 2)}" y="${p(y + icon + 15)}" text-anchor="middle" font-family="${SYS}" font-weight="500" font-size="${p(11)}" fill="#fff">${t}</text>`;
  const appAt = (c, r, t, src) => {
    const x = colX(c), y = gy + r * (icon + gap);
    apps.push(src
      ? `<clipPath id="ic${c}${r}"><rect x="${p(x)}" y="${p(y)}" width="${p(icon)}" height="${p(icon)}" rx="${p(15)}"/></clipPath><image href="${src}" x="${p(x)}" y="${p(y)}" width="${p(icon)}" height="${p(icon)}" clip-path="url(#ic${c}${r})"/>`
      : `<rect x="${p(x)}" y="${p(y)}" width="${p(icon)}" height="${p(icon)}" rx="${p(15)}" fill="#ffffff" fill-opacity="0.15"/>`);
    apps.push(label(x, y, t));
  };
  appAt(2, 0, 'Weather'); appAt(3, 0, 'Clock'); appAt(2, 1, 'Mail'); appAt(3, 1, 'Calendar');
  appAt(0, 2, 'Sakina', ICON); appAt(1, 2, 'Photos'); appAt(2, 2, 'Maps'); appAt(3, 2, 'Notes');
  appAt(0, 3, 'Music'); appAt(1, 3, 'Books'); appAt(2, 3, 'Health'); appAt(3, 3, 'Settings');
  const wx = gx, wy = gy;
  const days = 7, day = 3, markW = (W - 32 - 4 * (days - 1)) / days;
  const marks = Array.from({ length: days }, (_, i) => {
    const fill = i + 1 < day ? 'rgba(212,175,55,0.55)' : i + 1 === day ? C.gold : C.track;
    return `<rect x="${p(wx + 16 + i * (markW + 4))}" y="${p(wy + W - 16 - 3)}" width="${p(markW)}" height="${p(3)}" rx="${p(1.5)}" fill="${fill}"/>`;
  }).join('');
  const widget = `
    <defs><clipPath id="wClip"><rect x="${p(wx)}" y="${p(wy)}" width="${p(W)}" height="${p(W)}" rx="${p(22)}"/></clipPath></defs>
    <g clip-path="url(#wClip)">
      <rect x="${p(wx)}" y="${p(wy)}" width="${p(W)}" height="${p(W)}" fill="url(#card)"/>
      ${mandala(+p(wx + W + 15), +p(wy - 15), +p(170), 0.35)}
      <rect x="${p(wx + 26)}" y="${p(wy)}" width="${p(W - 52)}" height="${p(1)}" fill="url(#hair)"/>
    </g>
    <text x="${p(wx + 16)}" y="${p(wy + 28)}" font-family="Georgia" font-style="italic" font-size="${p(11.5)}" fill="${C.cream2}">Trusting the Results</text>
    <text x="${p(wx + 16)}" y="${p(wy + 98)}" font-family="${SYS}" font-weight="600" font-size="${p(12)}" fill="${C.gold}">Day 3 of 7</text>
    <text x="${p(wx + 16)}" y="${p(wy + 123)}" font-family="Georgia" font-size="${p(19)}" fill="${C.cream}">Name the Fear</text>
    ${marks}
    <text x="${p(wx + W / 2)}" y="${p(wy + W + 15)}" text-anchor="middle" font-family="${SYS}" font-weight="500" font-size="${p(11)}" fill="#fff">Sakina</text>`;
  const dockY = 763 - 14 - 92;
  const dock = `<rect x="${p(12)}" y="${p(dockY)}" width="${p(369)}" height="${p(92)}" rx="${p(34)}" fill="#ffffff" fill-opacity="0.12"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${p(colX(i))}" y="${p(dockY + 15)}" width="${p(icon)}" height="${p(icon)}" rx="${p(15)}" fill="#ffffff" fill-opacity="0.18"/>`).join('')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}">${wallpaper(false)}${widget}${apps.join('')}${dock}</svg>`;
}

const bgDefs = `<linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07111E"/><stop offset="0.55" stop-color="#0C1A2E"/><stop offset="1" stop-color="#0F1F30"/></linearGradient>`;
const stars = `<g fill="#D4AF37"><circle cx="120" cy="90" r="4" fill-opacity="0.8"/><circle cx="1150" cy="130" r="3" fill-opacity="0.6"/><circle cx="220" cy="210" r="3.5" fill-opacity="0.7"/><circle cx="1040" cy="60" r="3" fill-opacity="0.55"/><circle cx="600" cy="50" r="3" fill-opacity="0.6"/><circle cx="70" cy="330" r="3" fill-opacity="0.5"/><circle cx="1200" cy="340" r="3.5" fill-opacity="0.6"/><circle cx="900" cy="220" r="2.5" fill-opacity="0.5"/></g>`;
function background(verb, desc) {
  return `<svg width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" xmlns="http://www.w3.org/2000/svg"><defs>${bgDefs}</defs>
    <rect width="${CANVAS_W}" height="${CANVAS_H}" fill="url(#bgGrad)"/>${mandala(645, 340, 480, 0.16)}${stars}
    <text x="645" y="300" text-anchor="middle" font-family="Georgia" font-size="152" font-weight="bold" letter-spacing="2" fill="#F5EDE3">${verb}</text>
    <text x="645" y="392" text-anchor="middle" font-family="Georgia" font-size="${desc.length > 32 ? 48 : 54}" letter-spacing="1" fill="#F5EDE3" fill-opacity="0.85">${desc}</text>
    <text x="645" y="470" text-anchor="middle" font-family="Georgia" font-size="38" letter-spacing="6" fill="#D4AF37">WITH SAKINA PRO</text></svg>`;
}

const JOBS = [
  { id: '00a-pray-lock-screen', verb: 'PRAY', desc: 'YOUR NEXT PRAYER ON YOUR LOCK SCREEN', screen: lockScreen },
  { id: '00b-path-home-screen', verb: 'GLANCE', desc: 'AT YOUR DAY FROM YOUR HOME SCREEN', screen: homeScreen },
];

(async () => {
  for (const dir of DERIVED.map((d) => d[0])) fs.mkdirSync(path.join(__dirname, dir), { recursive: true });
  for (const job of JOBS) {
    const shotPath = path.join(__dirname, `${job.id}.screen.png`);
    await sharp(Buffer.from(job.screen())).png().toFile(shotPath);
    const [bg, device] = await Promise.all([
      sharp(Buffer.from(background(job.verb, job.desc))).png().toBuffer(),
      renderDevice({ canvasW: CANVAS_W, canvasH: CANVAS_H, y: DEVICE_Y, screen: { src: shotPath, crop: null } }),
    ]);
    const master = await sharp(bg).composite([{ input: device }]).png().toBuffer();
    await sharp(master).toFile(path.join(__dirname, `${job.id}.png`));
    for (const [dir, w, h] of DERIVED) await sharp(master).resize(w, h, { fit: 'fill' }).png().toFile(path.join(__dirname, dir, `${job.id}.png`));
    fs.unlinkSync(shotPath);
    console.log('wrote', job.id);
  }
})().catch((e) => { console.error(e); process.exit(1); });
