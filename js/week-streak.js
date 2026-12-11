(() => {
  const $ = id => document.getElementById(id);
  const button = $('homeStreak');
  const dialog = $('weekStreakDialog');
  const title = $('weekStreakTitle').textContent;
  const message = $('weekStreakMessage');
  const confetti = $('weekConfetti');
  const sparks = $('weekSparks');
  const landingTime = 150;
  const reboundTime = 100;
  const rollTime = 850;
  const previewPlaybackKey = 'bag-day-test-streak-played-v1';
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const sweep = 360 / 7;
  function ringPoint(radius, angle) {
    const radians = (angle - 90) * Math.PI / 180;
    return [50 + radius * Math.cos(radians), 50 + radius * Math.sin(radians)];
  }
  const ring = (node, radius, inset, thickness = 0) => {
    const svg = node.querySelector('svg');
    const arc = (r, to, direction) => ' A ' + r + ' ' + r + ' 0 0 ' + direction + ' ' + ringPoint(r,to).join(' ');
    const segments = Array.from({length:7}, (_, index) => {
      const start = index * sweep + inset;
      const end = (index + 1) * sweep - inset;
      const path = document.createElementNS(svg.namespaceURI, 'path');
      const outer = radius + thickness / 2;
      const inner = radius - thickness / 2;
      const edge = 'M ' + ringPoint(outer,start).join(' ') + arc(outer,end,1);
      path.setAttribute('d', thickness ? edge + ' L ' + ringPoint(inner,end).join(' ') + arc(inner,start,0) + ' Z' : edge);
      if (thickness) path.classList.add('week-wedge');
      svg.append(path);
      return path;
    });
    return {node, segments, number:node.querySelector('strong')};
  };
  const mini = ring($('homeWeekRing'), 43, 5);
  const largeRadius = 40.5;
  const large = ring($('detailWeekRing'), largeRadius, 3.5, 15.75);
  const flights = document.createElementNS(large.segments[0].namespaceURI, 'g');
  large.node.querySelector('svg').append(flights);
  let state, playedPreview, pendingCelebration, openTimer, dismissTimer, celebrationRunning, sequence = 0;

  function previewPlayed(id) {
    if (playedPreview === id) return true;
    try { return sessionStorage.getItem(previewPlaybackKey) === String(id); } catch { return false; }
  }
  function rememberPreview(id) {
    playedPreview = id;
    try { sessionStorage.setItem(previewPlaybackKey, String(id)); } catch {}
  }

  function draw(target, days, weeks) {
    target.segments.forEach((segment, index) => segment.classList.toggle('filled', index < days));
    target.number.textContent = weeks;
  }
  function drawMini() {
    const waitingForReward = !reducedMotion() && (pendingCelebration || celebrationRunning);
    draw(mini, state.days, state.weeks - Number(Boolean(waitingForReward)));
  }
  const pointLabel = weeks => weeks === 1 ? 'Week Point' : 'Week Points';
  function showProgress() {
    draw(large, state.days, state.weeks);
    large.node.setAttribute('aria-label', state.weeks + ' ' + pointLabel(state.weeks) + ', day ' + state.days + ' of 7');
    message.textContent = state.days === 7
      ? 'Well done! You used Bag Day seven days in a row and earned 1 Week Point!' : '';
  }
  function cueProgress() {
    if (state.days===7) {
      large.node.classList.add('week-complete');
      return;
    }
    const next = large.segments[state.days];
    next.classList.add('next-wedge');
    if (!reducedMotion()) {
      next.animate([
        {transform:'rotate(0)'},
        {transform:'rotate(-2.5deg)',offset:.28},
        {transform:'rotate(2.5deg)',offset:.6},
        {transform:'rotate(0)'}
      ], {duration:520,easing:'ease-in-out'});
    }
  }
  function animateMini({days, fadedDays}) {
    if (reducedMotion()) return;
    if (fadedDays > 1) {
      const green = getComputedStyle(mini.segments[0]).stroke;
      for (const segment of mini.segments.slice(1, fadedDays)) {
        segment.animate([{stroke:green},{stroke:getComputedStyle(segment).stroke}], {duration:520, easing:'ease-out'});
      }
    }
    mini.segments[days - 1].animate([{opacity:1},{opacity:.26},{opacity:1},{opacity:.4},{opacity:1}], {duration:480});
  }
  function celebrateWithConfetti() {
    confetti.replaceChildren();
    const colours = ['#52d39f','#f3c55c','#7edcff','#f994ad','#b4a1f7'];
    for (let index = 0; index < 56; index++) {
      const fleck = document.createElement('span');
      const direction = index * 2.39996; // Spread pieces evenly without random placement.
      const reach = 95 + (index * 37 % 105);
      const x = Math.cos(direction) * reach;
      const y = Math.sin(direction) * reach * .6;
      const fall = dialog.clientHeight * .48 + 12 + index % 5 * 8 + y * .16;
      fleck.style.setProperty('--colour', colours[index % colours.length]);
      fleck.style.setProperty('--drift-x', x + 'px');
      fleck.style.setProperty('--burst-y', y + 'px');
      fleck.style.setProperty('--drift-y', (y + (fall - y) * .55) + 'px');
      fleck.style.setProperty('--fall-y', fall + 'px');
      fleck.style.setProperty('--turn', (index % 2 ? '-' : '') + (160 + index * 19) + 'deg');
      fleck.style.animationDelay = (index % 5 * 24) + 'ms';
      confetti.append(fleck);
    }
  }
  function sparkAt(index) {
    const [x,y] = ringPoint(largeRadius, (index + .5) * sweep);
    const burst = document.createElement('span');
    burst.className = 'week-impact';
    burst.style.left = x + '%';
    burst.style.top = y + '%';
    const outward = Math.atan2(y - 50, x - 50);
    for (let index = 0; index < 5; index++) {
      const spark = document.createElement('span');
      const direction = outward + (index - 2) * .67;
      spark.style.setProperty('--spark-x', Math.cos(direction) * (14 + index * 4) + 'px');
      spark.style.setProperty('--spark-y', Math.sin(direction) * (14 + index * 4) + 'px');
      burst.append(spark);
    }
    burst.addEventListener('animationend', () => burst.remove(), {once:true});
    sparks.append(burst);
  }
  function rollNumber(weeks) {
    const incoming = document.createElement('strong');
    incoming.textContent = weeks;
    large.number.after(incoming);
    const timing = {duration:rollTime, easing:'cubic-bezier(.25,.65,.25,1)', fill:'both'};
    large.number.animate([{transform:'translateY(0)'},{transform:'translateY(-110%)'}], timing);
    incoming.animate([{transform:'translateY(110%)'},{transform:'translateY(0)'}], timing);
  }
  function clearEffects() {
    flights.replaceChildren();
    sparks.replaceChildren();
    confetti.replaceChildren();
    large.node.classList.remove('week-complete');
    for (const segment of large.segments) segment.classList.remove('next-wedge');
    large.number.nextElementSibling?.remove();
    for (const element of [large.node,large.number,...large.segments]) {
      for (const animation of element.getAnimations()) animation.cancel();
    }
  }
  async function celebrate() {
    celebrationRunning = true;
    const current = ++sequence;
    draw(large, 0, state.weeks - 1);
    large.node.setAttribute('aria-label', 'Completing day seven');
    message.textContent = 'You completed the week!';
    for (const [index, segment] of large.segments.entries()) {
      if (current !== sequence) return;
      const incoming = segment.cloneNode();
      incoming.classList.add('filled');
      flights.append(incoming);
      incoming.animate([
        {transform:'rotate(-10deg) scale(1.36)',opacity:.35},
        {transform:'rotate(0) scale(1)',opacity:1}
      ], {duration:landingTime,easing:'cubic-bezier(.5,.05,.85,.5)',fill:'both'});
      await wait(landingTime);
      if (current !== sequence) return;
      incoming.remove();
      segment.classList.add('filled');
      sparkAt(index);
      segment.animate([
        {transform:'scale(.96)'},
        {transform:'scale(1.05)',offset:.52},
        {transform:'scale(1)'}
      ], {duration:reboundTime+60,easing:'ease-out'});
      await wait(reboundTime);
    }
    large.node.animate([{transform:'scale(1)'},{transform:'scale(1.07)',filter:'drop-shadow(0 0 14px #4de59d)'},{transform:'scale(1)'}], {duration:560,easing:'ease-out'});
    celebrateWithConfetti();
    rollNumber(state.weeks);
    await wait(rollTime);
    if (current !== sequence) return;
    large.number.nextElementSibling?.remove();
    for (const animation of large.number.getAnimations()) animation.cancel();
    celebrationRunning = false;
    drawMini();
    showProgress();
  }

  function open(earned = false) {
    if (!state || dialog.open) return;
    pendingCelebration = null;
    dialog.showModal();
    dismissTimer = setTimeout(dismiss, 10000);
    let play = false;
    if (earned) {
      if (state.previewId === undefined) play = window.BAG_DAY_STREAK.claimCelebration();
      else if (!previewPlayed(state.previewId)) {
        rememberPreview(state.previewId);
        play = true;
      }
    }
    if (play && !reducedMotion()) void celebrate();
    else { drawMini(); showProgress(); cueProgress(); }
    window.BAG_DAY_BACK?.sync();
  }
  function restoreFocus() {
    if (!button.closest('[inert]')) button.focus({preventScroll:true});
  }
  async function dismiss() {
    if (!dialog.open || dialog.hasAttribute('data-dismissing')) return;
    clearTimeout(dismissTimer);
    if (!reducedMotion()) {
      dialog.setAttribute('data-dismissing', '');
      const fade = dialog.getAnimations().find(animation => animation.animationName === 'week-dismiss');
      if (fade) {
        const duration = fade.effect.getComputedTiming().endTime;
        await Promise.race([fade.finished.catch(() => {}),wait(duration + 60)]);
      }
    }
    sequence++;
    celebrationRunning = false;
    drawMini();
    clearEffects();
    dialog.close();
    dialog.removeAttribute('data-dismissing');
    restoreFocus();
  }
  function scheduleCelebration() {
    if (!pendingCelebration || openTimer || document.hidden || !button.getClientRects().length ||
        button.closest('[inert]') || document.querySelector('dialog[open]')) return;
    openTimer = setTimeout(() => {
      openTimer = null;
      if (pendingCelebration && !document.hidden && !button.closest('[inert]') &&
          !document.querySelector('dialog[open]')) open(true);
    }, reducedMotion() ? 0 : 510);
  }

  button.onclick = () => open(Boolean(pendingCelebration));
  dialog.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); void dismiss(); });
  dialog.addEventListener('close', () => window.BAG_DAY_BACK?.sync());
  window.BAG_DAY_BACK?.register('weekStreak',{isOpen:()=>dialog.open,close:dismiss});
  document.addEventListener('close', scheduleCelebration, true);

  window.BAG_DAY_WEEK_STREAK = {
    update(canVisit) {
      const test = window.BAG_DAY_TEST_CLOCK;
      if (test?.checkingSimulation) return;
      const preview = test?.streakPreview;
      const streak = window.BAG_DAY_STREAK;
      let next = canVisit && !preview && !test?.active ? streak.visit() : streak.snapshot();
      if (preview) {
        const days = preview.scenario === 'missed' ? 1 : Number(preview.scenario);
        const play = canVisit && days>0 && !previewPlayed(preview.id);
        if (play && days!==7) rememberPreview(preview.id);
        next = {days,weeks:preview.refreshWeeks??(next.weeks+Number(days===7)),creditedToday:play&&(!pendingCelebration||state?.previewId!==preview.id),
          celebrationPending:play&&days===7,fadedDays:preview.scenario==='missed'?5:0};
      }
      const displayChanged = !state || state.days !== next.days || state.weeks !== next.weeks || state.previewId !== preview?.id;
      if (displayChanged) {
        pendingCelebration = null;
        celebrationRunning = false;
        if (dialog.open) { sequence++; clearEffects(); }
      }
      state = {...next,previewId:preview?.id};
      if (canVisit) pendingCelebration = Boolean(next.celebrationPending && (preview || !test?.active));
      drawMini();
      button.setAttribute('aria-label', title + ': ' + state.weeks + ' ' + pointLabel(state.weeks) + ', day ' + state.days + ' of 7');
      if (dialog.open && displayChanged) showProgress();
      if (next.creditedToday) animateMini(next);
      if (canVisit) scheduleCelebration();
    }
  };
})();
