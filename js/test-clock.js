(() => {
  const storageKey = 'bag-day-test-clock-v1';
  const streakKey = 'bag-day-test-streak-v1';
  const ownerEmail = 'davvel@gmail.com';
  const clientUrl = new URL('../reuse/client.mjs?v=1.1.285', document.currentScript.src);
  const malteseClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Malta', dateStyle:'short', timeStyle:'medium'
  });
  const bannerDate = new Intl.DateTimeFormat('en-GB', {
    timeZone:'UTC', weekday:'short', day:'numeric', month:'short', year:'numeric',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  const wallTime = date => malteseClock.format(date).replace(' ', 'T');
  const realTime = () => wallTime(new Date());
  const read = () => {
    try { return sessionStorage.getItem(storageKey); } catch { return null; }
  };
  const validScenario = value => typeof value === 'string' && /^(?:[1-7]|missed)$/.test(value);
  const isRefreshStreak = preview => Number.isSafeInteger(preview?.refreshWeeks) && preview.refreshWeeks >= 0;
  const newPreviewId = previous => Math.max(Date.now(), (previous?.id ?? 0) + 1);
  function readStreak() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(streakKey));
      if (!Number.isSafeInteger(saved?.id)) return null;
      if (isRefreshStreak(saved)) return /^[0-7]$/.test(saved.scenario) ? saved : null;
      return validScenario(saved.scenario) ? saved : null;
    } catch { return null; }
  }
  function advanceStreak(preview) {
    const days = Number(preview.scenario) % 7 + 1;
    const next = {scenario:String(days), id:newPreviewId(preview), refreshWeeks:preview.refreshWeeks+Number(days===7)};
    try { sessionStorage.setItem(streakKey, JSON.stringify(next)); } catch { return preview; }
    return next;
  }
  function isValid(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
    const wall = Date.parse(value + ':00Z');
    return Number.isFinite(wall) && [1, 2].some(offset =>
      wallTime(new Date(wall - offset * 3600000)) === value + ':00'
    );
  }

  let allowed = false;
  let simulated = null;
  let streakPreview = null;
  let requestId = 0;
  let refreshPending;
  const section = document.querySelector('#testClockSettings');
  const banner = document.querySelector('#testClockBanner');
  const date = document.querySelector('#testClockDate');
  const time = document.querySelector('#testClockTime');
  const feedback = document.querySelector('#testClockFeedback');
  const activeIndicator = document.querySelector('#testClockActive');
  const settingsExit = document.querySelector('#testClockExit');
  const streakDay = document.querySelector('#testStreakDay');
  const streakReplay = document.querySelector('#replayTestStreak');
  const streakAdvance = document.querySelector('#advanceTestStreak');
  const streakFeedback = document.querySelector('#testStreakFeedback');
  let advanceOnLoad = Boolean(section && new URLSearchParams(location.search).get('panel')!=='settings' &&
    performance.getEntriesByType?.('navigation')?.[0]?.type==='reload' && isRefreshStreak(readStreak()));

  function paint() {
    const active = Boolean(simulated || streakPreview);
    banner.hidden = !active;
    if (activeIndicator) activeIndicator.hidden = !active;
    if (settingsExit) settingsExit.hidden = !active;
    const stamp = banner.querySelector('time');
    stamp.hidden = !simulated;
    stamp.textContent = simulated ? bannerDate.format(new Date(simulated + ':00Z')) + ' Malta time' : '';
    if (simulated) stamp.dateTime = simulated;
    else stamp.removeAttribute('datetime');
    const previewLabel = banner.querySelector('[data-test-streak]');
    const refreshStreak = isRefreshStreak(streakPreview);
    previewLabel.textContent = !streakPreview ? '' : streakPreview.scenario === 'missed'
      ? 'Streak preview · After a missed day'
      : (refreshStreak?'Refresh streak test':'Streak preview') + ' · Day ' + streakPreview.scenario + ' of 7';
    if (!section) return;
    section.hidden = !allowed;
    if (!allowed) return;
    const [day, clock] = (simulated || realTime()).split('T');
    date.value = day;
    time.value = clock.slice(0, 5);
    streakDay.value = refreshStreak ? '' : streakPreview?.scenario ?? '';
    streakDay.disabled = refreshStreak;
    streakAdvance.checked = refreshStreak;
    streakReplay.hidden = !streakPreview || refreshStreak;
    feedback.textContent = '';
  }
  function applyState(value, preview, repaint = false) {
    const clockChanged = value !== simulated;
    const streakChanged = preview?.id !== streakPreview?.id || preview?.scenario !== streakPreview?.scenario;
    simulated = value;
    streakPreview = preview;
    if (clockChanged || streakChanged || repaint) paint();
    if (clockChanged) window.dispatchEvent(new Event('bag-day-test-clock-changed'));
    if (streakChanged) window.dispatchEvent(new Event('bag-day-test-streak-changed'));
  }
  function exit() {
    advanceOnLoad = false;
    try { sessionStorage.removeItem(storageKey); sessionStorage.removeItem(streakKey); } catch {}
    if (streakFeedback) streakFeedback.hidden = true;
    applyState(null, null, true);
  }
  function refresh() {
    if (refreshPending) return refreshPending;
    const id = ++requestId;
    const checkingPreview = Boolean(read() || readStreak());
    refreshPending = (async () => {
      try {
        const {request} = await import(clientUrl);
        const account = await request('/reuse/me');
        if (id !== requestId) return;
        const wasAllowed = allowed;
        allowed = account.user?.email?.trim().toLowerCase() === ownerEmail;
        const saved = read();
        if (allowed) {
          let preview = readStreak();
          if (advanceOnLoad && isRefreshStreak(preview)) preview = advanceStreak(preview);
          advanceOnLoad = false;
          applyState(isValid(saved) ? saved : null, preview, !wasAllowed);
        } else exit();
      } catch (error) {
        if (id !== requestId) return;
        allowed = false;
        if (error.status === 401 || error.code === 'R17') exit();
        else applyState(null, null, true);
      }
    })().finally(() => {
      if (id !== requestId) return;
      refreshPending = null;
      if (checkingPreview) window.dispatchEvent(new Event('bag-day-test-streak-changed'));
    });
    return refreshPending;
  }

  function applySelection() {
    if (!allowed) return;
    const value = date.value + 'T' + time.value;
    if (!isValid(value)) {
      feedback.textContent = 'Choose a valid date and time in Europe/Malta.';
      return;
    }
    try { sessionStorage.setItem(storageKey, value); }
    catch {
      feedback.textContent = 'Test Mode needs session storage in this tab.';
      return;
    }
    applyState(value, streakPreview, true);
  }
  date?.addEventListener('change', applySelection);
  time?.addEventListener('change', applySelection);
  function previewStreak() {
    if (!allowed || isRefreshStreak(streakPreview)) return;
    const scenario = streakDay.value;
    const preview = validScenario(scenario) ? {scenario, id:newPreviewId(streakPreview)} : null;
    saveStreakPreview(preview, 'Close Settings to play this scenario.');
  }
  function saveStreakPreview(preview, instructions) {
    streakFeedback.hidden = false;
    try {
      if (preview) sessionStorage.setItem(streakKey, JSON.stringify(preview));
      else sessionStorage.removeItem(streakKey);
    } catch {
      paint();
      streakFeedback.textContent = 'Streak preview needs session storage in this tab.';
      return;
    }
    streakFeedback.textContent = preview ? instructions : 'Showing your real streak.';
    applyState(simulated, preview, true);
  }
  streakDay?.addEventListener('change', previewStreak);
  streakReplay?.addEventListener('click', previewStreak);
  streakAdvance?.addEventListener('change', () => {
    if (!allowed) return;
    const preview = streakAdvance.checked ? {scenario:'0',id:newPreviewId(streakPreview),refreshWeeks:0} : null;
    saveStreakPreview(preview, 'Close Settings and refresh Home to add a test day.');
  });
  for (const button of document.querySelectorAll('[data-exit-test-clock]')) {
    button.addEventListener('click', () => {
      exit();
      const next = button === settingsExit ? date : document.querySelector('#settingsButton, #toggleSettings');
      next?.focus({preventScroll:true});
    });
  }
  function accountChanged(event) {
    ++requestId;
    refreshPending = null;
    if (event.detail?.signed_in === false) {
      allowed = false;
      exit();
    } else refresh();
  }
  window.addEventListener('bag-day-account-changed', accountChanged);
  window.addEventListener('storage', event => {
    if (event.key === 'bag-day-account-refresh') accountChanged(event);
  });
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (allowed || read() || readStreak())) refresh();
  });
  window.BAG_DAY_TEST_CLOCK = Object.freeze({
    now: () => simulated ? simulated + ':00' : realTime(),
    get active() { return Boolean(simulated); },
    get streakPreview() { return streakPreview; },
    get checkingSimulation() { return Boolean(refreshPending && (read() || readStreak())); },
    ready: section || read() || readStreak() ? refresh() : Promise.resolve()
  });
})();
