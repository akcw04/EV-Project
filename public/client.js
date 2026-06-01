'use strict';

const state = {
  currentFetchFn: null,
  currentPage: 1,
  totalPages: 1
};

const evBadge = (evType) =>
  evType.includes('BEV')
    ? { cls: 'badge-bev', label: 'BEV' }
    : { cls: 'badge-phev', label: 'PHEV' };

const renderVehicleCard = (vehicle) => {
  const badge = evBadge(vehicle.evType);

  return `
    <div class="vehicle-card">
      <div class="vc-head">
        <span class="vc-name">${vehicle.makeModel}</span>
        <span class="vc-year">${vehicle.modelYear}</span>
      </div>
      <div class="vc-info">
        <p>&#128205; ${vehicle.cityState}</p>
        <p><span class="badge ${badge.cls}">${badge.label}</span></p>
        <p>Range: <span class="vc-range">${vehicle.electricRange} mi</span></p>
      </div>
    </div>`;
};

const renderGrid = (vehicles) =>
  `<div class="vehicle-grid">${vehicles.map(renderVehicleCard).join('')}</div>`;

const renderStatCard = (value, label) => `
  <div class="stat-card">
    <div class="stat-value">${value}</div>
    <div class="stat-label">${label}</div>
  </div>`;

const renderHeader = (title, meta) => `
  <div class="results-header">
    <span class="results-title">${title}</span>
    <span class="results-meta">${meta}</span>
  </div>`;

