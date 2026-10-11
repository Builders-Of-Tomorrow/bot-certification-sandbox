export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function base64UrlEncode(str) {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function buildRawMime({ from, to, subject, body }) {
  const enc = (s) => utf8ToBase64(s);
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: =?utf-8?B?${enc(subject)}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    enc(body)
  ].join('\r\n');
}