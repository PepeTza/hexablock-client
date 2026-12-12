import { Image } from 'expo-image';
import { useState } from 'react';
import type { ArcillaVariantArtwork } from '../theme/arcilla-artwork';

export interface PreviewProps {
  readonly artwork: ArcillaVariantArtwork;
  readonly side: number;
  readonly animated: boolean;
  readonly onReady?: () => void;
}

export function PreviewImage({
  artwork,
  side,
  animated,
  onReady,
}: PreviewProps) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const rotate = ready && animated && !failed;
  function showFront() {
    setReady(true);
    onReady?.();
  }
  return (
    <Image
      source={rotate ? artwork.boardPreview.source : artwork.boardFront.source}
      placeholder={artwork.boardFront.source}
      placeholderContentFit="contain"
      contentFit="contain"
      transition={0}
      cachePolicy="disk"
      onDisplay={ready ? undefined : showFront}
      onError={rotate ? () => setFailed(true) : showFront}
      style={{ width: side, height: side }}
    />
  );
}