const renderPagination = (page, totalPages, total) => `
  <div class="pagination">
    ${page > 1
      ? `<button onclick="changePage(${page - 1})">&#8592; Prev</button>`
      : ''}
    <span class="page-info">Page ${page} of ${totalPages} &nbsp;(${total} records)</span>
    ${page < totalPages
      ? `<button onclick="changePage(${page + 1})">Next &#8594;</button>`
      : ''}
    ${totalPages > 1
      ? '<button class="btn-viewall" onclick="viewAll()">View All</button>'
      : ''}
  </div>`;

const escapeHTML = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderSelectOptions = (placeholder) => (options) => [
  `<option value="">${escapeHTML(placeholder)}</option>`,
  ...options.map(({ value, count }) =>
    `<option value="${escapeHTML(value)}">${escapeHTML(value)} (${count})</option>`
  )
].join('');

const setHTML = (html) => {
  document.getElementById('resultsPanel').innerHTML = html;
};

const setLoading = () => setHTML(`
  <div class="loading">
    <div class="spinner"></div>
    <span>Loading...</span>
  </div>`);

const parseJsonResponse = (res) =>
  res.json().then((json) => {
    if (!res.ok) {
      throw new Error(json.error || 'Request failed.');
    }

    return json;
  });

const setSelectOptions = (selectId, placeholder, options) => {
  const select = document.getElementById(selectId);
  if (!select) return;
  select.innerHTML = renderSelectOptions(placeholder)(options);
};

const setInputValue = (inputId, value) => {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.value = value;
};

const syncSelectValue = (selectId, value) => {
  const select = document.getElementById(selectId);
  if (!select) return;
  select.value = value;
};

const getInputValue = (inputId) =>
  document.getElementById(inputId).value.trim();

const activeFilters = () => ({
  year: getInputValue('yearInput'),
  make: getInputValue('makeInput').toUpperCase(),
  city: getInputValue('cityInput'),
  threshold: getInputValue('thresholdInput')
});

const activeFilterEntries = (filters) =>
  Object.entries(filters).filter(([, value]) => value !== '');

const buildFilterUrl = (filters) => {
  const params = new URLSearchParams();

  activeFilterEntries(filters).forEach(([key, value]) => {
    params.set(key, value);
  });

  const queryString = params.toString();
  return queryString ? `/api/vehicles/filter?${queryString}` : '/api/vehicles';
};

const filterTitle = (filters) => {
  const labels = {
    year: 'Year',
    make: 'Make',
    city: 'City',
    threshold: 'Range above'
  };

  const parts = activeFilterEntries(filters).map(([key, value]) =>
    key === 'threshold' ? `${labels[key]} ${value} miles` : `${labels[key]} ${value}`
  );

  return parts.length > 0
    ? `Filtered Vehicles - ${parts.join(', ')}`
    : 'All Electric Vehicles';
};

const loadFilterOptions = () => {
  fetch('/api/vehicles/filter-options')
    .then(parseJsonResponse)
    .then((json) => {
      setSelectOptions('citySelect', 'Choose a city...', json.cities || []);
      setSelectOptions('yearSelect', 'Choose a year...', json.years || []);
      setSelectOptions('makeSelect', 'Choose a make...', json.makes || []);
    })
    .catch(() => {
      setSelectOptions('citySelect', 'Cities unavailable', []);
      setSelectOptions('yearSelect', 'Years unavailable', []);
      setSelectOptions('makeSelect', 'Makes unavailable', []);
    });
};

const fetchList = (title) => (url) => (page = 1) => (all = false) => {
  setLoading();

  state.currentFetchFn = fetchList(title)(url);
  state.currentPage = page;

  const separator = url.includes('?') ? '&' : '?';
  const fullUrl = all ? `${url}${separator}all=true` : `${url}${separator}page=${page}`;

  fetch(fullUrl)
    .then(parseJsonResponse)
    .then((json) => {
      state.totalPages = json.totalPages || 1;

      if (!json.data || json.data.length === 0) {
        setHTML(
          renderHeader(title, '0 results') +
          '<div class="no-results"><p>No vehicles match this query.</p></div>'
        );
        return;
      }

      const meta = all
        ? `Showing all ${json.total} records`
        : `Page ${page} of ${json.totalPages} &nbsp;&middot;&nbsp; ${json.total} total`;

      setHTML(
        renderHeader(title, meta) +
        renderGrid(json.data) +
        (all ? '' : renderPagination(page, json.totalPages, json.total))
      );
    })
    .catch((err) => {
      setHTML(`<div class="no-results"><p>Error: ${err.message}</p></div>`);
    });
};

const fetchStat = (title) => (url) => (renderFn) => {
  setLoading();

  fetch(url)
    .then(parseJsonResponse)
    .then((json) => setHTML(renderHeader(title, '') + renderFn(json)))
    .catch((err) => {
      setHTML(`<div class="no-results"><p>Error: ${err.message}</p></div>`);
    });
};

const changePage = (page) => {
  if (state.currentFetchFn) {
    state.currentFetchFn(page)(false);
  }
};

const viewAll = () => {
  if (state.currentFetchFn) {
    state.currentFetchFn(1)(true);
  }
};

const displayAll = () =>
  fetchList('All Electric Vehicles')('/api/vehicles')(1)(false);

const findAllBEV = () =>
  fetchList('Battery Electric Vehicles (BEV) — via JS')('/api/vehicles/bev')(1)(false);

// ── Prolog-backed equivalents ───────────────────────────────────────
// These hit /api/prolog/* which shells out to swipl and consults
// data/prolog/ev_knowledge.pl. Results are shaped identically to the
// JS endpoints, so the same renderVehicleCard renders them visibly the
// same way for a side-by-side paradigm comparison.

const fetchPrologList = (title) => (url) => {
  setLoading();

  state.currentFetchFn = null;
  state.currentPage = 1;

  fetch(url)
    .then(parseJsonResponse)
    .then((json) => {
      const ruleTag = json.rule ? `Rule: ${json.rule}` : 'Prolog';
      const meta = `${ruleTag} &nbsp;&middot;&nbsp; ${json.total} record(s)`;

      if (!json.data || json.data.length === 0) {
        setHTML(
          renderHeader(title, meta) +
          '<div class="no-results"><p>No vehicles match this query.</p></div>'
        );
        return;
      }

      setHTML(renderHeader(title, meta) + renderGrid(json.data));
    })
    .catch((err) => {
      setHTML(`<div class="no-results"><p>Error: ${err.message}</p></div>`);
    });
};

const findAllBEVProlog = () =>
  fetchPrologList('Battery Electric Vehicles (BEV) — via Prolog')(
    '/api/prolog/all-bev'
  );

const searchMakeProlog = () => {
  const make = getInputValue('makeInput');

  if (make === '') {
    setHTML('<div class="no-results"><p>Enter a make first.</p></div>');
    return;
  }

  fetchPrologList(`Vehicles by Make "${make.toUpperCase()}" — via Prolog`)(
    `/api/prolog/by-make?make=${encodeURIComponent(make)}`
  );
};

const searchCityProlog = () => {
  const city = getInputValue('cityInput');

  if (city === '') {
    setHTML('<div class="no-results"><p>Enter a city first.</p></div>');
    return;
  }

  fetchPrologList(`Vehicles in "${city}" — via Prolog`)(
    `/api/prolog/in-city?city=${encodeURIComponent(city)}`
  );
};

const searchThresholdProlog = () => {
  const threshold = getInputValue('thresholdInput');

  if (threshold === '') {
    setHTML('<div class="no-results"><p>Enter a threshold first.</p></div>');
    return;
  }

  fetchPrologList(`Electric Range > ${threshold} miles — via Prolog`)(
    `/api/prolog/range-above?threshold=${encodeURIComponent(threshold)}`
  );
};

const applyFilters = () => {
  const filters = activeFilters();

  syncSelectValue('yearSelect', filters.year);
  syncSelectValue('makeSelect', filters.make);
  syncSelectValue('citySelect', filters.city);

  fetchList(filterTitle(filters))(buildFilterUrl(filters))(1)(false);
};

const clearFilters = () => {
  setInputValue('yearInput', '');
  setInputValue('makeInput', '');
  setInputValue('cityInput', '');
  setInputValue('thresholdInput', '');
  syncSelectValue('yearSelect', '');
  syncSelectValue('makeSelect', '');
  syncSelectValue('citySelect', '');
  displayAll();
};

const getAverageRange = () =>
  fetchStat('Average Electric Range')('/api/vehicles/average-range')(
    (json) => renderStatCard(
      `${json.averageRange} mi`,
      `Average across all ${json.totalVehicles} vehicles`
    )
  );

const getMaxRange = () =>
  fetchStat('Vehicle with Maximum Electric Range')('/api/vehicles/max-range')(
    (json) => renderStatCard(
      `${json.electricRange} mi`,
      `${json.vehicle.makeModel} &nbsp;(${json.vehicle.modelYear}) &nbsp;&middot;&nbsp; ${json.vehicle.cityState}`
    )
  );

const getBEVCount = () =>
  fetchStat('Battery Electric Vehicles (BEV)')('/api/vehicles/count-bev')(
    (json) => renderStatCard(json.count, json.type)
  );

const getPHEVCount = () =>
  fetchStat('Plug-in Hybrid Electric Vehicles (PHEV)')('/api/vehicles/count-phev')(
    (json) => renderStatCard(json.count, json.type)
  );

const sortByRange = () =>
  fetchList('Sorted by Electric Range (Highest to Lowest)')(
    '/api/vehicles/sort/range'
  )(1)(false);

const sortByYear = () =>
  fetchList('Sorted by Model Year (Chronological)')(
    '/api/vehicles/sort/year'
  )(1)(false);

const applyYearOption = () => {
  const year = document.getElementById('yearSelect').value;

  setInputValue('yearInput', year);
  applyFilters();
};

const applyMakeOption = () => {
  const make = document.getElementById('makeSelect').value;

  setInputValue('makeInput', make);
  applyFilters();
};

const applyCityOption = () => {
  const city = document.getElementById('citySelect').value;

  setInputValue('cityInput', city);
  applyFilters();
};

window.changePage = changePage;
window.viewAll = viewAll;
window.displayAll = displayAll;
window.findAllBEV = findAllBEV;
window.applyFilters = applyFilters;
window.clearFilters = clearFilters;
window.getAverageRange = getAverageRange;
window.getMaxRange = getMaxRange;
window.getBEVCount = getBEVCount;
window.getPHEVCount = getPHEVCount;
window.sortByRange = sortByRange;
window.sortByYear = sortByYear;
window.applyYearOption = applyYearOption;
window.applyMakeOption = applyMakeOption;
window.applyCityOption = applyCityOption;
window.findAllBEVProlog = findAllBEVProlog;
window.searchMakeProlog = searchMakeProlog;
window.searchCityProlog = searchCityProlog;
window.searchThresholdProlog = searchThresholdProlog;

window.addEventListener('DOMContentLoaded', loadFilterOptions);
