/**
 * Starseed RSVP backend: Google Apps Script
 * Saves each RSVP to the Google Sheet and sends emails through Resend.
 *
 * Setup: see README.md. The Resend API key goes in
 * Project Settings → Script Properties → RESEND_API_KEY (never in this code).
 */

// ===== CONFIG: change these =====
const SHEET_NAME  = 'RSVP';
const FROM        = 'Starseed <rsvp@send.YOURDOMAIN.com>';   // must use your Resend-verified domain
const HOST_EMAIL  = 'starseed.saigon@gmail.com';             // receives a notification for every RSVP
const WA_NUMBER   = '+84 344434054';
// =================================

const EVENT = {
  en: {
    name: 'Starseed · Chapter 0: Planting the Seed',
    date: 'Sunday 13.12.2026',
    time: '3.33 PM start, with an artist talk and auction',
    place: 'Saigon, An Phu. The exact address is shared privately on WhatsApp.',
    fee: '450K, in cash, offered as part of the performance.',
    subject: 'Your place at Starseed is confirmed ✦',
    hello: 'Dear {n},',
    body: 'Thank you for reserving your place. We are happy you will be part of the room.',
    guests: 'Guests',
    addr: 'We will send the address to your WhatsApp ({p}) before the day.',
    bye: 'See you inside the circle,<br>orienthao &amp; meej',
    lDate: 'Date', lTime: 'Time', lPlace: 'Location', lFee: 'Entrance'
  },
  vi: {
    name: 'Starseed · Chương 0: Gieo hạt',
    date: 'Chủ nhật 13.12.2026',
    time: 'Bắt đầu lúc 15:33, kèm buổi trò chuyện cùng nghệ sĩ và đấu giá',
    place: 'Sài Gòn, An Phú. Địa chỉ cụ thể được gửi riêng qua WhatsApp.',
    fee: '450K, tiền mặt, như một phần của buổi biểu diễn.',
    subject: 'Chỗ của bạn tại Starseed đã được xác nhận ✦',
    hello: 'Chào {n},',
    body: 'Cảm ơn bạn đã giữ chỗ. Chúng mình rất vui vì bạn sẽ có mặt trong căn phòng.',
    guests: 'Số khách',
    addr: 'Chúng mình sẽ gửi địa chỉ qua WhatsApp của bạn ({p}) trước ngày diễn ra.',
    bye: 'Hẹn gặp bạn trong vòng tròn,<br>orienthao &amp; meej',
    lDate: 'Ngày', lTime: 'Giờ', lPlace: 'Địa điểm', lFee: 'Vé vào cửa'
  }
};

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad request' }); }

  if (d.website) return out({ ok: true });                       // spam trap filled → ignore quietly
  if (!d.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email || '')) return out({ ok: false, error: 'missing fields' });

  const lang = d.lang === 'vi' ? 'vi' : 'en';
  const extra = Array.isArray(d.extra) ? d.extra.slice(0, 3) : [];
  const extraText = extra.map((x, i) => '+' + (i + 1) + ': ' + x.name + ', ' + x.phone + ', ' + x.email).join(' | ');

  // 1. Save the row first, so nothing is lost if email fails
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let row;
  try {
    const sheet = getSheet();
    sheet.appendRow([new Date(), d.name, d.email, d.phone, Number(d.guests) || 1, extraText, lang, 'sending…']);
    row = sheet.getLastRow();
  } finally { lock.releaseLock(); }

  // 2. Send emails
  let status = 'sent';
  try {
    sendMail(d.email, EVENT[lang].subject, guestHtml(d, extra, lang));
    sendMail(HOST_EMAIL, 'New RSVP: ' + d.name + ' (' + (Number(d.guests) || 1) + ')', hostHtml(d, extraText, lang));
  } catch (err) {
    status = 'email failed: ' + err.message;
    console.error(err);
  }
  getSheet().getRange(row, 8).setValue(status);

  return out({ ok: true });
}

