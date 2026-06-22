/// <reference types="vite/client" />

import type { WebviewTag } from 'electron';
import type { BeaconAPI } from '../preload';

declare global {
  interface Window {
    beaconAPI: BeaconAPI;
  }

  // @types/react already declares the <webview> JSX intrinsic element and its attributes
  // (React.WebViewHTMLAttributes), but its ref type (HTMLWebViewElement) is an empty stub —
  // merge in Electron's real WebviewTag members (goBack, getTitle, getURL, etc.). The empty body
  // is the point here: this is an ambient interface-merge augmentation, not a new type.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface HTMLWebViewElement extends WebviewTag {}
}

export {};
