const moneyFormatter = (() => {
  try {
    return new Intl.NumberFormat('mn-MN');
  } catch (error) {
    return new Intl.NumberFormat();
  }
})();

const dateFormatter = (() => {
  try {
    return new Intl.DateTimeFormat('mn-MN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch (error) {
    return new Intl.DateTimeFormat();
  }
})();

const dateTimeFormatter = (() => {
  try {
    return new Intl.DateTimeFormat('mn-MN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (error) {
    return new Intl.DateTimeFormat();
  }
})();

export const formatCurrency = value => `₮ ${moneyFormatter.format(Math.round(Number(value) || 0))}`;

export const formatCompactCurrency = value => {
  const n = Math.round(Number(value) || 0);
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m % 1 === 0 ? m : m.toFixed(1)}M₮`;
  }
  if (n >= 1_000) {
    const k = n / 1_000;
    return `${k % 1 === 0 ? k : k.toFixed(1)}K₮`;
  }
  return `${n}₮`;
};

// Returns 'critical' (<10min), 'warning' (<1h), or 'normal'
export const getCountdownUrgency = (endAt, now = Date.now()) => {
  if (!endAt) return 'normal';
  const remaining = endAt - now;
  if (remaining <= 0) return 'normal';
  if (remaining < 10 * 60 * 1000) return 'critical';
  if (remaining < 60 * 60 * 1000) return 'warning';
  return 'normal';
};

export const formatDate = value => dateFormatter.format(new Date(value));

export const formatDateTime = value => dateTimeFormatter.format(new Date(value));

export const formatDurationHours = hours => `${hours} цаг`;

export const formatCountdown = (targetTime, now = Date.now()) => {
  if (!targetTime) {
    return 'Баталгаажсаны дараа эхэлнэ';
  }

  const difference = targetTime - now;

  if (difference <= 0) {
    return 'Дууссан';
  }

  const totalSeconds = Math.floor(difference / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const timeText = [hours, minutes, seconds].map(part => `${part}`.padStart(2, '0')).join(':');

  if (days > 0) {
    return `${days} өдөр ${timeText}`;
  }

  return timeText;
};

// Short version for compact cards
export const formatCompactCountdown = (targetTime, now = Date.now()) => {
  if (!targetTime) return '—';

  const difference = targetTime - now;
  if (difference <= 0) return 'Дууссан';

  const totalSeconds = Math.floor(difference / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days >= 30) {
    const months = Math.floor(days / 30);
    const remDays = days % 30;
    return remDays > 0 ? `${months} сар ${remDays} өдөр` : `${months} сар`;
  }
  if (days >= 7) {
    const weeks = Math.floor(days / 7);
    const remDays = days % 7;
    return remDays > 0 ? `${weeks} долоо хоног ${remDays} өдөр` : `${weeks} долоо хоног`;
  }
  if (days >= 1) {
    return hours > 0 ? `${days} өдөр ${hours} цаг` : `${days} өдөр`;
  }

  return [hours, minutes, seconds].map(p => `${p}`.padStart(2, '0')).join(':');
};

export const formatRelativeTime = value => {
  const now = new Date();
  const date = new Date(value);
  const difference = Date.now() - value;
  const minutes = Math.floor(difference / 60000);
  const days = Math.floor(difference / 86400000);

  if (minutes < 1) return 'Саяхан';
  if (minutes < 60) return `${minutes} мин өмнө`;

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;

  if (date.getTime() >= todayStart) return 'Өнөөдөр';
  if (date.getTime() >= yesterdayStart) return 'Өчигдөр';
  if (days < 7) return `${days} өдрийн өмнө`;

  const weeks = Math.floor(days / 7);
  if (days < 30) return `${weeks} долоо хоногийн өмнө`;

  const months = Math.floor(days / 30);
  return `${months} сарын өмнө`;
};
