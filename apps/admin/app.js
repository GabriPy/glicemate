const els = {
  rows: document.querySelector('#rows'),
  tableWrap: document.querySelector('#table-wrap'),
  empty: document.querySelector('#empty-state'),
  error: document.querySelector('#error'),
  range: document.querySelector('#range'),
  pager: document.querySelector('#pager'),
  search: document.querySelector('#search'),
  clearSearch: document.querySelector('#clear-search'),
  roles: document.querySelector('#roles'),
  sort: document.querySelector('#sort'),
  pageSize: document.querySelector('#page-size'),
  refresh: document.querySelector('#refresh'),
  stats: {
    total: document.querySelector('#stat-total'),
    owners: document.querySelector('#stat-owners'),
    caregivers: document.querySelector('#stat-caregivers'),
    suspended: document.querySelector('#stat-suspended'),
    unverified: document.querySelector('#stat-unverified'),
  },
  roleCounts: {
    all: document.querySelector('#role-count-all'),
    owner: document.querySelector('#role-count-owner'),
    caregiver: document.querySelector('#role-count-caregiver'),
  },
  drawer: document.querySelector('#drawer'),
  drawerTitle: document.querySelector('#drawer-title'),
  drawerBody: document.querySelector('#drawer-body'),
  drawerClose: document.querySelector('#drawer-close'),
  dialog: document.querySelector('#action-dialog'),
  dialogForm: document.querySelector('#action-form'),
  dialogTitle: document.querySelector('#dialog-title'),
  dialogDescription: document.querySelector('#dialog-description'),
  dialogField: document.querySelector('#dialog-field'),
  dialogLabel: document.querySelector('#dialog-label'),
  dialogInput: document.querySelector('#dialog-input'),
  dialogError: document.querySelector('#dialog-error'),
  dialogConfirm: document.querySelector('#dialog-confirm'),
  toast: document.querySelector('#toast'),
};

const state = {
  q: '',
  role: 'all',
  sort: 'newest',
  pageSize: 50,
  page: 1,
  total: 0,
  stats: { total: 0, owners: 0, caregivers: 0, suspended: 0, unverified: 0 },
  items: [],
  selected: null,
  pending: null,
};

let toastTimer;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(value) {
  if (!value) return 'Mai';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function relativeDate(value) {
  if (!value) return 'Mai';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Date.now() - date.getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days < 1) {
    const hours = Math.floor(diff / 3_600_000);
    if (hours < 1) return 'Ora';
    return `${hours} ${hours === 1 ? 'ora' : 'ore'} fa`;
  }
  if (days === 1) return 'Ieri';
  if (days < 30) return `${days} giorni fa`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? 'mese' : 'mesi'} fa`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'anno' : 'anni'} fa`;
}

function statusOf(user) {
  if (user.suspendedAt) return { label: 'Sospeso', tone: 'danger' };
  if (!user.emailVerifiedAt) return { label: 'Non verificato', tone: 'warning' };
  if (user.inactivityPausedAt) return { label: 'Sync sospesa', tone: 'warning' };
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    return { label: 'Bloccato', tone: 'danger' };
  }
  if (user.inactivityFinalWarnedAt) return { label: 'In scadenza', tone: 'warning' };
  if (user.inactivityWarnedAt) return { label: 'Avvisato', tone: 'warning' };
  return { label: 'Attivo', tone: 'success' };
}

function roleLabel(user) {
  return user.role === 'caregiver' ? 'Caregiver' : 'Proprietario';
}

function readCookie(name) {
  const match = document.cookie.match(
    new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)'),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrf() {
  await fetch('/api/auth/csrf', { credentials: 'same-origin' }).catch(() => null);
}

async function mutate(path, method, body) {
  await ensureCsrf();
  const csrf = readCookie('glicemate_csrf');
  const headers = { accept: 'application/json' };
  if (csrf) headers['x-csrf-token'] = csrf;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    let code = `HTTP ${response.status}`;
    try {
      const payload = await response.json();
      code = payload?.error?.code ?? code;
    } catch {
      /* ignore */
    }
    throw new Error(code);
  }
  return response;
}

function toast(message) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 3200);
}

