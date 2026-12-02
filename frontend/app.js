const DEFAULT_API_URL = 'https://fastapi-brown-mu.vercel.app';
const STORAGE_KEYS = {
  apiUrl: 'fastapi_movies_api_url',
  token: 'fastapi_movies_jwt_token',
};

const els = {
  apiUrlForm: document.getElementById('apiUrlForm'),
  apiUrlInput: document.getElementById('apiUrlInput'),
  authStatusBadge: document.getElementById('authStatusBadge'),
  authStatusText: document.getElementById('authStatusText'),
  toastArea: document.getElementById('toastArea'),

  loginForm: document.getElementById('loginForm'),
  loginEmail: document.getElementById('loginEmail'),
  loginPassword: document.getElementById('loginPassword'),
  fillDemoBtn: document.getElementById('fillDemoBtn'),
  logoutBtn: document.getElementById('logoutBtn'),
  copyTokenBtn: document.getElementById('copyTokenBtn'),
  tokenPreview: document.getElementById('tokenPreview'),

  movieForm: document.getElementById('movieForm'),
  movieFormTitle: document.getElementById('movieFormTitle'),
  movieFormEndpoint: document.getElementById('movieFormEndpoint'),
  editingMovieId: document.getElementById('editingMovieId'),
  movieTitle: document.getElementById('movieTitle'),
  movieOverview: document.getElementById('movieOverview'),
  movieYear: document.getElementById('movieYear'),
  movieRating: document.getElementById('movieRating'),
  movieCategory: document.getElementById('movieCategory'),
  movieSubmitBtn: document.getElementById('movieSubmitBtn'),
  cancelEditBtn: document.getElementById('cancelEditBtn'),

  loadAllBtn: document.getElementById('loadAllBtn'),
  searchByIdForm: document.getElementById('searchByIdForm'),
  searchIdInput: document.getElementById('searchIdInput'),
  filterCategoryForm: document.getElementById('filterCategoryForm'),
  filterCategoryInput: document.getElementById('filterCategoryInput'),
  catalogCount: document.getElementById('catalogCount'),
  categoryChips: document.getElementById('categoryChips'),
  moviesContainer: document.getElementById('moviesContainer'),
};

let allMovies = [];
let currentMovies = [];
let knownCategories = [];
let activeChip = 'ALL';
let categoryDebounceTimer = null;
let idDebounceTimer = null;

function normalizeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeBaseUrl(url) {
  return (url || '').trim().replace(/\/+$/, '');
}

function getApiBaseUrl() {
  return normalizeBaseUrl(localStorage.getItem(STORAGE_KEYS.apiUrl) || DEFAULT_API_URL);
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

let toastTimer = null;

function showToast(message, type = 'info', duration = 4000) {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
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
  closeBtn.addEventListener('click', () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    toast.remove();
  });

  toast.appendChild(text);
  toast.appendChild(closeBtn);
  els.toastArea.appendChild(toast);

  if (duration > 0) {
    toastTimer = setTimeout(() => {
      toast.remove();
      toastTimer = null;
    }, duration);
  }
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
  const token = getToken();
  if (token) {
    els.authStatusBadge.className = 'status-badge status-ok';
    els.authStatusText.textContent = 'Sesión JWT activa';
    els.logoutBtn.disabled = false;
    els.copyTokenBtn.disabled = false;
    els.tokenPreview.textContent = token;
  } else {
    els.authStatusBadge.className = 'status-badge status-warn';
    els.authStatusText.textContent = 'Sin sesión';
    els.logoutBtn.disabled = true;
    els.copyTokenBtn.disabled = true;
    els.tokenPreview.textContent = 'Sin token. Inicia sesión para generarlo.';
  }
}

