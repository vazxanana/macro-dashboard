// One-time announcements by email (1 Dec 2026, owner: "send email to everyone, nice aesthetic, saying the charts app is ready").
// Pure: the notice and its email. api/notify.js `?job=announce` sends each ONCE (its id on the notices list is the mark, written
// before any email) and never after `until`.
const SITE = 'https://aureumdesk.co.uk', LOGO = SITE + '/icons/email-logo.png';
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHARTS = {
  id: 'announce-charts-pro', until: Date.UTC(2026, 11, 5),
  title: 'Aureum Charts is ready',
  body: 'Our own charts app is live: every market, 1 to 4 charts side by side, drawing tools, indicators and bar replay. Open it at aureumdesk.co.uk/pro and install it on your phone or computer.\nWant an indicator or a feature? Message the desk from your Profile.',
  link: '/pro',
  subject: 'Aureum Charts is ready: your new charts app',
  pre: 'Every market, live candles, drawing tools, indicators and replay. Install it on your phone or computer.',
  lead: 'Our own charts app is live. It is built to feel like TradingView, with the desk\'s own tools on top, and it is yours to use from today.',
  features: [
    ['Every market, live', 'Gold, indices, forex, oil and more, from 5-second to monthly candles.'],
    ['Up to 4 charts at once', 'Each with its own market and timeframe, moving together.'],
    ['Drawing tools that guide you', 'Trend lines, boxes, Fibonacci, channels, with a magnet and undo.'],
    ['Indicators in their own panes', 'Moving averages, RSI, MACD, VWAP, SuperTrend and more.'],
    ['Bar replay', 'Go back to any candle and step forward one at a time.'],
    ['An app on every device', 'Install it on iPhone, Android or Windows from the browser.'],
  ],
  ask: ['Missing an indicator or a feature?', 'Tell us what you need. Open your Profile on the desk and use "Message the desk": it goes straight to us, and we build from what you ask for.'],
};
// 24 Dec 2026, owner: "Send a email to all aureum users wishing a good Christmas"; the words and the look were shown to the owner and approved
const XMAS_P = ['Most markets are closed on Christmas Day, so close the charts too. Rest, eat well and enjoy the time with the people you love.',
  'We wish you and your family a happy Christmas, and a healthy and successful new year.'];
const XMAS = { id: 'announce-christmas-2026', from: Date.UTC(2026, 11, 24), until: Date.UTC(2026, 11, 26), card: true, title: 'Merry Christmas', subject: 'Merry Christmas from Aureum Desk',
  lead: 'Thank you for being part of Aureum Desk this year.', paras: XMAS_P, sign: 'Aureum Desk', body: ['Thank you for being part of Aureum Desk this year.', ...XMAS_P].join('\n') };