function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('q');
  const role = params.get('role');
  const sort = params.get('sort');
  const page = Number(params.get('page'));
  const pageSize = Number(params.get('pageSize'));
  if (q) state.q = q.slice(0, 100);
  if (['all', 'owner', 'caregiver'].includes(role)) state.role = role;
  if (['newest', 'oldest', 'lastSeen', 'email'].includes(sort)) state.sort = sort;
  if ([25, 50, 100].includes(pageSize)) state.pageSize = pageSize;
  if (Number.isInteger(page) && page > 0) state.page = page;
  els.search.value = state.q;
  els.sort.value = state.sort;
  els.pageSize.value = String(state.pageSize);
  els.clearSearch.hidden = !state.q;
  updateRoleTabs();
}

function syncUrl() {
  const url = new URL(window.location.href);
  const params = url.searchParams;
  const set = (key, value) => {
    if (value) params.set(key, String(value));
    else params.delete(key);
  };
  set('q', state.q);
  set('role', state.role === 'all' ? '' : state.role);
  set('sort', state.sort === 'newest' ? '' : state.sort);
  set('pageSize', state.pageSize === 50 ? '' : state.pageSize);
  set('page', state.page === 1 ? '' : state.page);
  window.history.replaceState({}, '', `${url.pathname}${params.toString() ? `?${params}` : ''}`);
}

function updateRoleTabs() {
  for (const button of els.roles.querySelectorAll('[data-role]')) {
    const active = button.dataset.role === state.role;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  }
}

function renderStats() {
  const s = state.stats;
  els.stats.total.textContent = s.total;
  els.stats.owners.textContent = s.owners;
  els.stats.caregivers.textContent = s.caregivers;
  els.stats.suspended.textContent = s.suspended;
  els.stats.unverified.textContent = s.unverified;
  els.roleCounts.all.textContent = s.total;
  els.roleCounts.owner.textContent = s.owners;
  els.roleCounts.caregiver.textContent = s.caregivers;
}

function skeletonRows() {
  return Array.from({ length: 6 })
    .map(
      () => `
      <tr class="skeleton-row">
        <td class="col-user"><span class="skeleton" style="width:70%"></span><span class="skeleton" style="width:45%;margin-top:7px"></span></td>
        <td><span class="skeleton" style="width:55%"></span></td>
        <td><span class="skeleton" style="width:70%"></span></td>
        <td><span class="skeleton" style="width:55%"></span></td>
        <td><span class="skeleton" style="width:80%"></span></td>
        <td><span class="skeleton" style="width:60%"></span></td>
      </tr>`,
    )
    .join('');
}

function actionButtons(user) {
  return `
    ${
      user.suspendedAt
        ? `<button class="mini success" data-action="restore" data-id="${escapeHtml(user.id)}">Riattiva</button>`
        : `<button class="mini warning" data-action="suspend" data-id="${escapeHtml(user.id)}">Sospendi</button>`
    }
    <button class="mini danger" data-action="delete" data-id="${escapeHtml(user.id)}">Elimina</button>`;
}

function renderRow(user) {
  const status = statusOf(user);
  return `
    <tr data-id="${escapeHtml(user.id)}">
      <td class="col-user" data-label="Utente">
        <button class="user-button" type="button" data-open="${escapeHtml(user.id)}">
          <div class="user-name">${escapeHtml(user.displayName || user.username)}</div>
          <div class="user-email">${escapeHtml(user.email)}</div>
          <div class="sub">@${escapeHtml(user.username)} · ${user.emailVerifiedAt ? 'email verificata' : 'email non verificata'} · ${user.totpEnabled ? '2FA attiva' : '2FA assente'}</div>
        </button>
      </td>
      <td data-label="Ruolo"><span class="badge ${user.role === 'caregiver' ? '' : 'owner'}">${roleLabel(user)}</span></td>
      <td data-label="Stato">
        <span class="badge ${status.tone}">${status.label}</span>
        ${user.suspendedReason ? `<div class="sub">${escapeHtml(user.suspendedReason)}</div>` : ''}
        ${user.inactivityWarnedAt ? `<div class="sub">Avviso ${escapeHtml(relativeDate(user.inactivityWarnedAt))}</div>` : ''}
      </td>
      <td data-label="Ultimo accesso">
        <span title="${escapeHtml(formatDate(user.lastSeenAt))}">${escapeHtml(relativeDate(user.lastSeenAt))}</span>
        ${user.lastCaregiverAccessAt ? `<div class="sub">Caregiver ${escapeHtml(relativeDate(user.lastCaregiverAccessAt))}</div>` : ''}
      </td>
      <td data-label="Attività">
        <div class="chips">
          <span class="chip">${user.readingsCount} letture</span>
          <span class="chip">${user.eventsCount} eventi</span>
          <span class="chip">${user.devicesCount} dispositivi</span>
          <span class="chip">${user.outgoingSharesCount + user.incomingSharesCount} condivisioni</span>
          <span class="chip">${user.activeSessionsCount} sessioni</span>
        </div>
      </td>
      <td class="col-actions" data-label="Azioni">
        <div class="actions">${actionButtons(user)}</div>
      </td>
    </tr>`;
}

