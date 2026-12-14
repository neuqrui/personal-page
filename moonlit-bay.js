// Paint the distant sky and coast once per resize. The water samples this
// panorama in moving strips so the mountains and moon reflect in the bay.
const { sin, cos, PI } = Math;

function glow(ctx, x, y, rx, ry, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  halo.addColorStop(0, color);
  halo.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function disc(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * PI);
  ctx.fill();
}

function landscape(width, height, scale) {
  const compact = matchMedia('(max-width: 720px)').matches;
  const shore = Math.round(height - (compact ? 72 : 82));
  const mx = width * (compact ? .66 : .56);
  const my = shore - (compact ? 73 : 96);
  const radius = compact ? 23 : 29;
  const sky = document.createElement('canvas');
  sky.width = Math.ceil(width * scale);
  sky.height = Math.ceil(shore * scale);
  const c = sky.getContext('2d');
  c.scale(scale, scale);
  let seed = 924;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }

  const dusk = c.createLinearGradient(0, Math.max(0, shore - 231), 0, shore);
  dusk.addColorStop(0, '#060e28');
  dusk.addColorStop(.43, '#172c61');
  dusk.addColorStop(.77, '#4a66ab');
  dusk.addColorStop(.94, '#aea1d2');
  dusk.addColorStop(1, '#f5b5a4');
  c.fillStyle = dusk;
  c.fillRect(0, 0, width, shore);
  glow(c, mx, shore, width * .38, 202, '#80bfffcc');
  glow(c, width * .87, shore, width * .35, 88, '#ff9a9144');

  // A faint band of stardust, brightest away from the contact text.
  c.save();
  c.translate(mx + width * .13, my - 48);
  c.rotate(-.34);
  glow(c, 0, 0, width * .43, 54, '#8889eb3a');
  for (let i = 0; i < width * 2; i++) {
    const x = (random() - .5) * width * .67;
    const y = (random() + random() + random() - 1.5) * 36;
    disc(c, x, y, .16 + .39 * random(), '#d1deff55');
  }
  c.restore();
  const stars = [];
  for (let i = 0; i < width * shore / 370; i++) {
    const x = random() * width, y = random() * (shore - 28);
    if (Math.hypot(x - mx, y - my) < radius + 4) continue;
    const r = random() ** 5 + .26;
    if (r > .93) stars.push({ x, y, r, phase: random() * 6.28 });
    else disc(c, x, y, r, '#dcebff9c');
  }

  glow(c, mx, my, radius * 4.8, radius * 4.8, '#79bdff91');
  glow(c, mx, my, radius * 2, radius * 2, '#daf5ffb3');
  disc(c, mx, my, radius, '#fffdf4');
  c.save();
  c.clip();
  for (let i = 0; i < 125; i++) {
    const x = mx + radius * (random() * 2 - 1);
    const y = my + radius * (random() * 2 - 1);
    glow(c, x, y, 1 + random() * 8, 1 + random() * 6, '#5178b333');
  }
  c.restore();

  // Strands of thin cloud around the horizon.
  for (let i = 0; i < width / 28; i++) {
    const x = random() * width, y = shore - 13 - random() * 67;
    for (let j = 0; j < 7; j++) {
      glow(c, x + random() * 85, y - random() * 3, 10 + random() * 54, 1 + random() * 3,
        i % 2 ? '#ffe3ed24' : '#2a418f22');
    }
  }

  for (const [layer, color] of ['#48589794', '#233567c4', '#0a1839'].entries()) {
    c.beginPath();
    c.moveTo(0, shore);
    for (let x = 0; x <= width + 1; x++) {
      const edge = Math.abs(x - mx) / width;
      const depth = Math.max(0, Math.min(1, (edge - layer * .09) * 3.5));
      const k = x / (compact ? .69 : 1) + 317 * layer + 20 * sin(x * .011 + layer);
      const ridge = 48 + 21 * sin(k * .023) + 10 * cos(k * .065) + 4 * sin(k * .19) + 2 * cos(k * .47);
      c.lineTo(x, shore - depth * (ridge + random() * 3) * (1 - layer * .27) * (compact ? .64 : 1));
    }
    c.lineTo(width, shore);
    c.fillStyle = color;
    c.fill();
  }
  for (let i = 0; i < width / 7; i++) {
    const x = random() * width;
    if (Math.abs(mx - x) < width * .23 || sin(.043 * x) < -.3) continue;
    const y = shore - 1 - random() * 4;
    glow(c, x, y, 5, 4, '#ffbf805f');
    disc(c, x, y, .38 + random() * .62, '#ffe8c0');
  }
  const water = c.createLinearGradient(0, shore, 0, height);
  water.addColorStop(0, '#5584d2');
  water.addColorStop(.35, '#284781');
  water.addColorStop(1, '#081435');
  const waves = Array.from({ length: Math.floor(width * 1.4) }, () => ({
    x: random() * width, depth: random(), phase: random() * 6.28, length: random()
  }));
  return { sky, stars, width, height, scale, shore, mx, my, water, waves, compact };
}

