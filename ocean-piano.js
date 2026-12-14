// Adapted from the interactive sea and sunrise scenes in 弹一片海.
const vertexSource = `
precision highp float;
attribute vec2 uv;
uniform float t,ratio,scale,warm,energy;
uniform vec4 impact[6];
varying vec4 ink;
float hash(vec2 p){return fract(sin(dot(p,vec2(124.7,15.1)))*43758.5);}
void main(){
 float a=hash(uv), b=hash(uv.yx*13.3+6.), c=hash(uv*97.);
 float k=clamp(uv.y+.002*(b-.5),0.,1.);
 float z=1.45+5.9*pow(1.-k,1.65);
 float x=(uv.x-.5+(a-.5)*.0019)*max(1.,ratio)*5.;
 float m=sin(x*.84-z*1.67+t*.86)+.55*sin(x*1.58+z*1.25+t*1.02);
 float p=.26*m+.11*sin(3.17*x-2.86*z+t*1.12+m)+.056*cos(z*6.6+x*3.5-t*1.52+m)
 +.025*sin(x*8.-z*7.6+t*1.8+m*2.)+.013*sin(x*12.+z*17.-t*2.75+m*3.);
 float h=p*(.67+energy*.36);
 float light=0.;
 for(int j=0;j<6;j++){
  vec4 hit=impact[j];
  float dt=t-hit.x;
  if(dt>0. && dt<3.8){
   float r=length(vec2(x-hit.y,z-3.24));
   float d=r-dt*1.86;
   float front=exp(-d*d*hit.z)*exp(-dt*1.25);
   h+=hit.w*front*cos(d*3.6)*smoothstep(0.,.18,dt);
   light+=front*1.1;
  }
 }
 float foam=smoothstep(.15,.52,h)*c*c*c;
 h+=foam*a*.20;
 float X=(x+.1*m+.04*sin(z*5.+t)+.12*cos(t*.37))/(z*ratio)*2.05;
 float Y=.46+(h-1.18)/z*2.05;
 if(Y>.26)Y=.26+.115*(1.-exp(-8.7*(Y-.26)));

 gl_Position=vec4(X,Y,0.,1.);
 float glint=pow(c,13.);
 float near=3./z;
 gl_PointSize=clamp((1.15+2.*glint+foam*2.5)*scale*near,.75,7.);
 float ridge=.5+.5*sin(32.*p+k*14.+.8*sin(x*3.+z));
 float l=(.22+.6*smoothstep(-.14,.42,h)+.21*ridge+light+glint*.45+foam)*(.38+.62*b);
 vec3 base=mix(vec3(.015,.18,.79),vec3(.19,.84,1.),smoothstep(-.06,.65,h+.3*glint));
 vec3 sunrise=mix(vec3(.28,.14,.48),vec3(1.,.44,.17),.5+.5*cos(1.8*X));
 sunrise=mix(sunrise,vec3(1.,.85,.47),exp(-X*X*13.)*(.4+.6*ridge));
 vec3 col=mix(base,sunrise,warm);
 col+=vec3(.64,.72,.82)*(foam+light*.45+glint*.65);
 ink=vec4(col,clamp(l*(.48+.29*near)*smoothstep(.0,.23,k),0.,1.));
}`;
const fragmentSource = `
precision mediump float;
varying vec4 ink;
void main(){vec2 q=gl_PointCoord-.5; float d=dot(q,q); gl_FragColor=vec4(ink.rgb,ink.a*(1.-smoothstep(.015,.25,d)));}`;

