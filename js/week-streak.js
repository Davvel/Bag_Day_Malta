(() => {
  const $ = id => document.getElementById(id);
  const button = $('homeStreak');
  const dialog = $('weekStreakDialog');
  const message = $('weekStreakMessage');
  const points = $('weekStreakPoints');
  const confetti = $('weekConfetti');
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const ring = node => {
    const svg = node.querySelector('svg');
    const circle = angle => {
      const radians = (angle - 90) * Math.PI / 180;
      return (50 + 43 * Math.cos(radians)) + ' ' + (50 + 43 * Math.sin(radians));
    };
    const segments = Array.from({length:7}, (_, index) => {
      const start = index * 360 / 7;
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', 'M ' + circle(start + 5) + ' A 43 43 0 0 1 ' + circle(start + 360 / 7 - 5));
      svg.append(path);
      return path;
    });
    return {node, segments, number:node.querySelector('strong')};
  };
  const mini = ring($('homeWeekRing'));
  const large = ring($('detailWeekRing'));
  let state, playedPreview, pendingCelebration, openTimer, celebrationRunning, sequence = 0;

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
    points.textContent = pointLabel(state.weeks);
    large.node.setAttribute('aria-label', state.weeks + ' ' + pointLabel(state.weeks) + ', day ' + state.days + ' of 7');
    message.textContent = state.days === 7
      ? 'Well done! You used Bag Day seven days in a row and earned 1 Week Point!'
      : state.days + ' of 7 days. ' + (state.days === 6 ? 'Come back tomorrow to earn a Week Point!' : (7 - state.days) + ' to go until your next Week Point.');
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
    const colours = ['#52d39f','#f3c55c','#7edcff','#f994ad'];
    for (let index = 0; index < 24; index++) {
      const fleck = document.createElement('span');
      fleck.style.setProperty('--colour', colours[index % colours.length]);
      fleck.style.setProperty('--start', (index * 37 % 97) + '%');
      fleck.style.setProperty('--drift', (index * 29 % 144 - 72) + 'px');
      fleck.style.setProperty('--turn', (index % 2 ? '-' : '') + (160 + index * 19) + 'deg');
      fleck.style.animationDelay = (index % 8 * 35) + 'ms';
      confetti.append(fleck);
    }
  }
  async function celebrate() {
    celebrationRunning = true;
    const current = ++sequence;
    draw(large, 0, state.weeks - 1);
    points.textContent = pointLabel(state.weeks - 1);
    large.node.setAttribute('aria-label', 'Completing day seven');
    message.textContent = 'You completed the week!';
    for (const segment of large.segments) {
      if (current !== sequence) return;
      segment.classList.add('filled');
      segment.animate([
        {transform:'rotate(-16deg) scale(1.19)',opacity:.25},
        {transform:'rotate(2deg) scale(.96)',opacity:1,offset:.74},
        {transform:'rotate(0) scale(1)',opacity:1}
      ], {duration:300,easing:'ease-out'});
      await wait(95);
    }
    await wait(205);
    if (current !== sequence) return;
    celebrationRunning = false;
    drawMini();
    showProgress();
    large.node.animate([{transform:'scale(1)'},{transform:'scale(1.08)',filter:'drop-shadow(0 0 14px #4de59d)'},{transform:'scale(1)'}], {duration:420,easing:'ease-out'});
    celebrateWithConfetti();
  }

  function open(earned = false) {
    if (!state || dialog.open) return;
    pendingCelebration = null;
    showProgress();
    if (earned && !reducedMotion()) void celebrate();
    dialog.showModal();
    window.BAG_DAY_BACK?.sync();
  }
  function restoreFocus() {
    if (!button.closest('[inert]')) button.focus({preventScroll:true});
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
  $('closeWeekStreak').onclick = () => { dialog.close(); restoreFocus(); };
  dialog.addEventListener('close', () => {
    sequence++;
    celebrationRunning = false;
    drawMini();
    confetti.replaceChildren();
    restoreFocus();
    window.BAG_DAY_BACK?.sync();
  });
  window.BAG_DAY_BACK?.register('weekStreak',{isOpen:()=>dialog.open,close:()=>dialog.close()});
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
        const play = canVisit && preview.id !== playedPreview;
        if (play) playedPreview = preview.id;
        next = {days,weeks:next.weeks+Number(days===7),creditedToday:play,earnedWeek:play&&days===7,fadedDays:preview.scenario==='missed'?5:0};
      }
      const displayChanged = !state || state.days !== next.days || state.weeks !== next.weeks || state.previewId !== preview?.id;
      if (displayChanged) {
        pendingCelebration = null;
        celebrationRunning = false;
        if (dialog.open) { sequence++; confetti.replaceChildren(); }
      }
      state = {...next,previewId:preview?.id};
      if (next.earnedWeek) pendingCelebration = true;
      drawMini();
      button.setAttribute('aria-label', 'Bag Day streak: ' + state.weeks + ' ' + pointLabel(state.weeks) + ', day ' + state.days + ' of 7');
      if (dialog.open && displayChanged) showProgress();
      if (next.creditedToday) animateMini(next);
      if (canVisit) scheduleCelebration();
    }
  };
})();
