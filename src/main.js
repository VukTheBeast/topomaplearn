// Entry point. Design tokens and styles are global; pages and three.js load on demand.
// Dark theme is off until relief shading works on dark paper (P3-8, open): <html data-theme="light">.
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/app.css';
import { startRouter } from './router.js';
import { renderShell } from './ui/shell.js';

startRouter(renderShell).catch((err) => {
  console.error(err);
  document.body.innerHTML = '<main style="max-width:40em;margin:48px auto;padding:0 16px"><h1>Something went wrong</h1><p>The page could not be loaded. Reload to try again.</p></main>';
});
