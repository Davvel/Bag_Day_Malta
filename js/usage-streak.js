(() => {
  const key = 'bag-day-week-streak-v1';
  const dateFormat = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Malta', year:'numeric', month:'2-digit', day:'2-digit'
  });
  const calendarDay = value => Date.parse(value + 'T12:00:00Z') / 86400000;
  let memory = {weeks:0, days:0, lastDay:null};

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return Number.isSafeInteger(saved?.weeks) && saved.weeks >= 0 &&
        Number.isInteger(saved.days) && saved.days >= 1 && saved.days <= 7 &&
        typeof saved.lastDay === 'string' && Number.isFinite(calendarDay(saved.lastDay)) ? saved : memory;
    } catch { return memory; }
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
    if (record.lastDay && today <= record.lastDay) return record;
    const missed = record.lastDay && calendarDay(today) - calendarDay(record.lastDay) > 1;
    const days = !missed && record.days < 7 ? record.days + 1 : 1;
    const earnedWeek = days === 7;
    memory = {weeks:record.weeks + Number(earnedWeek), days, lastDay:today};
    try { localStorage.setItem(key, JSON.stringify(memory)); } catch {}
    return {...memory, creditedToday:true, earnedWeek, fadedDays:missed ? record.days : 0};
  }

  window.BAG_DAY_STREAK = {snapshot, visit};
})();
