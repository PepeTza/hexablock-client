# Transparent menu animation exports

These are clean alpha renders from the approved double-sided Arcilla models. Both game moves and the uniform 360° turn are preserved. Each animation is eight seconds at 40 encoded frames per second. No audio track.

- Use the **animated WebP** (360 × 360, infinite loop) for a portable image-based integration. On the web, render it as an image. In Expo, `expo-image` supports animated WebP and provides autoplay controls. Alternatively, evaluate the existing Skia animation API on the target Android build before using it in production. The checked-in CanvasKit decoder loaded all 320 frames at 25 ms per frame.
- The **VP9 WebM with alpha** (440 × 440) is a video alternative for environments where the decoder is known to composite VP9 alpha. Treat this as an optional video path. Verify the actual decoder on the target platform.
- Load only the selected variant. Keep its [transparent still](../ARTWORK-MANIFEST.md) as a fallback during loading, in reduced-motion mode and on decode failure. The export includes a fixed transparent stage. Preserve the aspect ratio and adjust the stage size against the approved Sort screen. Avoid using each frame's alpha bounds to crop dynamically.
- The original MP4s remain opaque review masters. The separate loading-entry MP4 intentionally contains its own full-screen background.

[File sizes](SIZES.md) · [Both faces composited over gradients](alpha-over-gradient.png)

Verification: all four WebP files were decoded with Pillow and CanvasKit. The WebM files advertise `alpha_mode=1`; FFmpeg/libvpx decoded actual transparent corners and opaque artwork. Recheck smooth playback, pause/resume and rapid tab switching in the Expo app on Android and in Safari on iPhone.

[Expo Image supported formats](https://docs.expo.dev/versions/v58.0.0/sdk/image/) · [WebP format guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)
