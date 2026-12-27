(() => {
  'use strict';
  const trigger = document.querySelector('#featureDiscoveryButton');
  const dialog = document.querySelector('#featureDiscovery');
  const list = dialog.querySelector('ul');
  const close = dialog.querySelector('.bag-close');
  const localityName = document.querySelector('#localityName');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const catalogue = [
    ['waste', '♻', 'Find out which bag to take out', 'Ara liema borża għandek toħroġ'],
    ['reuse', '⟳', 'Give something away with Reuse', 'Agħti xi ħaġa permezz ta’ Reuse', 'reuse/'],
    ['report', '⚑', 'Spotted a problem in {locality}?', 'Innutajt problema f’{locality}?'],
    ['mass', '✚', 'Looking for the next Mass?', 'Qed tfittex il-quddiesa li jmiss?', 'mass/'],
    ['police', '⛨', 'Read police notices', 'Aqra l-avviżi tal-pulizija'],
    ['church', '♰', 'Read notices from your parish', 'Aqra l-avviżi tal-parroċċa tiegħek'],
    ['events', '▦', 'Find local events and announcements', 'Sib attivitajiet u avviżi lokali']
  ];
  const translate = (en, mt) => document.documentElement.lang === 'mt' ? mt : en;
  const locality = () => localityName.textContent.trim();
  const animations = [];
  let generation = 0;
  let idleTimer;
  let wiggled = false;

  function destination(id, fallback, place, name) {
    if (id === 'waste' || fallback) return {href: fallback || '#dayNavigation'};
    if (!place) return {reason: translate('Availability could not be checked', 'Ma stajniex niċċekkjaw id-disponibbiltà')};
    const states = place.notices || {};
    const state = id === 'report' ? place.report_state : states[id];
    if (id === 'report' && state === 'active') {
      return {href: 'concerns/?' + new URLSearchParams({locality: place.locality_id})};
    }
    if ((id === 'events' && Object.values(states).includes('active')) || state === 'active') {
      const options = id === 'events' ? {view: 'calendar'} : {tab: id};
      return {href: 'noticeboard/?' + new URLSearchParams({locality: name, from: 'discovery', ...options})};
    }
    const curatorNeeded = id !== 'events' && state === 'inactive';
    return {reason: curatorNeeded
      ? translate('Curator needed in your locality', 'Hemm bżonn kuratur fil-lokalità tiegħek')
      : translate('Unavailable in your locality', 'Mhux disponibbli fil-lokalità tiegħek')};
  }

  function render(place, loading = false) {
    const name = locality();
    const focusId = document.activeElement?.dataset.discoveryService;
    for (const [id, glyph, en, mt, fallback] of catalogue) {
      const item = list.querySelector('[data-service="' + id + '"]') || document.createElement('li');
      item.dataset.service = id;
      const checking = loading && id !== 'waste' && !fallback;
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
      icon.textContent = glyph;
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
    if (!dialog.open || ticket !== generation) return;
    render(place);
    list.removeAttribute('aria-busy');
    if (!animate || motion.matches) return;
    list.querySelectorAll('a .discovery-icon').forEach((icon, index) => {
      animations.push(icon.animate([
        {transform: 'scale(1) rotate(0)'},
        {transform: 'scale(1.22) rotate(-12deg)', offset: 0.22},
        {transform: 'scale(1.12) rotate(8deg)', offset: 0.47},
        {transform: 'scale(1) rotate(0)'}
      ], {duration: 2000, delay: 320 + index * 2500, easing: 'ease-in-out'}));
    });
  }

  trigger.addEventListener('click', () => {
    dialog.querySelector('h2').textContent = translate('Discover BagDayMalta', 'Skopri BagDayMalta');
    dialog.querySelector('p').textContent = translate('What would you like to do today?', 'X’tixtieq tagħmel illum?');
    close.setAttribute('aria-label', translate('Close discovery menu', 'Agħlaq il-menu'));
    const from = trigger.getBoundingClientRect();
    dialog.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('discovery-open');
    close.focus();
    if (!motion.matches) {
      const to = dialog.getBoundingClientRect();
      const x = from.left + from.width / 2 - (to.left + to.width / 2);
      const y = from.top + from.height / 2 - (to.top + to.height / 2);
      trigger.firstElementChild.animate([{transform:'rotate(-16deg)'}, {transform:'rotate(12deg)'}, {transform:'none'}], 300);
      dialog.animate([
        {transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.35, borderRadius: '40%'},
        {transform: `translate(${x * .16}px, ${y * .26}px) scale(.93, .78)`, opacity: 0.92, offset: 0.65},
        {transform: 'none', opacity: 1}
      ], {duration: 300, easing: 'cubic-bezier(.2,.7,.25,1)'});
    }
    refresh(true);
  });

  list.addEventListener('click', async event => {
    const link = event.target.closest('a');
    if (!link) return;
    const id = link.dataset.discoveryService;
    if (id === 'waste') {
      event.preventDefault();
      dialog.close();
      document.querySelector('#dayNavigation').scrollIntoView({block: 'nearest'});
      dialog.addEventListener('close', () => document.querySelector('#dateButton').focus({preventScroll: true}), {once: true});
      return;
    }
    if (id === 'mass' || id === 'reuse') { dialog.close(); return; }
    event.preventDefault();
    const name = locality();
    const ticket = generation;
    let place;
    try { place = await window.BAG_DAY_CONCERNS?.getLocality(name); } catch {}
    if (!dialog.open || ticket !== generation) return;
    const {href} = destination(id, null, place, name);
    if (!href) { render(place); return; }
    dialog.close();
    location.assign(href);
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    ++generation;
    stopSequence();
    trigger.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('discovery-open');
    trigger.focus({preventScroll: true});
    scheduleWiggle();
  });
  new MutationObserver(() => { if (dialog.open) refresh(); })
    .observe(localityName, {childList: true, subtree: true, characterData: true});

  function languageChanged() {
    trigger.querySelector('.discovery-label').textContent = translate('What else can I do?', 'X’nista’ nagħmel aktar?');
  }
  new MutationObserver(languageChanged).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  languageChanged();
  motion.addEventListener('change', () => { if (motion.matches) stopSequence(); });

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
