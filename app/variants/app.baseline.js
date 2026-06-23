// Acme Inventory — demo app behaviour.
// Intentionally tiny and dependency-free so the PoC can stage failures deterministically.
(function () {
  'use strict';

  const VALID = { username: 'qa', password: 'secret' };

  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function onLogin() {
    const u = document.querySelector('[data-testid="username"]').value.trim();
    const p = document.querySelector('[data-testid="password"]').value;
    const err = document.querySelector('[data-testid="login-error"]');
    if (u === VALID.username && p === VALID.password) {
      hide(err);
      hide(document.querySelector('[data-testid="login-view"]'));
      show(document.querySelector('[data-testid="app-view"]'));
    } else {
      show(err);
    }
  }

  function onAddItem() {
    const input = document.querySelector('[data-testid="new-item-input"]');
    const value = input.value.trim();
    const banner = document.querySelector('[data-testid="success-banner"]');
    if (value === '') {
      // Negative path: empty input adds nothing and shows no success banner.
      return;
    }
    // BEHAVIOUR-APPEND: append the new item to the list.
    const li = document.createElement('li');
    li.textContent = value;
    document.querySelector('[data-testid="item-list"]').appendChild(li);
    input.value = '';
    show(banner);
  }

  document.querySelector('[data-testid="login-btn"]').addEventListener('click', onLogin);
  document.querySelector('[data-testid="add-item-btn"]').addEventListener('click', onAddItem);
})();
