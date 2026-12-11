(() => {
  const key = 'bag-day-week-streak-v1';
  const dateFormat = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Malta', year:'numeric', month:'2-digit', day:'2-digit'
  });
  const calendarDay = value => Date.parse(value + 'T12:00:00Z') / 86400000;
  let memory = {weeks:0, days:0, lastDay:null};
  let memoryOnly = false;

  function read() {
    if (memoryOnly) return memory;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return Number.isSafeInteger(saved?.weeks) && saved.weeks >= 0 &&
        Number.isInteger(saved.days) && saved.days >= 1 && saved.days <= 7 &&
        typeof saved.lastDay === 'string' && Number.isFinite(calendarDay(saved.lastDay)) ? saved : memory;
    } catch { return memory; }
  }
  function write(record) {
    memory = record;
    try { localStorage.setItem(key, JSON.stringify(record)); }
    catch { memoryOnly = true; }
  }

  function snapshot(date = new Date()) {
    const record = read();
    const gap = calendarDay(dateFormat.format(date)) - calendarDay(record.lastDay);
    const days = gap > 1 || (gap === 1 && record.days === 7) ? 0 : record.days;
    return {...record, days};
  }

  function visit(date = new Date()) {
    const today = dateFormat.format(date);
    const record = read();
    if (record.lastDay && today <= record.lastDay) {
      return {...record, celebrationPending:today===record.lastDay&&record.celebrationPending===true};
    }
    const missed = record.lastDay && calendarDay(today) - calendarDay(record.lastDay) > 1;
    const days = !missed && record.days < 7 ? record.days + 1 : 1;
    const earnedWeek = days === 7;
    const updated = {weeks:record.weeks + Number(earnedWeek), days, lastDay:today, celebrationPending:earnedWeek};
    write(updated);
    return {...updated, creditedToday:true, fadedDays:missed ? record.days : 0};
  }

  function claimCelebration(date = new Date()) {
    const record = read();
    if (record.days!==7 || record.lastDay!==dateFormat.format(date) || record.celebrationPending!==true) return false;
    write({...record, celebrationPending:false});
    return true;
  }
  window.BAG_DAY_STREAK = {snapshot, visit, claimCelebration};
})();
