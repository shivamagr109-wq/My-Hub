const THEME_KEY = 'myhub_theme_v1';
const MODE_KEY = 'myhub_color_mode';
const BACKUP_TS_KEY = 'myhub_last_backup_ts';
const DAILY_GOAL_KEY = 'myhub_daily_goal_hrs';

const THEMES = {
  cyan: {
    accent: '#38bdf8',
    accent2: '#818cf8',
    glow: 'rgba(56, 189, 248, 0.35)',
    bgTint: 'radial-gradient(circle at 12% 8%, rgba(56, 189, 248, 0.30), transparent 52%), radial-gradient(circle at 90% 92%, rgba(129, 140, 248, 0.28), transparent 52%)'
  },
  emerald: {
    accent: '#34d399',
    accent2: '#2dd4bf',
    glow: 'rgba(52, 211, 153, 0.35)',
    bgTint: 'radial-gradient(circle at 12% 8%, rgba(52, 211, 153, 0.30), transparent 52%), radial-gradient(circle at 90% 92%, rgba(45, 212, 191, 0.26), transparent 52%)'
  },
  violet: {
    accent: '#a78bfa',
    accent2: '#f472b6',
    glow: 'rgba(167, 139, 250, 0.38)',
    bgTint: 'radial-gradient(circle at 12% 8%, rgba(167, 139, 250, 0.32), transparent 52%), radial-gradient(circle at 90% 92%, rgba(244, 114, 182, 0.26), transparent 52%)'
  },
  amber: {
    accent: '#fbbf24',
    accent2: '#fb923c',
    glow: 'rgba(251, 191, 36, 0.35)',
    bgTint: 'radial-gradient(circle at 12% 8%, rgba(251, 191, 36, 0.28), transparent 52%), radial-gradient(circle at 90% 92%, rgba(251, 146, 60, 0.24), transparent 52%)'
  }
};


function applyTheme(name) {
  const t = THEMES[name] || THEMES.cyan;
  const root = document.documentElement.style;
  root.setProperty('--accent', t.accent);
  root.setProperty('--accent-2', t.accent2);
  root.setProperty('--accent-glow', t.glow);
  root.setProperty('--bg-tint', t.bgTint);
  localStorage.setItem(THEME_KEY, THEMES[name] ? name : 'cyan');
}

function applyColorMode(mode) {
  const safe = mode === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-mode', safe);
  localStorage.setItem(MODE_KEY, safe);
  const btn = document.getElementById('modeToggle');
  if (btn) btn.textContent = safe === 'light' ? '🌙' : '☀️';
}

function toggleColorMode() {
  const current = document.documentElement.getAttribute('data-mode') || 'dark';
  applyColorMode(current === 'dark' ? 'light' : 'dark');
}

applyTheme(localStorage.getItem(THEME_KEY) || 'cyan');
applyColorMode(localStorage.getItem(MODE_KEY) || 'dark');

