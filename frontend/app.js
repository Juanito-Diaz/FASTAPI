const DEFAULT_API_URL = 'https://fastapi-brown-mu.vercel.app';
const STORAGE_KEYS = {
  apiUrl: 'fastapi_movies_api_url',
  token: 'fastapi_movies_jwt_token',
};

const els = {
  apiHostToggleBtn: document.getElementById('apiHostToggleBtn'),
  apiHostLabel: document.getElementById('apiHostLabel'),
  apiEditorBar: document.getElementById('apiEditorBar'),
  apiUrlForm: document.getElementById('apiUrlForm'),
  apiUrlInput: document.getElementById('apiUrlInput'),
  closeApiEditorBtn: document.getElementById('closeApiEditorBtn'),

  openCreateModalBtn: document.getElementById('openCreateModalBtn'),
  logoutBtn: document.getElementById('logoutBtn'),
  toastArea: document.getElementById('toastArea'),

  loginPanel: document.getElementById('loginPanel'),
  loginForm: document.getElementById('loginForm'),
  loginEmail: document.getElementById('loginEmail'),
  loginPassword: document.getElementById('loginPassword'),
  fillDemoBtn: document.getElementById('fillDemoBtn'),

  workspacePanel: document.getElementById('workspacePanel'),
  copyTokenBtn: document.getElementById('copyTokenBtn'),
  movieCount: document.getElementById('movieCount'),
  searchByIdForm: document.getElementById('searchByIdForm'),
  searchIdInput: document.getElementById('searchIdInput'),
  filterCategoryForm: document.getElementById('filterCategoryForm'),
  filterCategoryInput: document.getElementById('filterCategoryInput'),
  loadAllBtn: document.getElementById('loadAllBtn'),
  categoryChips: document.getElementById('categoryChips'),
  moviesGrid: document.getElementById('moviesGrid'),
  emptyState: document.getElementById('emptyState'),

  movieDialog: document.getElementById('movieDialog'),
  movieDialogTitle: document.getElementById('movieDialogTitle'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelModalBtn: document.getElementById('cancelModalBtn'),
  movieForm: document.getElementById('movieForm'),
  editingMovieId: document.getElementById('editingMovieId'),
  movieTitle: document.getElementById('movieTitle'),
  movieOverview: document.getElementById('movieOverview'),
  movieYear: document.getElementById('movieYear'),
  movieRating: document.getElementById('movieRating'),
  movieCategory: document.getElementById('movieCategory'),
  movieSubmitBtn: document.getElementById('movieSubmitBtn'),
};

let knownCategories = [];
let activeChip = 'ALL';

function normalizeBaseUrl(url) {
  return (url || '').trim().replace(/\/+$/, '');
}

function getApiBaseUrl() {
  return normalizeBaseUrl(localStorage.getItem(STORAGE_KEYS.apiUrl) || DEFAULT_API_URL);
}

function updateHostLabel() {
  const url = getApiBaseUrl();
  try {
    els.apiHostLabel.textContent = new URL(url).host;
  } catch {
    els.apiHostLabel.textContent = url || 'Sin API';
  }
}

function getToken() {
  return localStorage.getItem(STORAGE_KEYS.token) || '';
}

function setToken(token) {
  if (token) {
    localStorage.setItem(STORAGE_KEYS.token, token);
  } else {
    localStorage.removeItem(STORAGE_KEYS.token);
  }
  renderAuthState();
}

function showToast(message, type = 'info') {
  els.toastArea.innerHTML = '';
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const text = document.createElement('span');
  text.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Cerrar mensaje');
  closeBtn.addEventListener('click', () => toast.remove());

  toast.appendChild(text);
  toast.appendChild(closeBtn);
  els.toastArea.appendChild(toast);
}

function extractErrorMessage(data, status) {
  if (!data) return `Error HTTP ${status}`;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : 'campo';
        return `${field}: ${item.msg}`;
      })
      .join(' | ');
  }
  if (typeof data.message === 'string') return data.message;
  return `Error HTTP ${status}`;
}

async function apiRequest(path, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error('Configura una URL válida para la API.');
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    throw new Error(extractErrorMessage(data, response.status));
  }

  return data;
}

function renderAuthState() {
  const loggedIn = Boolean(getToken());
  els.loginPanel.hidden = loggedIn;
  els.workspacePanel.hidden = !loggedIn;
  els.logoutBtn.hidden = !loggedIn;
  els.openCreateModalBtn.hidden = !loggedIn;
}