function resetMovieForm() {
  els.editingMovieId.value = '';
  els.movieForm.reset();
  els.movieYear.value = '2024';
  els.movieRating.value = '8.5';
  els.movieFormTitle.textContent = '2. Nueva Película';
  els.movieFormEndpoint.textContent = 'POST /movies';
  els.movieSubmitBtn.textContent = 'Crear película';
  els.cancelEditBtn.hidden = true;
}

function startEditMovie(movie) {
  els.editingMovieId.value = String(movie.id);
  els.movieTitle.value = movie.title;
  els.movieOverview.value = movie.overview;
  els.movieYear.value = String(movie.year);
  els.movieRating.value = String(movie.rating);
  els.movieCategory.value = movie.category;

  els.movieFormTitle.textContent = `2. Editando #${movie.id}`;
  els.movieFormEndpoint.textContent = `PUT /movies/${movie.id}`;
  els.movieSubmitBtn.textContent = 'Guardar cambios';
  els.cancelEditBtn.hidden = false;
  els.movieTitle.focus();
}

function renderCategoryChips() {
  els.categoryChips.innerHTML = '';
  if (knownCategories.length === 0) return;

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `chip ${activeChip === 'ALL' ? 'chip-active' : ''}`;
  allBtn.textContent = 'Todas';
  allBtn.addEventListener('click', () => loadAllMovies(false));
  els.categoryChips.appendChild(allBtn);

  knownCategories.forEach((category) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `chip ${activeChip === category ? 'chip-active' : ''}`;
    chip.textContent = category;
    chip.addEventListener('click', () => filterByCategory(category));
    els.categoryChips.appendChild(chip);
  });
}

function renderMovies(movies, queryLabel = '', rememberCategories = false) {
  currentMovies = Array.isArray(movies) ? movies : [];
  const total = currentMovies.length;
  els.catalogCount.textContent = `${total} ${total === 1 ? 'película mostrada' : 'películas mostradas'}`;

  if (rememberCategories) {
    knownCategories = [...new Set(currentMovies.map((m) => m.category).filter(Boolean))];
  }
  renderCategoryChips();

  els.moviesContainer.innerHTML = '';

  if (total === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<p>No se encontraron películas para esta consulta.</p>';
    els.moviesContainer.appendChild(empty);
    return;
  }

  currentMovies.forEach((movie) => {
    const item = document.createElement('article');
    item.className = 'movie-item';

    const main = document.createElement('div');
    main.className = 'movie-main';

    const badges = document.createElement('div');
    badges.className = 'movie-badges';

    const idPill = document.createElement('span');
    idPill.className = 'id-pill';
    idPill.textContent = `#${movie.id}`;

    const catPill = document.createElement('span');
    catPill.className = 'cat-pill';
    catPill.textContent = movie.category;

    const yearPill = document.createElement('span');
    yearPill.className = 'year-pill';
    yearPill.textContent = `${movie.year}`;

    badges.appendChild(idPill);
    badges.appendChild(catPill);
    badges.appendChild(yearPill);

    const title = document.createElement('h3');
    title.className = 'movie-title';
    title.textContent = movie.title;

    const overview = document.createElement('p');
    overview.className = 'movie-overview';
    overview.textContent = movie.overview;

    main.appendChild(badges);
    main.appendChild(title);
    main.appendChild(overview);

    const side = document.createElement('div');
    side.className = 'movie-side';

    const rating = document.createElement('span');
    rating.className = 'rating-pill';
    rating.textContent = `★ ${Number(movie.rating).toFixed(1)}`;

    const actions = document.createElement('div');
    actions.className = 'movie-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-subtle btn-sm';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', () => startEditMovie(movie));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-danger-outline btn-sm';
    deleteBtn.textContent = 'Eliminar';
    deleteBtn.addEventListener('click', () => handleDeleteMovie(movie));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    side.appendChild(rating);
    side.appendChild(actions);

    item.appendChild(main);
    item.appendChild(side);
    els.moviesContainer.appendChild(item);
  });
}

