// Registers the root component. Each platform does it in its own file:
// register-app.ts (Android) registers App at once; register-app.web.ts first
// loads Skia's CanvasKit, which every board screen needs (#230, D-24).
import './register-app';
