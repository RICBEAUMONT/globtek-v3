const W = 1063;
const H = 591;
const defaults = {name:'Themba Melato', role:'CEO & Founder', phone:'+27 123 5678', email:'tnmelato@sentinel.co.za', tagline:'Trusted OHS Compliance Advisors.', registration:'Reg No.01293045', colour:'blue'};
const marks = {blue:'#1d48ef', charcoal:'#33363b'};
const fronts = {blue:'assets/cards/blue-bg.jpg', charcoal:'assets/cards/charcoal-bg.jpg'};
const LOGO_H = 168;
const LOGO_W = 694;
const LOGO_X = 167;
const LOGO_Y = 200;
const $ = selector => document.querySelector(selector);
const form = $('#details');
const back = $('#card-back');
const front = $('#card-front');
const ctx = back.getContext('2d');
const frontCtx = front.getContext('2d');
let state = {...defaults};
let shieldImg;
let logoImg;
const frontImages = {};

try {
  const saved = JSON.parse(localStorage.getItem('sentinel-card-v1'));
  if (saved && typeof saved === 'object') {
    for (const key of Object.keys(defaults)) {
      if (typeof saved[key] === 'string' && (key !== 'colour' || marks[saved[key]])) state[key] = saved[key];
    }
  }
} catch {}

for (const key of Object.keys(defaults)) {
  const field = form.elements[key];
  if (field && key !== 'colour') field.value = state[key];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function tint(image, colour, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, width, height);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = colour;
  context.fillRect(0, 0, width, height);
  return canvas;
}

function fit(context, text, font, size, max, min) {
  let next = size;
  context.font = font.replace('SIZE', String(next));
  while (next > min && context.measureText(text).width > max) {
    next -= 1;
    context.font = font.replace('SIZE', String(next));
  }
  return next;
}

function draw() {
  const mark = marks[state.colour];
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.fillStyle = 'rgba(51,54,59,0.16)';
  ctx.filter = 'blur(14px)';
  ctx.beginPath();
  ctx.ellipse(805, 400, 108, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (shieldImg) ctx.drawImage(tint(shieldImg, mark, 226, 264), 692, 92);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = mark;
  const name = state.name.trim() || 'Name';
  fit(ctx, name, '700 SIZEpx "Eudoxus Sans", Arial', 44, 600, 28);
  ctx.fillText(name, 54, 162);
  ctx.fillStyle = mark;
  const role = state.role.trim();
  if (role) {
    fit(ctx, role, '400 SIZEpx "Eudoxus Sans", Arial', 29, 600, 16);
    ctx.fillText(role, 56, 204);
  }
  const contact = (label, value, y) => {
    if (!value.trim()) return;
    ctx.font = '400 31px "Akkurat Brand", Arial';
    ctx.fillStyle = mark;
    ctx.fillText(label, 54, y);
    const gap = ctx.measureText(label).width + 18;
    ctx.fillStyle = '#35363b';
    fit(ctx, value.trim(), '400 SIZEpx "Akkurat Brand", Arial', 31, 620 - gap, 16);
    ctx.fillText(value.trim(), 54 + gap, y);
  };
  contact('T:', state.phone, 317);
  contact('E:', state.email, 391);
  paintFooter(ctx, '#6d7172');
  const face = frontImages[state.colour];
  if (face) {
    frontCtx.drawImage(face, 0, 0, W, H);
    if (logoImg) frontCtx.drawImage(tint(logoImg, '#ffffff', LOGO_W, LOGO_H), LOGO_X, LOGO_Y);
    paintFooter(frontCtx, '#ffffff');
  }
  document.querySelectorAll('[data-colour]').forEach(button => {
    const selected = button.dataset.colour === state.colour;
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
  });
  try { localStorage.setItem('sentinel-card-v1', JSON.stringify(state)); } catch {}
}

function paintFooter(context, colour) {
  const tagline = state.tagline.trim();
  const reg = state.registration.trim();
  let size = 23;
  while (size > 14) {
    context.font = `400 ${size}px "Akkurat Brand", Arial`;
    const left = tagline ? context.measureText(tagline).width : 0;
    const right = reg ? context.measureText(reg).width : 0;
    if (left <= 620 && right <= 380 && left + right <= 900) break;
    size -= 1;
  }
  context.fillStyle = colour;
  if (tagline) context.fillText(tagline, 54, 536);
  if (reg) context.fillText(reg, 1010 - context.measureText(reg).width, 536);
}

function fileName(side) {
  const slug = state.name.trim().replace(/[^a-z0-9]+/ig, '-').replace(/^-|-$/g, '') || 'Sentinel';
  return `Sentinel-Business-Card-${slug}-${side}.png`;
}

function saveCanvas(canvas, name) {
  canvas.toBlob(blob => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }, 'image/png');
}

form.addEventListener('input', event => {
  const field = event.target;
  if (!field.name || !(field.name in defaults) || field.name === 'colour') return;
  state[field.name] = field.value;
  draw();
});

document.querySelectorAll('[data-colour]').forEach(button => {
  button.addEventListener('click', () => {
    state.colour = button.dataset.colour;
    draw();
  });
});

$('#download-back').addEventListener('click', () => {
  if (!form.reportValidity()) return;
  draw();
  saveCanvas(back, fileName('Back'));
});

$('#download-front').addEventListener('click', () => {
  if (!frontImages[state.colour]) return;
  draw();
  saveCanvas(front, fileName('Front'));
});

document.addEventListener('hub:profile', event => {
  const name = event.detail?.name;
  if (!name || state.name !== defaults.name) return;
  state.name = name;
  form.elements.name.value = name;
  draw();
});

Promise.all([
  loadImage('assets/cards/shield.svg'),
  loadImage('assets/logo.svg'),
  loadImage(fronts.blue),
  loadImage(fronts.charcoal),
  document.fonts.load('700 46px "Eudoxus Sans"'),
  document.fonts.load('400 24px "Eudoxus Sans"'),
  document.fonts.load('16px "Akkurat Brand"')
]).then(([shield, logo, blueFace, charcoalFace]) => {
  shieldImg = shield;
  logoImg = logo;
  frontImages.blue = blueFace;
  frontImages.charcoal = charcoalFace;
  draw();
}).catch(() => draw());
