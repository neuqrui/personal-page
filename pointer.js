// Keep text selection and touch interaction native.
const canTrack = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
const halo = document.createElement('div');
halo.className = 'pointer-halo';
halo.setAttribute('aria-hidden', 'true');
document.body.append(halo);

function hideHalo() {
  halo.classList.remove('visible');
}

window.addEventListener('pointermove', (event) => {
  if (!canTrack.matches || event.pointerType !== 'mouse') {
    hideHalo();
    return;
  }
  halo.style.translate = `${event.clientX}px ${event.clientY}px`;
  halo.classList.toggle('over-control', Boolean(event.target.closest('a, button, summary, [role="button"]')));
  halo.classList.add('visible');
}, { passive: true });

window.addEventListener('pointerdown', (event) => {
  if (!canTrack.matches || event.pointerType !== 'mouse' || event.button !== 0) return;
  const ripple = document.createElement('div');
  ripple.className = 'pointer-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  ripple.style.left = `${event.clientX}px`;
  ripple.style.top = `${event.clientY}px`;
  document.body.append(ripple);
  ripple.animate([
    { transform: 'scale(.2)', opacity: .8 },
    { transform: 'scale(1.3)', opacity: 0 }
  ], { duration: 480, easing: 'ease-out' }).finished.then(() => ripple.remove());
}, { passive: true });

document.documentElement.addEventListener('pointerleave', hideHalo);
window.addEventListener('blur', hideHalo);
canTrack.addEventListener('change', hideHalo);
