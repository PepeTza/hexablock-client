import { Asset } from 'expo-asset';
import { useEffect, useState } from 'react';
import { loadPreview } from './load-preview.web';
import type { PreviewProps } from './PreviewImage';

export function PreviewImage({
  artwork,
  side,
  animated,
  onReady,
}: PreviewProps) {
  const [ready, setReady] = useState(false);
  const [url, setUrl] = useState<string>();
  const rotate = ready && animated;
  useEffect(() => {
    if (!rotate) return;
    const controller = new AbortController();
    void loadPreview(
      Asset.fromModule(artwork.boardPreview.source).uri,
      controller.signal,
      setUrl,
    );
    return () => {
      controller.abort();
      setUrl(undefined);
    };
  }, [rotate, artwork]);
  function showFront() {
    if (ready) return;
    setReady(true);
    onReady?.();
  }
  return (
    <img
      alt=""
      draggable={false}
      width={side}
      height={side}
      src={(rotate && url) || Asset.fromModule(artwork.boardFront.source).uri}
      onLoad={showFront}
      onError={() => {
        setUrl(undefined);
        showFront();
      }}
    />
  );
}
