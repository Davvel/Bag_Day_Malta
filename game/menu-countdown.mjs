const menu = document.getElementById('gameMenu');
const badge = menu.querySelector('.game-minute-badge');
const digits = badge.querySelector('[data-countdown-digits]');
const ring = badge.querySelector('[data-countdown-ring]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const countdownDuration = 7000;
const cycleDuration = countdownDuration + 3000;
const fullCount = 60;
const stepDuration = countdownDuration / fullCount;

let timer;
let startedAt;
let displayed = fullCount;
let glow;

function display(seconds) {
  if (seconds === displayed) return;
  displayed = seconds;
  digits.textContent = String(seconds).padStart(2, '0');
  ring.setAttribute('stroke-dasharray', `${seconds} ${fullCount - seconds}`);
  if (seconds === 0) {
    glow = badge.animate([
      {boxShadow: '0 0 0 3px #ffd64788, 0 0 10px 3px #ffd64766'},
      {boxShadow: '0 0 0 0 #ffd64700'}
    ], {duration: 180, easing: 'ease-out'});
  }
}

function tick() {
  const elapsed = performance.now() - startedAt;
  const position = elapsed % cycleDuration;
  const seconds = position < countdownDuration
    ? fullCount - Math.floor(position / stepDuration)
    : 0;
  display(seconds);
  const next = seconds > 0 ? (fullCount - seconds + 1) * stepDuration : cycleDuration;
  timer = setTimeout(tick, Math.max(1, next - position));
}

function sync() {
  clearTimeout(timer);
  glow?.cancel();
  display(fullCount);
  if (menu.hidden || document.hidden || reducedMotion.matches) return;
  startedAt = performance.now();
  tick();
}

new MutationObserver(sync).observe(menu, {attributes: true, attributeFilter: ['hidden']});
document.addEventListener('visibilitychange', sync);
reducedMotion.addEventListener('change', sync);
sync();
