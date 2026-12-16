// ===== MODAL PIXEL (substitui alert/confirm nativos) =====
let modalResolver = null;
let modalPreviousFocus = null;

/** Abre o modal e resolve com true (confirmar) ou false (cancelar/fechar). */
function showModal({ title, message, confirmText = 'Confirmar', cancelText = 'Cancelar', showCancel = true }) {
  return new Promise(resolve => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(false);
      return;
    }

    if (modalResolver) {
      const pending = modalResolver;
      modalResolver = null;
      pending(false);
    }

    const titleEl = document.getElementById('modal-title');
    const messageEl = document.getElementById('modal-message');
    const confirmBtn = document.getElementById('modal-confirm');
    const cancelBtn = document.getElementById('modal-cancel');
    const actionsEl = document.getElementById('modal-actions');

    modalResolver = resolve;
    modalPreviousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    titleEl.textContent = title;
    messageEl.textContent = message;
    confirmBtn.textContent = confirmText;
    cancelBtn.textContent = cancelText;
    cancelBtn.classList.toggle('hidden', !showCancel);
    actionsEl.classList.toggle('single', !showCancel);

    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    requestAnimationFrame(() => {
      (showCancel ? cancelBtn : confirmBtn).focus();
    });
  });
}

/** Fecha o modal atual e devolve o foco para o elemento anterior. */
function closeModal(result) {
  const root = document.getElementById('modal-root');
  if (!root || root.classList.contains('hidden')) return;

  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');

  const resolve = modalResolver;
  modalResolver = null;

  if (modalPreviousFocus && typeof modalPreviousFocus.focus === 'function') {
    modalPreviousFocus.focus();
  }
  modalPreviousFocus = null;

  if (resolve) resolve(result);
}

/** Confirmação com botões confirmar/cancelar. */
function uiConfirm(title, message, options = {}) {
  return showModal({ title, message, showCancel: true, ...options });
}

/** Aviso com um botão só (substitui alert). */
function uiAlert(title, message, confirmText = 'Entendi') {
  return showModal({ title, message, confirmText, showCancel: false });
}

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('modal-root');
  const confirmBtn = document.getElementById('modal-confirm');
  const cancelBtn = document.getElementById('modal-cancel');
  const backdrop = document.getElementById('modal-backdrop');
  if (!root || !confirmBtn || !cancelBtn || !backdrop) return;

  confirmBtn.addEventListener('click', () => closeModal(true));
  cancelBtn.addEventListener('click', () => closeModal(false));
  backdrop.addEventListener('click', () => closeModal(false));

  document.addEventListener('keydown', event => {
    if (root.classList.contains('hidden')) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal(false);
      return;
    }

    if (event.key === 'Tab') {
      const focusable = [cancelBtn, confirmBtn].filter(el => !el.classList.contains('hidden'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
});