function sendMail(to, subject, html) {
  const key = PropertiesService.getScriptProperties().getProperty('RESEND_API_KEY');
  if (!key) throw new Error('RESEND_API_KEY not set');
  const res = UrlFetchApp.fetch('https://api.resend.com/emails', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + key },
    payload: JSON.stringify({ from: FROM, to: [to], reply_to: HOST_EMAIL, subject: subject, html: html }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error(res.getResponseCode() + ' ' + res.getContentText());
}

function guestHtml(d, extra, lang) {
  const t = EVENT[lang];
  const first = String(d.name).split(' ')[0];
  const row = (l, v) => '<tr><td style="padding:10px 0;border-top:1px solid #3b4f5d;color:#e9b07a;font-size:11px;letter-spacing:3px;text-transform:uppercase;width:120px;vertical-align:top">' + l + '</td><td style="padding:10px 0;border-top:1px solid #3b4f5d;color:#f3ebdd">' + v + '</td></tr>';
  const guestList = extra.length ? '<br>' + extra.map(x => esc(x.name)).join(', ') : '';
  return '<div style="background:#131c23;padding:32px 16px;font-family:Helvetica,Arial,sans-serif">' +
    '<div style="max-width:520px;margin:0 auto;background:#1b2730;border-radius:16px;padding:36px 30px;color:#f3ebdd;letter-spacing:.5px;line-height:1.7">' +
      '<div style="font-size:11px;letter-spacing:4px;color:#b9c5ce;text-transform:uppercase">STARSEED · SAIGON</div>' +
      '<h1 style="margin:14px 0 22px;font-size:24px;letter-spacing:3px;text-transform:uppercase;color:#f3ebdd">' + esc(t.name) + '</h1>' +
      '<p style="margin:0 0 6px">' + t.hello.replace('{n}', esc(first)) + '</p>' +
      '<p style="margin:0 0 24px;color:#b9c5ce">' + t.body + '</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:14px">' +
        row(t.lDate, t.date) + row(t.lTime, t.time) + row(t.lPlace, t.place) + row(t.lFee, t.fee) +
        row(t.guests, (Number(d.guests) || 1) + guestList) +
      '</table>' +
      '<p style="margin:24px 0 0;color:#e9b07a">' + t.addr.replace('{p}', esc(d.phone)) + '</p>' +
      '<p style="margin:24px 0 0">' + t.bye + '</p>' +
      '<p style="margin:28px 0 0;font-size:12px;color:#b9c5ce">WhatsApp ' + WA_NUMBER + ' · ' + HOST_EMAIL + '</p>' +
    '</div></div>';
}

function hostHtml(d, extraText, lang) {
  return '<div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.7">' +
    '<h2 style="margin:0 0 12px">New RSVP ✦</h2>' +
    '<b>Name:</b> ' + esc(d.name) + '<br>' +
    '<b>Email:</b> ' + esc(d.email) + '<br>' +
    '<b>WhatsApp:</b> ' + esc(d.phone) + ' (<a href="https://wa.me/' + String(d.phone).replace(/[^\d]/g, '') + '">open chat</a>)<br>' +
    '<b>Guests:</b> ' + esc(d.guests) + '<br>' +
    (extraText ? '<b>Extra guests:</b> ' + esc(extraText) + '<br>' : '') +
    '<b>Language:</b> ' + lang + '</div>';
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['Timestamp', 'Name', 'Email', 'WhatsApp', 'Guests', 'Extra guests', 'Language', 'Email status']);
    sh.setFrozenRows(1);
  }
  return sh;
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/** Run this once from the editor to test Resend: sends a sample confirmation to HOST_EMAIL. */
function testSend() {
  const sample = { name: 'Test Guest', email: HOST_EMAIL, phone: WA_NUMBER, guests: 2 };
  sendMail(HOST_EMAIL, '[TEST] ' + EVENT.en.subject, guestHtml(sample, [{ name: 'Plus One' }], 'en'));
  console.log('Test email sent to ' + HOST_EMAIL);
}
