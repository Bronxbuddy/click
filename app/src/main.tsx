import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './styles.css';
import { render } from 'preact';
import { App } from './app';

render(<App />, document.getElementById('app')!);

// Works offline and opens instantly once installed. Skipped in the preview page, which can't register one.
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:' && !document.documentElement.dataset.noSw) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* fine without */ });
}
