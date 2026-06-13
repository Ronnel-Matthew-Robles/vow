// Plus themes color the whole extension, not just the interstitial, so
// choosing one is a change you can see everywhere, instantly. Night is
// the default look and simply follows the system scheme.
import { evaluateLicense } from './license.js';

export function applyTheme(body, settings, license, now = Date.now()) {
  const { plusActive } = evaluateLicense(license, now);
  body.classList.remove('theme-dawn', 'theme-ember');
  const theme = settings && settings.theme;
  if (plusActive && (theme === 'dawn' || theme === 'ember')) {
    body.classList.add('theme-' + theme);
  }
  return plusActive;
}