function renderRows() {
  if (!state.items.length) {
    els.tableWrap.hidden = true;
    els.empty.hidden = false;
    els.rows.innerHTML = '';
    return;
  }
  els.tableWrap.hidden = false;
  els.empty.hidden = true;
  els.rows.innerHTML = state.items.map(renderRow).join('');
}

function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, total, current, current - 1, current + 1]);
  if (current <= 4) [2, 3, 4, 5].forEach((page) => pages.add(page));
  if (current >= total - 3) {
    [total - 1, total - 2, total - 3, total - 4].forEach((page) => pages.add(page));
  }
  return [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
}

function renderPager() {
  const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
  const start = state.total ? (state.page - 1) * state.pageSize + 1 : 0;
  const end = Math.min(state.page * state.pageSize, state.total);
  els.range.textContent = state.total
    ? `${start}–${end} di ${state.total} utenti`
    : '0 utenti';

  const fragments = [];
  const button = (label, page, disabled = false, active = false) =>
    `<button class="page-btn${active ? ' is-active' : ''}" type="button" data-page="${page}" ${disabled ? 'disabled' : ''}>${label}</button>`;

  fragments.push(button('«', 1, state.page <= 1));
  fragments.push(button('‹', state.page - 1, state.page <= 1));
  const numbers = pageNumbers(state.page, pages);
  let previous = 0;
  for (const page of numbers) {
    if (previous && page - previous > 1) fragments.push('<span class="page-ellipsis">…</span>');
    fragments.push(button(String(page), page, false, page === state.page));
    previous = page;
  }
  fragments.push(button('›', state.page + 1, state.page >= pages));
  fragments.push(button('»', pages, state.page >= pages));
  els.pager.innerHTML = fragments.join('');
}

