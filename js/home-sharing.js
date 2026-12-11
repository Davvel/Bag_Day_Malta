(() => {
  const $ = id => document.getElementById(id);
  const share = $('shareWithFamily');
  const copyDialog = $('shareCopyDialog');
  const label = $('shareActionLabel');
  let locality, sharePending = false, copiedTimer;

  share.addEventListener('click', async () => {
    if (!locality || sharePending) return;
    sharePending = true;
    const url = new URL('.', location.href);
    url.searchParams.set('locality', locality);
    const text = 'Which bag goes out next in ' + locality + '? Check Bag Day Malta:';
    const message = text + ' ' + url.href;
    const status = $('shareFamilyStatus');
    status.textContent = '';
    clearTimeout(copiedTimer);
    label.textContent = 'Share';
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
        label.textContent = 'Copied';
        copiedTimer = setTimeout(() => { label.textContent = 'Share'; }, 2500);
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
  window.BAG_DAY_SHARING = {
    update(activeLocality) { locality = activeLocality; }
  };
})();
