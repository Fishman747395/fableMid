// The flight through a portal to the other map (shared/map-ways.js): a tunnel of light over the whole page, from the
// step into the portal until the other map is built and drawn. The page is loaded anew between the two (client/
// map-way.js), so the tunnel is shown on both sides: as she leaves, and on the new page from its first moment
// (index.html darkens the page before anything is drawn) until the game's first frame.
// Only CSS animations of `transform` and `opacity`: the browser plays them on its compositor, so the tunnel keeps
// turning while the page's own thread builds the map for seconds (a canvas drawn by a script would stand still).
// Light and lines only, drawn by code (as particles and trails are): no picture.
import { t } from './i18n.js';

// rays: how many streaks fly past, s one takes to fly out; spin: s a turn of the swirl; fade: s the tunnel takes to go
const LOOK = { rays: 36, ray: 0.9, spin: 4, fade: 0.8, colour: '#7ff3e6', deep: '#02070a', glow: '#0b3a40' };

const CSS = `
#warp { position: fixed; inset: 0; z-index: 60; overflow: hidden; pointer-events: none; background: radial-gradient(circle at 50% 50%, ${LOOK.glow} 0%, ${LOOK.deep} 65%); transition: opacity ${LOOK.fade}s ease-out; }
#warp.gone { opacity: 0; }
#warp.sea { background: linear-gradient(#0b2a3a 0%, #06141c 60%); }
#warp.sea .swirl, #warp.sea .ray, #warp.sea .core { display: none; }
#warp .swirl { position: absolute; left: 50%; top: 50%; width: 170vmax; height: 170vmax; margin: -85vmax 0 0 -85vmax; border-radius: 50%;
  background: repeating-conic-gradient(from 0deg, ${LOOK.colour}26 0deg 5deg, transparent 5deg 15deg);
  -webkit-mask: radial-gradient(circle, transparent 4%, #000 30%, transparent 70%); mask: radial-gradient(circle, transparent 4%, #000 30%, transparent 70%);
  animation: warp-spin ${LOOK.spin}s linear infinite; }
#warp .ray { position: absolute; left: 50%; top: 50%; width: 46vmax; height: 2px; margin-top: -1px; transform-origin: 0 50%; opacity: 0;
  background: linear-gradient(90deg, transparent, ${LOOK.colour}); animation: warp-ray ${LOOK.ray}s linear infinite; }
#warp .core { position: absolute; left: 50%; top: 50%; width: 22vmin; height: 22vmin; margin: -11vmin 0 0 -11vmin; border-radius: 50%;
  background: radial-gradient(circle, #e8fffb 0%, ${LOOK.colour}aa 35%, transparent 70%); animation: warp-pulse 1.2s ease-in-out infinite alternate; }
#warp p { position: absolute; left: 0; right: 0; bottom: 14vh; margin: 0; text-align: center; font-size: 22px; letter-spacing: 1px; color: #dffcf8; text-shadow: 0 0 12px ${LOOK.colour}; }
@keyframes warp-spin { to { transform: rotate(360deg); } }
@keyframes warp-ray { 0% { transform: rotate(var(--a)) translateX(3vmax) scaleX(0.05); opacity: 0; } 30% { opacity: 1; } 100% { transform: rotate(var(--a)) translateX(70vmax) scaleX(1); opacity: 0; } }
@keyframes warp-pulse { to { transform: scale(1.35); } }
`;

/** The tunnel over the page, saying `text` (Russian: the page's words are turned by i18n.js); `sea`: no tunnel but the dark of a night at sea (come by the ship from the trainee island). Returns its end: it fades and goes. */
export function warp(text, sea = false) {
  if (typeof document === 'undefined') return () => {};
  let el = document.getElementById('warp');
  if (!el) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    el = document.createElement('div');
    el.id = 'warp';
    const swirl = document.createElement('div'), core = document.createElement('div'), words = document.createElement('p');
    swirl.className = 'swirl';
    core.className = 'core';
    el.append(swirl);
    // (each ray at its own angle and moment: by its number, the same every time)
    for (let i = 0; i < LOOK.rays; i++) {
      const ray = document.createElement('div');
      ray.className = 'ray';
      ray.style.setProperty('--a', `${(i * 137.5) % 360}deg`);
      ray.style.animationDelay = `${-((i * 0.618) % 1) * LOOK.ray}s`;
      el.append(ray);
    }
    el.append(core, words);
    document.body.append(el);
  }
  el.classList.remove('gone');
  el.classList.toggle('sea', sea);
  el.querySelector('p').textContent = t(text);
  const shown = el;
  return () => {
    shown.classList.add('gone');
    setTimeout(() => shown.remove(), LOOK.fade * 1000);
  };
}