function sailboat(c, x, y, t) {
  c.save();
  c.translate(x, y + sin(t * 1.9) * .92);
  c.rotate(.046 * sin(t * 1.7));
  c.fillStyle = '#071532';
  c.beginPath();
  c.moveTo(-17, -4);
  c.lineTo(18, -5);
  c.lineTo(12, 0);
  c.lineTo(-12, 0);
  c.fill();
  c.fillRect(-1, -43, 1, 40);
  const sail = c.createLinearGradient(-14, 0, 12, 0);
  sail.addColorStop(0, '#fff1d7');
  sail.addColorStop(.48, '#7297d1');
  sail.addColorStop(1, '#eef5ff');
  c.fillStyle = sail;
  c.beginPath();
  c.moveTo(-2, -42);
  c.quadraticCurveTo(-6, -22, -15, -9);
  c.lineTo(-2, -7);
  c.moveTo(1, -37);
  c.quadraticCurveTo(11, -23, 14, -8);
  c.lineTo(1, -10);
  c.fill();
  glow(c, -6, -5, 7, 7, '#ffb358ce');
  disc(c, -6, -5, 1.1, '#ffefbd');
  c.restore();
}

function paint(c, scene, t) {
  const { sky, stars, width, height, scale, shore, mx, my, water, waves, compact } = scene;
  c.drawImage(sky, 0, 0, width, shore);
  for (const { x, y, r, phase } of stars) {
    c.globalAlpha = .54 + .43 * sin(t * (1.1 + phase * .25) + phase);
    disc(c, x, y, r, '#f3f8ff');
    if (r > 1.19) {
      c.fillRect(x - .36, y - 4, .72, 8);
      c.fillRect(x - 3, y - .36, 6, .72);
    }
  }
  // Staggered meteor passes, with a fading tail.
  const flight = t % 6;
  if (flight < 1.6) {
    const pass = Math.floor(t / 6) % 2;
    const x = (compact ? width * (.89 - pass * .28) : mx + width * (.36 - pass * .42)) - flight * 128;
    const y = my - 88 + flight * 54;
    c.globalAlpha = sin(PI * flight / 1.6);
    const trail = c.createLinearGradient(x, y, x + 91, y - 38);
    trail.addColorStop(0, '#edf9ff');
    trail.addColorStop(1, '#edf9ff00');
    c.strokeStyle = trail;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 91, y - 38);
    c.stroke();
    glow(c, x, y, 5, 5, '#dfedff');
  }
  c.globalAlpha = 1;
  c.fillStyle = water;
  const depth = height - shore;
  c.fillRect(0, shore, width, depth);
  for (let row = 0; row < depth; row++) {
    const f = row / depth;
    const swell = sin(row * 1.6 - t * 2.2) + .62 * sin(row * .55 + t * 1.54);
    const offset = swell * (1 + f * 13);
    const sample = Math.max(1, shore - 2 - f * (shore - my + 27) + swell * (1 + 16 * f));
    c.globalAlpha = .49 - f * .34;
    c.drawImage(sky, 0, sample * scale, sky.width, scale, offset - 24, shore + row, width + 48, 1.1);
  }
  c.globalAlpha = 1;
  glow(c, mx, shore, 104, depth * 1.65, '#d7efffc2');
  const boatX = mx + (compact ? -.26 : .107) * width + 12 * sin(.23 * t);
  const boatY = shore + 18;
  for (const wave of waves) {
    const d = wave.depth;
    const phase = wave.phase + t * (1.2 + wave.length * 1.6);
    const x = wave.x + (3 + 9 * d) * sin(phase * .57);
    const y = shore + depth * d * d + d * sin(phase);
    const near = Math.abs(x - mx) / (16 + 64 * d * d);
    const light = Math.exp(-near * near);
    const ripple = .5 + .5 * cos(phase);
    c.globalAlpha = (.07 + .27 * ripple + light * .67) * (.5 + .5 * wave.length);
    c.fillStyle = ripple < .3 ? '#041535' : light > .21 ? '#fff9e7' : '#97d7ff';
    const size = (2 + 23 * d * d) * (.25 + wave.length * ripple);
    c.fillRect(x - size / 2, y, size, .48 + .85 * d);
  }
  for (let i = 0; i < 68; i++) {
    const f = i / 68, phase = t * 2 + i * 7.31;
    c.globalAlpha = (.52 + .45 * sin(phase)) * (1 - f * .75);
    c.fillStyle = '#fffbe7';
    c.fillRect(mx + sin(phase * .7) * (14 + f * 24) - 12, shore + f * depth, 14 + 12 * cos(phase), 1);
    c.fillStyle = i % 5 === 0 ? '#ffcc8e' : '#071532';
    c.fillRect(boatX - 8 + 5 * sin(phase), boatY + f * 36, 14 + 6 * cos(phase), .84);
  }
  c.globalAlpha = 1;
  sailboat(c, boatX, boatY, t);
}

class MoonlitBay extends HTMLElement {
  connectedCallback() {
    const canvas = document.createElement('canvas');
    this.replaceChildren(canvas);
    const c = canvas.getContext('2d', { alpha: false });
    if (!c) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let scene, frame, last = 0, t = .9, visible = false;
    const tick = now => {
      if (now - last >= 1000 / 30 - 1) {
        t += Math.min(.1, (now - last) / 1000);
        last = now;
        paint(c, scene, t);
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!visible) return;
      const w = this.clientWidth, h = this.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(2, devicePixelRatio);
      if (!scene || w !== scene.width || h !== scene.height || scale !== scene.scale) {
        canvas.width = Math.ceil(w * scale);
        canvas.height = Math.ceil(h * scale);
        c.scale(scale, scale);
        scene = landscape(w, h, scale);
      }
      paint(c, scene, t);
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(sync);
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { rootMargin: '100px' });
    resize.observe(this);
    view.observe(this);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    this.dispose = () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }

  disconnectedCallback() { this.dispose?.(); }
}

customElements.define('moonlit-bay', MoonlitBay);
