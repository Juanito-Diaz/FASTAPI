const DEFAULT_API_URL = 'https://fastapi-brown-mu.vercel.app';
const STORAGE_KEYS = {
  apiUrl: 'fastapi_movies_api_url',
  token: 'fastapi_movies_jwt_token',
};

const els = {
  apiUrlInput: document.getElementById('apiUrlInput'),
  saveApiUrlBtn: document.getElementById('saveApiUrlBtn'),
  authStatusBadge: document.getElementById('authStatusBadge'),
  toastArea: document.getElementById('toastArea'),

  loginForm: document.getElementById('loginForm'),
  loginEmail: document.getElementById('loginEmail'),
  loginPassword: document.getElementById('loginPassword'),
  loginBtn: document.getElementById('loginBtn'),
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
  activeQueryLabel: document.getElementById('activeQueryLabel'),
  moviesContainer: document.getElementById('moviesContainer'),
};

let currentMovies = [];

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
  if (!data) {
    return `Error HTTP ${status}`;
  }
  if (typeof data.detail === 'string') {
    return data.detail;
  }
  if (Array.isArray(data.detail)) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : 'campo';
        return `${field}: ${item.msg}`;
      })
      .join(' | ');
  }
  if (typeof data.message === 'string') {
    return data.message;
  }
  return `Error HTTP ${status}`;
}

async function apiRequest(path, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error('Configura una URL válida de la API.');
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
    els.authStatusBadge.textContent = 'Sesión JWT activa';
    els.authStatusBadge.className = 'badge badge-ok';
    els.logoutBtn.disabled = false;
    els.copyTokenBtn.disabled = false;
    els.tokenPreview.textContent = token;
  } else {
    els.authStatusBadge.textContent = 'Sin sesión JWT';
    els.authStatusBadge.className = 'badge badge-warn';
    els.logoutBtn.disabled = true;
    els.copyTokenBtn.disabled = true;
    els.tokenPreview.textContent = 'No autenticado. Inicia sesión para obtener el token.';
  }
}

function resetMovieForm() {
  els.editingMovieId.value = '';
  els.movieForm.reset();
  els.movieYear.value = '2023';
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

  els.movieFormTitle.textContent = `2. Editando Película #${movie.id}`;
  els.movieFormEndpoint.textContent = `PUT /movies/${movie.id}`;
  els.movieSubmitBtn.textContent = 'Guardar cambios';
  els.cancelEditBtn.hidden = false;
  els.movieTitle.focus();
}

function renderMovies(movies, queryLabel = '') {
  currentMovies = Array.isArray(movies) ? movies : [];
  const total = currentMovies.length;
  els.catalogCount.textContent = `${total} ${total === 1 ? 'película mostrada' : 'películas mostradas'}`;
  if (queryLabel) {
    els.activeQueryLabel.textContent = queryLabel;
  }

  els.moviesContainer.innerHTML = '';

  if (total === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<p>No se encontraron películas para esta consulta.</p>';
    els.moviesContainer.appendChild(empty);
    return;
  }

  currentMovies.forEach((movie) => {
    const card = document.createElement('article');
    card.className = 'movie-card';

    const top = document.createElement('div');
    top.className = 'movie-top';

    const idSpan = document.createElement('span');
    idSpan.className = 'movie-id';
    idSpan.textContent = `ID #${movie.id}`;

    const ratingSpan = document.createElement('span');
    ratingSpan.className = 'movie-rating';
    ratingSpan.textContent = `★ ${Number(movie.rating).toFixed(1)}`;

    top.appendChild(idSpan);
    top.appendChild(ratingSpan);

    const body = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'movie-title';
    title.textContent = movie.title;

    const overview = document.createElement('p');
    overview.className = 'movie-overview';
    overview.textContent = movie.overview;

    const meta = document.createElement('div');
    meta.className = 'movie-meta';

    const categoryPill = document.createElement('span');
    categoryPill.className = 'meta-pill';
    categoryPill.textContent = movie.category;

    const yearPill = document.createElement('span');
    yearPill.className = 'meta-pill';
    yearPill.textContent = `Año: ${movie.year}`;

    meta.appendChild(categoryPill);
    meta.appendChild(yearPill);

    body.appendChild(title);
    body.appendChild(overview);
    body.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'movie-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-secondary btn-sm';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', () => startEditMovie(movie));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-danger-outline btn-sm';
    deleteBtn.textContent = 'Eliminar';
    deleteBtn.addEventListener('click', () => handleDeleteMovie(movie));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    card.appendChild(top);
    card.appendChild(body);
    card.appendChild(actions);
    els.moviesContainer.appendChild(card);
  });
}