function detail(label, value, wide = false) {
  return `<div class="detail${wide ? ' detail-wide' : ''}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
}

function openDrawer(user) {
  state.selected = user;
  els.drawerTitle.textContent = user.displayName || user.username;
  const status = statusOf(user);
  els.drawerBody.innerHTML = `
    <div class="detail-grid">
      ${detail('Email', user.email, true)}
      ${detail('Username', `@${user.username}`)}
      ${detail('Ruolo', roleLabel(user))}
      ${detail('Stato', status.label)}
      ${detail('Email verificata', user.emailVerifiedAt ? formatDate(user.emailVerifiedAt) : 'No')}
      ${detail('2FA', user.totpEnabled ? 'Attiva' : 'Non attiva')}
      ${detail('Creato', formatDate(user.createdAt))}
      ${detail('Ultimo accesso', formatDate(user.lastSeenAt))}
      ${detail('Accesso caregiver', formatDate(user.lastCaregiverAccessAt))}
      ${detail('Letture', String(user.readingsCount))}
      ${detail('Eventi', String(user.eventsCount))}
      ${detail('Dispositivi', String(user.devicesCount))}
      ${detail('Condivisioni inviate', String(user.outgoingSharesCount))}
      ${detail('Condivisioni ricevute', String(user.incomingSharesCount))}
      ${detail('Sessioni attive', String(user.activeSessionsCount))}
      ${detail('Avviso inattività', user.inactivityWarnedAt ? formatDate(user.inactivityWarnedAt) : 'Nessuno')}
    </div>
    ${
      user.suspendedAt
        ? `<div class="drawer-section"><h3>Sospensione</h3><p class="muted">${escapeHtml(user.suspendedReason || 'Nessun motivo indicato')}<br />${escapeHtml(formatDate(user.suspendedAt))}</p></div>`
        : ''
    }
    <div class="drawer-actions">${actionButtons(user)}</div>`;
  els.drawer.hidden = false;
  document.body.style.overflow = 'hidden';
  els.drawerClose.focus();
}

function closeDrawer() {
  els.drawer.hidden = true;
  state.selected = null;
  document.body.style.overflow = '';
}

function openAction(action, user) {
  state.pending = { action, user };
  const isSuspend = action === 'suspend';
  const isDelete = action === 'delete';
  els.dialogError.hidden = true;
  els.dialogInput.value = '';
  els.dialogField.hidden = !isSuspend && !isDelete;
  els.dialogConfirm.className = `button ${isDelete ? 'danger' : ''}`;
  els.dialogConfirm.disabled = false;
  els.dialogConfirm.textContent = isSuspend ? 'Sospendi' : isDelete ? 'Elimina' : 'Riattiva';

  if (isSuspend) {
    els.dialogTitle.textContent = 'Sospendi utente';
    els.dialogDescription.textContent = 'L’utente verrà disconnesso e non potrà più accedere finché non viene riattivato.';
    els.dialogLabel.textContent = 'Motivo (obbligatorio, minima 3 caratteri)';
    els.dialogInput.maxLength = 500;
    els.dialogInput.placeholder = 'Es. violazione dei Termini, account compromesso…';
  } else if (isDelete) {
    els.dialogTitle.textContent = 'Elimina definitivamente';
    els.dialogDescription.textContent = `Questa azione cancella account, dati e condivisioni di ${user.email}. Non è reversibile.`;
    els.dialogLabel.textContent = `Scrivi l’email esatta per confermare: ${user.email}`;
    els.dialogInput.maxLength = 255;
    els.dialogInput.placeholder = user.email;
  } else {
    els.dialogTitle.textContent = 'Riattiva utente';
    els.dialogDescription.textContent = 'L’account potrà tornare ad accedere normalmente.';
  }

  els.dialog.showModal();
  if (!els.dialogField.hidden) els.dialogInput.focus();
  else els.dialogConfirm.focus();
}

function closeDialog() {
  state.pending = null;
  if (els.dialog.open) els.dialog.close();
}

async function submitAction(event) {
  event.preventDefault();
  const pending = state.pending;
  if (!pending) return;
  const { action, user } = pending;
  const value = els.dialogInput.value.trim();
  let path = `/api/admin/users/${encodeURIComponent(user.id)}`;
  let method = 'DELETE';
  let body;

  if (action === 'suspend') {
    if (value.length < 3) {
      showDialogError('Inserisci un motivo di almeno 3 caratteri.');
      return;
    }
    path += '/suspend';
    method = 'POST';
    body = { reason: value };
  } else if (action === 'delete') {
    if (value.toLowerCase() !== user.email.toLowerCase()) {
      showDialogError('Email non corrispondente. Eliminazione annullata.');
      return;
    }
    body = { confirmEmail: value };
  } else if (action === 'restore') {
    path += '/suspend';
  } else {
    return;
  }

  els.dialogConfirm.disabled = true;
  try {
    await mutate(path, method, body);
    closeDialog();
    closeDrawer();
    toast(action === 'suspend' ? 'Utente sospeso.' : action === 'delete' ? 'Utente eliminato.' : 'Utente riattivato.');
    await load();
  } catch (error) {
    showDialogError(`Operazione non riuscita: ${error instanceof Error ? error.message : error}`);
    els.dialogConfirm.disabled = false;
  }
}

function showDialogError(message) {
  els.dialogError.textContent = message;
  els.dialogError.hidden = false;
}

async function load() {
  els.error.hidden = true;
  els.empty.hidden = true;
  els.tableWrap.hidden = false;
  els.rows.innerHTML = skeletonRows();
  renderPager();

  const params = new URLSearchParams({
    role: state.role,
    sort: state.sort,
    pageSize: String(state.pageSize),
    page: String(state.page),
  });
  if (state.q) params.set('q', state.q);

  try {
    const response = await fetch(`/api/admin/users?${params.toString()}`, {
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (response.status === 404 || response.status === 403) {
      throw new Error(
        'Accesso admin non disponibile. Verifica Cloudflare Access e ADMIN_API_TOKEN.',
      );
    }
    if (!response.ok) throw new Error(`Errore API (${response.status})`);

    const data = await response.json();
    state.total = Number(data.total ?? 0);
    state.pageSize = Number(data.pageSize ?? state.pageSize);
    state.items = Array.isArray(data.items) ? data.items : [];
    state.stats = {
      total: Number(data.stats?.total ?? 0),
      owners: Number(data.stats?.owners ?? 0),
      caregivers: Number(data.stats?.caregivers ?? 0),
      suspended: Number(data.stats?.suspended ?? 0),
      unverified: Number(data.stats?.unverified ?? 0),
    };
    renderStats();

    const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
    if (state.page > pages) {
      state.page = pages;
      syncUrl();
      return load();
    }

    renderRows();
    renderPager();
    syncUrl();
  } catch (error) {
    els.error.hidden = false;
    els.error.textContent = error instanceof Error ? error.message : String(error);
    els.tableWrap.hidden = true;
    els.empty.hidden = true;
    els.rows.innerHTML = '';
    els.range.textContent = '';
    els.pager.innerHTML = '';
  }
}

/* Eventi filtri */
let searchTimer;
els.search.addEventListener('input', () => {
  const value = els.search.value.trim();
  els.clearSearch.hidden = !value;
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    if (value === state.q) return;
    state.q = value;
    state.page = 1;
    void load();
  }, 260);
});

els.search.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    els.search.value = '';
    els.clearSearch.hidden = true;
    state.q = '';
    state.page = 1;
    void load();
  }
});

els.clearSearch.addEventListener('click', () => {
  els.search.value = '';
  els.clearSearch.hidden = true;
  state.q = '';
  state.page = 1;
  els.search.focus();
  void load();
});

els.roles.addEventListener('click', (event) => {
  const button = event.target.closest('[data-role]');
  if (!button) return;
  state.role = button.dataset.role;
  state.page = 1;
  updateRoleTabs();
  void load();
});

els.sort.addEventListener('change', () => {
  state.sort = els.sort.value;
  state.page = 1;
  void load();
});

els.pageSize.addEventListener('change', () => {
  state.pageSize = Number(els.pageSize.value);
  state.page = 1;
  void load();
});

els.pager.addEventListener('click', (event) => {
  const button = event.target.closest('[data-page]');
  if (!button || button.disabled) return;
  const page = Number(button.dataset.page);
  if (!Number.isInteger(page) || page < 1) return;
  state.page = page;
  void load();
  document.querySelector('.table-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

els.refresh.addEventListener('click', () => void load());

/* Drawer */
els.rows.addEventListener('click', (event) => {
  const open = event.target.closest('[data-open]');
  if (open) {
    event.stopPropagation();
    const user = state.items.find((item) => item.id === open.dataset.open);
    if (user) openDrawer(user);
    return;
  }
  const action = event.target.closest('[data-action]');
  if (action) {
    event.stopPropagation();
    const user = state.items.find((item) => item.id === action.dataset.id);
    if (user) openAction(action.dataset.action, user);
    return;
  }
  const row = event.target.closest('tr[data-id]');
  if (!row || event.target.closest('button, a')) return;
  const user = state.items.find((item) => item.id === row.dataset.id);
  if (user) openDrawer(user);
});

els.drawerBody.addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]');
  if (!action || !state.selected) return;
  openAction(action.dataset.action, state.selected);
});

els.drawerClose.addEventListener('click', closeDrawer);
els.drawer.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-drawer]')) closeDrawer();
});

/* Dialog */
els.dialogForm.addEventListener('submit', (event) => void submitAction(event));
els.dialog.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-dialog]')) closeDialog();
});
els.dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeDialog();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (els.dialog.open) closeDialog();
    else if (!els.drawer.hidden) closeDrawer();
    return;
  }
  if (event.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '')) {
    event.preventDefault();
    els.search.focus();
  }
});

initFromUrl();
renderStats();
void ensureCsrf();
void load();
