/* Marcos Aurelious Arcade: keeps a game locked in place while someone is playing.
   1. No zoom: blocks two-finger zoom (double-tap zoom is turned off in play-lock.css).
   2. Full screen: on phones and tablets the first tap goes full screen. If a swipe drops out of it,
      the next tap goes back in. Hold the round X for a second to really exit; tap it to go back in.
   Options on the script tag:  data-always  = also on computers   data-landscape = turn the screen sideways
                              data-spot="right" or "low" = where the X sits, so it never covers a game's own buttons
   iPhones that don't allow web pages to go full screen just get the no-zoom part.
   Runs entirely in the browser; nothing is sent anywhere. */
(() => {
  'use strict';
  const opts = document.currentScript ? document.currentScript.dataset : {};

  /* ---------- no zoom ---------- */
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false }); // iPad / iPhone pinch
  // only the "move" is blocked, so two thumbs on two buttons still work
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) stop(e); }, { passive: false, capture: true });

  /* ---------- full screen ---------- */
  const root = document.documentElement;
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  const allowed = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  const touch = matchMedia('(pointer: coarse)').matches;
  if (!enter || !leave || !allowed || navigator.standalone || !(touch || 'always' in opts)) return;

  const OWN = '#fullBtn, #fsBtn';   // full-screen buttons some games already have
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let released = false;             // true once the player chose to exit

  const lock = () => {
    if (isFull()) return;
    try {
      const p = enter.call(root, { navigationUI: 'hide' });
      if (p && p.then) p.then(() => {
        if ('landscape' in opts && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
      }).catch(() => {});
    } catch (err) { /* browser said no: keep playing in the page */ }
  };
  const unlock = () => { released = true; try { const p = leave.call(document); if (p && p.catch) p.catch(() => {}); } catch (err) {} };

  const btn = document.createElement('button');
  btn.id = 'play-lock'; btn.className = opts.spot || ''; btn.type = 'button'; btn.hidden = true; btn.tabIndex = -1;
  btn.innerHTML = '<span class="ico" aria-hidden="true"></span><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/></svg><span class="tip" aria-hidden="true">Hold to exit</span>';
  const ico = btn.querySelector('.ico');
  document.body.appendChild(btn);

  let tipTimer = 0;
  const tell = () => { btn.classList.add('tell'); clearTimeout(tipTimer); tipTimer = setTimeout(() => btn.classList.remove('tell'), 2200); };
  const paint = () => {
    const full = isFull();
    btn.hidden = !full && !released;
    ico.textContent = full ? '✕' : '⛶';
    btn.setAttribute('aria-label', full ? 'Hold to exit full screen' : 'Full screen');
    if (full) tell(); else btn.classList.remove('tell');
  };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, paint);

  let holdTimer = 0, justExited = false;
  const cancelHold = () => { clearTimeout(holdTimer); btn.classList.remove('hold'); };
  btn.addEventListener('pointerdown', e => {
    e.stopPropagation(); justExited = false;
    if (!isFull()) return;
    btn.classList.add('hold');
    holdTimer = setTimeout(() => { justExited = true; cancelHold(); unlock(); }, 800);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, cancelHold);
  btn.addEventListener('contextmenu', stop);
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (!e.detail && isFull()) return unlock();       // keyboard / screen reader: no hold needed
    if (justExited) { justExited = false; return; }
    if (isFull()) tell(); else { released = false; lock(); }
  });

  const onTap = e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (t && t.closest('#play-lock')) return;
    if (t && t.closest(OWN)) { if (e.type === 'click') released = isFull(); return; }
    if (released || (t && t.closest('a[href]'))) return;
    lock();
  };
  addEventListener('pointerup', onTap, true);
  addEventListener('click', onTap, true);
  if ('always' in opts) addEventListener('keyup', e => { if (e.code !== 'Escape' && !released) lock(); }, true);
})();
