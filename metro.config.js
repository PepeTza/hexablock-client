// Metro configuration for the web build (#230, D-24).
// expo-sqlite on the web runs wa-sqlite from a .wasm file, so Metro must
// treat .wasm as an asset. Its OPFS storage needs SharedArrayBuffer, which
// browsers only allow on a cross-origin isolated page (COOP/COEP headers,
// sent by CloudFront in production). The dev server adds them only to what
// Metro serves (the bundles), not to the HTML page, so `expo start --web`
// is not isolated: check SQLite on the web on an export served with them.
// Source: https://docs.expo.dev/versions/latest/sdk/sqlite/#web-setup
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  middleware(req, res, next);
};

module.exports = config;
