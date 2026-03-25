const STORAGE_KEY = 'music-reset-records-v1';
const STATE_KEY = 'music-reset-state-v1';

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatKoreanDate(date) {
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(date);
}

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveState(state) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function getWeekStart(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setHours(0,0,0,0);
  d.setDate(d.getDate() + diff);
  return d;
}

function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isSameWeek(isoDate, baseDate = new Date()) {
  const entryDate = new Date(isoDate + 'T00:00:00');
  const start = getWeekStart(baseDate);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return entryDate >= start && entryDate < end;
}

function weeklyStats(records) {
  const thisWeek = records.filter(r => r.completed && isSameWeek(r.date));
  const uniqueDays = new Set(thisWeek.map(r => r.date));
  const minutes = thisWeek.reduce((sum, r) => sum + Number(r.minutes || 0), 0);
  return { count: uniqueDays.size, minutes };
}

function streakDays(records) {
  const days = Array.from(new Set(records.filter(r => r.completed).map(r => r.date))).sort().reverse();
  if (!days.length) return 0;
  let streak = 0;
  let cursor = new Date(todayISO() + 'T00:00:00');
  for (const day of days) {
    const dayDate = new Date(day + 'T00:00:00');
    const diff = Math.round((cursor - dayDate) / (1000 * 60 * 60 * 24));
    if (diff === 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (streak === 0 && diff === 1) {
      streak += 1;
      cursor = dayDate;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function recentRecords(records, limit = 8) {
  return [...records].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit);
}

function render() {
  const records = loadRecords();
  const state = loadState();

  document.getElementById('todayDate').textContent = formatKoreanDate(new Date());

  const stats = weeklyStats(records);
  document.getElementById('weeklyCount').textContent = `${stats.count} / 2회`;
  document.getElementById('weeklyMinutes').textContent = `${stats.minutes}분`;
  document.getElementById('streak').textContent = `연속 ${streakDays(records)}일`;
  document.getElementById('weeklyBar').style.width = `${Math.min(100, (stats.count / 2) * 100)}%`;

  document.getElementById('duration').value = String(state.lastDuration || '20');
  document.getElementById('type').value = state.lastType || '스케치';
  document.getElementById('memo').value = state.lastMemo || '';

  const entries = recentRecords(records);
  const entriesWrap = document.getElementById('entries');
  entriesWrap.innerHTML = '';
  document.getElementById('emptyState').style.display = entries.length ? 'none' : 'block';

  entries.forEach(entry => {
    const div = document.createElement('div');
    div.className = 'entry';
    const mode = entry.completed ? '완료' : '휴식';
    div.innerHTML = `
      <div class="entry-top">
        <span>${entry.date}</span>
        <span>${mode} · ${entry.minutes || 0}분 · ${entry.type || '기록'}</span>
      </div>
      <div>${entry.memo ? escapeHtml(entry.memo) : '메모 없음'}</div>
    `;
    entriesWrap.appendChild(div);
  });

  renderWeeks(records);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function upsertTodayRecord(payload) {
  const records = loadRecords();
  const today = todayISO();
  const idx = records.findIndex(r => r.date === today);
  const existing = idx >= 0 ? records[idx] : { date: today };
  const updated = { ...existing, ...payload, date: today, updatedAt: new Date().toISOString() };
  if (idx >= 0) records[idx] = updated;
  else records.push(updated);
  saveRecords(records);
  return updated;
}

function setQuickStatus(msg) {
  document.getElementById('quickStatus').textContent = msg;
}

function setSaveStatus(msg) {
  document.getElementById('saveStatus').textContent = msg;
}

document.getElementById('startBtn').addEventListener('click', () => {
  const state = loadState();
  state.startedToday = todayISO();
  saveState(state);
  setQuickStatus('좋습니다. 오늘은 접속만 해도 성공입니다.');
});

document.getElementById('complete20Btn').addEventListener('click', () => {
  upsertTodayRecord({ completed: true, minutes: 20, type: '작업 완료', memo: '20분 작업 완료' });
  setQuickStatus('20분 완료로 기록했습니다.');
  render();
});

document.getElementById('complete40Btn').addEventListener('click', () => {
  upsertTodayRecord({ completed: true, minutes: 40, type: '작업 완료', memo: '40분 작업 완료' });
  setQuickStatus('40분 완료로 기록했습니다.');
  render();
});

document.getElementById('restBtn').addEventListener('click', () => {
  upsertTodayRecord({ completed: false, minutes: 0, type: '휴식', memo: '오늘은 쉬기' });
  setQuickStatus('오늘은 쉬기로 기록했습니다. 죄책감은 금지입니다.');
  render();
});

document.getElementById('saveBtn').addEventListener('click', () => {
  const minutes = Number(document.getElementById('duration').value);
  const type = document.getElementById('type').value;
  const memo = document.getElementById('memo').value.trim();

  upsertTodayRecord({
    completed: minutes > 0 && type !== '휴식',
    minutes,
    type,
    memo
  });

  saveState({
    ...loadState(),
    lastDuration: String(minutes),
    lastType: type,
    lastMemo: memo
  });

  setSaveStatus('오늘 기록을 저장했습니다.');
  render();
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const data = loadRecords();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `music-reset-records-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

function renderWeeks(records) {
  const wrap = document.getElementById('weekGrid');
  wrap.innerHTML = '';
  const now = new Date();
  for (let i = 3; i >= 0; i--) {
    const start = getWeekStart(now);
    start.setDate(start.getDate() - (i * 7));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    const count = new Set(
      records
        .filter(r => {
          const d = new Date(r.date + 'T00:00:00');
          return r.completed && d >= start && d <= end;
        })
        .map(r => r.date)
    ).size;

    const box = document.createElement('div');
    box.className = 'week-box';
    box.innerHTML = `
      <div class="small">${start.getMonth()+1}/${start.getDate()} - ${end.getMonth()+1}/${end.getDate()}</div>
      <strong>${count}/2</strong>
      <div class="small">${count >= 2 ? '충분합니다' : '천천히 이어가기'}</div>
    `;
    wrap.appendChild(box);
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  });
}

render();
