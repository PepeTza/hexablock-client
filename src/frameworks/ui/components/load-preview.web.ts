// A fresh URL starts the WebP clock at frame zero even on a return visit.
export async function loadPreview(
  uri: string,
  signal: AbortSignal,
  display: (url: string) => void,
  request = fetch,
  urls: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'> = URL,
): Promise<void> {
  try {
    const response = await request(uri, { signal });
    if (!response.ok) return;
    const data = await response.blob();
    if (signal.aborted) return;
    const url = urls.createObjectURL(data);
    signal.addEventListener('abort', () => urls.revokeObjectURL(url), {
      once: true,
    });
    display(url);
  } catch {
    // The front frame remains visible offline or when switching games.
  }
}
