function debounce(fn, delay = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function setupAccessibleModal(overlay, { initialFocusSelector = 'input, select, textarea, button' } = {}) {
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const previousFocus = document.activeElement;
  const focusTarget = overlay.querySelector(initialFocusSelector);
  if (focusTarget) focusTarget.focus();

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  }

  function close() {
    overlay.removeEventListener('keydown', handleKeydown);
    overlay.remove();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
  }

  overlay.addEventListener('keydown', handleKeydown);
  return close;
}