function getData(key, fallback) {
  try {
    const raw = localStorage.getItem(HUB_KEYS[key]);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setData(key, value) {
  localStorage.setItem(HUB_KEYS[key], JSON.stringify(value));
}

function getDailyGoal() {
  const v = parseFloat(localStorage.getItem(DAILY_GOAL_KEY));
  return (!isNaN(v) && v > 0) ? v : 4.0;
}

function setDailyGoal(hrs) {
  const v = parseFloat(hrs);
  if (!isNaN(v) && v > 0) localStorage.setItem(DAILY_GOAL_KEY, String(v));
}

function daysUntil(isoDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(isoDate + 'T00:00:00');
  const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getOffsetISO(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getChapterKey(c) {
  return c.id !== undefined && c.id !== null ? String(c.id) : `${c.subject}|${c.chapter}`;
}

function getNextToRevise(excludeKeys = [], courseFilter = 'all') {
  let chapters = getData('studies', []);
  if (!chapters.length) return null;

  if (courseFilter && courseFilter !== 'all') {
    const filtered = chapters.filter(c => (c.course || '').toLowerCase() === courseFilter.toLowerCase());
    if (filtered.length) chapters = filtered;
  }

  const pool = chapters.filter(c => !excludeKeys.includes(getChapterKey(c)));
  const list = pool.length ? pool : chapters;

  const started = list.filter(c => c.lastTouched);
  let pick = null;

  if (started.length) {
    started.sort((a, b) => new Date(a.lastTouched).getTime() - new Date(b.lastTouched).getTime());
    const topOldest = started.slice(0, Math.min(5, started.length));
    pick = topOldest[Math.floor(Math.random() * topOldest.length)];
  } else {
    pick = list[Math.floor(Math.random() * list.length)];
  }

  const daysAgo = !pick.lastTouched
    ? 'Not started yet'
    : (() => {
        const diff = Math.floor((Date.now() - new Date(pick.lastTouched).getTime()) / (1000 * 60 * 60 * 24));
        return diff === 0 ? 'Studied today' : `${diff} day(s) ago`;
      })();

  return { ...pick, _key: getChapterKey(pick), daysAgo };
}



function getOverdueCount() {
  const chapters = getData('studies', []);
  return chapters.filter(c => {
    if (!c.lastTouched) return false;
    const d = Math.floor((Date.now() - new Date(c.lastTouched).getTime()) / (1000 * 60 * 60 * 24));
    return d >= 14;
  }).length;
}

function isBackupDue() {
  const ts = parseInt(localStorage.getItem(BACKUP_TS_KEY) || '0', 10);
  if (!ts) return true;
  const days = (Date.now() - ts) / (1000 * 60 * 60 * 24);
  return days >= 7;
}

function downloadCSV(filename, headers, rows) {
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getSignature(key, item) {
  if (key === 'studies') return `${(item.course || '').toLowerCase()}|${(item.subject || '').toLowerCase()}|${(item.chapter || '').toLowerCase()}`;
  if (key === 'focus') return `${item.date}|${item.time}|${item.subject}|${item.minutes}`;
  if (key === 'flashcards') return `${(item.tag || '').toLowerCase()}|${(item.front || '').toLowerCase()}|${(item.back || '').toLowerCase()}`;
  if (key === 'mistakes') return `${(item.subject || '').toLowerCase()}|${(item.chapter || '').toLowerCase()}|${(item.type || '').toLowerCase()}|${(item.fix || '').toLowerCase()}`;
  if (key === 'coaching') return `${item.date}|${item.cls}|${item.subject}|${(item.topic || '').toLowerCase()}`;
  if (key === 'vault') return `${(item.tag || '').toLowerCase()}|${(item.title || '').toLowerCase()}|${(item.body || '').toLowerCase()}`;
  if (key === 'todos') return `${item.date}|${(item.text || '').toLowerCase()}`;
  if (key === 'mocks') return `${item.date}|${(item.subject || '').toLowerCase()}|${item.scored}|${item.total}`;
  return JSON.stringify(item);
}

function mergePayload(parsed) {
  let added = 0;
  let skipped = 0;
  Object.keys(HUB_KEYS).forEach(k => {
    const incoming = parsed[k];
    if (!Array.isArray(incoming)) return;
    const existing = getData(k, []);
    const seen = new Set(existing.map(it => getSignature(k, it)));
    incoming.forEach(it => {
      const sig = getSignature(k, it);
      if (seen.has(sig)) skipped++;
      else { seen.add(sig); existing.push(it); added++; }
    });
    setData(k, existing);
  });
  return { added, skipped };
}

function buildBackupDump() {
  const dump = { exportedAt: new Date().toISOString() };
  Object.keys(HUB_KEYS).forEach(k => { dump[k] = getData(k, []); });
  return dump;
}

function exportBackupJSON() {
  const json = JSON.stringify(buildBackupDump(), null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `myhub_backup_${getTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  localStorage.setItem(BACKUP_TS_KEY, String(Date.now()));
  updateBackupBadges();
}

function getLastBackupText() {
  const ts = parseInt(localStorage.getItem(BACKUP_TS_KEY) || '0', 10);
  if (!ts) return 'Not backed up yet';
  const days = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Saved today';
  if (days === 1) return 'Saved yesterday';
  return days >= 7 ? `Saved ${days}d ago (due)` : `Saved ${days}d ago`;
}

function updateBackupBadges() {
  const due = isBackupDue();
  document.querySelectorAll('.backup-dot').forEach(el => {
    el.style.display = due ? 'inline-block' : 'none';
  });
  const el = document.getElementById('lastBackupBadge');
  if (el) {
    el.textContent = getLastBackupText();
    el.style.color = due ? 'var(--rose, #fb7185)' : 'var(--green, #34d399)';
  }
}


function triggerImportJSON() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const clean = String(reader.result).trim().replace(/^MYHUBV1:/, '');
        const { added, skipped } = mergePayload(JSON.parse(clean));
        alert(`Merged successfully!\n• Added: ${added} new item(s)\n• Skipped duplicates: ${skipped}`);
        location.reload();
      } catch {
        alert('Could not read that JSON file. Please check the file.');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

function copyFullBackup() {
  const payload = 'MYHUBV1:' + JSON.stringify(buildBackupDump());
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(payload)
      .then(() => {
        localStorage.setItem(BACKUP_TS_KEY, String(Date.now()));
        updateBackupBadges();
        alert('Full backup text copied to clipboard!');
      })
      .catch(() => prompt('Copy this backup code:', payload));
  } else {
    prompt('Copy this backup code:', payload);
  }
}

function restoreFullBackup() {
  const input = prompt('Paste your MYHUBV1: backup code (will MERGE, not erase):');
  if (!input) return;
  try {
    const clean = input.trim().replace(/^MYHUBV1:/, '');
    const { added, skipped } = mergePayload(JSON.parse(clean));
    alert(`Merged successfully!\n• Added: ${added} new item(s)\n• Skipped duplicates: ${skipped}`);
    location.reload();
  } catch {
    alert('Invalid backup code. Please check and try again.');
  }
}

function safeResetAllData() {
  if (!confirm('Warning: This will permanently erase ALL data across every MyHub page on this device. Export a backup first if unsure.')) return;
  if (prompt('To confirm full reset, type RESET in capital letters:') !== 'RESET') {
    alert('Reset cancelled. Your data is safe.');
    return;
  }
  Object.keys(HUB_KEYS).forEach(k => localStorage.removeItem(HUB_KEYS[k]));
  alert('All MyHub data has been cleared.');
  location.reload();
}

/* ---------- v3.5 Global Unified Search ---------- */
function openGlobalSearch() {
  let ov = document.getElementById('globalSearchOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'globalSearchOverlay';
    ov.className = 'gsearch-overlay';
    ov.onclick = (e) => { if (e.target === ov) closeGlobalSearch(); };
    ov.innerHTML = `
      <div class="gsearch-box">
        <div class="gsearch-head">
          <input id="gsearchInput" type="text" placeholder="Search tasks, chapters, flashcards, vault, mocks..." oninput="runGlobalSearch(this.value)" />
          <button onclick="closeGlobalSearch()">✕</button>
        </div>
        <div id="gsearchResults" class="gsearch-results"></div>
      </div>
    `;
    document.body.appendChild(ov);
  }
  ov.classList.add('open');
  const inp = document.getElementById('gsearchInput');
  inp.value = '';
  runGlobalSearch('');
  setTimeout(() => inp.focus(), 40);
}

function closeGlobalSearch() {
  const ov = document.getElementById('globalSearchOverlay');
  if (ov) ov.classList.remove('open');
}

function runGlobalSearch(rawQuery) {
  const q = (rawQuery || '').trim().toLowerCase();
  const res = document.getElementById('gsearchResults');
  if (!res) return;
  if (!q) {
    res.innerHTML = '<div class="gsearch-empty">Type to search across all MyHub pages.</div>';
    return;
  }
  const hits = [];
  getData('studies', []).forEach(c => {
    if (`${c.course} ${c.subject} ${c.chapter}`.toLowerCase().includes(q))
      hits.push({ badge: 'Study', title: `${c.subject}: ${c.chapter}`, sub: c.course, href: 'studies.html' });
  });
  getData('todos', []).forEach(t => {
    if ((t.text || '').toLowerCase().includes(q))
      hits.push({ badge: 'Task', title: t.text, sub: `${t.date} • ${t.done ? 'Done' : 'Pending'}`, href: 'index.html' });
  });
  getData('flashcards', []).forEach(f => {
    if (`${f.tag} ${f.front} ${f.back}`.toLowerCase().includes(q))
      hits.push({ badge: 'Card', title: f.front, sub: f.tag, href: 'revise.html' });
  });
  getData('mistakes', []).forEach(m => {
    if (`${m.subject} ${m.chapter} ${m.type} ${m.fix}`.toLowerCase().includes(q))
      hits.push({ badge: 'Mistake', title: `${m.subject} • ${m.chapter}`, sub: m.fix, href: 'revise.html' });
  });
  getData('vault', []).forEach(v => {
    if (`${v.tag} ${v.title} ${v.body}`.toLowerCase().includes(q))
      hits.push({ badge: 'Vault', title: v.title, sub: v.tag, href: 'vault.html' });
  });
  getData('coaching', []).forEach(l => {
    if (`${l.cls} ${l.subject} ${l.topic} ${l.note || ''}`.toLowerCase().includes(q))
      hits.push({ badge: 'Coach', title: `${l.cls} ${l.subject}: ${l.topic}`, sub: l.date, href: 'coaching.html' });
  });
  getData('mocks', []).forEach(m => {
    if (`${m.subject} ${m.name}`.toLowerCase().includes(q))
      hits.push({ badge: 'Mock', title: `${m.subject} — ${m.name}`, sub: `${m.scored}/${m.total} • ${m.date}`, href: 'analytics.html' });
  });

  res.innerHTML = hits.length
    ? hits.slice(0, 25).map(h => `
        <a class="gsearch-item" href="${h.href}">
          <span class="gsearch-badge">${h.badge}</span>
          <div class="gsearch-txt"><strong>${h.title}</strong><span>${h.sub}</span></div>
        </a>`).join('')
    : `<div class="gsearch-empty">No matches for "${q}".</div>`;
}

/* ---------- v3.5 Global Floating Quick-Add ---------- */
let qaMode = 'task';
function openQuickAdd() {
  let ov = document.getElementById('quickAddOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'quickAddOverlay';
    ov.className = 'gsearch-overlay';
    ov.onclick = (e) => { if (e.target === ov) closeQuickAdd(); };
    ov.innerHTML = `
      <div class="gsearch-box">
        <div class="qa-tabs">
          <button class="qa-tab active" onclick="setQaMode('task', this)">+ Task</button>
          <button class="qa-tab" onclick="setQaMode('focus', this)">+ Study Min</button>
          <button class="qa-tab" onclick="setQaMode('card', this)">+ Flashcard</button>
          <button class="qa-tab" onclick="setQaMode('vault', this)">+ Vault</button>
        </div>
        <div id="qaBody" style="padding:12px;"></div>
      </div>
    `;
    document.body.appendChild(ov);
  }
  ov.classList.add('open');
  setQaMode('task', ov.querySelector('.qa-tab'));
}

function closeQuickAdd() {
  const ov = document.getElementById('quickAddOverlay');
  if (ov) ov.classList.remove('open');
}

function setQaMode(mode, el) {
  qaMode = mode;
  document.querySelectorAll('.qa-tab').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  const body = document.getElementById('qaBody');
  if (mode === 'task') {
    body.innerHTML = `
      <input id="qa1" class="qa-field" placeholder="Task for today..." />
      <button class="btn" onclick="submitQuickAdd()">Add Task</button>`;
  } else if (mode === 'focus') {
    body.innerHTML = `
      <input id="qa1" class="qa-field" placeholder="Subject (e.g. CA Final — FR)" />
      <input id="qa2" class="qa-field" type="number" placeholder="Minutes (e.g. 45)" value="45" />
      <button class="btn" onclick="submitQuickAdd()">Log Study Time</button>`;
  } else if (mode === 'card') {
    body.innerHTML = `
      <input id="qa1" class="qa-field" placeholder="Tag (e.g. Ind AS 115)" />
      <input id="qa2" class="qa-field" placeholder="Front / Question" />
      <input id="qa3" class="qa-field" placeholder="Back / Answer" />
      <button class="btn" onclick="submitQuickAdd()">Save Flashcard</button>`;
  } else {
    body.innerHTML = `
      <input id="qa1" class="qa-field" placeholder="Title" />
      <textarea id="qa2" class="qa-field" style="min-height:80px;" placeholder="Lines, caption, or note..."></textarea>
      <button class="btn" onclick="submitQuickAdd()">Save to Vault</button>`;
  }
  const first = document.getElementById('qa1');
  if (first) setTimeout(() => first.focus(), 40);
}

function submitQuickAdd() {
  const v1 = (document.getElementById('qa1')?.value || '').trim();
  const v2 = (document.getElementById('qa2')?.value || '').trim();
  const v3 = (document.getElementById('qa3')?.value || '').trim();
  if (qaMode === 'task') {
    if (!v1) return;
    const arr = getData('todos', []);
    arr.unshift({ id: Date.now(), date: getTodayISO(), text: v1, done: false });
    setData('todos', arr);
  } else if (qaMode === 'focus') {
    const mins = parseInt(v2, 10);
    if (!v1 || !mins) return;
    const arr = getData('focus', []);
    arr.unshift({ id: Date.now(), date: getTodayISO(), time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), subject: v1, minutes: mins });
    setData('focus', arr);
  } else if (qaMode === 'card') {
    if (!v2 || !v3) return;
    const arr = getData('flashcards', []);
    arr.unshift({ id: Date.now(), tag: v1 || 'General', front: v2, back: v3, weak: 0 });
    setData('flashcards', arr);
  } else {
    if (!v2) return;
    const arr = getData('vault', []);
    arr.unshift({ id: Date.now(), title: v1 || 'Untitled', tag: 'Idea', body: v2, pinned: false, date: getTodayISO() });
    setData('vault', arr);
  }
  closeQuickAdd();
  location.reload();
}

const FAB_POS_KEY = 'myhub_fab_pos_v1';

function makeFabDraggable(fab) {
  const getSlots = () => {
    const w = fab.offsetWidth || 52;
    const h = fab.offsetHeight || 52;
    const padX = 12;
    const minY = 76;                                  // below top header
    const maxY = window.innerHeight - h - 84;         // above bottom nav bar
    const step = (maxY - minY) / 3;                   // 4 evenly spaced rows

    const slots = [];
    for (let i = 0; i < 4; i++) {
      const y = Math.round(minY + step * i);
      slots.push({ side: 'left', row: i, x: padX, y });
      slots.push({ side: 'right', row: i, x: Math.round(window.innerWidth - w - padX), y });
    }
    return slots;
  };

  const applySlot = (side, row, animate = true) => {
    const slots = getSlots();
    const target = slots.find(s => s.side === side && s.row === row) || slots[slots.length - 1];
    fab.style.transition = animate ? 'left 0.22s ease, top 0.22s ease' : 'none';
    fab.style.left = `${target.x}px`;
    fab.style.top = `${target.y}px`;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    return target;
  };

  const findNearestSlot = (centerX, centerY) => {
    const w = fab.offsetWidth || 52;
    const h = fab.offsetHeight || 52;
    const slots = getSlots();
    let best = slots[0];
    let bestDist = Infinity;
    for (const s of slots) {
      const dist = Math.hypot((s.x + w / 2) - centerX, (s.y + h / 2) - centerY);
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    return best;
  };

  const loadSavedSlot = (animate = false) => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAB_POS_KEY) || 'null');
      if (saved && (saved.side === 'left' || saved.side === 'right') && typeof saved.row === 'number') {
        applySlot(saved.side, saved.row, animate);
        return;
      }
    } catch {}
    applySlot('right', 3, animate);
  };

  requestAnimationFrame(() => loadSavedSlot(false));

  let startX = 0, startY = 0, origLeft = 0, origTop = 0;
  let dragging = false, moved = false;

  const onStart = (clientX, clientY) => {
    const rect = fab.getBoundingClientRect();
    startX = clientX;
    startY = clientY;
    origLeft = rect.left;
    origTop = rect.top;
    dragging = true;
    moved = false;
    fab.style.transition = 'none';
  };

  const onMove = (clientX, clientY) => {
    if (!dragging) return;
    const dx = clientX - startX;
    const dy = clientY - startY;
    if (!moved && Math.hypot(dx, dy) > 6) moved = true;
    if (moved) {
      fab.style.left = `${origLeft + dx}px`;
      fab.style.top = `${origTop + dy}px`;
      fab.style.right = 'auto';
      fab.style.bottom = 'auto';
    }
  };

  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    if (moved) {
      const rect = fab.getBoundingClientRect();
      const nearest = findNearestSlot(rect.left + rect.width / 2, rect.top + rect.height / 2);
      applySlot(nearest.side, nearest.row, true);
      localStorage.setItem(FAB_POS_KEY, JSON.stringify({ side: nearest.side, row: nearest.row }));
    }
  };

  // Touch support
  fab.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    if (t) onStart(t.clientX, t.clientY);
  }, { passive: true });

  fab.addEventListener('touchmove', (e) => {
    if (!dragging) return;
    const t = e.touches[0];
    if (t) {
      onMove(t.clientX, t.clientY);
      if (moved) e.preventDefault();
    }
  }, { passive: false });

  fab.addEventListener('touchend', onEnd);

  // Mouse support
  fab.addEventListener('mousedown', (e) => {
    onStart(e.clientX, e.clientY);
    const mm = (ev) => onMove(ev.clientX, ev.clientY);
    const mu = () => {
      onEnd();
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
    };
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', mu);
  });

  // Tap vs drag check
  fab.addEventListener('click', (e) => {
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      moved = false;
      return;
    }
    openQuickAdd();
  });

  // Re-snap cleanly when rotating phone/tablet
  window.addEventListener('resize', () => loadSavedSlot(false));
}



document.addEventListener('DOMContentLoaded', () => {
  updateBackupBadges();
  if (!document.getElementById('qaFab')) {
    const fab = document.createElement('button');
    fab.id = 'qaFab';
    fab.className = 'qa-fab';
    fab.title = 'Quick Add (drag to move)';
    fab.textContent = '+';
    fab.style.touchAction = 'none';
    document.body.appendChild(fab);
    makeFabDraggable(fab);
  }
});


document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openGlobalSearch();
  } else if (e.key === 'Escape') {
    closeGlobalSearch();
    closeQuickAdd();
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

const HUB_KEYS = {
  studies: 'myhub_studies_v1',
  focus: 'myhub_focus_v1',
  flashcards: 'myhub_flashcards_v1',
  mistakes: 'myhub_mistakes_v1',
  coaching: 'myhub_coaching_v1',
  coaching_notes: 'myhub_coaching_notes_v1',
  vault: 'myhub_vault_v1',
  todos: 'myhub_todos_v1',
  mocks: 'myhub_mocks_v1'
};

/* ---------- CLOUD + DEVICE BACKUP & RESTORE ---------- */
const MYHUB_DRIVE_URL = 'https://script.google.com/macros/s/AKfycbzN9sWCljP5y6nDxuBrGNYIabCWjVRX8LvVGZ2CEZQ-z7yUEvC8g3m8CzVuaNPwbegS9Q/exec';

function buildBackupPayload() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateStamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timeStamp = `${pad(now.getHours())}-${pad(now.getMinutes())}`;

  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    data[key] = localStorage.getItem(key);
  }

  const payload = {
    backupMeta: {
      app: 'MyHub',
      watermark: `${dateStamp} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      iso: now.toISOString(),
      totalKeys: Object.keys(data).length
    },
    data
  };

  return {
    fileName: `MyHub_Backup_${dateStamp}_${timeStamp}.json`,
    watermark: payload.backupMeta.watermark,
    json: JSON.stringify(payload, null, 2)
  };
}

/* ---------- CUSTOM PIN & STATUS SHEETS ---------- */
let _pinResolve = null;
let _statusCallback = null;

function askPinSheet(title, subtitle, btnLabel = 'Confirm') {
  return new Promise((resolve) => {
    _pinResolve = resolve;
    document.getElementById('pinSheetTitle').textContent = title;
    document.getElementById('pinSheetSub').textContent = subtitle;
    document.getElementById('pinSheetConfirmBtn').textContent = btnLabel;
    const inp = document.getElementById('pinSheetInput');
    inp.value = '';
    document.getElementById('pinSheetOverlay').classList.add('open');
    setTimeout(() => inp.focus(), 120);
  });
}

function submitPinSheet() {
  const val = document.getElementById('pinSheetInput').value.trim();
  closePinSheet(val || null);
}

function closePinSheet(value) {
  document.getElementById('pinSheetOverlay').classList.remove('open');
  if (_pinResolve) {
    const fn = _pinResolve;
    _pinResolve = null;
    fn(value);
  }
}

function showStatusSheet({ icon = '✓', color = 'var(--green, #34d399)', title = 'Done', message = '', btnText = 'Done', onClose = null }) {
  const iconEl = document.getElementById('statusSheetIcon');
  iconEl.textContent = icon;
  iconEl.style.color = color;
  document.getElementById('statusSheetTitle').textContent = title;
  document.getElementById('statusSheetMsg').textContent = message;
  document.getElementById('statusSheetBtn').textContent = btnText;
  _statusCallback = onClose;
  document.getElementById('statusSheetOverlay').classList.add('open');
}

function closeStatusSheet() {
  document.getElementById('statusSheetOverlay').classList.remove('open');
  if (_statusCallback) {
    const fn = _statusCallback;
    _statusCallback = null;
    fn();
  }
}

/* ---------- CLOUD BACKUP & RESTORE ---------- */
async function exportMyHubBackup() {
  const pin = await askPinSheet(
    '☁ Cloud Backup',
    'Enter your PIN to save a snapshot to Google Drive.',
    'Backup Now'
  );
  if (!pin) return;

  const { fileName, watermark, json } = buildBackupPayload();

  try {
    const res = await fetch(MYHUB_DRIVE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'backupMyHub',
        pin: pin.trim(),
        fileName,
        content: json
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Upload failed');
    localStorage.setItem(BACKUP_TS_KEY, String(Date.now()));
    updateBackupBadges();
    
    showStatusSheet({
      icon: '☁',
      color: 'var(--green, #34d399)',
      title: 'Cloud Backup Saved',
      message: `File: ${out.fileName}\nWatermark: ${watermark}`,
      btnText: 'Awesome'
    });
  } catch (err) {
    showStatusSheet({
      icon: '✕',
      color: 'var(--rose, #fb7185)',
      title: 'Backup Failed',
      message: err.message,
      btnText: 'Close'
    });
  }
}

function applyRestoredData(rawJson, sourceLabel) {
  const parsed = JSON.parse(rawJson);
  const entries = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  const watermark = parsed.backupMeta?.watermark ? `\nBackup date: ${parsed.backupMeta.watermark}` : '';
  const count = Object.keys(entries).length;

  Object.entries(entries).forEach(([k, v]) => {
    if (typeof v === 'string') localStorage.setItem(k, v);
  });

  showStatusSheet({
    icon: '✓',
    color: 'var(--green, #34d399)',
    title: 'Restore Complete',
    message: `Restored ${count} items from ${sourceLabel}.${watermark}`,
    btnText: 'Reload MyHub',
    onClose: () => location.reload()
  });
}

async function restoreFromCloud() {
  const pin = await askPinSheet(
    '⬇ Restore from Cloud',
    'Enter your PIN to download the latest Drive backup.',
    'Restore'
  );
  if (!pin) return;

  try {
    const url = `${MYHUB_DRIVE_URL}?action=restoreLatestMyHub&pin=${encodeURIComponent(pin.trim())}&t=${Date.now()}`;
    const res = await fetch(url);
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No backup found');
    applyRestoredData(out.content, `Cloud (${out.fileName})`);
  } catch (err) {
    showStatusSheet({
      icon: '✕',
      color: 'var(--rose, #fb7185)',
      title: 'Restore Failed',
      message: err.message,
      btnText: 'Close'
    });
  }
}
function importMyHubBackup(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      applyRestoredData(reader.result, `Device (${file.name})`);
    } catch (err) {
      showStatusSheet({
        icon: '✕',
        color: 'var(--rose, #fb7185)',
        title: 'Restore Failed',
        message: 'Could not read backup file. Make sure it is a valid MyHub .json backup.',
        btnText: 'Close'
      });
    }
  };
  reader.readAsText(file);
  input.value = '';
}


function openRestoreOptions() {
  const choice = document.getElementById('restoreSheetOverlay');
  if (choice) choice.classList.add('open');
}

function closeRestoreOptions() {
  const choice = document.getElementById('restoreSheetOverlay');
  if (choice) choice.classList.remove('open');
}
/* ---------- 3D BOOK PAGE-TURN + ULTRA-SENSITIVE SWIPE ---------- */
(function enableTabSwipe() {
  const PAGES = ['index.html', 'studies.html', 'revise.html', 'coaching.html', 'vault.html'];
  const currentFile = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const currentIdx = PAGES.indexOf(currentFile);
  if (currentIdx === -1) return;

  // Prefetch neighbor pages in the background for fast switching
  [currentIdx - 1, currentIdx + 1].forEach(idx => {
    if (idx >= 0 && idx < PAGES.length) {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = PAGES[idx];
      document.head.appendChild(link);
    }
  });

  const getTarget = () => document.querySelector('.app') || document.body;

  const style = document.createElement('style');
  style.textContent = `
    /* Keep bottom nav strictly pinned and never clipped */
    .bottom-nav {
      position: fixed !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      transform: none !important;
      z-index: 999 !important;
    }
    body {
      perspective: 1200px;
      overflow-x: hidden;
    }
    .app {
      transform-style: preserve-3d;
      backface-visibility: hidden;
      overflow-x: clip;
    }
    .app.book-enter-right {
      transform-origin: left center;
      animation: bookFlipInRight 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .app.book-enter-left {
      transform-origin: right center;
      animation: bookFlipInLeft 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes bookFlipInRight {
      from { transform: rotateY(22deg) translateX(28%); opacity: 0.72; }
      to   { transform: rotateY(0deg)  translateX(0);   opacity: 1; }
    }
    @keyframes bookFlipInLeft {
      from { transform: rotateY(-22deg) translateX(-28%); opacity: 0.72; }
      to   { transform: rotateY(0deg)   translateX(0);    opacity: 1; }
    }
  `;
  document.head.appendChild(style);

  // Move bottom-nav to <body> if accidentally nested inside .app
  document.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('.bottom-nav');
    if (nav && nav.parentElement && nav.parentElement !== document.body) {
      document.body.appendChild(nav);
    }
  });

  // Play book-page arrival flip
  const dir = sessionStorage.getItem('myhub_swipe_dir');
  if (dir === 'left' || dir === 'right') {
    const el = getTarget();
    el.classList.add(dir === 'left' ? 'book-enter-right' : 'book-enter-left');
    el.addEventListener('animationend', () => {
      el.classList.remove('book-enter-right', 'book-enter-left');
      el.style.transform = '';
      el.style.transformOrigin = '';
    }, { once: true });
    sessionStorage.removeItem('myhub_swipe_dir');
  }

  let startX = 0, startY = 0, lastDX = 0, startTime = 0;
  let tracking = false, locked = false, horizontal = false;

  document.addEventListener('touchstart', (e) => {
    if (e.target.closest('input, textarea, select, button, .sheet-overlay, .gsearch-overlay, #qaFab, .bottom-nav')) {
/* ---------- 3D BOOK PAGE-TURN + PINNED BOTTOM NAV (FIXED) ---------- */
(function enableTabSwipe() {
  const PAGES = ['index.html', 'studies.html', 'revise.html', 'coaching.html', 'vault.html'];
  const currentFile = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const currentIdx = PAGES.indexOf(currentFile);
  if (currentIdx === -1) return;

  // Prefetch neighbor pages in the background for faster switching
  [currentIdx - 1, currentIdx + 1].forEach(idx => {
    if (idx >= 0 && idx < PAGES.length) {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = PAGES[idx];
      document.head.appendChild(link);
    }
  });

  const getTarget = () => document.querySelector('.app') || document.body;

  const style = document.createElement('style');
  style.textContent = `
    /* Keep bottom nav strictly pinned to the viewport bottom */
    .bottom-nav {
      position: fixed !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      transform: none !important;
      z-index: 9999 !important;
    }
    .app {
      backface-visibility: hidden;
      overflow-x: clip;
    }
    .app.book-enter-right {
      transform-origin: left center;
      animation: bookFlipInRight 0.18s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .app.book-enter-left {
      transform-origin: right center;
      animation: bookFlipInLeft 0.18s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes bookFlipInRight {
      from { transform: perspective(1200px) rotateY(16deg) translateX(24%); opacity: 0.78; }
      to   { transform: perspective(1200px) rotateY(0deg)  translateX(0);   opacity: 1; }
    }
    @keyframes bookFlipInLeft {
      from { transform: perspective(1200px) rotateY(-16deg) translateX(-24%); opacity: 0.78; }
      to   { transform: perspective(1200px) rotateY(0deg)   translateX(0);    opacity: 1; }
    }
  `;
  document.head.appendChild(style);

  // Play crisp arrival flip
  const dir = sessionStorage.getItem('myhub_swipe_dir');
  if (dir === 'left' || dir === 'right') {
    const el = getTarget();
    el.classList.add(dir === 'left' ? 'book-enter-right' : 'book-enter-left');
    el.addEventListener('animationend', () => {
      el.classList.remove('book-enter-right', 'book-enter-left');
      el.style.transform = '';
      el.style.transformOrigin = '';
    }, { once: true });
    sessionStorage.removeItem('myhub_swipe_dir');
  }

  let startX = 0, startY = 0, lastDX = 0, startTime = 0;
  let tracking = false, locked = false, horizontal = false;

  document.addEventListener('touchstart', (e) => {
    if (e.target.closest('input, textarea, select, button, .sheet-overlay, .gsearch-overlay, #qaFab, .bottom-nav')) {
      tracking = false;
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    startX = t.clientX;
    startY = t.clientY;
    lastDX = 0;
    startTime = Date.now();
    tracking = true;
    locked = false;
    horizontal = false;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!tracking) return;
    const t = e.touches[0];
    if (!t) return;

    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    if (!locked) {
      if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      locked = true;
      horizontal = Math.abs(dx) > Math.abs(dy) * 0.65;
      if (!horizontal) {
        tracking = false;
        return;
      }
    }

    const atStart = dx > 0 && currentIdx === 0;
    const atEnd = dx < 0 && currentIdx === PAGES.length - 1;
    const el = getTarget();

    el.style.transformOrigin = dx < 0 ? 'left center' : 'right center';

    const clamped = Math.max(-180, Math.min(180, dx));
    const offset = (atStart || atEnd) ? clamped * 0.14 : clamped * 0.65;
    const angle = (atStart || atEnd) ? -(clamped / 40) : -(clamped / 12);

    lastDX = dx;
    el.style.transition = 'none';
    el.style.transform = `perspective(1200px) translateX(${offset}px) rotateY(${angle}deg)`;
    el.style.opacity = String(Math.max(0.78, 1 - Math.abs(offset) / 480));
  }, { passive: true });

  document.addEventListener('touchend', () => {
    if (!tracking || !horizontal) {
      tracking = false;
      return;
    }
    tracking = false;
    const el = getTarget();
    const dt = Math.max(1, Date.now() - startTime);
    const velocity = Math.abs(lastDX) / dt;

    // Ultra-sensitive: 15px drag OR an 8px quick flick
    const trigger = Math.abs(lastDX) >= 15 || (Math.abs(lastDX) >= 8 && velocity > 0.2);

    if (trigger && lastDX < 0 && currentIdx < PAGES.length - 1) {
      sessionStorage.setItem('myhub_swipe_dir', 'left');
      el.style.transition = 'transform 0.08s ease-out, opacity 0.08s ease-out';
      el.style.transformOrigin = 'left center';
      el.style.transform = 'perspective(1200px) translateX(-30%) rotateY(-16deg)';
      el.style.opacity = '0.78';
      setTimeout(() => { location.href = PAGES[currentIdx + 1]; }, 50);
    } else if (trigger && lastDX > 0 && currentIdx > 0) {
      sessionStorage.setItem('myhub_swipe_dir', 'right');
      el.style.transition = 'transform 0.08s ease-out, opacity 0.08s ease-out';
      el.style.transformOrigin = 'right center';
      el.style.transform = 'perspective(1200px) translateX(30%) rotateY(16deg)';
      el.style.opacity = '0.78';
      setTimeout(() => { location.href = PAGES[currentIdx - 1]; }, 50);
    } else {
      el.style.transition = 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease';
      el.style.transform = '';
      el.style.opacity = '';
      el.style.transformOrigin = '';
    }
  }, { passive: true });
})();