async function loadAllMovies(showSuccessToast = true) {
  if (!getToken()) {
    showToast('Inicia sesión con JWT para consultar GET /movies.', 'error');
    return;
  }
  try {
    activeChip = 'ALL';
    const movies = await apiRequest('/movies');
    allMovies = Array.isArray(movies) ? movies : [];
    renderMovies(allMovies, 'GET /movies (Bearer JWT)', true);
    if (showSuccessToast) {
      showToast(`Catálogo cargado: ${allMovies.length} película(s).`, 'success');
    }
  } catch (err) {
    showToast(`Error al cargar películas: ${err.message}`, 'error');
  }
}

function getLocalCategoryMatches(rawTerm) {
  const norm = normalizeText(rawTerm);
  if (!norm) return allMovies;
  return allMovies.filter((movie) => normalizeText(movie.category).includes(norm));
}

async function filterByCategory(category) {
  const term = category.trim();
  if (!term) {
    if (allMovies.length > 0) {
      activeChip = 'ALL';
      renderMovies(allMovies, 'GET /movies (Bearer JWT)', false);
    } else if (getToken()) {
      await loadAllMovies(false);
    }
    return;
  }

  try {
    activeChip = category;
    const movies = await apiRequest(`/movies/?category=${encodeURIComponent(term)}`);
    renderMovies(movies, `GET /movies/?category=${term}`, false);
  } catch (err) {
    if (allMovies.length > 0) {
      const localMatches = getLocalCategoryMatches(term);
      if (localMatches.length > 0) {
        activeChip = '';
        renderMovies(localMatches, `Filtro similar: "${term}"`, false);
        return;
      }
    }
    renderMovies([], `GET /movies/?category=${term}`, false);
    showToast(`Filtro por categoría: ${err.message}`, 'error');
  }
}

async function handleDeleteMovie(movie) {
  const confirmed = window.confirm(`¿Eliminar la película "${movie.title}" (#${movie.id})?`);
  if (!confirmed) return;

  try {
    const res = await apiRequest(`/movies/${movie.id}`, { method: 'DELETE' });
    showToast(res.message || 'Película eliminada.', 'success');
    if (els.editingMovieId.value === String(movie.id)) {
      resetMovieForm();
    }
    if (getToken()) {
      await loadAllMovies(false);
    } else {
      renderMovies(
        currentMovies.filter((item) => item.id !== movie.id),
        `DELETE /movies/${movie.id}`,
        false
      );
    }
  } catch (err) {
    showToast(`Error al eliminar: ${err.message}`, 'error');
  }
}

els.apiUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const normalized = normalizeBaseUrl(els.apiUrlInput.value);
  if (!normalized) {
    showToast('Ingresa una URL válida para la API.', 'error');
    return;
  }
  localStorage.setItem(STORAGE_KEYS.apiUrl, normalized);
  els.apiUrlInput.value = normalized;
  showToast(`URL actualizada: ${normalized}`, 'info');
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
      throw new Error('La API no devolvió un token JWT válido.');
    }
    setToken(token);
    showToast('Sesión JWT iniciada correctamente.', 'success');
    await loadAllMovies(false);
  } catch (err) {
    showToast(`Error de autenticación: ${err.message}`, 'error');
  }
});

els.logoutBtn.addEventListener('click', () => {
  setToken('');
  allMovies = [];
  currentMovies = [];
  knownCategories = [];
  els.categoryChips.innerHTML = '';
  els.catalogCount.textContent = '0 películas mostradas';
  els.moviesContainer.innerHTML =
    '<div class="empty-state"><p>Sesión cerrada. Inicia sesión para consultar GET /movies.</p></div>';
  showToast('Sesión cerrada.', 'info');
});

