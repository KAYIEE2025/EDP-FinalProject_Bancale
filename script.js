/* ---- STATE ---- */
let tasks = JSON.parse(localStorage.getItem('tf3') || 'null'); //where all task data live
let filter = 'all'; //controls which tasks are shown in the list
let query = ''; //holds whatever the user types in the search box
let delId = null; //stores the I of a task the user wants to delete
let scrollPositions = JSON.parse(localStorage.getItem('tf3_scroll') || '{}'); //remembers the scroll position of each filter view


/* ---- PAGE LOAD EVENT ---- */
window.addEventListener('load', () => {
    refreshHero(); //populates the the greeting, date and time
    setInterval(refreshHero, 60000); //it re-runs every once per minute, keeping the clock accurate with out page refresh
    render(); //functions that draw the task list and update all the numbers on screen
    stats();
    counts();
    document.getElementById('f-due').value = todayStr(); //set due date to today's date automatically 
    toast('TaskFlow ready — press ? for shortcuts', 'info');
});

function refreshHero() {
    const n = new Date(),
        h = n.getHours();
    document.getElementById('h-greet').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('h-date').textContent = n.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    document.getElementById('h-time').textContent = n.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function todayStr() { return new Date().toISOString().split('T')[0]; }

/* ---- SCROLL EVENT ---- */
let hasScrolled = false;
window.addEventListener('scroll', () => {
    if (!hasScrolled) {
        hasScrolled = true;
        document.getElementById('scroll-bar').classList.add('visible');
    }
    const pct = document.body.scrollHeight - window.innerHeight;
    document.getElementById('scroll-bar').style.width = (pct > 0 ? window.scrollY / pct * 100 : 0) + '%';
    document.querySelectorAll('.p-blob').forEach((b, i) => {
        b.style.transform = `translateY(${window.scrollY * 0.3 * (i % 2 === 0 ? 1 : -0.55)}px)`;
    });
    revealCheck();
});

function revealCheck() {
    document.querySelectorAll('.reveal:not(.shown)').forEach(el => {
        const rect = el.getBoundingClientRect();
        // Only reveal if element is properly in viewport (stricter conditions)
        if (rect.top < window.innerHeight * 0.8 && rect.bottom > window.innerHeight * 0.2 && window.scrollY > 50) {
            el.classList.add('shown');
        }
    });
}

/* ---- WINDOW RESIZE EVENT ---- */
window.addEventListener('resize', () => {
    document.getElementById('win-badge').textContent = `${window.innerWidth}×${window.innerHeight}`;
    if (window.innerWidth > 960) {
        document.getElementById('overlay').classList.remove('show');
    }
});
document.getElementById('win-badge').textContent = `${window.innerWidth}×${window.innerHeight}`;

/* ---- KEYBOARD EVENT ---- */
document.addEventListener('keydown', e => {
    const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (e.key === 'Escape') {
        closeSidebar();
        closeModal();
        closeKbd();
        document.activeElement.blur();
        return;
    }
    if (inField) {
        if (e.key === 'Enter' && e.ctrlKey) {
            e.preventDefault();
            submitTask();
        }
        return;
    }
    switch (e.key.toLowerCase()) {
        case 's':
            toggleSidebar();
            break;
        case 't':
            toggleTheme();
            break;
        case 'n':
            document.getElementById('f-title').focus();
            document.getElementById('form-panel').scrollIntoView({ behavior: 'smooth' });
            break;
        case '?':
            openKbd();
            break;
        case 'k':
            if (e.ctrlKey) {
                e.preventDefault();
                document.getElementById('search-input').focus();
            }
            break;
    }
});

/* ---- SIDEBAR ---- */
function toggleSidebar() {
    const sb = document.getElementById('sidebar'),
        app = document.getElementById('app'),
        ov = document.getElementById('overlay');
    if (window.innerWidth > 960) {
        sb.classList.toggle('open');
        app.classList.toggle('sidebar-open');
    } else {
        sb.classList.toggle('open');
        ov.classList.toggle('show');
        if (sb.classList.contains('open')) {
            app.classList.add('sidebar-open');
        } else {
            app.classList.remove('sidebar-open');
        }
    }
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('overlay').classList.remove('show');
    document.getElementById('app').classList.remove('sidebar-open');
}

/* ---- SEARCH INPUT EVENT ---- */
document.getElementById('search-input').addEventListener('input', e => {
    query = e.target.value.toLowerCase().trim();
    render();
});

/* ---- HOVER EVENT (stat cells) ---- */
document.querySelectorAll('.stat-cell').forEach(c => {
    c.addEventListener('mouseenter', () => c.style.cursor = 'default');
});

/* ---- FORM SUBMISSION EVENT ---- */
function submitTask() {
    const el = document.getElementById('f-title'),
        errEl = document.getElementById('f-err'),
        v = el.value.trim();
    el.classList.remove('err');
    errEl.classList.remove('show');
    if (!v) {
        el.classList.add('err');
        errEl.classList.add('show');
        el.focus();
        toast('Please enter a task title.', 'error');
        return;
    }
    const t = {
        id: Date.now(),
        title: v,
        desc: document.getElementById('f-desc').value.trim(),
        cat: document.getElementById('f-cat').value,
        priority: document.getElementById('f-priority').value,
        due: document.getElementById('f-due').value,
        time: document.getElementById('f-time').value,
        done: false,
        at: new Date().toISOString()
    };
    tasks.unshift(t);
    save();
    render();
    stats();
    counts();
    resetForm(true);
    toast(`"${t.title}" added.`, 'success');
}

function resetForm(keepDate) {
    ['f-title', 'f-desc'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('f-cat').value = 'General';
    document.getElementById('f-priority').value = 'medium';
    document.getElementById('f-time').value = '';
    document.getElementById('f-title').classList.remove('err');
    document.getElementById('f-err').classList.remove('show');
    if (!keepDate) document.getElementById('f-due').value = todayStr();
}

/* ---- FILTER ---- */
const filterLabels = { all: 'All Tasks', active: 'In Progress', done: 'Completed', high: 'High Priority', medium: 'Medium Priority', low: 'Low Priority' };

function setFilter(f, el) {
    // Save current scroll position before changing filter
    if (filter && filter !== f) {
        scrollPositions[filter] = window.scrollY;
        localStorage.setItem('tf3_scroll', JSON.stringify(scrollPositions));
    }

    filter = f;
    document.querySelectorAll('.sb-item').forEach(i => i.classList.remove('active'));
    if (el) el.classList.add('active');
    document.getElementById('list-hd').textContent = filterLabels[f] || 'Tasks';
    document.getElementById('tb-page').textContent = filterLabels[f] || 'Tasks';
    document.querySelectorAll('.f-pill').forEach(c => c.classList.toggle('on', c.getAttribute('onclick')?.includes(`'${f}'`)));
    render();

    // Restore scroll position after render completes
    setTimeout(() => {
        const savedPosition = scrollPositions[f] || 0;
        window.scrollTo({ top: savedPosition, behavior: 'auto' });
    }, 50);
}

function chipFilter(f, el) {
    filter = f;
    document.querySelectorAll('.f-pill').forEach(c => c.classList.remove('on'));
    el.classList.add('on');
    document.querySelectorAll('.sb-item').forEach(i => i.classList.toggle('active', i.dataset.filter === f));
    document.getElementById('list-hd').textContent = filterLabels[f] || 'Tasks';
    render();
}

/* ---- RENDER ---- */
function render() {
    let list = tasks;
    if (query) list = list.filter(t => (t.title + t.desc + t.cat).toLowerCase().includes(query));
    if (filter === 'active') list = list.filter(t => !t.done);
    if (filter === 'done') list = list.filter(t => t.done);
    if (filter === 'high') list = list.filter(t => t.priority === 'high');
    if (filter === 'medium') list = list.filter(t => t.priority === 'medium');
    if (filter === 'low') list = list.filter(t => t.priority === 'low');
    document.getElementById('list-cnt').textContent = `${list.length} task${list.length !== 1 ? 's' : ''}`;
    const el = document.getElementById('task-list');
    if (!list.length) {
        el.innerHTML = `<div class="empty"><div class="empty-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div><div class="empty-ttl">${query ? 'No results found' : 'No tasks here'}</div><div class="empty-sub">${query ? 'Try a different keyword.' : 'Add your first task above.'}</div></div>`;
        return;
    }
    el.innerHTML = list.map(row).join('');
}

function row(t) {
    const ov = t.due && !t.done && new Date(t.due) < new Date(todayStr());
    const due = t.due ? new Date(t.due + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
    return `
  <div class="task-row ${t.done?'done':''}" id="r${t.id}">
    <div class="t-stripe s-${t.priority}"></div>
    <div class="task-cb" onclick="toggle(${t.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg></div>
    <div class="task-body">
      <div class="task-name">${esc(t.title)}</div>
      ${t.desc?`<div class="task-desc">${esc(t.desc)}</div>`:''}
      <div class="task-tags">
        <span class="tag t-cat">${esc(t.cat)}</span>
        <span class="tag t-${t.priority}">${t.priority}</span>
        ${t.time?`<span class="tag t-time">⏱ ${t.time}</span>`:''}
        ${due?`<span class="tag t-due ${ov?'ov':''}">📅 ${due}${ov?' · Overdue':''}</span>`:''}
      </div>
    </div>
    <div class="task-acts">
      <button class="r-btn" onclick="toggle(${t.id})" title="${t.done?'Reopen':'Complete'}">
        ${t.done
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 00-4-4H4"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`}
      </button>
      <button class="r-btn del" onclick="askDelete(${t.id},'${esc(t.title)}')" title="Delete">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
      </button>
    </div>
  </div>`;
}

/* ---- TASK ACTIONS ---- */
function toggle(id) {
  const t = tasks.find(t => t.id === id); if (!t) return;
  t.done = !t.done; save(); render(); stats(); counts();
  toast(t.done ? `"${t.title}" completed.` : `"${t.title}" reopened.`, t.done ? 'success' : 'info');
}
function askDelete(id, title) {
  delId = id;
  document.getElementById('del-desc').textContent = `"${title}" will be permanently removed.`;
  document.getElementById('del-modal').classList.add('open');
}
function doDelete() {
  tasks = tasks.filter(t => t.id !== delId); delId = null;
  save(); render(); stats(); counts(); closeModal(); toast('Task deleted.','error');
}
function closeModal() { document.getElementById('del-modal').classList.remove('open'); delId = null; }
document.getElementById('del-modal').addEventListener('click', e => { if (e.target.id === 'del-modal') closeModal(); });
function clearDone() {
  const n = tasks.filter(t => t.done).length; if (!n) { toast('No completed tasks.','info'); return; }
  tasks = tasks.filter(t => !t.done); save(); render(); stats(); counts();
  toast(`${n} completed task${n>1?'s':''} cleared.`,'success');
}

/* ---- STATS & COUNTS ---- */
function stats() {
  const tot = tasks.length, done = tasks.filter(t => t.done).length;
  document.getElementById('s-total').textContent  = tot;
  document.getElementById('s-done').textContent   = done;
  document.getElementById('s-active').textContent = tot - done;
  document.getElementById('s-high').textContent   = tasks.filter(t => t.priority === 'high' && !t.done).length;
  document.getElementById('s-prog').style.width   = (tot ? Math.round(done/tot*100) : 0) + '%';
  document.getElementById('h-summary').textContent= `${tot} task${tot!==1?'s':''} · ${done} done`;
}
function counts() {
  document.getElementById('cnt-all').textContent    = tasks.length;
  document.getElementById('cnt-active').textContent = tasks.filter(t=>!t.done).length;
  document.getElementById('cnt-done').textContent   = tasks.filter(t=>t.done).length;
}

/* ---- TUTORIAL EVENTS ---- */
let currentTutorialStep = 1;
const totalTutorialSteps = 5;

function updateTutorialStep() {
  // Update step display
  document.getElementById('tutorial-step').textContent = `Step ${currentTutorialStep} of ${totalTutorialSteps}`;
  
  // Update step visibility
  document.querySelectorAll('.tutorial-step').forEach(step => {
    step.classList.toggle('active', step.dataset.step == currentTutorialStep);
  });
  
  // Update progress dots
  document.querySelectorAll('.dot').forEach((dot, index) => {
    dot.classList.toggle('active', index + 1 === currentTutorialStep);
  });
  
  // Update button states
  document.getElementById('tutorial-prev').disabled = currentTutorialStep === 1;
  const nextBtn = document.getElementById('tutorial-next');
  if (currentTutorialStep === totalTutorialSteps) {
    nextBtn.innerHTML = 'Finish <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>';
  } else {
    nextBtn.innerHTML = 'Next <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>';
  }
}

function nextStep() {
  if (currentTutorialStep < totalTutorialSteps) {
    currentTutorialStep++;
    updateTutorialStep();
  } else {
    // Tutorial completed
    toast('Tutorial completed! You now know how to navigate TaskFlow.', 'success');
    currentTutorialStep = 1;
    updateTutorialStep();
  }
}

function prevStep() {
  if (currentTutorialStep > 1) {  
    currentTutorialStep--;
    updateTutorialStep();
  }
}

function goToStep(step) {
  if (step >= 1 && step <= totalTutorialSteps) {
    currentTutorialStep = step;
    updateTutorialStep();
  }
}

/* ---- THEME TOGGLE (Button Click Event) ---- */
const sunSVG  = '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
const moonSVG = '<path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>';
function toggleTheme() {
  document.body.classList.toggle('light');
  const light = document.body.classList.contains('light');
  document.getElementById('t-icon').innerHTML = light ? sunSVG : moonSVG;
  localStorage.setItem('tf3_theme', light ? 'light' : 'dark');
  toast(`${light ? 'Light' : 'Dark'} mode.`, 'info');
}
if (localStorage.getItem('tf3_theme') === 'light') {
  document.body.classList.add('light');
  document.getElementById('t-icon').innerHTML = sunSVG;
}

/* ---- VIDEO MODAL ---- */
function openVideo() {
  document.getElementById('video-modal').classList.add('open');
  toast('Video opened. Learn TaskFlow features!', 'info');
}
function closeVideo() {
  const video = document.getElementById('overview-video');
  video.pause();
  video.currentTime = 0;
  document.getElementById('video-modal').classList.remove('open');
}
document.getElementById('video-modal').addEventListener('click', e => { if (e.target.id === 'video-modal') closeVideo(); });

/* ---- KBD PANEL ---- */
function openKbd()  { document.getElementById('kbd-panel').classList.add('open'); }
function closeKbd() { document.getElementById('kbd-panel').classList.remove('open'); }
document.getElementById('kbd-panel').addEventListener('click', e => { if (e.target.id==='kbd-panel') closeKbd(); });

/* ---- TOAST ---- */
function toast(msg, type='info') {
  const tc = document.getElementById('toasts'), el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<div class="t-dot"></div><span>${msg}</span>`;
  tc.prepend(el);
  setTimeout(() => { el.style.animation='tOut .22s var(--ease) forwards'; setTimeout(()=>el.remove(),220); }, 3000);
}

/* ---- UTILS ---- */
function save() { localStorage.setItem('tf3', JSON.stringify(tasks)); }
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

/* ---- HERO SCROLL ---- */
function scrollToContent() {
  const statsSection = document.querySelector('.stats-strip');
  if (statsSection) {
    statsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}