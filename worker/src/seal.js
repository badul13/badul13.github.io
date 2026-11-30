// 값을 SESSION_KEY 로 암호화해 문자열 하나로 - 세션 저장소 없이 들고 다니는 세션

const enc = new TextEncoder();
const dec = new TextDecoder();

async function key(env) {
  return crypto.subtle.importKey('raw', fromBase64Url(env.SESSION_KEY), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function seal(env, data, ttl) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload = enc.encode(JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + ttl }));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), payload));
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv);
  out.set(sealed, iv.length);
  return toBase64Url(out);
}

/** 풀 수 없거나 만료됐으면 null */
export async function unseal(env, token) {
  if (!token) return null;
  try {
    const raw = fromBase64Url(token);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, await key(env), raw.slice(12));
    const data = JSON.parse(dec.decode(plain));
    return data.exp > Date.now() / 1000 ? data : null;
  } catch {
    return null;
  }
}

export const randomToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(16)));

/** UTF-8 문자열 ↔ base64 (깃허브 Contents API) */
export function toBase64(text) {
  // 긴 글은 fromCharCode(...bytes) 의 인자 수 한도를 넘어서 한 글자씩
  let binary = '';
  for (const byte of enc.encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(value) {
  return dec.decode(Uint8Array.from(atob(String(value).replace(/\s/g, '')), (c) => c.charCodeAt(0)));
}

function toBase64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const padded = String(value).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded + '='.repeat((4 - (padded.length % 4)) % 4)), (c) => c.charCodeAt(0));
}