function card(A) {   // a greeting: a small tree drawn with table cells (no picture to block), a line and a few words
  const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const tree = `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 24px"><tr><td align="center" style="font:20px/24px ${F};color:#e3c77a">&#9733;</td></tr>${[14,34,54,74,94].map((w,i)=>`<tr><td align="center" style="padding:0 0 5px"><div style="width:${w}px;height:9px;border-radius:5px;background:${i%2?'#8fa3bd':'#c9d2de'};font-size:0;line-height:0">&nbsp;</div></td></tr>`).join('')}<tr><td align="center"><div style="width:10px;height:14px;border-radius:0 0 3px 3px;background:#4a5160;font-size:0;line-height:0">&nbsp;</div></td></tr></table>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#eef0f3"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(A.lead)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f3"><tr><td align="center" style="padding:36px 16px 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px"><tr><td align="center" style="padding:0 4px 22px"><a href="${SITE}/"><img src="${LOGO}" width="195" height="32" alt="Aureum Desk" style="display:block;margin:0 auto;border:0;width:195px;height:32px"></a></td></tr><tr><td align="center" style="background:#16181b;border-radius:18px 18px 0 0;padding:40px 36px 38px">${tree}<h1 style="margin:0;font:600 32px/1.2 ${F};color:#ffffff">${esc(A.title)}</h1><p style="margin:14px 0 0;font:16px/1.55 ${F};color:#c9d2de">${esc(A.lead)}</p></td></tr><tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:34px 36px 32px">${A.paras.map(p=>`<p style="margin:0 0 18px;font:16px/1.65 ${F};color:#16181b">${esc(p)}</p>`).join('')}<p style="margin:26px 0 0;font:600 16px/1.5 ${F};color:#16181b">${esc(A.sign)}</p></td></tr><tr><td align="center" style="padding:20px 8px 0;font:13px/1.5 ${F};color:#5b616a"><a href="${SITE}" style="color:#5b616a">aureumdesk.co.uk</a></td></tr></table></td></tr></table></body></html>`;
}
function text(A) {
  if (A.card) return [A.title, '', A.lead, '', A.paras.join('\n\n'), '', A.sign, SITE].join('\n');
  return [A.title, '', A.lead, '', ...A.features.map(([h, t]) => `- ${h}: ${t}`), '', `Open the charts: ${SITE}${A.link}`, '', `${A.ask[0]} ${A.ask[1]}`, '', `The Aureum Desk · ${SITE}`].join('\n');
}
function html(A) {
  if (A.card) return card(A);
  const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif", url = SITE + A.link;
  const cell = ([h, t]) => `<td width="50%" valign="top" style="padding:0 8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:16px 16px 15px;background:#f6f7f9;border-radius:12px"><div style="font:600 14px/1.35 ${F};color:#16181b;margin:0 0 5px">${esc(h)}</div><div style="font:13px/1.55 ${F};color:#5b616a">${esc(t)}</div></td></tr></table></td>`;
  const rows = []; for (let i = 0; i < A.features.length; i += 2) rows.push(`<tr>${cell(A.features[i])}${A.features[i + 1] ? cell(A.features[i + 1]) : '<td width="50%"></td>'}</tr>`);
  // a small candle chart drawn with table cells (no image to block)
  const bars = [[18, 30, 1], [26, 22, 0], [14, 40, 1], [30, 26, 1], [22, 18, 0], [10, 46, 1], [34, 20, 0], [16, 44, 1], [8, 52, 1]];
  const chart = `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto 0"><tr>${bars.map(([top, h, up]) => `<td valign="top" style="padding:0 5px"><div style="height:${top}px;line-height:${top}px;font-size:0">&nbsp;</div><div style="width:12px;height:${h}px;border-radius:3px;background:${up ? '#c9d2de' : '#4a5160'};font-size:0;line-height:0">&nbsp;</div></td>`).join('')}</tr></table>`;
  return `<!doctype html><html><head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;padding:0;background:#eef0f3">`
    + `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(A.pre)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f3"><tr><td align="center" style="padding:36px 16px 40px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">`
    + `<tr><td align="center" style="padding:0 4px 22px"><a href="${SITE}/" style="text-decoration:none"><img src="${LOGO}" width="195" height="32" alt="Aureum Desk" style="display:block;border:0;outline:none;width:195px;height:32px;font:700 15px/32px ${F};letter-spacing:.16em;color:#16181b"></a></td></tr>`
    + `<tr><td style="background:#16181b;border-radius:18px 18px 0 0;padding:40px 36px 34px" align="center">`
    + `<div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#2a2e35;font:600 11px/1 ${F};letter-spacing:.14em;text-transform:uppercase;color:#c9d2de">New</div>`
    + `<h1 style="margin:18px 0 12px;font:700 30px/1.2 ${F};letter-spacing:-.02em;color:#ffffff">${esc(A.title)}</h1>`
    + `<p style="margin:0 auto;max-width:440px;font:15px/1.65 ${F};color:#b4bac4">${esc(A.lead)}</p>`
    + `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto 0"><tr><td style="border-radius:999px;background:#ffffff"><a href="${url}" style="display:inline-block;padding:15px 34px;font:600 15px/1 ${F};color:#16181b;text-decoration:none;border-radius:999px">Open Aureum Charts&nbsp;&nbsp;&rarr;</a></td></tr></table>`
    + chart + `</td></tr>`
    + `<tr><td style="background:#ffffff;border:1px solid #e3e6ea;border-top:0;border-radius:0 0 18px 18px;padding:30px 28px 12px">`
    + `<div style="padding:0 8px 18px;font:600 12px/1 ${F};letter-spacing:.12em;text-transform:uppercase;color:#8a9099">What is inside</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join('')}</table>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:6px 8px 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:20px 22px;border:1px solid #dfe5ee;border-left:3px solid #2f5e9e;border-radius:12px;background:#f8fafc"><div style="font:600 15px/1.35 ${F};color:#16181b;margin:0 0 6px">${esc(A.ask[0])}</div><div style="font:14px/1.6 ${F};color:#454b55">${esc(A.ask[1])}</div><div style="margin:12px 0 0"><a href="${SITE}/market-structure.html#profile" style="font:600 14px/1 ${F};color:#2f5e9e;text-decoration:underline">Open my Profile</a></div></td></tr></table></td></tr></table>`
    + `<p style="margin:0;padding:0 8px 18px;font:13px/1.55 ${F};color:#7a808a">Button not working? Open <a href="${url}" style="color:#2f5e9e;text-decoration:underline">aureumdesk.co.uk/pro</a> and sign in. To install: on iPhone, Share then Add to Home Screen; on Android or Windows, use Install in the browser menu.</p>`
    + `</td></tr>`
    + `<tr><td align="center" style="padding:22px 4px 0;font:12px/1.6 ${F};color:#8a9099"><a href="${SITE}/" style="color:#8a9099;text-decoration:none">Aureum Desk</a> &middot; <a href="${SITE}/" style="color:#8a9099;text-decoration:underline">aureumdesk.co.uk</a></td></tr>`
    + `</table></td></tr></table></body></html>`;
}
module.exports = { LIST: [CHARTS, XMAS], text, html };
