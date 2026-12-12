import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// On the web Skia runs on CanvasKit, a WebAssembly build of Skia. Skia's web
// module reads the loaded CanvasKit as soon as it is imported, so CanvasKit
// must finish loading before App, and the screens it imports, are evaluated:
// App is imported dynamically after the load (#230, D-24).
// Use the exact preload URL so the browser can reuse the download. Production
// exports give the file a content hash, while local Expo serves it at the root.
// Source: https://shopify.github.io/react-native-skia/docs/getting-started/web
async function registerApp(): Promise<void> {
  const preload = document.querySelector<HTMLLinkElement>('#skia-wasm');
  await LoadSkiaWeb({ locateFile: () => preload?.href ?? '/canvaskit.wasm' });
  const { default: App } = await import('./App');
  registerRootComponent(App);
}

void registerApp().catch((error: unknown) => {
  console.error('HexaHUB startup failed', error);
  window.dispatchEvent(new Event('boot-error'));
});
