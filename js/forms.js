/* forms.js - the account form and password reset flow, shared by public screens and dashboards */
(function () {
  'use strict';
  var F = window.Forms = {};
  var sampleCounter = 0;

  function checklist() {
    return '<ul class="checks" aria-label="Password rules"><li data-c="length">6 or more characters</li>' +
      '<li data-c="upper">A capital letter</li><li data-c="lower">A small letter</li><li data-c="symbol">A symbol</li></ul>';
  }
  /* The C program ignores non-keyboard characters while typing a password */
  F.bindPassword = function (form, name) {
    var input = form.elements[name];
    var update = function () {
      var clean = input.value.replace(/[^\x20-\x7E]/g, '');
      if (clean !== input.value) input.value = clean;
      var c = Bank.passwordChecks(input.value);
      Array.prototype.forEach.call(form.querySelectorAll('.checks li'), function (li) {
        li.classList.toggle('ok', c[li.dataset.c]);
      });
    };
    input.addEventListener('input', update);
    return update;
  };

  /* opts: { role, chooseRole, submit, extra } */
  F.accountForm = function (opts) {
    var roleField = opts.chooseRole
      ? UI.field({ name: 'role', label: 'Account role', value: 'Customer', wide: true, options: Bank.ROLES.map(function (r, i) { return [r, (i + 1) + '. ' + Bank.getRoleDisplayName(r)]; }) })
      : '';
    return '<div class="demo-bar"><span>Demo helpers</span>' +
      '<button type="button" class="btn small" id="fill-valid">Fill valid details</button>' +
      '<button type="button" class="btn small" id="fill-invalid">Fill invalid details</button></div>' +
      '<form id="account-form" class="panel grid" novalidate>' + roleField +
      UI.field({ name: 'name', label: 'Full name', placeholder: 'Letters and spaces only', maxlength: 99 }) +
      UI.field({ name: 'dateOfBirth', label: 'Date of birth', placeholder: 'DD/MM/YYYY', maxlength: 19 }) +
      UI.field({ name: 'gender', label: 'Gender', value: '', options: [['', 'Select gender'], ['Male', 'Male'], ['Female', 'Female'], ['Other', 'Other']] }) +
      UI.field({ name: 'phone', label: 'Phone number', placeholder: '11 digits', maxlength: 19, inputmode: 'numeric' }) +
      UI.field({ name: 'email', label: 'Email address (used for login)', placeholder: 'user@gmail.com', maxlength: 99 }) +
      UI.field({ name: 'username', label: 'Username', placeholder: 'At least 4 characters, no spaces', maxlength: 49 }) +
      UI.field({ name: 'address', label: 'Full address', maxlength: 199, wide: true, hint: 'Commas are saved as semicolons so the CSV file stays intact.' }) +
      UI.field({ name: 'password', label: 'Password', type: 'password', maxlength: 49 }) +
      UI.field({ name: 'confirm', label: 'Confirm password', type: 'password', maxlength: 49 }) +
      '<div class="wide">' + checklist() + '</div>' +
      UI.field({ name: 'deposit', label: 'Initial deposit ($)', placeholder: '0 or more', inputmode: 'decimal' }) +
      '<div class="form-msg wide"></div><div class="actions wide"><button class="btn primary" type="submit">' + UI.esc(opts.submit) + '</button>' +
      (opts.extra || '') + '</div></form>';
  };

  F.bindAccountForm = function (scope, opts, onCreated) {
    var form = scope.querySelector('#account-form');
    var refresh = F.bindPassword(form, 'password');
    function fill(values) {
      UI.clearErrors(form);
      Object.keys(values).forEach(function (k) { form.elements[k].value = values[k]; });
      refresh();
    }
    scope.querySelector('#fill-valid').addEventListener('click', function () {
      var list = Bank.loadAllAccounts(), n;
      do { n = ++sampleCounter; } while (Bank.emailExists(list, 'demo' + n + '@gmail.com', -1) || Bank.usernameExists(list, 'demouser' + n));
      fill({ name: 'Nusrat Jahan', dateOfBirth: '29/02/2004', gender: 'Female', phone: '01812345678', email: 'demo' + n + '@gmail.com',
        username: 'demouser' + n, address: 'Road 4, Ashulia, Dhaka', password: 'Demo@123', confirm: 'Demo@123', deposit: '1500' });
      UI.toast('info', 'Valid sample filled. Submit the form to create the account.');
    });
    scope.querySelector('#fill-invalid').addEventListener('click', function () {
      fill({ name: 'Rahim123', dateOfBirth: '31/02/2003', gender: '', phone: '01712', email: 'wrong@mail', username: 'a b',
        address: '', password: 'abc', confirm: 'abd', deposit: '-50' });
      UI.toast('info', 'Invalid sample filled. Submit the form to see the error messages.');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      UI.clearErrors(form);
      var d = UI.values(form);
      d.role = opts.chooseRole ? d.role : opts.role;
      var mismatch = d.password !== d.confirm ? 'Passwords do not match.' : (d.confirm ? '' : 'Please confirm your password.');
      var result;
      if (mismatch) {
        /* show every problem at once without creating the account */
        var probe = Object.assign({}, d, { role: '' });
        result = Bank.createBankAccount(probe);
        delete result.errors.role;
        result.errors.confirm = mismatch;
      } else {
        result = Bank.createBankAccount(d);
      }
      if (!result.ok) {
        UI.showErrors(form, result.errors);
        var n = Object.keys(result.errors).length;
        form.querySelector('.form-msg').innerHTML = UI.message('error', result.error || 'Account not created',
          n ? 'Fix the ' + n + ' highlighted field' + (n > 1 ? 's' : '') + ' and submit again.' : '');
        return;
      }
      UI.toast('success', 'Account Created & Saved to CSV Successfully!');
      onCreated(result.account);
    });
  };

  F.createdSummary = function (a) {
    return UI.message('success', 'Account Created & Saved to CSV Successfully!') +
      (a.balance < Bank.LOW_BALANCE_LIMIT ? UI.message('warning', 'Low Balance Alert', 'Balance is below $' + Bank.LOW_BALANCE_LIMIT.toFixed(2) + '!') : '') +
      UI.facts([['Account number', a.accountNumber], ['Assigned role', Bank.getRoleDisplayName(a.role)], ['Login email', a.email],
        ['Cipher password (encrypted)', a.password], ['Balance', UI.money(a.balance)]]);
  };

  /* ---------- reset password: verify identity, then choose a new password ---------- */
  F.resetFlow = function (container) {
    step1();
    function step1() {
      container.innerHTML = '<form class="panel grid" id="verify-form" novalidate>' +
        '<h2 class="wide">Step 1 of 2: verify identity</h2>' +
        UI.field({ name: 'number', label: 'Account number', inputmode: 'numeric', placeholder: 'e.g. 1004' }) +
        UI.field({ name: 'email', label: 'Registered email', maxlength: 99 }) +
        UI.field({ name: 'dob', label: 'Date of birth', placeholder: 'DD/MM/YYYY', maxlength: 19 }) +
        '<div class="form-msg wide"></div><div class="actions wide"><button class="btn primary">Verify identity</button>' +
        '<button type="button" class="btn" id="fill-reset">Fill demo details (#1004)</button></div></form>';
      var form = container.querySelector('form');
      container.querySelector('#fill-reset').addEventListener('click', function () {
        var a = Bank.findAccount(1004);
        if (!a) { UI.toast('error', 'Demo account #1004 was deleted. Use "Reset demo data" to restore it.'); return; }
        UI.clearErrors(form);
        form.elements.number.value = a.accountNumber;
        form.elements.email.value = a.email;
        form.elements.dob.value = a.dateOfBirth;
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        UI.clearErrors(form);
        var d = UI.values(form), r = Bank.verifyIdentity(d.number, d.email, d.dob);
        if (r.ok) { step2(r.account); return; }
        if (r.field) { var errs = {}; errs[r.field] = r.error; UI.showErrors(form, errs); }
        else form.querySelector('.form-msg').innerHTML = UI.message('error', r.error);
      });
    }
    function step2(acc) {
      container.innerHTML = '<form class="panel grid" id="newpass-form" novalidate>' +
        '<h2 class="wide">Step 2 of 2: new password</h2><div class="wide">' +
        UI.message('success', 'Identity verified', 'Account #' + acc.accountNumber + ', ' + acc.name) + '</div>' +
        UI.field({ name: 'password', label: 'New password', type: 'password', maxlength: 49, wide: true }) +
        '<div class="wide"><ul class="checks"><li data-c="length">6 or more characters</li><li data-c="upper">A capital letter</li>' +
        '<li data-c="lower">A small letter</li><li data-c="symbol">A symbol</li></ul></div>' +
        '<div class="actions wide"><button class="btn primary">Reset password</button><button type="button" class="btn" id="cancel-reset">Cancel</button></div></form>';
      var form = container.querySelector('form');
      F.bindPassword(form, 'password');
      form.elements.password.focus();
      container.querySelector('#cancel-reset').addEventListener('click', step1);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var r = Bank.setPassword(acc.accountNumber, form.elements.password.value);
        if (!r.ok) { UI.showErrors(form, { password: r.error }); return; }
        UI.toast('success', 'Password Reset Successfully & Saved in Ciphertext!');
        container.innerHTML = '<div class="panel">' + UI.message('success', 'Password Reset Successfully & Saved in Ciphertext!') +
          UI.facts([['Account number', r.account.accountNumber], ['New cipher password', r.account.password]]) +
          '<div class="actions"><button class="btn" id="again">Reset another password</button></div></div>';
        container.querySelector('#again').addEventListener('click', step1);
      });
    }
  };
})();