function openCreateModal() {
  els.editingMovieId.value = '';
  els.movieForm.reset();
  els.movieYear.value = '2024';
  els.movieRating.value = '8.5';
  els.movieDialogTitle.textContent = 'Nueva película';
  els.movieSubmitBtn.textContent = 'Guardar';
  els.movieDialog.showModal();
  els.movieTitle.focus();
}

function openEditModal(movie) {
  els.editingMovieId.value = String(movie.id);
  els.movieTitle.value = movie.title;
  els.movieOverview.value = movie.overview;
  els.movieYear.value = String(movie.year);
  els.movieRating.value = String(movie.rating);
  els.movieCategory.value = movie.category;

  els.movieDialogTitle.textContent = `Editar película #${movie.id}`;
  els.movieSubmitBtn.textContent = 'Guardar cambios';
  els.movieDialog.showModal();
  els.movieTitle.focus();
}

function createActionIcon(pathMarkup) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = pathMarkup;
  return svg;
}

function renderCategoryChips() {
  els.categoryChips.innerHTML = '';
  if (knownCategories.length === 0) return;

  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = `chip ${activeChip === 'ALL' ? 'chip-active' : ''}`;
  allChip.textContent = 'Todas';
  allChip.addEventListener('click', () => loadAllMovies(false));
  els.categoryChips.appendChild(allChip);

  knownCategories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip ${activeChip === cat ? 'chip-active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => filterByCategory(cat));
    els.categoryChips.appendChild(btn);
  });
}

function renderMovies(movies, rememberCategories = false) {
  const list = Array.isArray(movies) ? movies : [];
  const total = list.length;
  els.movieCount.textContent = `${total} ${total === 1 ? 'película' : 'películas'}`;

  if (rememberCategories) {
    knownCategories = [...new Set(list.map((m) => m.category).filter(Boolean))];
  }
  renderCategoryChips();

  els.moviesGrid.innerHTML = '';

  if (total === 0) {
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;

  list.forEach((movie) => {
    const card = document.createElement('article');
    card.className = 'movie-card';

    const top = document.createElement('div');
    top.className = 'card-top';

    const badges = document.createElement('div');
    badges.className = 'card-badges';

    const catPill = document.createElement('span');
    catPill.className = 'cat-pill';
    catPill.textContent = movie.category;

    const idLabel = document.createElement('span');
    idLabel.className = 'id-label';
    idLabel.textContent = `#${movie.id}`;

    badges.appendChild(catPill);
    badges.appendChild(idLabel);

    const ratingPill = document.createElement('span');
    ratingPill.className = 'rating-pill';
    ratingPill.textContent = `★ ${Number(movie.rating).toFixed(1)}`;

    top.appendChild(badges);
    top.appendChild(ratingPill);

    const body = document.createElement('div');

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const titleEl = document.createElement('h2');
    titleEl.className = 'card-title';
    titleEl.textContent = movie.title;

    const yearEl = document.createElement('span');
    yearEl.className = 'card-year';
    yearEl.textContent = `(${movie.year})`;

    titleRow.appendChild(titleEl);
    titleRow.appendChild(yearEl);

    const overviewEl = document.createElement('p');
    overviewEl.className = 'card-overview';
    overviewEl.textContent = movie.overview;

    body.appendChild(titleRow);
    body.appendChild(overviewEl);

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'card-action';
    editBtn.appendChild(createActionIcon('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'));
    editBtn.append('Editar');
    editBtn.addEventListener('click', () => openEditModal(movie));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'card-action card-action-danger';
    deleteBtn.appendChild(createActionIcon('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'));
    deleteBtn.append('Eliminar');
    deleteBtn.addEventListener('click', () => handleDeleteMovie(movie));

    footer.appendChild(editBtn);
    footer.appendChild(deleteBtn);

    card.appendChild(top);
    card.appendChild(body);
    card.appendChild(footer);
    els.moviesGrid.appendChild(card);
  });
}

async function loadAllMovies(showSuccessToast = false) {
  if (!getToken()) {
    showToast('Inicia sesión para consultar las películas.', 'error');
    return;
  }
  try {
    activeChip = 'ALL';
    const movies = await apiRequest('/movies');
    renderMovies(movies, true);
    if (showSuccessToast) {
      showToast(`Catálogo actualizado (${movies.length}).`, 'success');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function filterByCategory(category) {
  try {
    activeChip = category;
    const movies = await apiRequest(`/movies/?category=${encodeURIComponent(category)}`);
    renderMovies(movies, false);
  } catch (err) {
    renderMovies([], false);
    showToast(err.message, 'error');
  }
}

async function handleDeleteMovie(movie) {
  const confirmed = window.confirm(`¿Eliminar "${movie.title}"?`);
  if (!confirmed) return;

  try {
    const res = await apiRequest(`/movies/${movie.id}`, { method: 'DELETE' });
    showToast(res.message || 'Película eliminada.', 'success');
    await loadAllMovies(false);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Light-dismiss fallback for browsers without native closedby="any"
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutsideDialog = (event, dialog) => {
    const r = dialog.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  };
  let pressedOutside = false;
  els.movieDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutsideDialog(e, els.movieDialog);
  });
  els.movieDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutsideDialog(e, els.movieDialog)) {
      els.movieDialog.close();
    }
  });
}