async function loadAllMovies() {
  if (!getToken()) {
    showToast('Debes iniciar sesión con JWT para consultar GET /movies.', 'error');
    return;
  }
  try {
    const movies = await apiRequest('/movies');
    renderMovies(movies, 'GET /movies (Bearer JWT)');
    showToast(`Catálogo cargado: ${movies.length} película(s).`, 'success');
  } catch (err) {
    showToast(`Error al cargar películas: ${err.message}`, 'error');
  }
}

async function handleDeleteMovie(movie) {
  const confirmed = window.confirm(`¿Eliminar la película "${movie.title}" (ID #${movie.id})?`);
  if (!confirmed) return;

  try {
    const res = await apiRequest(`/movies/${movie.id}`, { method: 'DELETE' });
    showToast(res.message || 'Película eliminada.', 'success');
    if (els.editingMovieId.value === String(movie.id)) {
      resetMovieForm();
    }
    if (getToken()) {
      await loadAllMovies();
    } else {
      renderMovies(
        currentMovies.filter((item) => item.id !== movie.id),
        `DELETE /movies/${movie.id}`
      );
    }
  } catch (err) {
    showToast(`Error al eliminar: ${err.message}`, 'error');
  }
}

els.saveApiUrlBtn.addEventListener('click', () => {
  const normalized = normalizeBaseUrl(els.apiUrlInput.value);
  if (!normalized) {
    showToast('Ingresa una URL válida para la API.', 'error');
    return;
  }
  localStorage.setItem(STORAGE_KEYS.apiUrl, normalized);
  els.apiUrlInput.value = normalized;
  showToast(`URL de la API actualizada: ${normalized}`, 'info');
});

els.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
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
    showToast('Sesión iniciada correctamente. Token JWT guardado.', 'success');
    await loadAllMovies();
  } catch (err) {
    showToast(`Error de autenticación: ${err.message}`, 'error');
  }
});

els.logoutBtn.addEventListener('click', () => {
  setToken('');
  currentMovies = [];
  els.moviesContainer.innerHTML =
    '<div class="empty-state"><p>Sesión cerrada. Inicia sesión para consultar GET /movies.</p></div>';
  els.catalogCount.textContent = '0 películas mostradas';
  els.activeQueryLabel.textContent = 'Sesión cerrada';
  showToast('Sesión JWT cerrada.', 'info');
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

els.movieForm.addEventListener('submit', async (event) => {
  event.preventDefault();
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
      await loadAllMovies();
    }
  } catch (err) {
    showToast(`Error al guardar película: ${err.message}`, 'error');
  }
});

els.cancelEditBtn.addEventListener('click', () => {
  resetMovieForm();
  showToast('Edición cancelada.', 'info');
});

els.loadAllBtn.addEventListener('click', loadAllMovies);

els.searchByIdForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = Number(els.searchIdInput.value);
  if (!id) return;

  try {
    const movie = await apiRequest(`/movies/${id}`);
    renderMovies([movie], `GET /movies/${id}`);
    showToast(`Película #${id} encontrada.`, 'success');
  } catch (err) {
    renderMovies([], `GET /movies/${id}`);
    showToast(`Búsqueda por ID: ${err.message}`, 'error');
  }
});

els.filterCategoryForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const category = els.filterCategoryInput.value.trim();
  if (!category) return;

  try {
    const movies = await apiRequest(`/movies/?category=${encodeURIComponent(category)}`);
    renderMovies(movies, `GET /movies/?category=${category}`);
    showToast(`Se encontraron ${movies.length} película(s) en "${category}".`, 'success');
  } catch (err) {
    renderMovies([], `GET /movies/?category=${category}`);
    showToast(`Filtro por categoría: ${err.message}`, 'error');
  }
});

(function init() {
  els.apiUrlInput.value = getApiBaseUrl();
  renderAuthState();
})();
