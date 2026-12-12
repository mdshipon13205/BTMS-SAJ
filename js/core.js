/* core.js - JavaScript mirror of the logic in banking_system.c.
   Function names match the C functions so the two can be compared side by side. */
(function (root) {
  'use strict';

  var LOW_BALANCE_LIMIT = 500.0;
  var MAX_ACCOUNTS = 1000;
  var CIPHER_KEY = 'BankSecureKey2026';
  var STORE_KEY = 'btms.bank_accounts.csv';
  var HEADER = 'AccountNumber,Role,Name,DateOfBirth,Gender,Phone,Email,Address,Username,PasswordCipher,Balance';
  var FIELDS = ['accountNumber', 'role', 'name', 'dateOfBirth', 'gender', 'phone', 'email', 'address', 'username', 'password', 'balance'];
  var ROLES = ['Admin', 'Cashier', 'AccountOfficer', 'Customer'];

  /* ---------- password cipher (XOR + hex) ---------- */
  function encryptPassword(plain) {
    var out = '';
    for (var i = 0; i < plain.length; i++) {
      var b = (plain.charCodeAt(i) ^ CIPHER_KEY.charCodeAt(i % CIPHER_KEY.length)) & 0xff;
      out += (b < 16 ? '0' : '') + b.toString(16).toUpperCase();
    }
    return out;
  }
  function decryptPassword(hex) {
    var out = '';
    for (var i = 0; i < Math.floor(hex.length / 2); i++) {
      var b = parseInt(hex.substr(i * 2, 2), 16) || 0;
      out += String.fromCharCode(b ^ CIPHER_KEY.charCodeAt(i % CIPHER_KEY.length));
    }
    return out;
  }

  /* ---------- validation ---------- */
  function equalsIgnoreCase(a, b) { return a.toLowerCase() === b.toLowerCase(); }
  function isValidName(s) { return /^[A-Za-z ]+$/.test(s) && /[A-Za-z]/.test(s); }
  function isLeapYear(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function isValidDOB(s) {
    if (!/^[0-9]{2}\/[0-9]{2}\/[0-9]{4}$/.test(s) || s.length !== 10) return false;
    var d = +s.slice(0, 2), m = +s.slice(3, 5), y = +s.slice(6);
    if (y < 1900 || y > 2026 || m < 1 || m > 12) return false;
    var days = [0, 31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return d >= 1 && d <= days[m];
  }
  function normalizeGender(g) {
    var map = { male: 'Male', m: 'Male', female: 'Female', f: 'Female', other: 'Other', o: 'Other' };
    var k = g.toLowerCase();
    return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null;
  }
  function isValidPhone(s) { return s.length === 11 && /^[0-9]{11}$/.test(s); }
  function isValidEmail(email) {
    var len = email.length, atCount = 0, atPos = -1, i, c;
    if (len < 6) return false;
    for (i = 0; i < len; i++) {
      c = email[i];
      if (/[ \t\n\v\f\r]/.test(c) || c === ',') return false;
      if (c === '@') { atCount++; atPos = i; }
    }
    if (atCount !== 1 || atPos <= 0 || atPos >= len - 4) return false;
    if (email[0] === '.' || email[atPos - 1] === '.') return false;
    for (i = 0; i < atPos; i++) {
      c = email[i];
      if (!/[A-Za-z0-9._+\-]/.test(c)) return false;
      if (c === '.' && email[i + 1] === '.') return false;
    }
    var first = email[atPos + 1], last = email[len - 1], lastDot = -1;
    if (first === '.' || first === '-' || last === '.' || last === '-') return false;
    for (i = atPos + 1; i < len; i++) {
      c = email[i];
      if (!/[A-Za-z0-9.\-]/.test(c)) return false;
      if (c === '.') {
        if (email[i - 1] === '.' || email[i - 1] === '-' || email[i + 1] === '-') return false;
        lastDot = i;
      }
    }
    if (lastDot === -1 || len - lastDot - 1 < 2) return false;
    return /^[A-Za-z]+$/.test(email.slice(lastDot + 1));
  }
  function passwordChecks(p) {
    return {
      length: p.length >= 6,
      upper: /[A-Z]/.test(p),
      lower: /[a-z]/.test(p),
      symbol: /[!-\/:-@\[-`{-~]/.test(p)
    };
  }
  function passwordError(p) {
    var c = passwordChecks(p);
    if (!c.length) return 'Password must be at least 6 characters long!';
    var missing = [];
    if (!c.upper) missing.push('One Capital Letter (A-Z)');
    if (!c.lower) missing.push('One Small Letter (a-z)');
    if (!c.symbol) missing.push('One Symbol (!@#$%^&* etc.)');
    return missing.length ? 'Password must contain at least: ' + missing.join(', ') : '';
  }
  /* readInt / readAmount: return null when the C program would reject the text */
  function parseIntStrict(s) { return /^\s*[+\-]?[0-9]+\s*$/.test(s) ? parseInt(s, 10) : null; }
  function parseAmount(s) {
    if (!/^\s*\+?([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+\-]?[0-9]+)?\s*$/.test(s)) return null;
    var v = parseFloat(s);
    return isFinite(v) ? v : null;
  }

  /* ---------- file I/O (browser storage holds the same CSV text) ---------- */
  var memory = null;
  function readFile() {
    try { var t = root.localStorage.getItem(STORE_KEY); if (t !== null) return t; } catch (e) { /* storage blocked */ }
    return memory;
  }
  function writeFile(text) {
    memory = text;
    try { root.localStorage.setItem(STORE_KEY, text); } catch (e) { /* keep in memory only */ }
  }
  function parseCSVLine(line) {
    line = line.replace(/[\r\n]+$/, '');
    if (!line) return null;
    var f = line.split(',');
    if (f.length < 11) return null;
    var a = {};
    for (var i = 0; i < 11; i++) a[FIELDS[i]] = f[i];
    a.accountNumber = parseInt(a.accountNumber, 10) || 0;
    a.balance = parseFloat(a.balance) || 0;
    return a;
  }
  function loadAllAccounts() {
    var text = readFile();
    if (!text) return [];
    return text.split('\n')
      .filter(function (l, i) { return !(i === 0 && l.indexOf('AccountNumber,') === 0); })
      .map(parseCSVLine).filter(Boolean).slice(0, MAX_ACCOUNTS);
  }
  function toCSV(list) {
    return HEADER + '\n' + list.map(function (a) {
      return FIELDS.map(function (k) { return k === 'balance' ? a[k].toFixed(2) : a[k]; }).join(',') + '\n';
    }).join('');
  }
  function saveAccountRecords(list) { writeFile(toCSV(list)); return true; }

  /* ---------- default accounts ---------- */
  var DEFAULTS = [
    [1001, 'Admin', 'Ikhtiar Ahmed', '10/05/2003', 'Male', '01711000001', 'admin@bank.com', 'Ashulia; Dhaka', 'admin', 'Admin@123', 50000],
    [1002, 'Cashier', 'Samiul Islam', '15/08/2002', 'Male', '01711000002', 'cashier@bank.com', 'Savar; Dhaka', 'cashier', 'Cash@123', 15000],
    [1003, 'AccountOfficer', 'Siam Hasan', '20/11/2002', 'Male', '01711000003', 'officer@bank.com', 'Mirpur; Dhaka', 'officer', 'Offi@123', 20000],
    [1004, 'Customer', 'Rahim Uddin', '12/03/2000', 'Male', '01711000004', 'rahim@gmail.com', 'Dhanmondi; Dhaka', 'customer1', 'Cust@123', 5000],
    [1005, 'Customer', 'Karim Mia', '25/07/2001', 'Male', '01711000005', 'karim@gmail.com', 'Uttara; Dhaka', 'customer2', 'LowB@123', 300]
  ].map(function (row) {
    var a = {};
    FIELDS.forEach(function (k, i) { a[k] = row[i]; });
    return a;
  });
  function defaultRecords() {
    return DEFAULTS.map(function (d) {
      var a = Object.assign({}, d);
      a.password = encryptPassword(d.password);
      return a;
    });
  }
  function initializeDefaultAccounts() { if (!loadAllAccounts().length) saveAccountRecords(defaultRecords()); }
  function resetDemoData() { saveAccountRecords(defaultRecords()); }

  /* ---------- lookups ---------- */
  function getRoleDisplayName(r) {
    if (equalsIgnoreCase(r, 'Admin')) return 'Admin / Bank Manager';
    if (equalsIgnoreCase(r, 'Cashier')) return 'Cashier / Bank Teller (Staff)';
    if (equalsIgnoreCase(r, 'AccountOfficer')) return 'Account Officer / Auditor (Staff)';
    return 'Customer';
  }
  function generateAccountNumber(list) {
    return list.reduce(function (m, a) { return Math.max(m, a.accountNumber); }, 1000) + 1;
  }
  function usernameExists(list, u) { return list.some(function (a) { return a.username === u; }); }
  function emailExists(list, e, ignore) {
    return list.some(function (a, i) { return i !== ignore && equalsIgnoreCase(a.email, e); });
  }
  function indexOfNumber(list, n) {
    for (var i = 0; i < list.length; i++) if (list[i].accountNumber === n) return i;
    return -1;
  }
  function findAccount(n) {
    var list = loadAllAccounts(), i = indexOfNumber(list, n);
    return i < 0 ? null : list[i];
  }
  /* Turns typed text into an account, or an error message */
  function lookup(text) {
    if (!loadAllAccounts().length) return { error: 'No Accounts Found!' };
    var n = parseIntStrict(text);
    if (n === null) return { error: 'Invalid Number! Please enter digits only.' };
    var a = findAccount(n);
    return a ? { account: a } : { error: 'Account Not Found!' };
  }
  function totals() {
    var list = loadAllAccounts();
    return { count: list.length, deposit: list.reduce(function (s, a) { return s + a.balance; }, 0) };
  }
  function lowBalanceAccounts() {
    return loadAllAccounts().filter(function (a) { return a.balance < LOW_BALANCE_LIMIT; });
  }

  /* ---------- operations ---------- */
  function validateAccount(d, list) {
    var e = {};
    if (!isValidName(d.name)) e.name = 'Invalid Name! Use alphabets and spaces only.';
    if (!isValidDOB(d.dateOfBirth)) e.dateOfBirth = 'Invalid Date of Birth! Must be a valid date in DD/MM/YYYY format.';
    if (!normalizeGender(d.gender)) e.gender = 'Invalid Gender! Enter Male, Female, or Other.';
    if (!isValidPhone(d.phone)) e.phone = 'Invalid Phone Number! Must be exactly 11 digits (0-9).';
    if (!isValidEmail(d.email)) e.email = 'Invalid Email! Example: user@gmail.com or 253-35-156@diu.edu.bd';
    else if (emailExists(list, d.email, -1)) e.email = 'Email Already Registered! Please use another email.';
    if (!d.address.length) e.address = 'Address Cannot Be Empty!';
    if (d.username.length < 4 || /[ ,]/.test(d.username)) e.username = 'Username must be at least 4 characters with no spaces or commas!';
    else if (usernameExists(list, d.username)) e.username = 'Username Already Exists! Try Another.';
    var p = passwordError(d.password);
    if (p) e.password = p;
    var amt = parseAmount(d.deposit);
    if (amt === null) e.deposit = 'Invalid Amount! Please enter a valid positive number.';
    return e;
  }
  function createBankAccount(d) {
    var list = loadAllAccounts();
    if (list.length >= MAX_ACCOUNTS) return { ok: false, errors: {}, error: 'Maximum account limit reached!' };
    var errors = validateAccount(d, list);
    if (ROLES.indexOf(d.role) < 0) errors.role = 'Invalid Role Choice! Try Again.';
    if (Object.keys(errors).length) return { ok: false, errors: errors };
    var a = {
      accountNumber: generateAccountNumber(list), role: d.role, name: d.name, dateOfBirth: d.dateOfBirth,
      gender: normalizeGender(d.gender), phone: d.phone, email: d.email, address: d.address.replace(/,/g, ';'),
      username: d.username, password: encryptPassword(d.password), balance: parseAmount(d.deposit)
    };
    list.push(a);
    saveAccountRecords(list);
    return { ok: true, account: a };
  }
  function closeDeleteAccount(n) {
    var list = loadAllAccounts(), i = indexOfNumber(list, n);
    if (i < 0) return { ok: false, error: 'Account Not Found!' };
    list.splice(i, 1);
    saveAccountRecords(list);
    return { ok: true };
  }
  function depositMoney(n, text) {
    var list = loadAllAccounts(), i = indexOfNumber(list, n);
    if (i < 0) return { ok: false, error: 'Account Not Found!' };
    var amt = parseAmount(text);
    if (amt === null) return { ok: false, field: 'amount', error: 'Invalid Amount! Please enter a valid positive number.' };
    if (amt <= 0) return { ok: false, field: 'amount', error: 'Amount Must Be Greater Than Zero!' };
    list[i].balance += amt;
    saveAccountRecords(list);
    return { ok: true, account: list[i], amount: amt };
  }
  function externalVerifySufficientBalance(balance, amt) {
    if (amt <= 0) return { ok: false, message: 'FAILED: Withdrawal amount must be greater than 0.' };
    if (amt > balance) return { ok: false, message: 'FAILED: Insufficient Balance (Available: $' + balance.toFixed(2) + ').' };
    return { ok: true, message: 'VERIFIED: Sufficient balance confirmed.' };
  }
  function withdrawMoney(n, text) {
    var list = loadAllAccounts(), i = indexOfNumber(list, n);
    if (i < 0) return { ok: false, error: 'Account Not Found!' };
    var amt = parseAmount(text);
    if (amt === null) return { ok: false, field: 'amount', error: 'Invalid Amount! Please enter a valid positive number.' };
    var v = externalVerifySufficientBalance(list[i].balance, amt);
    if (!v.ok) return { ok: false, verification: v };
    list[i].balance -= amt;
    saveAccountRecords(list);
    return { ok: true, account: list[i], amount: amt, verification: v };
  }
  function updateAccountInfo(n, d) {
    var list = loadAllAccounts(), i = indexOfNumber(list, n), e = {};
    if (i < 0) return { ok: false, errors: {}, error: 'Account Not Found!' };
    if (!isValidName(d.name)) e.name = 'Invalid Name! Use alphabets and spaces only.';
    if (!isValidPhone(d.phone)) e.phone = 'Invalid Phone Number! Must be exactly 11 digits.';
    if (!isValidEmail(d.email)) e.email = 'Invalid Email Format! Example: user@gmail.com or 253-35-156@diu.edu.bd';
    else if (emailExists(list, d.email, i)) e.email = 'Email Already Registered to another account! Try another.';
    if (!d.address.length) e.address = 'Address Cannot Be Empty!';
    if (Object.keys(e).length) return { ok: false, errors: e };
    Object.assign(list[i], { name: d.name, phone: d.phone, email: d.email, address: d.address.replace(/,/g, ';') });
    saveAccountRecords(list);
    return { ok: true, account: list[i] };
  }
  function verifyIdentity(numberText, email, dob) {
    var r = lookup(numberText);
    if (r.error) return { ok: false, field: 'number', error: r.error };
    if (!isValidEmail(email)) return { ok: false, field: 'email', error: 'Invalid Email Format! Please enter a valid email (e.g., user@gmail.com or 253-35-156@diu.edu.bd).' };
    if (!equalsIgnoreCase(r.account.email, email) || r.account.dateOfBirth !== dob) {
      return { ok: false, error: 'Identity Verification Failed! Email or DOB does not match.' };
    }
    return { ok: true, account: r.account };
  }
  function setPassword(n, plain) {
    var list = loadAllAccounts(), i = indexOfNumber(list, n);
    if (i < 0) return { ok: false, error: 'Account Not Found!' };
    var p = passwordError(plain);
    if (p) return { ok: false, error: p };
    list[i].password = encryptPassword(plain);
    saveAccountRecords(list);
    return { ok: true, account: list[i] };
  }
  function loginByRole(expected, email, pass) {
    var list = loadAllAccounts();
    if (!list.length) return { ok: false, error: 'No Accounts Found! Please Create an Account First.' };
    if (!isValidEmail(email)) return { ok: false, field: 'email', error: 'Invalid Email! Please enter a valid email address (e.g., user@gmail.com or 253-35-156@diu.edu.bd).' };
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (equalsIgnoreCase(a.email, email) && decryptPassword(a.password) === pass) {
        if (!equalsIgnoreCase(a.role, expected)) {
          return { ok: false, denied: true, error: "Access Denied! Your account role is '" + getRoleDisplayName(a.role) + "', not '" + getRoleDisplayName(expected) + "'." };
        }
        return { ok: true, account: a };
      }
    }
    return { ok: false, error: 'Invalid Email or Password!' };
  }

  var api = {
    LOW_BALANCE_LIMIT: LOW_BALANCE_LIMIT, ROLES: ROLES, DEFAULTS: DEFAULTS,
    encryptPassword: encryptPassword, decryptPassword: decryptPassword,
    isValidName: isValidName, isValidDOB: isValidDOB, normalizeGender: normalizeGender, isValidPhone: isValidPhone,
    isValidEmail: isValidEmail, passwordChecks: passwordChecks, passwordError: passwordError,
    parseIntStrict: parseIntStrict, parseAmount: parseAmount,
    loadAllAccounts: loadAllAccounts, toCSV: toCSV, initializeDefaultAccounts: initializeDefaultAccounts, resetDemoData: resetDemoData,
    getRoleDisplayName: getRoleDisplayName, findAccount: findAccount, lookup: lookup, totals: totals,
    lowBalanceAccounts: lowBalanceAccounts, emailExists: emailExists, usernameExists: usernameExists,
    createBankAccount: createBankAccount, closeDeleteAccount: closeDeleteAccount, depositMoney: depositMoney,
    withdrawMoney: withdrawMoney, updateAccountInfo: updateAccountInfo, verifyIdentity: verifyIdentity,
    setPassword: setPassword, loginByRole: loginByRole
  };
  root.Bank = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