const keys = 'ASDFGHJK';
const notes = [38, 45, 50, 54, 57, 62, 64, 69];
const pitches = ['D2', 'A2', 'D3', 'F♯3', 'A3', 'D4', 'E4', 'A4'];
// D major. Repeated letters reprise the same note, even across syllables.
// Each group starts with a quiet open fifth. Rhythm is in eighth notes.
const melody = { w: 62, o: 66, z: 69, h: 66, e: 62, n: 66, d: 64, x: 66, i: 69, a: 71, g: 64, l: 64 };
const syllables = [
  { word: 'wo',    bass: 50, beats: [0, 2] },
  { word: 'zhen',  bass: 47, beats: [4, 5, 6, 7] },
  { word: 'de',    bass: 43, beats: [8, 10] },
  { word: 'xiang', bass: 47, beats: [12, 13, 14, 16, 17] },
  { word: 'ni',    bass: 45, beats: [18, 20] },
  { word: 'le',    bass: 50, beats: [22, 24] }
];
const score = syllables.flatMap(({ word, bass, beats }, group) =>
  [...word].map((letter, i) => ({ letter, group, bass: i === 0 ? bass : null, beat: beats[i] }))
);
const eighth = 340;
const partials = [[1, 1], [2.001, .43], [3.005, .18], [4.013, .085], [5.023, .047], [7.06, .027], [1.002, .25]];

// Start audio on the first gesture only. A small impulse response gives the
// overlapping notes the same lingering resonance as the original instrument.
function createPiano() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  const context = new Audio();
  const bus = context.createGain();
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.ratio.value = 5;
  compressor.knee.value = 12;
  const reverb = context.createConvolver();
  const impulse = context.createBuffer(2, context.sampleRate * 2.8, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
    }
  }
  reverb.buffer = impulse;
  const wet = context.createGain();
  wet.gain.value = .4;
  bus.connect(reverb).connect(wet).connect(compressor);
  bus.connect(compressor);
  const output = context.createGain();
  output.gain.value = .68;
  compressor.connect(output).connect(context.destination);

  return {
    play(midi, position, volume = .205, length = 3.5) {
      if (context.state !== 'running') context.resume();
      const now = context.currentTime;
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const pan = context.createStereoPanner();
      pan.pan.value = position;
      pan.connect(bus);
      for (const [ratio, weight] of partials) {
        const tone = context.createOscillator();
        const envelope = context.createGain();
        const life = length / (1 + (ratio - 1) * .44);
        const peak = volume * weight;
        tone.frequency.value = frequency * ratio;
        envelope.gain.setValueAtTime(0, now);
        envelope.gain.linearRampToValueAtTime(peak, now + .009);
        envelope.gain.exponentialRampToValueAtTime(peak * .34, now + life * .35);
        envelope.gain.exponentialRampToValueAtTime(.00001, now + life);
        tone.connect(envelope).connect(pan);
        tone.start(now);
        tone.stop(now + life + .03);
      }
    },
    close() {
      output.gain.setTargetAtTime(0, context.currentTime, .01);
      setTimeout(() => context.close(), 70);
    }
  };
}

function createSea(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const columns = 390;
  const rows = 132;
  const points = new Float32Array(columns * rows * 2);
  let i = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      points[i++] = col / columns;
      points[i++] = row / rows;
    }
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  const uv = gl.getAttribLocation(program, 'uv');
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  const uniform = name => gl.getUniformLocation(program, name);
  const ratio = uniform('ratio');
  const scale = uniform('scale');
  const clock = uniform('t');
  const sunrise = uniform('warm');
  const energy = uniform('energy');
  const impact = uniform('impact[0]');
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    draw(time, dawn, beat, hits) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(ratio, canvas.width / canvas.height);
      gl.uniform1f(scale, canvas.width / 760);
      gl.uniform1f(clock, time);
      gl.uniform1f(sunrise, dawn);
      gl.uniform1f(energy, beat);
      gl.uniform4fv(impact, hits);
      gl.drawArrays(gl.POINTS, 0, rows * columns);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}