els.apiHostToggleBtn.addEventListener('click', () => {
  const isHidden = els.apiEditorBar.hidden;
  els.apiEditorBar.hidden = !isHidden;
  els.apiHostToggleBtn.setAttribute('aria-expanded', String(isHidden));
  if (isHidden) {
    els.apiUrlInput.focus();
  }
});

els.closeApiEditorBtn.addEventListener('click', () => {
  els.apiEditorBar.hidden = true;
  els.apiHostToggleBtn.setAttribute('aria-expanded', 'false');
});

els.apiUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const normalized = normalizeBaseUrl(els.apiUrlInput.value);
  if (!normalized) {
    showToast('Ingresa una URL válida.', 'error');
    return;
  }
  localStorage.setItem(STORAGE_KEYS.apiUrl, normalized);
  els.apiUrlInput.value = normalized;
  updateHostLabel();
  els.apiEditorBar.hidden = true;
  els.apiHostToggleBtn.setAttribute('aria-expanded', 'false');
  showToast('URL de la API actualizada.', 'info');
});

els.fillDemoBtn.addEventListener('click', () => {
  els.loginEmail.value = 'briandevita16@gmail.com';
  els.loginPassword.value = '123';
  els.loginEmail.focus();
});

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = els.loginEmail.value.trim();
  const password = els.loginPassword.value;

  try {
    const token = await apiRequest('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (typeof token !== 'string' || !token) {
      throw new Error('No se recibió un token JWT válido.');
    }
    setToken(token);
    showToast('Sesión iniciada correctamente.', 'success');
    await loadAllMovies(false);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

els.logoutBtn.addEventListener('click', () => {
  setToken('');
  knownCategories = [];
  els.moviesGrid.innerHTML = '';
  els.categoryChips.innerHTML = '';
  showToast('Sesión cerrada.', 'info');
});

els.copyTokenBtn.addEventListener('click', async () => {
  const token = getToken();
  if (!token) return;
  try {
    await navigator.clipboard.writeText(token);
    showToast('Token JWT copiado al portapapeles.', 'info');
  } catch {
    showToast('No se pudo copiar el token.', 'error');
  }
});

els.openCreateModalBtn.addEventListener('click', openCreateModal);
els.closeModalBtn.addEventListener('click', () => els.movieDialog.close());
els.cancelModalBtn.addEventListener('click', () => els.movieDialog.close());

els.movieForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editingId = els.editingMovieId.value;
  const payload = {
    title: els.movieTitle.value.trim(),
    overview: els.movieOverview.value.trim(),
    year: Number(els.movieYear.value),
    rating: Number(els.movieRating.value),
    category: els.movieCategory.value.trim(),
  };

  try {
    if (editingId) {
      const res = await apiRequest(`/movies/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast(res.message || 'Película actualizada.', 'success');
    } else {
      const res = await apiRequest('/movies', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(res.message || 'Película agregada.', 'success');
    }
    els.movieDialog.close();
    await loadAllMovies(false);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

els.loadAllBtn.addEventListener('click', () => loadAllMovies(true));

els.searchByIdForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = Number(els.searchIdInput.value);
  if (!id) return;

  try {
    activeChip = '';
    const movie = await apiRequest(`/movies/${id}`);
    renderMovies([movie], false);
  } catch (err) {
    renderMovies([], false);
    showToast(err.message, 'error');
  }
});

els.filterCategoryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const category = els.filterCategoryInput.value.trim();
  if (!category) return;
  await filterByCategory(category);
});

(function init() {
  els.apiUrlInput.value = getApiBaseUrl();
  updateHostLabel();
  renderAuthState();
  if (getToken()) {
    loadAllMovies(false);
  }
})();
