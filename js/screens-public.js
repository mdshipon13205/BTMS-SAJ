/* screens-public.js - everything reachable before logging in */
(function () {
  'use strict';
  var S = window.Screens = window.Screens || {};
  var esc = UI.esc;
  var SHORT = { Admin: 'Admin / Bank Manager', Cashier: 'Cashier / Bank Teller', AccountOfficer: 'Account Officer / Auditor', Customer: 'Customer' };

  function choice(o) {
    return '<button type="button" class="choice" data-go="' + (o.go || '') + '" data-key="' + o.key + '"' + (o.id ? ' id="' + o.id + '"' : '') + '>' +
      '<kbd>' + o.key + '</kbd>' + UI.icon(o.icon) + '<span><strong>' + esc(o.title) + '</strong><small>' + esc(o.sub) + '</small></span></button>';
  }
  function back(to, label) {
    return '<button type="button" class="back" data-go="' + to + '">' + UI.icon('back') + esc(label || 'Back') + '</button>';
  }
  function parentOf(role) { return role === 'Cashier' || role === 'AccountOfficer' ? 'staff' : 'home'; }

  S.home = function (view) {
    view.innerHTML = '<div class="hero"><div class="hero-art">' + UI.rosette('draw') +
      '<h1 tabindex="-1">Banking Transaction Management System</h1>' +
      '<p>A C programming project: role-based accounts, deposits, withdrawals and encrypted records kept in a CSV file.</p></div>' +
      '<div class="hero-menu"><h2>Select your role</h2>' +
      choice({ key: 1, icon: 'admin', title: 'Admin / Bank Manager', sub: 'Create, close and list accounts', go: 'portal-Admin' }) +
      choice({ key: 2, icon: 'staff', title: 'Staff', sub: 'Cashier or Account Officer', go: 'staff' }) +
      choice({ key: 3, icon: 'customer', title: 'Customer', sub: 'Balance, deposit and withdrawal', go: 'portal-Customer' }) +
      choice({ key: 0, icon: 'exit', title: 'Exit', sub: 'Close the system', go: 'exit' }) +
      '<div class="guest-cta"><button type="button" class="btn brass" data-go="guest">' + UI.icon('guest') + 'Explore as Guest</button>' +
      '<span>No login needed. Uses demo data.</span></div>' + UI.cfn('main()') + '</div></div>';
  };

  S.staff = function (view) {
    view.innerHTML = back('home', 'Main menu') + UI.head('Staff role selection', 'Choose which staff portal to open.', 'staffSelectionMenu()') +
      '<div class="choices">' +
      choice({ key: 1, icon: 'deposit', title: 'Cashier / Bank Teller', sub: 'Deposits, withdrawals, account updates and saving records', go: 'portal-Cashier' }) +
      choice({ key: 2, icon: 'details', title: 'Account Officer / Auditor', sub: 'Account lists, totals and low-balance monitoring', go: 'portal-AccountOfficer' }) +
      choice({ key: 0, icon: 'back', title: 'Back to main menu', sub: 'Return to role selection', go: 'home' }) + '</div>';
  };

  S.portal = function (view, role) {
    view.innerHTML = back(parentOf(role)) + UI.head(SHORT[role] + ' portal', 'Log in, open a new account or recover a password.', 'rolePortalMenu("' + role + '")') +
      '<div class="choices">' +
      choice({ key: 1, icon: 'customer', title: 'Login', sub: 'Use your email and password', go: 'login-' + role }) +
      choice({ key: 2, icon: 'create', title: 'Create Account', sub: 'Register a new ' + SHORT[role] + ' account', go: 'register-' + role }) +
      choice({ key: 3, icon: 'reset', title: 'Reset Password', sub: 'Verify with account number, email and date of birth', go: 'reset-' + role }) +
      choice({ key: 0, icon: 'back', title: 'Back', sub: 'Return to the previous menu', go: parentOf(role) }) + '</div>';
  };

  S.login = function (view, role) {
    var demos = Bank.DEFAULTS.filter(function (d) { return d.role === role; });
    view.innerHTML = back('portal-' + role) + UI.head(SHORT[role] + ' login', 'Sign in with the email address on your account.', 'loginByRole("' + role + '")') +
      '<div class="split"><form id="login-form" class="panel" novalidate>' +
      UI.field({ name: 'email', label: 'Email address', maxlength: 99, autocomplete: 'off', placeholder: 'name@example.com', value: S.prefillEmail || '' }) +
      UI.field({ name: 'password', label: 'Password', type: 'password', maxlength: 49 }) +
      '<div class="form-msg"></div><div class="actions"><button class="btn primary" type="submit">Login</button>' +
      '<button type="button" class="btn brass" id="as-guest">Continue as Guest</button></div>' +
      '<p class="links"><button type="button" class="link" data-go="register-' + role + '">Create an account</button>' +
      '<button type="button" class="link" data-go="reset-' + role + '">Forgot password?</button></p></form>' +
      '<aside class="panel demo"><h2>Demo accounts</h2>' + demos.map(function (d) {
        return '<div class="demo-acc"><strong>' + esc(d.name) + (d.balance < Bank.LOW_BALANCE_LIMIT ? ' (low balance)' : '') + '</strong>' +
          '<span>' + esc(d.email) + '</span><span>Password: <code>' + esc(d.password) + '</code></span>' +
          '<button type="button" class="btn small" data-fill="' + d.accountNumber + '">Use this account</button></div>';
      }).join('') +
      '<button type="button" class="link" data-fill="wrong">Fill a wrong password (error demo)</button></aside></div>';
    S.prefillEmail = '';
    var form = view.querySelector('#login-form');
    view.querySelector('.demo').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fill]');
      if (!b) return;
      var d = b.dataset.fill === 'wrong' ? demos[0] : demos.filter(function (x) { return String(x.accountNumber) === b.dataset.fill; })[0];
      UI.clearErrors(form);
      form.elements.email.value = d.email;
      form.elements.password.value = b.dataset.fill === 'wrong' ? 'Wrong@000' : d.password;
    });
    view.querySelector('#as-guest').addEventListener('click', function () { App.startGuest(role); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      UI.clearErrors(form);
      var d = UI.values(form), errs = {};
      if (!d.email) errs.email = 'Email address is required.';
      if (!d.password) errs.password = 'Password is required.';
      if (d.email && d.password) {
        var r = Bank.loginByRole(role, d.email, d.password);
        if (r.ok) { App.login(r.account); return; }
        if (r.field) errs[r.field] = r.error;
        else form.querySelector('.form-msg').innerHTML = UI.message('error', r.error);
      }
      UI.showErrors(form, errs);
    });
  };

  S.register = function (view, role) {
    var opts = { role: role, submit: 'Create account', extra: '<button type="button" class="btn brass" id="as-guest">Skip registration, explore as Guest</button>' };
    view.innerHTML = back('portal-' + role) + UI.head('Create a ' + SHORT[role] + ' account', 'All fields are required.', 'createBankAccount("' + role + '", 0)') +
      '<div id="register-body">' + Forms.accountForm(opts) + '</div>';
    view.querySelector('#as-guest').addEventListener('click', function () { App.startGuest(role); });
    Forms.bindAccountForm(view, opts, function (a) {
      view.querySelector('#register-body').innerHTML = '<div class="panel">' + Forms.createdSummary(a) +
        '<div class="actions"><button type="button" class="btn primary" id="to-login">Go to login</button>' +
        '<button type="button" class="btn" data-go="home">Main menu</button></div></div>';
      view.querySelector('#to-login').addEventListener('click', function () { S.prefillEmail = a.email; App.go('login-' + role); });
      window.scrollTo(0, 0);
    });
  };

  S.reset = function (view, role) {
    view.innerHTML = back('portal-' + role) + UI.head('Reset password', 'Your identity is checked before the password changes.', 'resetPassword()') + '<div id="reset-body" class="narrow"></div>';
    Forms.resetFlow(view.querySelector('#reset-body'));
  };

  S.guest = function (view) {
    view.innerHTML = back('home', 'Main menu') + UI.head('Explore as Guest', 'Open any portal without a password. You can switch roles at any time.', '') +
      '<div class="choices">' + Bank.ROLES.map(function (r, i) {
        var icons = ['admin', 'deposit', 'details', 'customer'];
        var subs = ['Create, close and list accounts', 'Deposit, withdraw, update, view and save', 'Audit accounts and low balances', 'Your balance, deposit and withdrawal'];
        return choice({ key: i + 1, icon: icons[i], title: SHORT[r], sub: subs[i], id: 'guest-' + r });
      }).join('') + '</div><p class="note">Guest mode is added for this prototype. The C program always asks for a login.</p>';
    Bank.ROLES.forEach(function (r) {
      view.querySelector('#guest-' + r).addEventListener('click', function () { App.startGuest(r); });
    });
  };

  S.about = function (view) {
    var map = [
      ['Main menu and staff selection', 'main(), staffSelectionMenu()'], ['Role portal', 'rolePortalMenu()'], ['Login', 'loginByRole()'],
      ['Create account', 'createBankAccount()'], ['Close / delete account', 'closeDeleteAccount()'], ['View all accounts', 'viewAllAccounts()'],
      ['Deposit', 'depositMoney()'], ['Withdraw', 'withdrawMoney(), externalVerifySufficientBalance()'], ['Update account info', 'updateAccountInfo()'],
      ['Account details and total deposit', 'viewAccountDetailsAndTotalDeposit()'], ['Low balance warnings', 'monitorLowBalanceWarnings()'],
      ['Save account records', 'manualSaveRecords()'], ['Reset password', 'resetPassword()'],
      ['Records and file handling', 'loadAllAccounts(), saveAccountRecords()'], ['Password protection', 'encryptPassword(), decryptPassword()'],
      ['Input checks', 'isValidName(), isValidDOB(), isValidGender(), isValidPhone(), isValidEmail(), isValidPassword()']
    ];
    view.innerHTML = back('home', 'Main menu') + UI.head('Project overview', 'How each screen relates to the C source code.', '') +
      '<div class="panel table-wrap"><table><thead><tr><th>Screen or feature</th><th>C functions</th></tr></thead><tbody>' +
      map.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td><code>' + esc(m[1]) + '</code></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="split even"><section class="panel"><h2>Technology</h2><p>The original program is a C console application. This interface is written in HTML, CSS and JavaScript. ' +
      'It repeats the C rules in JavaScript and does not run the C code.</p><p>Records are kept in your browser as the same CSV text the C program writes to <code>bank_accounts.csv</code>. The two do not share a file.</p></section>' +
      '<section class="panel"><h2>Added for the prototype</h2><ul><li>Guest mode</li><li>Confirm password on registration</li><li>Demo helper buttons and demo data reset</li>' +
      '<li>Show and hide password</li><li>Pre-filled fields when updating an account</li></ul></section></div>';
  };

  S.exit = function (view) {
    view.innerHTML = '<div class="farewell">' + UI.rosette('') + '<h1 tabindex="-1">Thank You for Using Banking Transaction Management System!</h1>' +
      '<button type="button" class="btn primary" data-go="home">Start again</button></div>';
  };

  S.SHORT = SHORT;
})();
