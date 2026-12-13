// All poses share a 180-unit stage. The feet stay on the same baseline as the
// available space changes, while the walk adjusts to the distance travelled.
const baseline = 166;
const duration = 12.1;
const tau = Math.PI * 2;

function ease(start, end, time) {
  const u = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function pose(time, width, robot) {
  const edge = width / 2 + 33;
  const approach = 1 - Math.pow(1 - Math.min(1, time / 3.8), 1.32);
  const release = ease(6.6, 7.75, time);
  const depart = Math.pow(Math.max(0, (time - 8.42) / (duration - 8.42)), 1.32);
  const hug = ease(3.05, 4.14, time) * (1 - ease(6.32, 7.32, time));
  const turnTime = time - (robot ? .15 : 0);
  const face = 1 - 2 * ease(7.6, 8.42, turnTime);
  const facing = 1 - 2 * ease(7.87, 8.63, turnTime);
  const distance = mix(edge, 24, approach) + 34 * release + (edge - 58) * depart;
  const travel = (edge - 24) * approach + (edge - 58) * depart;
  const stride = travel / (robot ? 67 : 75) * tau + (robot ? .9 : 0);
  const walking = (1 - ease(2.93, 3.85, time)) + ease(8.41, 9.22, time);
  // A planted foot moves back at the speed of the body. During the
  // other half of the cycle the knee lifts and the foot swings forward.
  const step = Math.asin(Math.sin(stride)) / Math.PI * (robot ? 33.5 : 37.5) * walking * facing;
  const bob = -Math.abs(Math.cos(stride)) * 3.2 * walking + Math.sin(time * 3.8) * .8;
  const pivot = Math.sin(ease(7.86, 8.65, turnTime) * Math.PI);
  return { robot, time, distance, face, facing, step, stride, walking, hug,
    bob: bob - 3 * pivot, releaseStep: Math.sin(release * tau), pivot };
}

function drawScene(ctx, width, time, dark) {
  ctx.clearRect(0, 0, width, 180);
  ctx.save();
  ctx.translate(width / 2, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  function shape(path, fill, outline, weight = 1.5) {
    const area = typeof path === 'string' ? new Path2D(path) : path;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(area);
    }
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = weight;
      ctx.stroke(area);
    }
  }

  function oval(x, y, rx, ry, fill, outline, weight) {
    const path = new Path2D();
    path.ellipse(x, y, rx, ry, 0, 0, tau);
    shape(path, fill, outline, weight);
  }

  function box(x, y, w, h, radius, fill, outline, weight) {
    const path = new Path2D();
    path.roundRect(x, y, w, h, radius);
    shape(path, fill, outline, weight);
  }

  function stroke(x1, y1, x2, y2, color, thickness) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function paint(y1, y2, ...colors) {
    const gradient = ctx.createLinearGradient(0, y1, 0, y2);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    return gradient;
  }

  const ink = '#243458';
  const shellEdge = '#5a77aa';
  const human = pose(time, width, false);
  const robot = pose(time, width, true);

  // Local positive x always points toward the meeting point.
  function atActor(actor, draw) {
    ctx.save();
    ctx.scale(actor.robot ? -1 : 1, 1);
    ctx.translate(-actor.distance, 0);
    draw(actor);
    ctx.restore();
  }

  function leg(actor, near) {
    const { robot, step, stride, walking, facing, bob, pivot, releaseStep } = actor;
    const side = near ? 1 : -1;
    const swing = Math.max(0, side * Math.cos(stride)) * walking;
    const lift = 8 * swing + 7 * Math.max(0, side * releaseStep) + (near ? pivot * 5 : 0);
    const heel = side * (step + 8 * (1 - walking) + releaseStep * 7);
    const footY = baseline - 6 - lift;
    const hip = side * 6;
    const hipY = 127 + bob;
    const knee = (hip + heel) / 2 + facing * (2 + lift * .9);
    const kneeY = (hipY + footY) / 2;
    const fabric = near ? '#374b75' : '#243354';
    stroke(hip, hipY, knee, kneeY, fabric, 14);
    stroke(knee, kneeY, heel, footY, fabric, 12);
    if (robot) {
      stroke(knee, kneeY + 5, heel, footY - 2, near ? '#bcd1ef' : '#7892be', 15);
      oval(knee, kneeY, 5, 5, '#486999', '#9dc2ef');
    }
    const toe = heel + facing * 8;
    stroke(heel - 2 * facing, footY + 1, toe, footY + 1, ink, 12);
    stroke(heel - 2 * facing, footY, toe, footY, robot ? '#789bd7' : '#f6f8ff', 9);
    stroke(heel - 4 * facing, footY + 4, toe + 3 * facing, footY + 4, '#b6cdf1', 2.8);
  }

  function torso({ robot, hug, bob, facing }) {
    ctx.save();
    ctx.translate(hug * 3, bob);
    if (robot) {
      box(-11, 86, 22, 22, 6, '#304b79');
      box(-19, 96, 38, 36, 14, paint(96, 132, '#ffffff', '#cadfff', '#9eb6df'), shellEdge, 2);
      box(-10 + 5 * facing, 103, 20, 12, 5, '#354d79');
      stroke(-4 + 5 * facing, 109, 4 + 5 * facing, 109, '#80deff', 3);
      box(-12, 126, 24, 4, 2, '#698bc1');
    } else {
      box(-9, 82, 18, 21, 7, '#e89b73');
      box(-20, 92, 40, 42, 12, paint(93, 134, '#849fff', '#5379de', '#3d59b1'), '#334e96', 2);
      box(-20, 127, 40, 8, 4, '#3854a3');
      oval(-10 * facing, 96, 17, 10, '#4465b8', '#344f99');
      shape('M-14 95Q-2 106 14 94', null, '#9ebcff', 4);
      for (const x of [-3, 4]) stroke(x + 8 * facing, 101, x + 8 * facing, 112, '#ecf1ff', 1.7);
    }
    ctx.restore();
  }

  function humanHead({ face, hug, bob, time }) {
    ctx.save();
    ctx.translate(-2 * hug, 64 + bob + 4 * hug);
    ctx.rotate(.13 * hug - .045 * face);
    const skin = paint(-19, 28, '#ffdcbb', '#ffcfad', '#f6ac87');
    oval(-2 * face, -5, 31, 32, ink);
    box(-27, -25, 55, 54, 23, skin, '#ae6d5b', 1.5);
    for (const side of [-1, 1]) {
      const ear = 1 - side * face;
      oval(26 * side, 8, 3 * ear, 7, '#f7bb95');
      oval(26 * side, 9, 1.2 * ear, 3.5, '#e79676');
    }
    ctx.save();
    ctx.scale(face < 0 ? -1 : 1, 1);
    shape('M-28 9C-33 1 -35 -8 -30 -19L-36 -17Q-33 -28 -20 -32L-24 -38Q-13 -36 -8 -38Q6 -44 17 -35Q30 -32 33 -14L27 -17L28 -8Q20 -9 13 -18Q6 -9 -9 -8L-4 -14Q-13 -9 -18 -6L-20 8L-24 3Z',
      paint(-38, 8, '#46537c', '#273454', '#202c49'));
    shape('M-22 -24Q-10 -34 1 -31M9 -31Q20 -30 24 -23', null, '#59698c', 3);
    ctx.restore();
    const blink = hug > .55 || Math.sin(time * 3.1) > .992;
    for (const side of [-1, 1]) {
      const x = 10 * face + side * (10 - 1.7 * Math.abs(face));
      if (blink) shape(`M${x-4} 6q4 4 8 0`, null, ink, 2.4);
      else {
        oval(x, 6, 2.8, 4.4, ink);
        oval(x + .7, 4.4, .9, 1.2, '#fff');
      }
      oval(x + side * 2, 14, 4.3, 2.3, '#f19480');
    }
    shape(`M${face*11-3} 16q4 4 8 -1`, null, '#954d48', 1.7);
    ctx.restore();
  }

  function robotHead({ face, hug, bob, time }) {
    ctx.save();
    ctx.translate(-3 * hug, 71 + bob);
    ctx.rotate(.1 * hug + .04 * face);
    const antenna = -8 * face + Math.sin(time * 4) * 2;
    stroke(-6 * face, -23, antenna, -36, '#6e89b7', 3);
    oval(antenna, -37, 5, 5, hug > .6 ? '#ff728b' : '#71cbff', shellEdge);
    box(-34, -26, 68, 52, 21, paint(-26, 26, '#ffffff', '#e7f0ff', '#a7bfea'), shellEdge, 2.2);
    box(-27 + face * 6, -18, 54, 36, 15, paint(-17, 17, '#314774', '#111e43'), '#859ed0', 2);
    box(-22 + face * 6, -14, 43, 6, 3, '#ffffff18');
    for (const side of [-1, 1]) {
      const x = face * 9 + side * 11;
      ctx.shadowColor = '#65cfff';
      ctx.shadowBlur = 5;
      if (hug > .5) shape(`M${x-5} 2q5 -9 10 0`, null, '#93ecff', 3.4);
      else box(x - 2.9, -6, 5.8, 12, 3, '#90ebff');
      ctx.shadowBlur = 0;
    }
    shape(`M${face*8-3} 8q3 3 7 0`, null, '#89dcff', 1.8);
    for (const side of [-1, 1]) {
      const size = Math.max(0, 4 - 3.7 * side * face);
      oval(side * 31, 1, size, 11, '#8caadd', '#526f9e');
      oval(side * 31, 1, size * .62, 7.4, '#e6f3ff');
    }
    ctx.restore();
  }

  function arm(actor, near) {
    const { robot, step, facing, bob, hug, time } = actor;
    const side = near ? 1 : -1;
    const reach = ease(2.55, 3.55, time) * (1 - ease(6.75, 7.6, time));
    const shoulderX = -side * (14 - Math.abs(facing) * 5) + 3 * hug;
    const shoulderY = 104 + bob;
    const swing = -side * step * .88;
    const handX = mix(shoulderX + swing + 5 * facing, 31 + 22 * hug, reach);
    const handY = mix(133 + bob - Math.abs(swing) * .34, (robot ? 111 : 97) + bob, reach);
    const elbowX = mix(shoulderX + swing * .55 - facing * 3, 21, reach);
    const elbowY = mix(119 + bob, (robot ? 120 : 110) + bob, reach);
    const seam = robot ? '#4c6b9d' : '#344e9a';
    const sleeve = robot ? '#e2efff' : '#6083ec';
    stroke(shoulderX, shoulderY, elbowX, elbowY, seam, 15);
    stroke(elbowX, elbowY, handX, handY, seam, 14);
    stroke(shoulderX, shoulderY, elbowX, elbowY, sleeve, 11);
    stroke(elbowX, elbowY, handX, handY, sleeve, 10);
    if (robot) {
      oval(elbowX, elbowY, 6, 6, '#8daadc', seam);
      oval(elbowX, elbowY, 2.8, 2.8, '#deefff');
    }
    oval(handX, handY, 6.3, 6.8, robot ? '#a0bdf1' : '#ffca9f', robot ? seam : '#c3836e');
  }

  function sparkle(x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    shape('M0 -1Q.09 -.1 .82 0Q.1 .11 0 1Q-.1 .1 -.82 0Q-.08 -.1 0 -1', color);
    ctx.restore();
  }

  const love = human.hug;
  const light = ctx.createRadialGradient(0, 106, 5, 0, 106, 110);
  light.addColorStop(0, dark ? '#948cff88' : '#feacbd77');
  light.addColorStop(1, '#aa93ff00');
  ctx.globalAlpha = love;
  ctx.save();
  ctx.translate(0, 95);
  ctx.scale(1, .74);
  ctx.translate(0, -106);
  oval(0, 106, 120, 108, light);
  ctx.restore();
  ctx.globalAlpha = 1;
  for (const actor of [human, robot]) {
    oval((actor.robot ? 1 : -1) * actor.distance, baseline, 31, 4.4, dark ? '#93b5ff33' : '#4766a82c');
    atActor(actor, a => arm(a, false));
    atActor(actor, a => leg(a, false));
    atActor(actor, a => leg(a, true));
    atActor(actor, torso);
  }
  atActor(human, humanHead);
  atActor(robot, robotHead);
  atActor(robot, a => arm(a, true));
  atActor(human, a => arm(a, true));

  if (love > 0) {
    const burst = ease(3.55, 5.12, time);
    const colors = ['#fa839e', '#f3b34c', '#8f91fb', '#60beff'];
    for (let i = 0; i < 16; i++) {
      const angle = i * tau / 16 + .14;
      const radius = 54 + burst * (28 + (i % 3) * 10);
      const x = Math.cos(angle) * radius;
      const y = 91 + Math.sin(angle) * radius * .72 + 4 * Math.sin(time * 3 + i);
      sparkle(x, y, love * (4.5 + 2 * Math.sin(i + time * 5)), colors[i % 4]);
    }
    ctx.save();
    ctx.translate(0, 34 - 15 * burst);
    const pulse = love * (1 + .1 * Math.sin(time * 7));
    ctx.scale(pulse, pulse);
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#ff89a8';
    shape('M0 12C-4 8 -20 -1 -12 -10Q-6 -15 0 -7Q6 -15 12 -10C20 -1 4 8 0 12', paint(-11, 12, '#ff8ca0', '#ee497a'));
    oval(-7, -6, 2.6, 1.6, '#ffd4dc');
    ctx.restore();
  }
  ctx.restore();
}

