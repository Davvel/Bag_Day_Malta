(() => {
  const key = 'bag-day-supporter-heart-v1';
  const tierLength = 7 * 86400000;
  const tiers = ['', 'Bronze', 'Silver', 'Gold'];
  const $ = id => document.getElementById(id);
  const share = $('shareWithFamily');
  const heart = $('supporterHeart');
  const details = $('supporterDetails');
  const copyDialog = $('shareCopyDialog');
  let locality, sharePending = false, expiryTimer;
  let record = read();

  function read() {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function tierAt(now) {
    if (!Number.isInteger(record?.tier) || record.tier < 1 || record.tier > 3 ||
        !Number.isFinite(record.since)) return 0;
    return Math.max(0, record.tier - Math.floor(Math.max(0, now - record.since) / tierLength));
  }
  function refreshHeart(now = Date.now()) {
    clearTimeout(expiryTimer);
    const tier = tierAt(now);
    heart.hidden = !tier;
    if (!tier) {
      if (details.open) details.close();
      details.hidePopover?.();
      return;
    }
    heart.dataset.tier = tiers[tier].toLowerCase();
    heart.setAttribute('aria-label', tiers[tier] + ' supporter heart');
    $('supporterTier').textContent = tiers[tier] + ' supporter';
    const nextTransition = record.since + (record.tier - tier + 1) * tierLength;
    expiryTimer = setTimeout(refreshHeart, Math.min(tierLength, Math.max(1, nextTransition - now)));
  }
  function recordShare() {
    const now = Date.now();
    record = read() || record;
    record = {tier:Math.min(3, tierAt(now) + 1), since:now};
    try { localStorage.setItem(key, JSON.stringify(record)); } catch {}
    refreshHeart(now);
  }

  share.addEventListener('click', async () => {
    if (!locality || sharePending) return;
    sharePending = true;
    recordShare();
    const url = new URL('.', location.href);
    url.searchParams.set('locality', locality);
    const text = 'Which bag goes out next in ' + locality + '? Check Bag Day Malta:';
    const message = text + ' ' + url.href;
    const status = $('shareFamilyStatus');
    status.textContent = '';
    try {
      if (navigator.share) {
        try {
          await navigator.share({title:'Bag Day Malta', text, url:url.href});
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(message);
        status.textContent = 'Share message copied.';
      } catch {
        const field = $('shareCopyMessage');
        field.value = message;
        copyDialog.showModal();
        field.focus();
        field.select();
      }
    } finally { sharePending = false; }
  });
  $('closeShareCopy').onclick = () => copyDialog.close();
  heart.addEventListener('click', () => {
    refreshHeart();
    if (heart.hidden) return;
    if (details.togglePopover) details.togglePopover();
    else if (!details.open) details.showModal();
    heart.setAttribute('aria-expanded', String(details.open || Boolean(details.togglePopover && details.matches(':popover-open'))));
  });
  $('closeSupporterDetails').onclick = () => {
    if (details.hidePopover) details.hidePopover();
    else details.close();
    (heart.hidden ? share : heart).focus();
  };
  details.addEventListener('toggle', event => {
    heart.setAttribute('aria-expanded', String(event.newState === 'open'));
  });
  details.addEventListener('close', () => heart.setAttribute('aria-expanded', 'false'));
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    record = read();
    refreshHeart();
  });
  window.BAG_DAY_SHARING = {
    update(activeLocality) {
      locality = activeLocality;
      refreshHeart();
    }
  };
})();
