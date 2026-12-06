(function () {
  'use strict';

  var root = document.documentElement;
  var themeToggle = document.getElementById('theme-toggle');
  var menuToggle = document.getElementById('menu-toggle');
  var nav = document.getElementById('main-nav');
  var overlay = document.getElementById('nav-overlay');

  function setTheme(theme) {
    root.dataset.theme = theme;
    try { localStorage.setItem('toolsvault_theme', theme); } catch (_) {}
    if (themeToggle) themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    var color = document.querySelector('meta[name="theme-color"]');
    if (color) color.setAttribute('content', theme === 'light' ? '#f8fafc' : '#0c0e12');
  }

  var savedTheme;
  try { savedTheme = localStorage.getItem('toolsvault_theme'); } catch (_) {}
  setTheme(savedTheme === 'light' ? 'light' : 'dark');

  if (themeToggle) themeToggle.addEventListener('click', function () {
    setTheme(root.dataset.theme === 'light' ? 'dark' : 'light');
  });

  function setMenu(open) {
    if (!nav || !menuToggle || !overlay) return;
    nav.classList.toggle('open', open);
    overlay.hidden = !open;
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }

  if (menuToggle && nav && overlay) {
    menuToggle.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    overlay.addEventListener('click', function () { setMenu(false); });
    nav.addEventListener('click', function (event) { if (event.target.closest('a')) setMenu(false); });
  }

  var search = document.getElementById('tool-search');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.tool-card[data-category]'));
  var filters = Array.prototype.slice.call(document.querySelectorAll('.filter-btn[data-category]'));
  if (!cards.length) return;

  var activeCategory = 'all';
  var count = document.getElementById('tool-count');
  var noResults = document.getElementById('no-results');
  function filterTools() {
    var query = search ? search.value.trim().toLowerCase() : '';
    var visible = 0;
    cards.forEach(function (card) {
      var categoryMatches = activeCategory === 'all' || card.dataset.category === activeCategory;
      var searchMatches = !query || (card.dataset.search || '').toLowerCase().indexOf(query) !== -1;
      card.hidden = !(categoryMatches && searchMatches);
      if (!card.hidden) visible++;
    });
    if (count) count.textContent = visible;
    if (noResults) noResults.hidden = visible !== 0;
  }
  if (search) search.addEventListener('input', filterTools);
  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      activeCategory = button.dataset.category;
      filters.forEach(function (filter) {
        var active = filter === button;
        filter.classList.toggle('active', active);
        filter.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      filterTools();
    });
  });
}());
