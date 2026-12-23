// StarCloud shared UX: dark/light theme, Ctrl+K command palette, Hinglish nav labels, skeleton helper.
// Loaded by the admin header and the user sidebar. Everything is rendered with textContent (no HTML from data).
(function () {
  'use strict';

  // ---------- Theme (dark is the default; choice saved in localStorage) ----------
  var THEME_KEY = 'sc-theme';
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t === 'light' ? 'light' : 'dark');
  }
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function toggleTheme() {
    var next = currentTheme() === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* private mode: ignore */ }
    if (themeBtn) themeBtn.title = next === 'light' ? 'Dark mode par jao' : 'Light mode par jao';
  }
  var saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
  applyTheme(saved === 'light' ? 'light' : 'dark');

  // ---------- Language: English (default) or Hinglish (romanised Hindi) for nav labels ----------
  var LANG_KEY = 'sc-lang';
  var HINGLISH = {
    'Dashboard': 'Dashboard',
    'My Virtual Machines': 'Meri Virtual Machines',
    'My Profile': 'Meri Profile',
    'Security & 2FA': 'Security aur 2FA',
    'Lifecycle & Expiry': 'Expiry aur Lifecycle',
    'Settings': 'Settings',
    'OS Templates': 'OS Templates',
    'Users': 'Users',
    'Audit Log': 'Audit Log',
    'Operations': 'Operations',
    'Admin Panel': 'Admin Panel'
  };
  var lang = 'en';
  try { lang = localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'; } catch (e) { /* ignore */ }

  function applyLang() {
    var els = document.querySelectorAll('.nav-text');
    Array.prototype.forEach.call(els, function (el) {
      var en = el.getAttribute('data-en') || el.textContent.trim();
      el.setAttribute('data-en', en);
      el.textContent = lang === 'hi' && HINGLISH[en] ? HINGLISH[en] : en;
    });
    document.documentElement.setAttribute('lang', lang === 'hi' ? 'hi-Latn' : 'en');
  }
  function toggleLang() {
    lang = lang === 'hi' ? 'en' : 'hi';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
    applyLang();
  }

  // ---------- Styles for the palette and the theme button (kept here so no page needs changes) ----------
  var css = [
    '.sc-palette-bg{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:none;align-items:flex-start;justify-content:center;padding-top:12vh}',
    '.sc-palette-bg.open{display:flex}',
    '.sc-palette{width:min(560px,92vw);background:var(--bg-modal,#111);color:var(--text-primary,#fff);border:1px solid var(--border-card,#333);border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden}',
    '.sc-palette input{width:100%;box-sizing:border-box;padding:14px 16px;border:0;outline:0;background:transparent;color:inherit;font-size:16px;border-bottom:1px solid var(--border-subtle,#222)}',
    '.sc-palette ul{list-style:none;margin:0;padding:6px;max-height:50vh;overflow:auto}',
    '.sc-palette li{padding:9px 12px;border-radius:8px;cursor:pointer;display:flex;justify-content:space-between;gap:12px}',
    '.sc-palette li.active,.sc-palette li:hover{background:var(--bg-card-hover,#222)}',
    '.sc-palette li small{opacity:.55;font-size:12px}',
    '.sc-palette .sc-empty{padding:12px;opacity:.6}',
    '.sc-skeleton{display:block;height:14px;margin:8px 0;border-radius:6px;background:linear-gradient(90deg,var(--bg-track,#222) 25%,var(--bg-card-hover,#333) 50%,var(--bg-track,#222) 75%);background-size:200% 100%;animation:sc-shimmer 1.2s infinite linear}',
    '@keyframes sc-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}',
    '@media (prefers-reduced-motion: reduce){.sc-skeleton{animation:none}}',
    '.sc-float-btn{width:34px;height:34px;border-radius:50%;border:1px solid var(--border-card,#444);background:var(--bg-card,#111);color:var(--text-primary,#fff);cursor:pointer}',
    ':root[data-theme="light"]{--bg-primary:#f5f7fb;--bg-secondary:#eef1f7;--bg-card:rgba(255,255,255,.96);--bg-card-hover:rgba(240,243,250,1);--bg-sidebar:rgba(255,255,255,.97);--bg-header:rgba(255,255,255,.92);--bg-input:#fff;--bg-modal:#fff;--bg-overlay:rgba(20,20,30,.5);--bg-tooltip:#222;--bg-table-hover:rgba(0,0,0,.03);--bg-table-stripe:rgba(0,0,0,.015);--bg-badge:#eceff5;--bg-elevated:#fff;--bg-track:rgba(0,0,0,.08);--text-primary:#111827;--text-secondary:#374151;--text-muted:#6b7280;--text-disabled:#9ca3af;--border-color:rgba(0,0,0,.14);--border-color-hover:rgba(0,0,0,.3);--border-subtle:rgba(0,0,0,.07);--border-card:rgba(0,0,0,.1);--gradient-mesh:none}',
    ':root[data-theme="light"] body{background-image:none}'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---------- Header buttons: theme + language (only where a header exists) ----------
  var themeBtn = null;
  function addHeaderButtons() {
    if (document.getElementById('scThemeBtn')) return;
    var right = document.querySelector('.header-right');
    var floating = false;
    if (!right) {
      // Pages without the admin header get a small floating pair instead
      right = document.createElement('div');
      right.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:900;display:flex;gap:6px';
      document.body.appendChild(right);
      floating = true;
    }
    themeBtn = document.createElement('button');
    themeBtn.id = 'scThemeBtn';
    themeBtn.className = 'header-btn';
    themeBtn.type = 'button';
    themeBtn.textContent = '◐';
    themeBtn.title = currentTheme() === 'light' ? 'Dark mode par jao' : 'Light mode par jao';
    themeBtn.setAttribute('aria-label', 'Toggle light and dark theme');
    themeBtn.addEventListener('click', toggleTheme);
    right.insertBefore(themeBtn, right.firstChild);

    var langBtn = document.createElement('button');
    langBtn.id = 'scLangBtn';
    langBtn.className = 'header-btn';
    langBtn.type = 'button';
    langBtn.textContent = lang === 'hi' ? 'EN' : 'हि';
    langBtn.title = 'English / Hinglish';
    langBtn.addEventListener('click', function () { toggleLang(); langBtn.textContent = lang === 'hi' ? 'EN' : 'हि'; });
    right.insertBefore(langBtn, right.firstChild);
    if (floating) { themeBtn.className = 'sc-float-btn'; langBtn.className = 'sc-float-btn'; }
  }

  // ---------- Command palette (Ctrl+K / Cmd+K) ----------
  var items = [];
  var sel = 0;
  var bg, input, list;
  function buildPalette() {
    bg = document.createElement('div');
    bg.className = 'sc-palette-bg';
    bg.setAttribute('role', 'dialog');
    bg.setAttribute('aria-label', 'Command palette');
    var box = document.createElement('div');
    box.className = 'sc-palette';
    input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Page ya action dhoondho… (Ctrl+K)';
    list = document.createElement('ul');
    box.appendChild(input);
    box.appendChild(list);
    bg.appendChild(box);
    document.body.appendChild(bg);
    bg.addEventListener('click', function (e) { if (e.target === bg) closePalette(); });
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); paintSel(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); paintSel(); e.preventDefault(); }
      else if (e.key === 'Enter') { if (shown[sel]) run(shown[sel]); e.preventDefault(); }
      else if (e.key === 'Escape') { closePalette(); }
    });
  }
  function collect() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('a.nav-item[href]'), function (a) {
      var t = a.querySelector('.nav-text');
      var label = t ? (t.getAttribute('data-en') || t.textContent.trim()) : a.textContent.trim();
      if (label) out.push({ label: label, hint: a.getAttribute('href'), go: a.getAttribute('href') });
    });
    out.push({ label: 'Theme badlo (dark / light)', hint: 'action', fn: toggleTheme });
    out.push({ label: 'Language badlo (English / Hinglish)', hint: 'action', fn: function () { toggleLang(); } });
    return out;
  }
  var shown = [];
  function render() {
    var q = input.value.trim().toLowerCase();
    items = collect();
    shown = items.filter(function (it) { return !q || it.label.toLowerCase().indexOf(q) !== -1; });
    sel = 0;
    list.textContent = '';
    if (!shown.length) {
      var empty = document.createElement('li');
      empty.className = 'sc-empty';
      empty.textContent = 'Kuch nahi mila';
      list.appendChild(empty);
      return;
    }
    shown.forEach(function (it, i) {
      var li = document.createElement('li');
      li.setAttribute('data-i', String(i));
      var name = document.createElement('span');
      name.textContent = it.label;
      var hint = document.createElement('small');
      hint.textContent = it.hint;
      li.appendChild(name);
      li.appendChild(hint);
      li.addEventListener('click', function () { run(it); });
      list.appendChild(li);
    });
    paintSel();
  }
  function paintSel() {
    Array.prototype.forEach.call(list.querySelectorAll('li'), function (li, i) {
      li.classList.toggle('active', i === sel);
    });
  }
  function run(it) {
    closePalette();
    if (it.fn) it.fn();
    else if (it.go) window.location.href = it.go;
  }
  function openPalette() {
    if (!bg) buildPalette();
    bg.classList.add('open');
    input.value = '';
    render();
    input.focus();
  }
  function closePalette() { if (bg) bg.classList.remove('open'); }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (bg && bg.classList.contains('open')) closePalette(); else openPalette();
    }
  });

  // ---------- Skeleton helper: window.scSkeleton(element, lines) shows shimmer lines while data loads ----------
  window.scSkeleton = function (el, lines) {
    if (!el) return;
    el.textContent = '';
    for (var i = 0; i < (lines || 3); i++) {
      var d = document.createElement('span');
      d.className = 'sc-skeleton';
      d.style.width = (60 + ((i * 17) % 35)) + '%';
      el.appendChild(d);
    }
  };

  function init() { addHeaderButtons(); applyLang(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
