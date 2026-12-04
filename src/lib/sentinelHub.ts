import { createHash, createHmac, timingSafeEqual } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

const BASE = '/sentinel';
const COOKIE = 'sentinel_session';
const TTL = 8 * 60 * 60;
const PUBLIC_ROOT = path.join(process.cwd(), 'SENTINEL', 'public');
const LOGIN_TEMPLATE = path.join(process.cwd(), 'SENTINEL', 'login.template.html');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.md': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const HUB_PASSWORD = 'SENT2026!';
const HUB_SESSION_SECRET = 'sentinel-hub-session-v1';

function credentials() {
  return { password: HUB_PASSWORD, secret: HUB_SESSION_SECRET };
}

function applyHeaders(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'same-origin');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('Vary', 'Cookie');
  return response;
}

function textResponse(body: string, status: number, contentType: string) {
  return applyHeaders(new NextResponse(body, { status, headers: { 'Content-Type': contentType } }));
}

function redirect(request: NextRequest, location: string, cookie?: { value: string; maxAge: number }) {
  const response = applyHeaders(NextResponse.redirect(new URL(location, request.url), 303));
  if (cookie) {
    response.cookies.set({
      name: COOKIE,
      value: cookie.value,
      httpOnly: true,
      sameSite: 'lax',
      path: BASE,
      maxAge: cookie.maxAge,
      secure: request.nextUrl.protocol === 'https:',
    });
  }
  return response;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char
  ));
}

function safeNext(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return `${BASE}/`;
  try {
    const url = new URL(value, 'https://hub.invalid');
    const pathname = url.pathname;
    const inside = pathname === BASE || pathname.startsWith(`${BASE}/`);
    const blocked = pathname === `${BASE}/login` || pathname === `${BASE}/logout` || pathname === `${BASE}/api/session`;
    if (url.origin !== 'https://hub.invalid' || !inside || blocked) return `${BASE}/`;
    return pathname + url.search + url.hash;
  } catch {
    return `${BASE}/`;
  }
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

function readSession(request: NextRequest, secret: string) {
  try {
    const token = request.cookies.get(COOKIE)?.value;
    if (!token || token.length > 3000) return null;
    const [payload, signature, ...rest] = token.split('.');
    if (rest.length || !payload || !signature) return null;
    const expected = Buffer.from(sign(payload, secret), 'base64url');
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { name?: unknown; exp?: unknown };
    const now = Date.now() / 1000;
    if (typeof data.name !== 'string' || !data.name || data.name.length > 80) return null;
    if (typeof data.exp !== 'number' || !Number.isFinite(data.exp) || data.exp <= now || data.exp > now + TTL + 60) return null;
    return { name: data.name };
  } catch {
    return null;
  }
}

let loginTemplate: string | null = null;
let fontRegular = '';
let fontBold = '';
let logo = '';

async function loginHtml(next: string, error = '', name = '') {
  if (!loginTemplate) {
    const [template, regularFont, boldFont, logoFile] = await Promise.all([
      fs.readFile(LOGIN_TEMPLATE, 'utf8'),
      fs.readFile(path.join(PUBLIC_ROOT, 'assets/fonts/EudoxusSans-Regular.woff2')),
      fs.readFile(path.join(PUBLIC_ROOT, 'assets/fonts/EudoxusSans-Bold.woff2')),
      fs.readFile(path.join(PUBLIC_ROOT, 'assets/logo.svg')),
    ]);
    loginTemplate = template;
    fontRegular = regularFont.toString('base64');
    fontBold = boldFont.toString('base64');
    logo = logoFile.toString('base64');
  }
  return loginTemplate
    .replaceAll('__FONT_REGULAR__', fontRegular)
    .replaceAll('__FONT_BOLD__', fontBold)
    .replaceAll('__LOGO__', logo)
    .replaceAll('__ERROR__', escapeHtml(error))
    .replaceAll('__NEXT__', escapeHtml(next))
    .replaceAll('__NAME__', escapeHtml(name));
}

function passwordsMatch(given: string, expected: string) {
  const actual = createHash('sha256').update(given).digest();
  const wanted = createHash('sha256').update(expected).digest();
  return timingSafeEqual(actual, wanted);
}

function documentBase(segments: string[]) {
  const page = !segments.length || (segments.length === 1 && segments[0] === 'index.html')
    ? 'index.html'
    : segments.map((segment) => encodeURIComponent(segment)).join('/');
  return `${BASE}/${page}`;
}

function prefixForHosting(body: string, extension: string, segments: string[] = []) {
  let text = body;
  if (extension === '.html' || extension === '.js') {
    text = text
      .replaceAll('action="/logout"', 'action="/sentinel/logout"')
      .replaceAll("fetch('/api/session'", "fetch('/sentinel/api/session'")
      .replaceAll("location.replace('/login?next='", "location.replace('/sentinel/login?next='");
  }
  if (extension === '.html') {
    text = text.replace('<head>', `<head><base href="${documentBase(segments)}"><meta name="robots" content="noindex, nofollow">`);
  }
  return text;
}

async function resolveFile(segments: string[]) {
  if (segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('\0'))) {
    return null;
  }
  const root = await fs.realpath(PUBLIC_ROOT);
  const candidate = path.resolve(root, ...segments);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null;
  try {
    const real = await fs.realpath(candidate);
    if (!real.startsWith(root + path.sep)) return null;
    const stat = await fs.stat(real);
    if (!stat.isFile()) return null;
    return real;
  } catch {
    return null;
  }
}

