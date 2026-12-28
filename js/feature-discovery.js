import {icon as noticeboardIcon, sections} from '../noticeboard/shared.mjs?v=1.1.252';

(() => {
  'use strict';
  const headerTrigger = document.querySelector('#featureDiscoveryButton');
  let opener = headerTrigger;
  const dialog = document.querySelector('#featureDiscovery');
  const list = dialog.querySelector('ul');
  const close = dialog.querySelector('.bag-close');
  const localityName = document.querySelector('#localityName');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const menuDuration = 225;
  const catalogue = [
    ['reuse', 'Give or sell an unused item', 'Agħti jew bigħ oġġett li m’għadekx tuża', 'reuse/'],
    ['report', 'Report a problem in {locality}', 'Irrapporta problema f’{locality}'],
    ['mass', 'Look for the next Mass', 'Fittex il-quddiesa li jmiss', 'mass/'],
    ['police', 'Read the Police Notice Board', 'Aqra l-Bord tal-Avviżi tal-Pulizija'],
    ['church', 'Read the Church Notice Board', 'Aqra l-Bord tal-Avviżi tal-Knisja'],
    ['council', 'Read the Local Council Notice Board', 'Aqra l-Bord tal-Avviżi tal-Kunsill Lokali'],
    ['roadshow', 'Find where to drop off oil and paint', 'Sib fejn tista’ twassal iż-żejt u ż-żebgħa'],
    ['bulky', 'Get rid of bulky items', 'Neħħi l-oġġetti goffi'],
    ['game', 'Play the Sorting Game', 'Ilgħab il-Logħba tas-Separazzjoni']
  ];
  const shortcutSelectors = {
    roadshow: '#roadshowModeButton',
    bulky: '#councilPanel .council-bulky',
    game: '#gameModeButton'
  };
  function getShortcut(id) {
    const selector = shortcutSelectors[id];
    const shortcut = selector && document.querySelector(selector);
    return shortcut && !shortcut.closest('[hidden]') && !shortcut.disabled ? shortcut : null;
  }
  const churchIcon = '<path d="M3 21h18M5 21V11l7-5 7 5v10M9 21v-5a3 3 0 0 1 6 0v5M12 2v4M10 3.5h4"/>';
  const icons = {
    reuse: '<path d="M5 9a7 7 0 0 1 12-2l3 3m0-5v5h-5M19 15a7 7 0 0 1-12 2l-3-3m0 5v-5h5"/>',
    report: '<path d="M5 21V4m0 1c6-5 8 4 14 0v10c-6 4-8-5-14 0"/>',
    mass: churchIcon,
    church: churchIcon,
    council: '<path d="m16 5 3-.8a1 1 0 0 1 1.2.8L23 17a1 1 0 0 1-.8 1.2l-5.9 1.4"/><path d="m8 5-3-.6a1 1 0 0 0-1.2.8L1 18a1 1 0 0 0 .8 1.2l12 2.5a1 1 0 0 0 1.2-.8l2.8-12.8a1 1 0 0 0-.8-1.2L14 6.3M6 9l8 1.7M5.5 12l8 1.7M5 15l8 1.7m-3-11-1 2m.4-4.5 2-1.4 3 1.4-1.3 2.8-3.1-1z"/>',
    roadshow: '<path d="M2 5h12v12H2zM14 9h4l4 4v4h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    bulky: '<path d="M5 12V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M5 18v2m14-2v2"/><path d="M5 12a2 2 0 1 0-3 2v4h20v-4a2 2 0 1 0-4-1H6z"/>',
    game: '<path d="M7 7h10c3 0 5 4 5 8 0 3-2 4-4 2l-2-2H8l-2 2c-2 2-4 1-4-2 0-4 2-8 5-8zM7 9v4m-2-2h4m7 0h.1m3 1h.1"/>'
  };
  const translate = (en, mt) => document.documentElement.lang === 'mt' ? mt : en;
  const locality = () => localityName.textContent.trim();
  let glow;
  let glowTimer;
  let generation = 0;
  let idleTimer;
  let wiggled = false;
  let transition;
  let closing = false;
  let followHighlights = true;

  function destination(id, fallback, place, name) {
    if (fallback) return {href: fallback};
    if (shortcutSelectors[id]) {
      const shortcut = getShortcut(id);
      if (shortcut?.href) return {href: shortcut.href, target: shortcut.target, rel: shortcut.rel};
      if (shortcut) return {action: true};
      return {reason: translate('Unavailable in your locality', 'Mhux disponibbli fil-lokalità tiegħek')};
    }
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
      const checking = loading && !fallback && !shortcutSelectors[id];
      const {href, action, target, rel, reason} = checking
        ? {reason: translate('Checking availability…', 'Qed niċċekkjaw id-disponibbiltà…')}
        : destination(id, fallback, place, name);
      const row = document.createElement(href ? 'a' : action ? 'button' : 'span');
      row.className = 'discovery-row';
      row.dataset.discoveryService = id;
      if (href) {
        row.href = href;
        if (target) { row.target = target; row.rel = rel; }
      } else if (action) row.type = 'button';
      else row.setAttribute('aria-disabled', 'true');
      const icon = document.createElement('span');
      icon.className = 'discovery-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = id === 'police' ? noticeboardIcon(sections.police.icon) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + icons[id] + '</svg>';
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
      if (focusId === id) (href || action ? row : close).focus();
    }
  }

  function stopSequence() {
    clearTimeout(glowTimer);
    glow?.cancel();
  }

  function startSequence(delay = menuDuration + 10) {
    stopSequence();
    const rows = [...list.querySelectorAll('.discovery-row:not([aria-disabled])')];
    if (!rows.length || !dialog.open || closing || motion.matches || document.hidden) return;
    const duration = 1200;
    const tint = getComputedStyle(dialog).getPropertyValue('--discovery-glow').trim();

    function highlight(index) {
      if (!dialog.open || closing || motion.matches || document.hidden) return;
      if (index === rows.length) {
        if (followHighlights) dialog.scrollTo({top: 0, behavior: 'smooth'});
        glowTimer = setTimeout(() => highlight(0), 212.5);
        return;
      }

      const row = rows[index];
      if (followHighlights) {
        const bounds = row.getBoundingClientRect();
        const viewport = dialog.getBoundingClientRect();
        if (bounds.bottom > viewport.bottom - 12) {
          dialog.scrollBy({top: bounds.bottom - viewport.bottom + 16, behavior: 'smooth'});
        }
      }
      const edge = `inset 0 0 0 1px ${tint}, inset 0 0 14px ${tint}`;
      const clear = 'inset 0 0 0 1px transparent, inset 0 0 14px transparent';
      const resting = {boxShadow: clear, backgroundColor: 'var(--surface)', transform: 'scale(1)'};
      const highlighted = {boxShadow: edge, backgroundColor: 'var(--discovery-wash)', transform: 'scale(1.05)'};
      glow = row.animate([
        resting,
        {...highlighted, offset: 0.5},
        resting
      ], {duration, easing: 'ease-in-out'});
      glowTimer = setTimeout(() => highlight(index + 1), duration + (index === rows.length - 1 ? 225 : 50));
    }

    glowTimer = setTimeout(() => highlight(0), delay);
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
    startSequence(animate ? menuDuration + 10 : 0);
  }

  function genie(direction) {
    transition?.cancel();
    const from = (opener.isConnected ? opener : headerTrigger).getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    transition = dialog.animate([
      {transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.25, borderRadius: '40%'},
      {transform: `translate(${x * .35}px, ${y * .28}px) scale(.8, .83)`, opacity: 0.96, offset: 0.62},
      {transform: 'none', opacity: 1}
    ], {duration: menuDuration, direction, fill: 'both', easing: 'cubic-bezier(.2,.7,.25,1)'});
    return transition;
  }

  async function dismiss(href, action) {
    if (closing || !dialog.open) return;
    closing = true;
    stopSequence();
    if (!motion.matches) {
      try { await genie('reverse').finished; } catch {}
    }
    if (action) dialog.addEventListener('close', action, {once: true});
    dialog.close();
    if (href) location.assign(href);
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('#featureDiscoveryButton, #sundayDiscoveryButton');
    if (!trigger) return;
    if (dialog.open || closing) return;
    opener = trigger;
    dialog.querySelector('h2').textContent = translate('Discover BagDayMalta', 'Skopri BagDayMalta');
    dialog.querySelector('p').textContent = translate('What would you like to do today?', 'X’tixtieq tagħmel illum?');
    close.setAttribute('aria-label', translate('Close discovery menu', 'Agħlaq il-menu'));
    dialog.showModal();
    followHighlights = true;
    dialog.scrollTop = 0;
    trigger.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('discovery-open');
    close.focus();
    if (!motion.matches) {
      trigger.firstElementChild.animate([{transform:'rotate(-16deg)'}, {transform:'rotate(12deg)'}, {transform:'none'}], 150);
    }
    refresh(true);
    if (!motion.matches) genie('normal');
  });

  list.addEventListener('click', async event => {
    const link = event.target.closest('a, button');
    if (!link) return;
    if (link.target === '_blank') { dismiss(); return; }
    if (link.href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    if (closing) return;
    const id = link.dataset.discoveryService;
    if (link.tagName === 'BUTTON') {
      dismiss(null, () => getShortcut(id)?.click());
      return;
    }
    if (id === 'mass' || id === 'reuse') { dismiss(link.href); return; }
    const name = locality();
    const ticket = generation;
    let place;
    try { place = await window.BAG_DAY_CONCERNS?.getLocality(name); } catch {}
    if (!dialog.open || closing || ticket !== generation) return;
    const {href} = destination(id, null, place, name);
    if (!href) { render(place); startSequence(); return; }
    dismiss(href);
  });
  close.addEventListener('click', () => dismiss());
  for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
    dialog.addEventListener(event, () => { followHighlights = false; }, {passive: true});
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => {
    ++generation;
    transition?.cancel();
    closing = false;
    stopSequence();
    opener.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('discovery-open');
    (opener.isConnected ? opener : headerTrigger).focus({preventScroll: true});
    scheduleWiggle();
  });
  new MutationObserver(() => { if (dialog.open) refresh(); })
    .observe(localityName, {childList: true, subtree: true, characterData: true});

  function languageChanged() {
    const label = translate('What else can I do?', 'X’nista’ nagħmel aktar?');
    headerTrigger.setAttribute('aria-label', label);
    headerTrigger.title = label;
    const sundayLabel = document.querySelector('#sundayDiscoveryButton span');
    if (sundayLabel) sundayLabel.textContent = label;
  }
  new MutationObserver(languageChanged).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  languageChanged();
  motion.addEventListener('change', () => {
    if (motion.matches) {
      transition?.cancel();
      stopSequence();
    } else if (dialog.open) startSequence();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSequence();
    else if (dialog.open) {
      if (followHighlights) dialog.scrollTop = 0;
      startSequence();
    }
  });

  function scheduleWiggle() {
    clearTimeout(idleTimer);
    if (wiggled) return;
    idleTimer = setTimeout(() => {
      if (motion.matches || document.hidden || dialog.open || document.querySelector('.overlay:not([hidden]), #gameModeLayer:not([hidden])')) return;
      const bounds = headerTrigger.getBoundingClientRect();
      if (!bounds.height || bounds.top >= innerHeight || bounds.bottom <= 0) return;
      wiggled = true;
      headerTrigger.firstElementChild.animate([
        {transform: 'rotate(0)'}, {transform: 'rotate(-10deg)'}, {transform: 'rotate(9deg)'}, {transform: 'rotate(0)'}
      ], {duration: 200, easing: 'ease-in-out'});
    }, 5000);
  }
  for (const event of ['pointermove', 'pointerdown', 'keydown', 'scroll']) {
    window.addEventListener(event, scheduleWiggle, {passive: true});
  }
  document.addEventListener('visibilitychange', scheduleWiggle);
  scheduleWiggle();
})();
