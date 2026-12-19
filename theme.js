// Light/dark switch. Follows the device setting until the visitor picks one.
// Loaded in <head> so the theme is set before the page is drawn.
const root = document.documentElement;
const device = matchMedia('(prefers-color-scheme: dark)');
let saved = null;
try { saved = localStorage.getItem('theme'); } catch {}

const apply = () => { root.dataset.theme = saved ?? (device.matches ? 'dark' : 'light'); };
apply();
device.addEventListener('change', apply);

document.addEventListener('DOMContentLoaded', () => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'theme-toggle';
  button.title = 'Switch between light and dark';
  button.setAttribute('aria-label', button.title);
  button.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 1.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor"/></svg>';
  button.addEventListener('click', () => {
    saved = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', saved); } catch {}
    apply();
  });
  document.body.append(button);
});
