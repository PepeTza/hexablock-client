import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// On the web Skia runs on CanvasKit, a WebAssembly build of Skia. Skia's web
// module reads the loaded CanvasKit as soon as it is imported, so CanvasKit
// must finish loading before App, and the screens it imports, are evaluated:
// App is imported dynamically after the load (#230, D-24).
// `canvaskit.wasm` is copied to `public/` by `setup-skia-web` (postinstall)
// and served from the site root.
// Source: https://shopify.github.io/react-native-skia/docs/getting-started/web
async function registerApp(): Promise<void> {
  await LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  const { default: App } = await import('./App');
  registerRootComponent(App);
}

void registerApp();
