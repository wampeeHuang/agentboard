// Drag the panel only. Keep its overlay and scrollable contents in place.
(function () {
  const handles = '.modal > .modal-head, .modal > .modal-header, .tips-form-head, .tips-std-head, .category-dialog > .cd-head, dialog > h2:first-child';
  function handle(e) {
    if (e.target.closest('button, a, input, select, textarea, .modal-close, [contenteditable]')) return null;
    return e.target.closest(handles);
  }
  function reset(panel) {
    panel.style.removeProperty('--drag-x');
    panel.style.removeProperty('--drag-y');
    panel.removeAttribute('data-moved');
  }
  document.addEventListener('dblclick', e => {
    const head = handle(e);
    if (head) reset(head.parentElement);
  });
  document.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    const head = handle(e);
    if (!head) return;
    const panel = head.parentElement;
    const start = head.getBoundingClientRect();
    const x = parseFloat(panel.style.getPropertyValue('--drag-x')) || 0;
    const y = parseFloat(panel.style.getPropertyValue('--drag-y')) || 0;
    // Leave room for the heading, controls and a scrollable portion of the form.
    const reserve = Math.min(240, innerHeight, Math.max(start.height + 160, 200));
    const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
    e.preventDefault();
    head.setPointerCapture(e.pointerId);
    if (panel.parentElement.matches('.tips-overlay')) observe();
    function move(ev) {
      if (ev.pointerId !== e.pointerId) return;
      const dx = clamp(ev.clientX - e.clientX, -start.left, innerWidth - start.right);
      const dy = clamp(ev.clientY - e.clientY, -start.top, innerHeight - reserve - start.top);
      panel.style.setProperty('--drag-x', (x + dx) + 'px');
      panel.style.setProperty('--drag-y', (y + dy) + 'px');
      panel.dataset.moved = '';
    }
    function end(ev) {
      if (ev.pointerId !== e.pointerId) return;
      head.removeEventListener('pointermove', move);
      head.removeEventListener('lostpointercapture', end);
    }
    head.addEventListener('pointermove', move);
    head.addEventListener('lostpointercapture', end);
  });
  window.addEventListener('resize', () => document.querySelectorAll('[data-moved]').forEach(reset));
  // Reused overlays hide on close. Dynamically created dialogs are removed.
  const observer = new MutationObserver(records => {
    for (const {target} of records) {
      if (!target.getClientRects().length) target.querySelectorAll('[data-moved]').forEach(reset);
    }
  });
  function observe() {
    document.querySelectorAll('.modal-mask, .modal-overlay, .tips-overlay').forEach(el =>
      observer.observe(el, {attributes:true, attributeFilter:['class','style']}));
  }
  observe();
  document.addEventListener('DOMContentLoaded', observe);
})();
