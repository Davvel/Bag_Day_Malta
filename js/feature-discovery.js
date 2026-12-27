(() => {
  'use strict';
  const trigger = document.querySelector('#featureDiscoveryButton');
  const dialog = document.querySelector('#featureDiscovery');
  const list = dialog.querySelector('ul');
  const close = dialog.querySelector('.bag-close');
  const localityName = document.querySelector('#localityName');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const catalogue = [
    ['reuse', 'Give away an unused item', 'Agħti oġġett li m’għadekx tuża', 'reuse/'],
    ['report', 'Report a problem in {locality}', 'Irrapporta problema f’{locality}'],
    ['mass', 'Look for the next Mass', 'Fittex il-quddiesa li jmiss', 'mass/'],
    ['police', 'Police Notice Board', 'Bord tal-Avviżi tal-Pulizija'],
    ['church', 'Church Notice Board', 'Bord tal-Avviżi tal-Knisja'],
    ['council', 'Local Council Notice Board', 'Bord tal-Avviżi tal-Kunsill Lokali']
  ];
  const churchIcon = '<path d="M3 21h18M5 21V11l7-5 7 5v10M9 21v-5a3 3 0 0 1 6 0v5M12 2v4M10 3.5h4"/>';
  const icons = {
    reuse: '<path d="M5 9a7 7 0 0 1 12-2l3 3m0-5v5h-5M19 15a7 7 0 0 1-12 2l-3-3m0 5v-5h5"/>',
    report: '<path d="M5 21V4m0 1c6-5 8 4 14 0v10c-6 4-8-5-14 0"/>',
    mass: churchIcon,
    police: '<path d="m12 1 2.4 5.2 5.4-2-2 5.4L23 12l-5.2 2.4 2 5.4-5.4-2L12 23l-2.4-5.2-5.4 2 2-5.4L1 12l5.2-2.4-2-5.4 5.4 2Z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="5" class="discovery-badge-centre"/>',
    church: churchIcon,
    council: '<path d="m16 5 3-.8a1 1 0 0 1 1.2.8L23 17a1 1 0 0 1-.8 1.2l-5.9 1.4"/><path d="m8 5-3-.6a1 1 0 0 0-1.2.8L1 18a1 1 0 0 0 .8 1.2l12 2.5a1 1 0 0 0 1.2-.8l2.8-12.8a1 1 0 0 0-.8-1.2L14 6.3M6 9l8 1.7M5.5 12l8 1.7M5 15l8 1.7m-3-11-1 2m.4-4.5 2-1.4 3 1.4-1.3 2.8-3.1-1z"/>'
  };
  const translate = (en, mt) => document.documentElement.lang === 'mt' ? mt : en;
  const locality = () => localityName.textContent.trim();
  const animations = [];
  let generation = 0;
  let idleTimer;
  let wiggled = false;
  let transition;
  let closing = false;

  function destination(id, fallback, place, name) {
    if (fallback) return {href: fallback};
    if (!place) return {reason: translate('Availability could not be checked', 'Ma stajniex niċċekkjaw id-disponibbiltà')};
    const states = place.notices || {};
    const state = id === 'report' ? place.report_state : states[id];
    if (id === 'report' && state === 'active') {
      return {href: 'concerns/?' + new URLSearchParams({locality: place.locality_id})};
    }
    if (state === 'active') {
      return {href: 'noticeboard/?' + new URLSearchParams({locality: name, from: 'discovery', tab: id})};
    }
    return {reason: state === 'inactive'
      ? translate('Curator needed in your locality', 'Hemm bżonn kuratur fil-lokalità tiegħek')
      : translate('Unavailable in your locality', 'Mhux disponibbli fil-lokalità tiegħek')};
  }

  function render(place, loading = false) {
    const name = locality();
    const focusId = document.activeElement?.dataset.discoveryService;
    for (const [id, en, mt, fallback] of catalogue) {
      const item = list.querySelector('[data-service="' + id + '"]') || document.createElement('li');
      item.dataset.service = id;
      const checking = loading && !fallback;
      const {href, reason} = checking
        ? {reason: translate('Checking availability…', 'Qed niċċekkjaw id-disponibbiltà…')}
        : destination(id, fallback, place, name);
      const row = document.createElement(href ? 'a' : 'span');
      row.className = 'discovery-row';
      row.dataset.discoveryService = id;
      if (href) row.href = href;
      else row.setAttribute('aria-disabled', 'true');
      const icon = document.createElement('span');
      icon.className = 'discovery-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + icons[id] + '</svg>';
      const label = document.createElement('span');
      label.textContent = translate(en, mt).replace('{locality}', name || translate('your locality', 'il-lokalità tiegħek'));
      row.append(icon, label);
      if (reason) {
        const status = document.createElement('small');
        status.textContent = reason;
        label.append(status);
      } else {
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '›';
        row.append(arrow);
      }
      item.replaceChildren(row);
      if (!item.parentNode) list.append(item);
      if (focusId === id) (href ? row : close).focus();
    }
  }

  function stopSequence() {
    for (const animation of animations.splice(0)) animation.cancel();
  }

  async function refresh(animate = false) {
    const ticket = ++generation;
    const name = locality();
    stopSequence();
    render(null, true);
    list.setAttribute('aria-busy', 'true');
    let place;
    try { place = await window.BAG_DAY_CONCERNS?.getLocality(name); } catch {}
    if (!dialog.open || closing || ticket !== generation) return;
    render(place);
    list.removeAttribute('aria-busy');
    if (!animate || motion.matches) return;
    list.querySelectorAll('a .discovery-icon').forEach((icon, index) => {
      animations.push(icon.animate([
        {transform: 'scale(1) rotate(0)'},
        {transform: 'scale(1.22) rotate(-8deg)', offset: 0.35},
        {transform: 'scale(1.16) rotate(5deg)', offset: 0.68},
        {transform: 'scale(1) rotate(0)'}
      ], {duration: 2000, delay: 320 + index * 2500, easing: 'ease-in-out'}));
    });
  }

  function genie(direction) {
    transition?.cancel();
    const from = trigger.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    transition = dialog.animate([
      {transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.25, borderRadius: '40%'},
      {transform: `translate(${x * .35}px, ${y * .28}px) scale(.8, .83)`, opacity: 0.96, offset: 0.62},
      {transform: 'none', opacity: 1}
    ], {duration: 300, direction, fill: 'both', easing: 'cubic-bezier(.2,.7,.25,1)'});
    return transition;
  }

  async function dismiss(href) {
    if (closing || !dialog.open) return;
    closing = true;
    stopSequence();
    if (!motion.matches) {
      try { await genie('reverse').finished; } catch {}
    }
    dialog.close();
    if (href) location.assign(href);
  }

  trigger.addEventListener('click', () => {
    if (dialog.open || closing) return;
    dialog.querySelector('h2').textContent = translate('Discover BagDayMalta', 'Skopri BagDayMalta');
    dialog.querySelector('p').textContent = translate('What would you like to do today?', 'X’tixtieq tagħmel illum?');
    close.setAttribute('aria-label', translate('Close discovery menu', 'Agħlaq il-menu'));
    dialog.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('discovery-open');
    close.focus();
    if (!motion.matches) {
      trigger.firstElementChild.animate([{transform:'rotate(-16deg)'}, {transform:'rotate(12deg)'}, {transform:'none'}], 300);
    }
    refresh(true);
    if (!motion.matches) genie('normal');
  });

  list.addEventListener('click', async event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (closing) return;
    const id = link.dataset.discoveryService;
    if (id === 'mass' || id === 'reuse') { dismiss(link.href); return; }
    const name = locality();
    const ticket = generation;
    let place;
    try { place = await window.BAG_DAY_CONCERNS?.getLocality(name); } catch {}
    if (!dialog.open || closing || ticket !== generation) return;
    const {href} = destination(id, null, place, name);
    if (!href) { render(place); return; }
    dismiss(href);
  });
  close.addEventListener('click', () => dismiss());
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => {
    ++generation;
    transition?.cancel();
    closing = false;
    stopSequence();
    trigger.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('discovery-open');
    trigger.focus({preventScroll: true});
    scheduleWiggle();
  });
  new MutationObserver(() => { if (dialog.open) refresh(); })
    .observe(localityName, {childList: true, subtree: true, characterData: true});

  function languageChanged() {
    const label = translate('What else can I do?', 'X’nista’ nagħmel aktar?');
    trigger.setAttribute('aria-label', label);
    trigger.title = label;
  }
  new MutationObserver(languageChanged).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  languageChanged();
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    transition?.cancel();
    stopSequence();
  });

  function scheduleWiggle() {
    clearTimeout(idleTimer);
    if (wiggled) return;
    idleTimer = setTimeout(() => {
      if (motion.matches || document.hidden || dialog.open || document.querySelector('.overlay:not([hidden]), #gameModeLayer:not([hidden])')) return;
      const bounds = trigger.getBoundingClientRect();
      if (!bounds.height || bounds.top >= innerHeight || bounds.bottom <= 0) return;
      wiggled = true;
      trigger.firstElementChild.animate([
        {transform: 'rotate(0)'}, {transform: 'rotate(-10deg)'}, {transform: 'rotate(9deg)'}, {transform: 'rotate(0)'}
      ], {duration: 400, easing: 'ease-in-out'});
    }, 5000);
  }
  for (const event of ['pointermove', 'pointerdown', 'keydown', 'scroll']) {
    window.addEventListener(event, scheduleWiggle, {passive: true});
  }
  document.addEventListener('visibilitychange', scheduleWiggle);
  scheduleWiggle();
})();
