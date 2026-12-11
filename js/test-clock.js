(() => {
  const storageKey = 'bag-day-test-clock-v1';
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
  function isValid(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
    const wall = Date.parse(value + ':00Z');
    return Number.isFinite(wall) && [1, 2].some(offset =>
      wallTime(new Date(wall - offset * 3600000)) === value + ':00'
    );
  }

  let allowed = false;
  let simulated = null;
  let requestId = 0;
  let refreshPending;
  const section = document.querySelector('#testClockSettings');
  const banner = document.querySelector('#testClockBanner');
  const date = document.querySelector('#testClockDate');
  const time = document.querySelector('#testClockTime');
  const feedback = document.querySelector('#testClockFeedback');
  const activeIndicator = document.querySelector('#testClockActive');
  const settingsExit = document.querySelector('#testClockExit');

  function paint() {
    banner.hidden = !simulated;
    const stamp = banner.querySelector('time');
    stamp.textContent = simulated ? bannerDate.format(new Date(simulated + ':00Z')) + ' Malta time' : '';
    if (simulated) stamp.dateTime = simulated;
    else stamp.removeAttribute('datetime');
    if (!section) return;
    section.hidden = !allowed;
    if (!allowed) return;
    const [day, clock] = (simulated || realTime()).split('T');
    date.value = day;
    time.value = clock.slice(0, 5);
    feedback.textContent = '';
  }
  function setTime(value, repaint = false) {
    const changed = value !== simulated;
    simulated = value;
    if (activeIndicator) activeIndicator.hidden = !simulated;
    if (settingsExit) settingsExit.hidden = !simulated;
    if (changed || repaint) paint();
    if (changed) window.dispatchEvent(new Event('bag-day-test-clock-changed'));
  }
  function exit() {
    try { sessionStorage.removeItem(storageKey); } catch {}
    setTime(null, true);
  }
  function refresh() {
    if (refreshPending) return refreshPending;
    const id = ++requestId;
    refreshPending = (async () => {
      try {
        const {request} = await import(clientUrl);
        const account = await request('/reuse/me');
        if (id !== requestId) return;
        const wasAllowed = allowed;
        allowed = account.user?.email?.trim().toLowerCase() === ownerEmail;
        const saved = read();
        if (allowed && isValid(saved)) setTime(saved, !wasAllowed);
        else if (allowed && !saved) setTime(null, !wasAllowed);
        else exit();
      } catch (error) {
        if (id !== requestId) return;
        allowed = false;
        if (error.status === 401 || error.code === 'R17') exit();
        else setTime(null, true);
      }
    })().finally(() => { if (id === requestId) refreshPending = null; });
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
    setTime(value, true);
  }
  date?.addEventListener('change', applySelection);
  time?.addEventListener('change', applySelection);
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
    if (!document.hidden && (allowed || read())) refresh();
  });
  window.BAG_DAY_TEST_CLOCK = Object.freeze({
    now: () => simulated ? simulated + ':00' : realTime(),
    get active() { return Boolean(simulated); },
    ready: section || read() ? refresh() : Promise.resolve()
  });
})();
