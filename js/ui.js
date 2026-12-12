/* ui.js - small presentation helpers: escaping, icons, fields, messages, toasts, dialogs */
(function () {
  'use strict';
  var UI = window.UI = {};

  UI.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  UI.money = function (n) {
    return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  var PATHS = {
    admin: '<path d="M12 3 4 6v6c0 4.500 3.400 7.800 8 9 4.600-1.200 8-4.500 8-9V6l-8-3Z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>',
    staff: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6"/><path d="M16 4.500a3.500 3.500 0 0 1 0 7M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>',
    customer: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.500 3.800-7 8-7s7.300 2.500 8 7"/>',
    exit: '<path d="M14 4H5v16h9"/><path d="M10 12h11m-4-4 4 4-4 4"/>',
    home: '<path d="m3 11 9-8 9 8"/><path d="M5 9.500V21h14V9.500"/>',
    back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
    create: '<circle cx="10" cy="8" r="4"/><path d="M3 21c.6-4.200 3.200-6.500 7-6.500 1 0 2 .2 2.800.5M18 14v7m-3.500-3.500h7"/>',
    close: '<path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6"/>',
    all: '<path d="M4 5h16v14H4zM4 10h16M4 14.500h16M10 10v9"/>',
    reset: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2.500"/>',
    deposit: '<path d="M12 3v11m-4.500-4.500L12 14l4.500-4.500M4 16v5h16v-5"/>',
    withdraw: '<path d="M12 14V3M7.500 7.500 12 3l4.500 4.500M4 16v5h16v-5"/>',
    update: '<path d="M4 20h4L19.500 8.500l-4-4L4 16v4Zm9.500-13.500 4 4"/>',
    details: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h6M7 14h10"/>',
    save: '<path d="M5 3h11l3 3v15H5zM8 3v6h7V3M8 21v-7h8v7"/>',
    low: '<path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.5"/>',
    dash: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    guest: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    check: '<path d="m4 12.500 5 5 11-11"/>',
    cross: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  UI.icon = function (name) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (PATHS[name] || '') + '</svg>';
  };

  /* Guilloche rosette, the engraved line pattern printed on banknotes and passbooks */
  UI.rosette = function (cls) {
    var paths = '', rings = [[96, 14, 26, 0], [80, 12, 22, 1], [62, 16, 16, 0], [40, 10, 12, 1]];
    rings.forEach(function (r) {
      for (var k = 0; k < 4; k++) {
        var d = '', phase = k * Math.PI / (2 * r[2]);
        for (var i = 0; i <= 720; i++) {
          var t = i / 720 * Math.PI * 2, rad = r[0] + r[1] * Math.sin(r[2] * t + phase * r[2]);
          d += (i ? 'L' : 'M') + (rad * Math.cos(t)).toFixed(2) + ' ' + (rad * Math.sin(t)).toFixed(2);
        }
        paths += '<path pathLength="1" class="r' + r[3] + '" d="' + d + 'Z"/>';
      }
    });
    return '<svg class="rosette ' + (cls || '') + '" viewBox="-112 -112 224 224" aria-hidden="true">' + paths + '</svg>';
  };

  UI.cfn = function (names) { return '<code class="cfn" title="C function this screen represents">' + UI.esc(names) + '</code>'; };

  UI.head = function (title, sub, fn) {
    return '<header class="page-head"><h1 tabindex="-1">' + UI.esc(title) + '</h1>' +
      (sub ? '<p>' + UI.esc(sub) + '</p>' : '') + (fn ? UI.cfn(fn) : '') + '</header>';
  };

  UI.field = function (o) {
    var id = 'f-' + o.name;
    var attrs = 'id="' + id + '" name="' + o.name + '" aria-describedby="' + id + '-err"' +
      (o.maxlength ? ' maxlength="' + o.maxlength + '"' : '') +
      (o.placeholder ? ' placeholder="' + UI.esc(o.placeholder) + '"' : '') +
      (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') +
      ' autocomplete="' + (o.autocomplete || 'off') + '" spellcheck="false"';
    var control;
    if (o.options) {
      control = '<select ' + attrs + '>' + o.options.map(function (p) {
        return '<option value="' + p[0] + '"' + (p[0] === o.value ? ' selected' : '') + '>' + UI.esc(p[1]) + '</option>';
      }).join('') + '</select>';
    } else if (o.type === 'password') {
      control = '<div class="pw"><input type="password" ' + attrs + '><button type="button" class="pw-toggle" data-toggle="' + id + '">Show</button></div>';
    } else {
      control = '<input type="' + (o.type || 'text') + '" ' + attrs + ' value="' + UI.esc(o.value || '') + '">';
    }
    return '<div class="field' + (o.wide ? ' wide' : '') + '"><label for="' + id + '">' + UI.esc(o.label) + '</label>' + control +
      (o.hint ? '<p class="hint">' + UI.esc(o.hint) + '</p>' : '') + '<p class="error" id="' + id + '-err"></p></div>';
  };

  UI.setError = function (form, name, msg) {
    var el = form.elements[name];
    if (!el) return false;
    var box = el.closest('.field');
    box.classList.toggle('has-error', !!msg);
    box.querySelector('.error').textContent = msg || '';
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return true;
  };
  UI.clearErrors = function (form) {
    Array.prototype.forEach.call(form.querySelectorAll('.field.has-error [name]'), function (el) { UI.setError(form, el.name, ''); });
    var m = form.querySelector('.form-msg');
    if (m) m.innerHTML = '';
  };
  UI.showErrors = function (form, errors) {
    var first = null;
    Object.keys(errors).forEach(function (k) {
      if (UI.setError(form, k, errors[k]) && !first) first = form.elements[k];
    });
    if (first) first.focus();
  };
  UI.values = function (form) {
    var o = {};
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) o[el.name] = el.value; });
    return o;
  };

  UI.message = function (type, title, body) {
    var icon = type === 'success' ? 'check' : type === 'error' ? 'cross' : 'low';
    return '<div class="message ' + type + '" role="' + (type === 'error' ? 'alert' : 'status') + '">' + UI.icon(icon) +
      '<div><strong>' + UI.esc(title) + '</strong>' + (body ? '<div>' + UI.esc(body) + '</div>' : '') + '</div></div>';
  };

  UI.facts = function (rows) {
    return '<dl class="facts">' + rows.map(function (r) {
      return '<div><dt>' + UI.esc(r[0]) + '</dt><dd>' + UI.esc(r[1]) + '</dd></div>';
    }).join('') + '</dl>';
  };

  UI.toast = function (type, text) {
    var wrap = document.getElementById('toasts');
    var t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = text;
    wrap.appendChild(t);
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
    setTimeout(function () { t.remove(); }, type === 'success' ? 3800 : 5500);
  };

  UI.confirm = function (title, body, yes, no) {
    return new Promise(function (resolve) {
      var back = document.createElement('div'), previous = document.activeElement;
      back.className = 'modal-back';
      back.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">' + UI.esc(title) +
        '</h2><p>' + UI.esc(body) + '</p><div class="actions"><button class="btn primary" data-a="y">' + UI.esc(yes) +
        '</button><button class="btn" data-a="n">' + UI.esc(no) + '</button></div></div>';
      function done(v) {
        back.remove();
        document.removeEventListener('keydown', key, true);
        if (previous && previous.focus) previous.focus();
        resolve(v);
      }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); done(false); }
        if (e.key === 'Tab') {
          var b = back.querySelectorAll('button');
          e.preventDefault();
          (document.activeElement === b[0] ? b[1] : b[0]).focus();
        }
      }
      back.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (b) done(b.dataset.a === 'y'); else if (e.target === back) done(false);
      });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(back);
      back.querySelector('[data-a="n"]').focus();
    });
  };
})();
