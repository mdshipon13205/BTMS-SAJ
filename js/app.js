/* app.js - navigation, session and top bar */
(function () {
  'use strict';
  var App = window.App = {};
  var session = null;
  var current = 'home';
  var view = document.getElementById('view');

  function parse(route) {
    var i = route.indexOf('-');
    return i < 0 ? [route, ''] : [route.slice(0, i), route.slice(i + 1)];
  }
  function valid(route) {
    var p = parse(route);
    if (['home', 'staff', 'guest', 'about', 'exit'].indexOf(p[0]) >= 0) return !p[1];
    if (['portal', 'login', 'register', 'reset'].indexOf(p[0]) >= 0) return Bank.ROLES.indexOf(p[1]) >= 0;
    return p[0] === 'app' && !!session;
  }

  App.render = function () {
    if (!valid(current)) current = 'home';
    var p = parse(current);
    if (p[0] === 'app') Screens.dashboard(view, session, p[1]);
    else Screens[p[0]](view, p[1]);
    view.classList.remove('enter');
    void view.offsetWidth;
    view.classList.add('enter');
    document.getElementById('nav-logout').hidden = !session;
  };

  function show(route) {
    current = valid(route) ? route : 'home';
    App.render();
    window.scrollTo(0, 0);
    var h = view.querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  App.go = function (route) {
    var leaving = session && route.indexOf('app') !== 0 && route !== 'about';
    if (leaving) {
      var guest = session.guest;
      UI.confirm(guest ? 'Leave guest mode?' : 'Log out and leave the portal?', 'You will return to the public screens.', guest ? 'Leave' : 'Log out', 'Stay').then(function (yes) {
        if (yes) { session = null; navigate(route); }
      });
      return;
    }
    navigate(route);
  };
  function navigate(route) {
    try { location.hash = route; } catch (e) { /* sandboxed */ }
    show(route);
  }

  App.login = function (account) {
    session = { role: account.role, accountNumber: account.accountNumber, name: account.name, guest: false };
    UI.toast('success', 'Login Successful! Welcome, ' + account.name + ' (' + Bank.getRoleDisplayName(account.role) + ').');
    if (account.balance < Bank.LOW_BALANCE_LIMIT) {
      UI.toast('warning', 'Balance Alert: Account balance ($' + account.balance.toFixed(2) + ') is below $' + Bank.LOW_BALANCE_LIMIT.toFixed(2) + '!');
    }
    navigate('app-dash');
  };

  App.startGuest = function (role) {
    var first = Bank.loadAllAccounts().filter(function (a) { return a.role === role; })[0];
    if (role === 'Customer' && !first) { UI.toast('error', 'No customer account exists. Use "Reset demo data" to restore one.'); return; }
    session = { role: role, accountNumber: first ? first.accountNumber : -1, name: 'Guest', guest: true };
    navigate('app-dash');
  };

  App.logout = function () {
    if (!session) return;
    var s = session;
    session = null;
    UI.toast('info', s.guest ? 'You left guest mode.' : 'Logging out of ' + Screens.SHORT[s.role] + ' Portal...');
    navigate(s.guest ? 'home' : 'portal-' + s.role);
  };

  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (go && go.dataset.go) { App.go(go.dataset.go); return; }
    var t = e.target.closest('[data-toggle]');
    if (t) {
      var input = document.getElementById(t.dataset.toggle);
      var hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      t.textContent = hidden ? 'Hide' : 'Show';
    }
  });

  /* Number keys work like the console menu */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-back')) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || !/^[0-9]$/.test(e.key)) return;
    var el = view.querySelector('[data-key="' + e.key + '"]');
    if (el) { e.preventDefault(); el.click(); }
  });

  window.addEventListener('hashchange', function () {
    var route = location.hash.slice(1) || 'home';
    if (route === current) return;
    if (session && route.indexOf('app') !== 0 && route !== 'about') {
      /* browser Back out of a portal: stay, then ask */
      try { history.replaceState(null, '', '#' + current); } catch (err) { /* ignore */ }
      App.go(route);
      return;
    }
    show(route);
  });

  document.getElementById('nav-logout').addEventListener('click', App.logout);
  document.getElementById('nav-reset').addEventListener('click', function () {
    UI.confirm('Reset demo data?', 'All accounts return to the five built-in defaults and you go back to the main menu.', 'Reset data', 'Cancel').then(function (yes) {
      if (!yes) return;
      Bank.resetDemoData();
      session = null;
      navigate('home');
      UI.toast('success', 'Demo data restored: 5 default accounts.');
    });
  });
  var toggle = document.getElementById('nav-cfn');
  toggle.addEventListener('change', function () { document.body.classList.toggle('hide-c', !toggle.checked); });

  Bank.initializeDefaultAccounts();
  current = location.hash.slice(1) || 'home';
  App.render();
})();