async function serveFile(request: NextRequest, segments: string[]) {
  const file = await resolveFile(segments);
  if (!file) return textResponse('Page not found', 404, 'text/plain; charset=utf-8');
  const extension = path.extname(file).toLowerCase();
  const contentType = MIME[extension] || 'application/octet-stream';
  const isText = extension === '.html' || extension === '.js' || extension === '.css' || extension === '.svg' || extension === '.md';
  if (request.method === 'HEAD') {
    return applyHeaders(new NextResponse(null, { headers: { 'Content-Type': contentType } }));
  }
  if (isText && (extension === '.html' || extension === '.js')) {
    const body = prefixForHosting(await fs.readFile(file, 'utf8'), extension, segments);
    return textResponse(body, 200, contentType);
  }
  const bytes = await fs.readFile(file);
  return applyHeaders(new NextResponse(new Uint8Array(bytes), { headers: { 'Content-Type': contentType } }));
}

export async function handleSentinel(request: NextRequest, segments: string[] | undefined) {
  const keys = credentials();
  const pathSegments = segments ?? [];
  const pathname = pathSegments.length ? `${BASE}/${pathSegments.join('/')}` : BASE;
  const user = readSession(request, keys.secret);
  const route = pathSegments.join('/');

  if (route === 'login') {
    const next = safeNext(request.nextUrl.searchParams.get('next') || `${BASE}/`);
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (user) return redirect(request, next);
      const html = request.method === 'HEAD' ? '' : await loginHtml(next);
      return textResponse(html, 200, 'text/html; charset=utf-8');
    }
    if (request.method !== 'POST') return textResponse('Method not allowed', 405, 'text/plain; charset=utf-8');
    if (request.headers.get('origin') !== request.nextUrl.origin) {
      return textResponse('Request not allowed', 403, 'text/plain; charset=utf-8');
    }
    const raw = await request.text();
    if (raw.length > 4096) return textResponse('Request too large', 413, 'text/plain; charset=utf-8');
    const form = new URLSearchParams(raw);
    const name = (form.get('name') || '').trim().replace(/\s+/g, ' ');
    const destination = safeNext(form.get('next') || `${BASE}/`);
    if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) {
      return textResponse(await loginHtml(destination, 'Please enter your name.', name.slice(0, 80)), 400, 'text/html; charset=utf-8');
    }
    if (!passwordsMatch(form.get('password') || '', keys.password)) {
      return textResponse(await loginHtml(destination, 'That password is incorrect. Please try again.', name), 401, 'text/html; charset=utf-8');
    }
    const payload = Buffer.from(JSON.stringify({ name, exp: Math.floor(Date.now() / 1000) + TTL })).toString('base64url');
    const token = `${payload}.${sign(payload, keys.secret)}`;
    return redirect(request, destination, { value: token, maxAge: TTL });
  }

  if (route === 'logout') {
    if (request.method !== 'POST') return textResponse('Method not allowed', 405, 'text/plain; charset=utf-8');
    if (request.headers.get('origin') !== request.nextUrl.origin) {
      return textResponse('Request not allowed', 403, 'text/plain; charset=utf-8');
    }
    return redirect(request, `${BASE}/login`, { value: '', maxAge: 0 });
  }

  if (route === 'api/session') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return textResponse('Method not allowed', 405, 'text/plain; charset=utf-8');
    }
    if (!user) return textResponse(JSON.stringify({ error: 'Please log in.' }), 401, 'application/json; charset=utf-8');
    return textResponse(request.method === 'HEAD' ? '' : JSON.stringify(user), 200, 'application/json; charset=utf-8');
  }

  if (!user) {
    const next = safeNext(pathname + request.nextUrl.search);
    return redirect(request, `${BASE}/login?next=${encodeURIComponent(next)}`);
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return textResponse('Method not allowed', 405, 'text/plain; charset=utf-8');
  }

  const fileSegments = pathSegments.length ? pathSegments : ['index.html'];
  return serveFile(request, fileSegments);
}
