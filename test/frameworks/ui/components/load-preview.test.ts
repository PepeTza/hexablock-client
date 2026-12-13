import { loadPreview } from '@frameworks/ui/components/load-preview.web';

it('waits for the entire animation and releases the temporary URL on exit', async () => {
  const display = jest.fn();
  const urls = {
    createObjectURL: jest.fn(() => 'blob:preview'),
    revokeObjectURL: jest.fn(),
  };
  const request = jest
    .fn()
    .mockResolvedValue({ ok: true, blob: () => Promise.resolve(new Blob()) });
  const controller = new AbortController();
  const task = loadPreview(
    'preview.webp',
    controller.signal,
    display,
    request,
    urls,
  );
  expect(display).not.toHaveBeenCalled();
  await task;
  expect(display).toHaveBeenCalledWith('blob:preview');
  controller.abort();
  expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
});

it('keeps the front frame if a request fails', async () => {
  const display = jest.fn();
  await loadPreview(
    'preview.webp',
    new AbortController().signal,
    display,
    jest.fn().mockResolvedValue({ ok: false }),
  );
  expect(display).not.toHaveBeenCalled();
});

it('ignores a late response when the user has switched games', async () => {
  const display = jest.fn();
  const controller = new AbortController();
  const task = loadPreview(
    'preview.webp',
    controller.signal,
    display,
    jest
      .fn()
      .mockResolvedValue({ ok: true, blob: () => Promise.resolve(new Blob()) }),
  );
  controller.abort();
  await task;
  expect(display).not.toHaveBeenCalled();
});
