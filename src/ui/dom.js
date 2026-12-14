// أدوات DOM صغيرة
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid));
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);

export function select(list, value, onchange, attrs = {}) {
  return h('select', { onchange: (e) => onchange(e.target.value), ...attrs }, list.map((o) => h('option', { value: o.id, selected: o.id === value }, o.label)));
}

const modal = () => $('#modal');
export function openModal(content, { wide = false, onClose } = {}) {
  const m = modal();
  const body = $('.modal-body', m);
  body.innerHTML = '';
  body.append(content);
  $('.modal-box', m).style.width = wide ? 'min(1100px, 96vw)' : '';
  m.classList.remove('hidden');
  const close = () => { m.classList.add('hidden'); body.innerHTML = ''; onClose && onClose(); m.onclick = null; };
  $('.modal-close', m).onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  return close;
}

let toastTimer;
export function toast(msg, ms = 3000) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// نافذة تأكيد داخل التطبيق (بديل confirm)
export function confirmDialog(msg, yes = 'نعم، متابعة') {
  return new Promise((res) => {
    let done = false;
    const close = openModal(h('div', {}, h('h2', {}, 'تأكيد'), h('p', { class: 'help' }, msg),
      h('div', { class: 'actions' },
        h('button', { class: 'btn primary', onclick: () => { done = true; close(); res(true); } }, yes),
        h('button', { class: 'btn', onclick: () => close() }, 'إلغاء'))), { onClose: () => { if (!done) res(false); } });
  });
}