els.copyTokenBtn.addEventListener('click', async () => {
  const token = getToken();
  if (!token) return;
  try {
    await navigator.clipboard.writeText(token);
    showToast('Token JWT copiado al portapapeles.', 'info');
  } catch {
    showToast('No se pudo copiar automáticamente el token.', 'error');
  }
});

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
      showToast(res.message || 'Película creada.', 'success');
    }

    resetMovieForm();
    if (getToken()) {
      await loadAllMovies(false);
    }
  } catch (err) {
    showToast(`Error al guardar película: ${err.message}`, 'error');
  }
});

els.cancelEditBtn.addEventListener('click', () => {
  resetMovieForm();
  showToast('Edición cancelada.', 'info');
});

els.loadAllBtn.addEventListener('click', () => loadAllMovies(false));

async function searchById(rawId) {
  const id = Number(rawId);
  if (!id) return;
  try {
    activeChip = '';
    const movie = await apiRequest(`/movies/${id}`);
    renderMovies([movie], `GET /movies/${id}`, false);
  } catch (err) {
    renderMovies([], `GET /movies/${id}`, false);
    showToast(`Búsqueda por ID: ${err.message}`, 'error');
  }
}

els.searchIdInput.addEventListener('input', () => {
  const raw = els.searchIdInput.value.trim();

  if (idDebounceTimer) {
    clearTimeout(idDebounceTimer);
    idDebounceTimer = null;
  }

  if (!raw) {
    activeChip = 'ALL';
    if (allMovies.length > 0) {
      renderMovies(allMovies, '', false);
    } else if (getToken()) {
      loadAllMovies(false);
    }
    return;
  }

  if (allMovies.length > 0) {
    const filtered = allMovies.filter((movie) => String(movie.id) === raw);
    activeChip = '';
    renderMovies(filtered, '', false);
    return;
  }

  const num = Number(raw);
  if (num >= 1) {
    idDebounceTimer = setTimeout(() => {
      searchById(num);
    }, 300);
  }
});

els.searchByIdForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const raw = els.searchIdInput.value.trim();
  if (!raw) {
    if (allMovies.length > 0) {
      activeChip = 'ALL';
      renderMovies(allMovies, '', false);
    } else if (getToken()) {
      await loadAllMovies(false);
    }
    return;
  }
  await searchById(raw);
});

els.filterCategoryInput.addEventListener('input', () => {
  const raw = els.filterCategoryInput.value.trim();

  if (categoryDebounceTimer) {
    clearTimeout(categoryDebounceTimer);
    categoryDebounceTimer = null;
  }

  if (!raw) {
    activeChip = 'ALL';
    if (allMovies.length > 0) {
      renderMovies(allMovies, 'GET /movies (Bearer JWT)', false);
    } else if (getToken()) {
      loadAllMovies(false);
    }
    return;
  }

  if (allMovies.length > 0) {
    const filtered = getLocalCategoryMatches(raw);
    const matchingCats = [...new Set(filtered.map((m) => m.category))];
    activeChip = matchingCats.length === 1 ? matchingCats[0] : '';
    renderMovies(filtered, `Filtro en vivo: "${raw}"`, false);
    return;
  }

  if (raw.length >= 3) {
    categoryDebounceTimer = setTimeout(() => {
      filterByCategory(raw);
    }, 300);
  }
});

els.filterCategoryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const category = els.filterCategoryInput.value.trim();
  if (!category) {
    if (allMovies.length > 0) {
      activeChip = 'ALL';
      renderMovies(allMovies, 'GET /movies (Bearer JWT)', false);
    } else if (getToken()) {
      await loadAllMovies(false);
    }
    return;
  }

  if (category.length < 3) {
    if (allMovies.length > 0) {
      const filtered = getLocalCategoryMatches(category);
      activeChip = '';
      renderMovies(filtered, `Filtro en vivo: "${category}"`, false);
    }
    return;
  }

  await filterByCategory(category);
});

(function init() {
  els.apiUrlInput.value = getApiBaseUrl();
  renderAuthState();
  if (getToken()) {
    loadAllMovies(false);
  }
})();
