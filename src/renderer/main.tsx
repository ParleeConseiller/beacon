import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { BubbleStack } from './components/bubbles/BubbleStack';
import { BubbleExpand } from './components/bubbles/BubbleExpand';
import './index.css';

/** The bubble-stack and bubble-expand windows load this same index.html/bundle (no separate Vite
 *  entry points) and pick their tiny React tree via a hash route instead — simpler than wiring a
 *  second build entry for two small always-on-top windows. */
function renderForRoute(): React.ReactElement {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'bubble-stack') return <BubbleStack />;
  if (hash.startsWith('bubble-expand:')) {
    const [, tabId, serviceId] = hash.split(':');
    return <BubbleExpand tabId={tabId} serviceId={serviceId} />;
  }
  return <App />;
}

createRoot(document.getElementById('root')!).render(<StrictMode>{renderForRoute()}</StrictMode>);
