/* screens-dashboard.js - the four role portals and their operations */
(function () {
  'use strict';
  var S = window.Screens;
  var esc = UI.esc, money = UI.money;

  /* Menu numbers and labels follow the C dashboards */
  S.MENUS = {
    Admin: [[1, 'create', 'Create Bank Account'], [2, 'close', 'Close / Delete Account'], [3, 'all', 'View All Accounts'], [4, 'reset', 'Reset Password']],
    Cashier: [[1, 'deposit', 'Deposit Money'], [2, 'withdraw', 'Withdraw Money'], [3, 'update', 'Update Account Info'], [4, 'details', 'View Account Details & Total Deposit'], [5, 'save', 'Save Account Records'], [6, 'reset', 'Reset Password']],
    AccountOfficer: [[1, 'all', 'View All Accounts'], [2, 'details', 'View Account Details & Total Deposit'], [3, 'low', 'Monitor Low Balance Warnings'], [4, 'reset', 'Reset Password']],
    Customer: [[1, 'details', 'View My Account Details & Balance'], [2, 'deposit', 'Deposit Money'], [3, 'withdraw', 'Withdraw Money'], [4, 'update', 'Update My Account Info'], [5, 'reset', 'Reset Password']]
  };
  var FN = { Admin: 'adminDashboard()', Cashier: 'cashierDashboard()', AccountOfficer: 'accountOfficerDashboard()', Customer: 'customerDashboard()' };

  function isCustomer(s) { return s.role === 'Customer'; }
  function lowNote(a) {
    return a.balance < Bank.LOW_BALANCE_LIMIT ? UI.message('warning', 'Low Balance Alert', 'Balance is below $' + Bank.LOW_BALANCE_LIMIT.toFixed(2) + '!') : '';
  }
  function passbook(a, extra) {
    var low = a.balance < Bank.LOW_BALANCE_LIMIT;
    return '<div class="passbook' + (low ? ' low' : '') + '">' + UI.rosette('') +
      '<div><span>Account ' + a.accountNumber + '</span><strong class="holder">' + esc(a.name) + '</strong><span>' + esc(Bank.getRoleDisplayName(a.role)) + '</span></div>' +
      '<div class="bal"><span>Balance</span><strong>' + money(a.balance) + '</strong>' +
      '<em>' + (low ? 'Low balance warning' : 'Active / Healthy') + '</em></div>' + (extra || '') + '</div>';
  }

  /* Staff type an account number; customers are limited to their own account */
  function withAccount(box, session, button, then) {
    if (isCustomer(session)) {
      var own = Bank.findAccount(session.accountNumber);
      if (own) then(own, box); else box.innerHTML = UI.message('error', 'Account Not Found!');
      return;
    }
    box.innerHTML = '<form class="panel lookup" novalidate>' + UI.field({ name: 'number', label: 'Account number', inputmode: 'numeric', placeholder: 'e.g. 1005' }) +
      '<button class="btn primary">' + esc(button) + '</button></form><div class="result"></div>';
    var form = box.querySelector('form'), result = box.querySelector('.result');
    form.elements.number.addEventListener('input', function () { result.innerHTML = ''; UI.setError(form, 'number', ''); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      result.innerHTML = '';
      var r = Bank.lookup(form.elements.number.value);
      UI.setError(form, 'number', r.error || '');
      if (!r.error) then(r.account, result);
    });
  }

  var VIEWS = {};

  VIEWS.dash = function (body, s) {
    var t = Bank.totals(), stats = '';
    function stat(label, value) { return '<div class="stat"><span>' + label + '</span><strong>' + value + '</strong></div>'; }
    if (s.role === 'Admin') stats = stat('Accounts on file', t.count);
    if (s.role === 'Cashier') stats = stat('Total bank accounts', t.count) + stat('Total bank deposit', money(t.deposit));
    if (s.role === 'AccountOfficer') stats = stat('Total bank accounts', t.count) + stat('Total bank deposit', money(t.deposit)) + stat('Low balance accounts', Bank.lowBalanceAccounts().length);
    if (isCustomer(s)) {
      var a = Bank.findAccount(s.accountNumber);
      stats = a ? passbook(a) : UI.message('error', 'Account Not Found!');
    }
    body.innerHTML = UI.head(S.SHORT[s.role] + ' dashboard', s.guest ? 'You are browsing as a guest.' : 'Welcome, ' + s.name + '.', FN[s.role]) +
      '<div class="stats">' + stats + '</div><div class="tiles">' + S.MENUS[s.role].map(function (m) {
        return '<button type="button" class="tile" data-go="app-' + m[1] + '">' + UI.icon(m[1]) + '<span>' + esc(m[2]) + '</span><kbd>' + m[0] + '</kbd></button>';
      }).join('') + '</div>';
  };

  VIEWS.create = function (body) {
    var opts = { chooseRole: true, submit: 'Create account' };
    function render() {
      body.innerHTML = UI.head('Create bank account', 'As Bank Manager you can open an account for any role.', 'createBankAccount("Admin", 1)') +
        '<div class="slot">' + Forms.accountForm(opts) + '</div>';
      Forms.bindAccountForm(body, opts, function (a) {
        body.querySelector('.slot').innerHTML = '<div class="panel">' + Forms.createdSummary(a) +
          '<div class="actions"><button type="button" class="btn primary" id="more">Create another</button><button type="button" class="btn" data-go="app-all">View all accounts</button></div></div>';
        body.querySelector('#more').addEventListener('click', render);
        window.scrollTo(0, 0);
      });
    }
    render();
  };

  VIEWS.close = function (body, s) {
    body.innerHTML = UI.head('Close / delete account', 'Deleting removes the record from the file.', 'closeDeleteAccount()') + '<div class="slot"></div>';
    withAccount(body.querySelector('.slot'), s, 'Find account', function (a, out) {
      out.innerHTML = '<div class="panel">' + passbook(a) + '<div class="actions"><button type="button" class="btn danger" id="del">Close this account</button></div></div>';
      out.querySelector('#del').addEventListener('click', function () {
        UI.confirm('Confirm close/delete account?', '#' + a.accountNumber + ' ' + a.name + ', balance ' + money(a.balance) + '. This cannot be undone.', 'Yes, delete', 'No, cancel').then(function (yes) {
          if (!yes) { UI.toast('info', 'Account Deletion Cancelled.'); return; }
          var r = Bank.closeDeleteAccount(a.accountNumber);
          var msg = r.ok ? 'Account #' + a.accountNumber + ' Closed & Account Records Saved Successfully!' : r.error;
          out.innerHTML = UI.message(r.ok ? 'success' : 'error', msg);
          UI.toast(r.ok ? 'success' : 'error', msg);
        });
      });
    });
  };

  VIEWS.all = function (body) {
    var list = Bank.loadAllAccounts();
    body.innerHTML = UI.head('All accounts', list.length + ' record' + (list.length === 1 ? '' : 's') + ' loaded from the file.', 'viewAllAccounts()') +
      (list.length ? '<div class="panel table-wrap"><table><thead><tr><th>Acc No</th><th>Role</th><th>Name</th><th>Phone</th><th>Email</th><th class="num">Balance</th></tr></thead><tbody>' +
        list.map(function (a) {
          return '<tr><td>' + a.accountNumber + '</td><td>' + esc(a.role) + '</td><td>' + esc(a.name) + '</td><td>' + esc(a.phone) + '</td><td>' + esc(a.email) +
            '</td><td class="num' + (a.balance < Bank.LOW_BALANCE_LIMIT ? ' bad' : '') + '">' + money(a.balance) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : UI.message('error', 'No Account Records Found!'));
  };

  VIEWS.deposit = function (body, s) {
    body.innerHTML = UI.head('Deposit money', 'The amount must be greater than zero.', 'depositMoney()') +
      '<form class="panel narrow" novalidate>' +
      (isCustomer(s) ? '<p class="fixed">Your account: <strong>#' + s.accountNumber + '</strong></p>' : UI.field({ name: 'number', label: 'Account number', inputmode: 'numeric', placeholder: 'e.g. 1004' })) +
      UI.field({ name: 'amount', label: 'Deposit amount ($)', inputmode: 'decimal' }) +
      '<div class="actions"><button class="btn primary">Deposit</button></div></form><div class="result narrow"></div>';
    var form = body.querySelector('form'), out = body.querySelector('.result');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      UI.clearErrors(form);
      out.innerHTML = '';
      var n = s.accountNumber;
      if (!isCustomer(s)) {
        var found = Bank.lookup(form.elements.number.value);
        if (found.error) { UI.showErrors(form, { number: found.error }); return; }
        n = found.account.accountNumber;
      }
      var r = Bank.depositMoney(n, form.elements.amount.value);
      if (!r.ok) {
        if (r.field) UI.showErrors(form, { amount: r.error }); else out.innerHTML = UI.message('error', r.error);
        return;
      }
      form.elements.amount.value = '';
      out.innerHTML = UI.message('success', 'Deposit Successful & Account Records Saved!') +
        UI.facts([['Account holder', r.account.name], ['Deposited', money(r.amount)], ['New balance', money(r.account.balance)]]);
      UI.toast('success', 'Deposit Successful & Account Records Saved!');
    });
  };

  VIEWS.withdraw = function (body, s) {
    body.innerHTML = UI.head('Withdraw money', 'The balance is verified before any money leaves the account.', 'withdrawMoney(), externalVerifySufficientBalance()') + '<div class="slot narrow"></div>';
    var slot = body.querySelector('.slot');
    withAccount(slot, s, 'Find account', function (a, out) {
      out.innerHTML = '<form class="panel" novalidate>' + UI.facts([['Account holder', a.name], ['Available balance', money(a.balance)]]) +
        UI.field({ name: 'amount', label: 'Withdraw amount ($)', inputmode: 'decimal' }) +
        '<div class="actions"><button class="btn primary">Withdraw</button></div></form><div class="outcome" aria-live="polite"></div>';
      var form = out.querySelector('form'), res = out.querySelector('.outcome'), btn = form.querySelector('.btn');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        UI.clearErrors(form);
        var text = form.elements.amount.value;
        if (Bank.parseAmount(text) === null) { UI.showErrors(form, { amount: 'Invalid Amount! Please enter a valid positive number.' }); return; }
        btn.disabled = true;
        res.innerHTML = '<div class="verifying"><i></i>External Verification Service: checking sufficient balance</div>';
        setTimeout(function () {
          if (!res.isConnected) return; /* user left the screen: nothing is withdrawn */
          btn.disabled = false;
          var r = Bank.withdrawMoney(a.accountNumber, text);
          if (!r.ok) {
            var why = r.verification ? r.verification.message : r.error;
            res.innerHTML = UI.message('error', 'Verification result', why);
            UI.toast('error', why);
            return;
          }
          var latest = r.account;
          res.innerHTML = UI.message('success', 'Verification result', r.verification.message) +
            UI.message('success', 'Withdraw Successful & Account Records Saved!', 'Remaining balance: ' + money(latest.balance)) + lowNote(latest);
          form.querySelector('.facts').outerHTML = UI.facts([['Account holder', latest.name], ['Available balance', money(latest.balance)]]);
          form.elements.amount.value = '';
          UI.toast('success', 'Withdraw Successful & Account Records Saved!');
        }, 900);
      });
    });
  };

  VIEWS.update = function (body, s) {
    body.innerHTML = UI.head(isCustomer(s) ? 'Update my account info' : 'Update account info', 'Name, phone, email and address can be changed.', 'updateAccountInfo()') + '<div class="slot"></div>';
    withAccount(body.querySelector('.slot'), s, 'Find account', function (a, out) {
      out.innerHTML = '<form class="panel grid" novalidate><h2 class="wide">Updating account #' + a.accountNumber + ' (' + esc(a.name) + ')</h2>' +
        UI.field({ name: 'name', label: 'Full name', value: a.name, maxlength: 99 }) +
        UI.field({ name: 'phone', label: 'Phone number', value: a.phone, maxlength: 19, inputmode: 'numeric' }) +
        UI.field({ name: 'email', label: 'Email address', value: a.email, maxlength: 99, wide: true }) +
        UI.field({ name: 'address', label: 'Full address', value: a.address, maxlength: 199, wide: true }) +
        '<div class="form-msg wide"></div><div class="actions wide"><button class="btn primary">Save changes</button></div></form>';
      var form = out.querySelector('form');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        UI.clearErrors(form);
        var r = Bank.updateAccountInfo(a.accountNumber, UI.values(form));
        if (!r.ok) {
          UI.showErrors(form, r.errors);
          if (r.error) form.querySelector('.form-msg').innerHTML = UI.message('error', r.error);
          return;
        }
        if (isCustomer(s) && !s.guest) { s.name = r.account.name; document.querySelector('.who strong').textContent = s.name; }
        form.elements.address.value = r.account.address;
        form.querySelector('.form-msg').innerHTML = UI.message('success', 'Account Information Updated & Saved Successfully!');
        UI.toast('success', 'Account Information Updated & Saved Successfully!');
      });
    });
  };

  VIEWS.details = function (body, s) {
    body.innerHTML = UI.head(isCustomer(s) ? 'My account details' : 'Account details and total deposit', '', 'viewAccountDetailsAndTotalDeposit()') + '<div class="slot"></div>';
    withAccount(body.querySelector('.slot'), s, 'View details', function (a, out) {
      var t = Bank.totals();
      out.innerHTML = passbook(a) + lowNote(a) + '<div class="panel">' + UI.facts([['Account number', a.accountNumber], ['Role', Bank.getRoleDisplayName(a.role)],
        ['Full name', a.name], ['Date of birth', a.dateOfBirth], ['Gender', a.gender], ['Phone number', a.phone], ['Email address', a.email],
        ['Full address', a.address], ['Username', a.username], ['Balance', money(a.balance)]]) + '</div>' +
        (isCustomer(s) ? '' : '<div class="stats"><div class="stat"><span>Total bank accounts</span><strong>' + t.count + '</strong></div>' +
          '<div class="stat"><span>Total bank deposit</span><strong>' + money(t.deposit) + '</strong></div></div>');
    });
  };

  VIEWS.low = function (body) {
    var list = Bank.lowBalanceAccounts();
    body.innerHTML = UI.head('Low balance warnings', 'Accounts with less than $' + Bank.LOW_BALANCE_LIMIT.toFixed(2) + '.', 'monitorLowBalanceWarnings()') +
      (list.length ? UI.message('warning', 'Total Low Balance Accounts Flagged: ' + list.length) +
        '<div class="panel table-wrap"><table><thead><tr><th>Acc No</th><th>Name</th><th>Role</th><th>Phone</th><th class="num">Balance</th></tr></thead><tbody>' +
        list.map(function (a) {
          return '<tr><td>' + a.accountNumber + '</td><td>' + esc(a.name) + '</td><td>' + esc(a.role) + '</td><td>' + esc(a.phone) + '</td><td class="num bad">' + money(a.balance) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : UI.message('success', 'All accounts are healthy', 'No balance below $' + Bank.LOW_BALANCE_LIMIT.toFixed(2) + '.'));
  };

  VIEWS.save = function (body) {
    body.innerHTML = UI.head('Save account records', 'Synchronise every record to bank_accounts.csv.', 'manualSaveRecords()') +
      '<div class="actions"><button type="button" class="btn primary" id="save">Save account records</button></div><div class="result" aria-live="polite"></div>';
    body.querySelector('#save').addEventListener('click', function () {
      var list = Bank.loadAllAccounts(), csv = Bank.toCSV(list);
      var msg = list.length + " account record(s) synchronized & saved to 'bank_accounts.csv'!";
      body.querySelector('.result').innerHTML = UI.message('success', msg) +
        '<div class="panel"><div class="row-between"><h2>File contents</h2><button type="button" class="btn small" id="copy">Copy CSV</button></div>' +
        '<pre class="csv" tabindex="0">' + esc(csv) + '</pre><p class="note">Passwords are stored as XOR cipher text in hexadecimal. In this prototype the file is kept in browser storage.</p></div>';
      UI.toast('success', msg);
      body.querySelector('#copy').addEventListener('click', function () {
        var fail = function () { UI.toast('error', 'Copy was blocked. Select the text and copy it manually.'); };
        try { navigator.clipboard.writeText(csv).then(function () { UI.toast('success', 'CSV copied.'); }, fail); } catch (e) { fail(); }
      });
    });
  };

  VIEWS.reset = function (body) {
    body.innerHTML = UI.head('Reset password', 'Your identity is checked before the password changes.', 'resetPassword()') + '<div class="slot narrow"></div>';
    Forms.resetFlow(body.querySelector('.slot'));
  };

  /* Draws the portal frame (sidebar + content) and the requested view */
  S.dashboard = function (root, session, viewName) {
    var menu = S.MENUS[session.role];
    var allowed = viewName === 'dash' || menu.some(function (m) { return m[1] === viewName; });
    if (!allowed) viewName = 'dash';
    function item(go, icon, label, key) {
      return '<button type="button" data-go="' + go + '"' + (key !== '' ? ' data-key="' + key + '"' : '') +
        (go === 'app-' + viewName ? ' aria-current="page"' : '') + '>' + UI.icon(icon) + '<span>' + esc(label) + '</span>' + (key !== '' ? '<kbd>' + key + '</kbd>' : '') + '</button>';
    }
    var banner = '';
    if (session.guest) {
      var customers = Bank.loadAllAccounts().filter(function (a) { return a.role === 'Customer'; });
      banner = '<div class="guest-banner"><strong>' + UI.icon('guest') + 'Guest mode</strong><span>Demo data, no password needed.</span>' +
        '<label>View as <select id="guest-role">' + Bank.ROLES.map(function (r) {
          return '<option value="' + r + '"' + (r === session.role ? ' selected' : '') + '>' + S.SHORT[r] + '</option>';
        }).join('') + '</select></label>' +
        (isCustomer(session) && customers.length ? '<label>Account <select id="guest-acc">' + customers.map(function (a) {
          return '<option value="' + a.accountNumber + '"' + (a.accountNumber === session.accountNumber ? ' selected' : '') + '>#' + a.accountNumber + ' ' + esc(a.name) + '</option>';
        }).join('') + '</select></label>' : '') + '</div>';
    }
    root.innerHTML = '<div class="portal"><nav class="side" aria-label="Portal menu"><div class="who">' + UI.icon(session.guest ? 'guest' : 'customer') +
      '<span><strong>' + esc(session.name) + '</strong><small>' + esc(S.SHORT[session.role]) + '</small></span></div>' +
      item('app-dash', 'dash', 'Dashboard', '') + menu.map(function (m) { return item('app-' + m[1], m[1], m[2], m[0]); }).join('') +
      '<button type="button" id="logout" data-key="0">' + UI.icon('exit') + '<span>' + (session.guest ? 'Exit guest mode' : 'Logout') + '</span><kbd>0</kbd></button></nav>' +
      '<div class="work">' + banner + (viewName !== 'dash' ? '<button type="button" class="back" data-go="app-dash">' + UI.icon('back') + 'Back to dashboard</button>' : '') +
      '<div class="view"></div></div></div>';
    VIEWS[viewName](root.querySelector('.view'), session);
    root.querySelector('#logout').addEventListener('click', App.logout);
    var roleSel = root.querySelector('#guest-role'), accSel = root.querySelector('#guest-acc');
    if (roleSel) roleSel.addEventListener('change', function () { App.startGuest(roleSel.value); });
    if (accSel) accSel.addEventListener('change', function () { session.accountNumber = +accSel.value; App.render(); });
  };
})();
