import { render } from 'preact';
import { App } from './ui/app';
import './style.css';

render(<App />, document.getElementById('app')!);

// Offline (PWA): só no build, para o servidor de desenvolvimento não ficar com cache velho.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('./sw.js');
}
