import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// Tests that run in Node (tests/) have no DOM to patch.
if (typeof window !== 'undefined') {
  // jsdom has no modal dialogs. These stand-ins behave like WebView2 as far as
  // the tests need: the first field gets focus, Escape cancels, closing fires
  // `close`, and focus returns to where it was before the dialog opened.
  const focusBeforeDialog = new WeakMap<HTMLDialogElement, Element | null>();

  HTMLDialogElement.prototype.showModal = function showModal() {
    focusBeforeDialog.set(this, document.activeElement);
    this.setAttribute('open', '');
    this.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
  };

  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    const before = focusBeforeDialog.get(this);
    if (before instanceof HTMLElement && before.isConnected) before.focus();
    this.dispatchEvent(new Event('close'));
  };

  // On `window`, so it runs after the page's own listeners on `document`:
  // in WebView2, closing the dialog is the key's default action, after the
  // keydown has reached them.
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    // The topmost dialog, which opened last.
    const dialog = [
      ...document.querySelectorAll<HTMLDialogElement>('dialog[open]'),
    ].at(-1);
    if (dialog?.dispatchEvent(new Event('cancel', { cancelable: true }))) {
      dialog.close();
    }
  });

  // jsdom does not lay out or scroll.
  Element.prototype.scrollIntoView = function scrollIntoView() {
    // Nothing to scroll.
  };
}