// The homepage is replaced when a note opens. Attach the animation lifecycle
// to its element so reopening the page never leaves a second loop running.
class EncounterScene extends HTMLElement {
  connectedCallback() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.replaceChildren(canvas);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let visible = false;
    let elapsed = .42;
    let previous = 0;
    let frame = 0;

    function paint(time) {
      drawScene(ctx, width, time, document.documentElement.dataset.theme === 'dark');
    }

    function tick(now) {
      if (previous && now - previous < 1000 / 30) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (previous) elapsed = (elapsed + Math.min(.1, (now - previous) / 1000)) % duration;
      previous = now;
      paint(elapsed);
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (document.hidden || !visible || !width) return;
      if (motion.matches) paint(5);
      else frame = requestAnimationFrame(tick);
    }

    const theme = new MutationObserver(sync);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const resize = new ResizeObserver(() => {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.height || !bounds.width) return;
      const ratio = Math.min(devicePixelRatio, 2.5);
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      const unit = canvas.height / 180;
      width = canvas.width / unit;
      ctx.setTransform(unit, 0, 0, unit, 0, 0);
      sync();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    resize.observe(canvas);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    this.stop = () => {
      theme.disconnect();
      resize.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }

  disconnectedCallback() {
    this.stop?.();
  }
}

customElements.define('encounter-scene', EncounterScene);