// Draw a lower-density sea on the particle layer if WebGL is unavailable.
function drawWaves(ctx, width, height, time, dawn, hits) {
  const aspect = width / height;
  for (let row = 0; row < 56; row++) {
    const z = row / 56;
    ctx.beginPath();
    ctx.strokeStyle = `hsla(${211 - dawn * 184},95%,${60 + 16 * Math.sin(row * .53)}%,${.21 + .26 * z})`;
    for (let x = 0; x <= width; x += 3) {
      const u = x / width;
      let y = .49 + .49 * z * z + .065 * Math.sin(9 * u + z * 6 - time)
        + .036 * Math.sin(z * 18 + 14 * u + time) + .024 * Math.sin(27 * u + 21 * z - time * 1.4);
      for (let j = 0; j < hits.length; j += 4) {
        const age = time - hits[j];
        if (age >= 3) continue;
        const range = Math.hypot((u - .5) * aspect - hits[j + 1] / 3.16, z - .5);
        y -= .25 * hits[j + 3] * Math.exp(-age * 2 - (range - .44 * age) ** 2 * 75);
      }
      ctx.lineTo(x, y * height);
    }
    ctx.stroke();
  }
}

class OceanPiano extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div class="piano-sea" aria-hidden="true">
        <div class="piano-sky"><div class="piano-sun"></div></div>
        <canvas class="water"></canvas>
        <canvas class="spray"></canvas>
      </div>
      <div class="piano-tools">
        <span class="piano-invite">Play for sunrise</span>
        <button type="button" class="tune-toggle" title="Type wo zhen de xiang ni le or tap the syllables" aria-pressed="false">♫ Melody</button>
        <button type="button" class="tune-demo" hidden>▶ Demo</button>
        <button type="button" class="piano-sound" aria-label="Mute piano" title="Mute piano">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 9h4l5-4v14l-5-4H3Z"/>
            <path class="speaker" d="M16 8q4 4 0 8m3-11q7 7 0 14"/>
          </svg>
        </button>
      </div>
      <div class="piano-keys">
        ${[...keys].map((key, i) => `<button type="button" aria-label="${key}, ${pitches[i]}" aria-keyshortcuts="${key}" title="${pitches[i]}">${key}</button>`).join('')}
      </div>
      <div class="tune-words" role="group" aria-label="Type each letter or tap a syllable" hidden>
        ${syllables.map(({ word }) => `<button type="button" aria-label="${word}">${[...word].map(letter => `<span>${letter}</span>`).join('')}</button>`).join('')}
      </div>`;

    const controller = new AbortController();
    const { signal } = controller;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const water = this.querySelector('.water');
    const spray = this.querySelector('.spray');
    const ctx = spray.getContext('2d');
    const sky = this.querySelector('.piano-sky');
    const heading = this.closest('.hero').querySelector('.hero-heading');
    const sound = this.querySelector('.piano-sound');
    const toggle = this.querySelector('.tune-toggle');
    const demo = this.querySelector('.tune-demo');
    const invite = this.querySelector('.piano-invite');
    const keyboard = this.querySelector('.piano-keys');
    const words = this.querySelector('.tune-words');
    const letters = [...words.querySelectorAll('span')];
    const buttons = [...this.querySelectorAll('.piano-keys button')];
    const hits = new Float32Array(6 * 4).fill(-10);
    const particles = [];
    let ocean = createSea(water);
    let audio;
    let muted = false;
    let width, height;
    let visible = false;
    let frame = 0;
    let last = 0;
    let time = 0;
    let dawn = 0;
    let target = 0;
    let beat = 0;
    let sunset;

    function draw() {
      sky.style.setProperty('--dawn', dawn.toFixed(3));
      ctx.clearRect(0, 0, width, height);
      if (ocean) ocean.draw(time, dawn, beat, hits);
      else drawWaves(ctx, width, height, time, dawn, hits);

      ctx.fillStyle = dawn > .45 ? '#fff3ce' : '#bdeaff';
      for (let i = 0; i < 65; i++) {
        const phase = (time * .08 + i * .329) % 1;
        ctx.globalAlpha = .5 * Math.sin(phase * Math.PI);
        ctx.fillRect(width * ((i * .618) % 1), height * (.6 - phase * .6), 1.4, 1.4);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const age = time - p.start;
        const y = .56 - p.speed * age + .69 * age ** 2;
        if (age > 1.45 || y > .72) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, 1 - age * .77);
        ctx.beginPath();
        ctx.arc(width * p.u + p.drift * height * age, y * height, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      if (!last || now - last >= 1000 / 30) {
        const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
        last = now;
        time += dt;
        dawn += (target - dawn) * (1 - Math.exp(-dt * 3.4));
        beat *= Math.exp(-dt * 2.8);
        draw();
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!visible || document.hidden || !width || !height) return;
      if (motion.matches) {
        dawn = target;
        beat = 0;
        hits.fill(-10);
        particles.length = 0;
        draw();
      } else {
        frame = requestAnimationFrame(tick);
      }
    }

    function illuminate(button, low, brightness) {
      button.classList.add('lit');
      clearTimeout(button.release);
      button.release = setTimeout(() => button.classList.remove('lit'), 310);
      target = brightness;
      heading.style.setProperty('--sunlight', target);
      clearTimeout(sunset);
      sunset = setTimeout(() => {
        endTyping();
        target = 0;
        heading.style.removeProperty('--sunlight');
        sync();
      }, 12000);

      if (!visible || motion.matches || !width) {
        sync();
        return;
      }
      const keyBounds = button.getBoundingClientRect();
      const u = (keyBounds.left + keyBounds.width / 2 - spray.getBoundingClientRect().left) / width;
      hits.copyWithin(4, 0);
      hits.set([time, (u - .5) * 3.16 * width / height, low ? 2.8 : 10, low ? .91 : .32]);
      beat = 1;
      for (let i = 0; i < (low ? 38 : 98); i++) {
        particles.push({
          start: time, u, speed: Math.random() * (low ? .4 : .78) + .18,
          drift: (Math.random() - .5) * .64, radius: Math.random() * 1.25 + .45
        });
      }
    }

    function play(index) {
      if (!muted) {
        audio ??= createPiano();
        audio?.play(notes[index], (index - 3.5) * .105);
      }
      illuminate(buttons[index], index < 4, Math.min(1, target + .125));
    }

    let next = 0;
    let timer;
    let previewing = false;
    let pendingW = false;
    let typing = false;

    function endTyping() {
      pendingW = false;
      typing = false;
    }

    function stopPreview() {
      clearTimeout(timer);
      previewing = false;
      demo.textContent = '▶ Demo';
    }

    function markProgress() {
      letters.forEach((element, i) => {
        element.classList.toggle('played', i < next);
        element.classList.toggle('next', i === next);
      });
    }

    function setTune(enabled) {
      stopPreview();
      endTyping();
      next = 0;
      keyboard.hidden = enabled;
      invite.hidden = enabled;
      demo.hidden = !enabled;
      words.hidden = !enabled;
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.textContent = enabled ? '‹ Free play' : '♫ Melody';
      markProgress();
    }

    function strike(index, key = letters[index]) {
      const { letter, bass } = score[index];
      if (!muted) {
        audio ??= createPiano();
        const ending = index === score.length - 1;
        audio?.play(melody[letter], .08, .155, ending ? 3.9 : 1.65);
        if (bass) {
          audio?.play(bass, -.24, .075, 2.65);
          audio?.play(bass + 7, -.13, .043, 2.15);
        }
      }
      illuminate(key, Boolean(bass), (index + 1) / score.length);
      next = index + 1;
      typing = !previewing && next < score.length;
      markProgress();
    }

    // Schedule from a fixed origin so pauses between words do not drift.
    function preview(start, end) {
      stopPreview();
      previewing = true;
      demo.textContent = '■ Stop';
      const origin = performance.now();
      function advance(index) {
        strike(index);
        if (index + 1 === end) {
          stopPreview();
          return;
        }
        const offset = (score[index + 1].beat - score[start].beat) * eighth;
        timer = setTimeout(() => advance(index + 1), Math.max(0, origin + offset - performance.now()));
      }
      advance(start);
    }

    toggle.addEventListener('click', () => setTune(words.hidden), { signal });
    demo.addEventListener('click', () => {
      if (previewing) stopPreview();
      else preview(0, score.length);
    }, { signal });
    [...words.children].forEach((button, group) => {
      const start = score.findIndex(note => note.group === group);
      button.addEventListener('click', () => preview(start, start + syllables[group].word.length), { signal });
    });

    buttons.forEach((button, index) => {
      button.addEventListener('pointerdown', event => {
        if (event.button === 0) play(index);
      }, { signal });
      button.addEventListener('click', event => {
        if (event.detail === 0) play(index);
      }, { signal });
    });
    sound.addEventListener('click', () => {
      muted = !muted;
      sound.title = muted ? 'Unmute piano' : 'Mute piano';
      sound.setAttribute('aria-label', sound.title);
      sound.querySelector('.speaker').setAttribute('d', muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14');
      audio?.close();
      audio = null;
    }, { signal });
    document.addEventListener('pointerdown', endTyping, { signal });
    window.addEventListener('blur', endTyping, { signal });
    document.addEventListener('keydown', event => {
      if (event.key === 'Tab') endTyping();
      if (event.defaultPrevented || event.isComposing || event.metaKey ||
          event.ctrlKey || event.altKey || event.shiftKey || event.target.isContentEditable ||
          event.target.closest?.('input, textarea, select, [role="textbox"]') ||
          document.querySelector('.modal-backdrop:not([hidden]), #mobile-nav:not([hidden])')) return;
      if (event.key === ' ' && typing) {
        event.preventDefault();
        return;
      }
      if (event.repeat) return;
      if (event.key === 'Escape') {
        setTune(false);
        return;
      }
      const letter = (event.code?.startsWith('Key') ? event.code.slice(3) : event.key).toLowerCase();
      if (!/^[a-z]$/.test(letter)) return;

      if (words.hidden && letter === 'w') {
        // Let "wo" start the tune directly, without requiring a mode switch.
        pendingW = true;
        strike(0, buttons[5]);
        return;
      }
      if (pendingW && letter === 'o') {
        setTune(true);
        next = 1;
      }
      if (pendingW) endTyping();
      if (!words.hidden) {
        stopPreview();
        if (letter === 'w') next = 0;
        if (score[next]?.letter === letter) strike(next);
        return;
      }
      const index = keys.indexOf(letter.toUpperCase());
      if (index >= 0) play(index);
    }, { signal });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopPreview();
    }, { signal });

    const resize = new ResizeObserver(() => {
      const bounds = spray.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      if (!width || !height) return;
      const ratio = Math.min(devicePixelRatio, 2);
      spray.width = water.width = Math.round(width * ratio);
      spray.height = water.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      sync();
    });
    resize.observe(spray);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(this);
    document.addEventListener('visibilitychange', sync, { signal });
    motion.addEventListener('change', sync, { signal });
    water.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      ocean = null;
      sync();
    }, { signal });
    water.addEventListener('webglcontextrestored', () => {
      ocean = createSea(water);
      sync();
    }, { signal });

    this.dispose = () => {
      controller.abort();
      cancelAnimationFrame(frame);
      clearTimeout(sunset);
      heading.style.removeProperty('--sunlight');
      stopPreview();
      [...buttons, ...letters].forEach(button => clearTimeout(button.release));
      resize.disconnect();
      observer.disconnect();
      audio?.close();
      ocean?.dispose();
    };
  }

  disconnectedCallback() {
    this.dispose?.();
  }
}

customElements.define('ocean-piano', OceanPiano);
