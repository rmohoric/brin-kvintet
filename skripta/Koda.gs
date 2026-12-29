// Google Apps Script: pošlje obvestila članom. Objavljena kot spletna aplikacija (izvaja lastnik, dostop: vsi).
// Sprejme samo klic, ki ga podpiše prijava lastnika v aplikaciji Brin Kvintet.
const PROJECT = 'brin-kvintet';
const API_KEY = 'AIzaSyC_6boZVpBQo2kWm0woBVid8v-lwt8VPII'; // javni ključ iz firebase-config.js
const LINK = 'https://rmohoric.github.io/brin-kvintet/';

function doPost(e) {
  let out;
  try { out = send(JSON.parse(e.postData.contents)); }
  catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function send(m) {
  const look = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ idToken: String(m.idToken || '') })
  });
  const user = look.getResponseCode() === 200 && (JSON.parse(look.getContentText()).users || [])[0];
  if (!user || !user.emailVerified ||
      String(user.email).toLowerCase() !== Session.getEffectiveUser().getEmail().toLowerCase())
    return { ok: false, error: 'pošilja lahko samo skrbnik' };

  const tokens = (m.tokens || []).slice(0, 100);
  const hash = m.hash === 'vaje' ? 'vaje' : 'spili';
  const cut = (v, n) => String(v || '').slice(0, n);
  const auth = ScriptApp.getOAuthToken();
  const res = UrlFetchApp.fetchAll(tokens.map(token => ({
    url: 'https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send',
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + auth, 'x-goog-user-project': PROJECT },
    payload: JSON.stringify({ message: {
      token: String(token),
      data: { title: cut(m.title, 120), body: cut(m.body, 300), hash: hash, tag: cut(m.tag, 60) },
      webpush: { headers: { Urgency: 'high', TTL: '172800' } }
    } })
  })));
  const failed = [], dead = [];
  let error = '';
  res.forEach((r, i) => {
    if (r.getResponseCode() === 200) return;
    failed.push(i);
    if (/UNREGISTERED/.test(r.getContentText())) dead.push(i);
    else error = 'FCM ' + r.getResponseCode() + ': ' + cut(r.getContentText(), 300);
  });
  return { ok: true, sent: tokens.length - failed.length, failed: failed, dead: dead, error: error };
}
