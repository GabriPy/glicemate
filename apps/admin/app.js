const PAGE_SIZE = 50;

const state = { q: '', role: 'all', page: 1, total: 0 };
const rows = document.querySelector('#rows');
const summary = document.querySelector('#summary');
const errorBox = document.querySelector('#error');
const pageLabel = document.querySelector('#page-label');
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');
const search = document.querySelector('#search');
const role = document.querySelector('#role');
const filters = document.querySelector('#filters');
const refresh = document.querySelector('#refresh');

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

async function performAction(action, id, email) {
  let path = `/api/admin/users/${encodeURIComponent(id)}`;
  let method = 'DELETE';
  let body;

  if (action === 'suspend') {
    const reason = window.prompt(
      'Motivo della sospensione (minimo 3 caratteri). L’utente verrà disconnesso:',
    );
    if (reason === null) return;
    if (reason.trim().length < 3) {
      window.alert('Inserisci un motivo di almeno 3 caratteri.');
      return;
    }
    path += '/suspend';
    method = 'POST';
    body = { reason: reason.trim() };
  } else if (action === 'restore') {
    if (!window.confirm('Riattivare questo account?')) return;
    path += '/suspend';
  } else if (action === 'delete') {
    const confirmation = window.prompt(
      `Eliminazione definitiva. Scrivi l'email esatta per confermare:\n${email}`,
    );
    if (confirmation === null) return;
    if (confirmation.trim().toLowerCase() !== email.toLowerCase()) {
      window.alert('Email non corrispondente. Eliminazione annullata.');
      return;
    }
    body = { confirmEmail: confirmation.trim() };
  } else {
    return;
  }

  try {
    await mutate(path, method, body);
    await load();
  } catch (error) {
    window.alert(`Operazione non riuscita: ${error instanceof Error ? error.message : error}`);
  }
}

rows.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.getAttribute('data-action');
  const id = button.getAttribute('data-id');
  const email = button.getAttribute('data-email');
  if (!action || !id) return;
  void performAction(action, id, email || '');
});

function renderRow(user) {
  const status = statusOf(user);
  const roleLabel = user.role === 'caregiver' ? 'Caregiver' : 'Proprietario';
  const roleTone = user.role === 'caregiver' ? '' : 'owner';
  const totp = user.totpEnabled ? '2FA attiva' : '2FA non attiva';
  const verified = user.emailVerifiedAt ? 'Email verificata' : 'Email non verificata';
  return `
    <tr>
      <td>
        <div class="user-name">${escapeHtml(user.displayName || user.username)}</div>
        <div class="user-email">${escapeHtml(user.email)}</div>
        <div class="sub">@${escapeHtml(user.username)} · ${escapeHtml(verified)} · ${escapeHtml(totp)}</div>
      </td>
      <td><span class="badge ${roleTone}">${roleLabel}</span></td>
      <td>
        <span class="badge ${status.tone}">${status.label}</span>
        ${
          user.inactivityWarnedAt
            ? `<div class="sub">Avviso: ${escapeHtml(formatDate(user.inactivityWarnedAt))}</div>`
            : ''
        }
      </td>
      <td>
        ${escapeHtml(formatDate(user.lastSeenAt))}
        ${
          user.lastCaregiverAccessAt
            ? `<div class="sub">Caregiver: ${escapeHtml(formatDate(user.lastCaregiverAccessAt))}</div>`
            : ''
        }
      </td>
      <td>
        <div class="counts">
          <span class="count">${user.readingsCount} letture</span>
          <span class="count">${user.eventsCount} eventi</span>
          <span class="count">${user.devicesCount} dispositivi</span>
        </div>
      </td>
      <td>
        <div class="counts">
          <span class="count">${user.outgoingSharesCount} invitati</span>
          <span class="count">${user.incomingSharesCount} ricevuti</span>
        </div>
      </td>
      <td>${user.activeSessionsCount}</td>
      <td>
        <div class="actions">
          ${
            user.suspendedAt
              ? `<button class="mini success" data-action="restore" data-id="${escapeHtml(user.id)}">Riattiva</button>`
              : `<button class="mini warning" data-action="suspend" data-id="${escapeHtml(user.id)}">Sospendi</button>`
          }
          <button class="mini danger" data-action="delete" data-id="${escapeHtml(user.id)}" data-email="${escapeHtml(user.email)}">Elimina</button>
        </div>
        ${user.suspendedReason ? `<div class="sub">${escapeHtml(user.suspendedReason)}</div>` : ''}
      </td>
    </tr>`;
}

function render() {
  const pages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
  pageLabel.textContent = `Pagina ${state.page} di ${pages} · ${state.total} utenti`;
  prev.disabled = state.page <= 1;
  next.disabled = state.page >= pages;
}

async function load() {
  errorBox.hidden = true;
  rows.innerHTML = '<tr><td colspan="7" class="empty">Caricamento…</td></tr>';
  summary.textContent = 'Caricamento…';

  const params = new URLSearchParams({
    role: state.role,
    page: String(state.page),
  });
  if (state.q) params.set('q', state.q);

  try {
    const response = await fetch(`/api/admin/users?${params.toString()}`, {
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (response.status === 404 || response.status === 403) {
      rows.innerHTML = '<tr><td colspan="7" class="empty">Nessun utente disponibile.</td></tr>';
      summary.textContent = '';
      throw new Error(
        'Accesso admin non disponibile. Verifica Cloudflare Access e ADMIN_API_TOKEN.',
      );
    }
    if (!response.ok) throw new Error(`Errore API (${response.status})`);

    const data = await response.json();
    state.total = Number(data.total ?? 0);
    if (data.items?.length) {
      rows.innerHTML = data.items.map(renderRow).join('');
    } else {
      rows.innerHTML = '<tr><td colspan="8" class="empty">Nessun utente trovato.</td></tr>';
    }
    summary.textContent = `${state.total} account registrati`;
    render();
  } catch (error) {
    errorBox.hidden = false;
    errorBox.textContent = error instanceof Error ? error.message : String(error);
    summary.textContent = '';
    rows.innerHTML = '<tr><td colspan="8" class="empty">Impossibile caricare la lista.</td></tr>';
    render();
  }
}

filters.addEventListener('submit', (event) => {
  event.preventDefault();
  state.q = search.value.trim();
  state.role = role.value;
  state.page = 1;
  void load();
});

prev.addEventListener('click', () => {
  if (state.page <= 1) return;
  state.page -= 1;
  void load();
});

next.addEventListener('click', () => {
  const pages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
  if (state.page >= pages) return;
  state.page += 1;
  void load();
});

refresh.addEventListener('click', () => void load());

void ensureCsrf();
void load();
