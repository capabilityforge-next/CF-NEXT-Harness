const base = new URL('../assets/ocr/', import.meta.url);

// The upstream createWorker API exposes its Worker only after initialization.
// This transport follows the pinned 7.0.0 message protocol so abort can always
// terminate the dedicated worker, including during WASM and language startup.
export function readPrintedText(image, language, signal, onProgress, { worksheet = false } = {}) {
  return withPrintedReader(language, signal, onProgress, (read) => read(image, {
    segmentation: worksheet ? '3' : '6', worksheet,
  }));
}

export async function withPrintedReader(language, signal, onProgress, use) {
  if (base.origin !== globalThis.location.origin || !['http:', 'https:'].includes(base.protocol)) {
    throw new Error('OCR assets must be served from the app origin');
  }
  signal.throwIfAborted();
  const workerId = 'cfnext-ocr';
  const worker = new Worker(new URL('worker.min.js', base), { name: workerId });
  try {
    await call(worker, workerId, 'load', {
      options: { lstmOnly: true, corePath: new URL('tesseract-core-lstm.wasm.js', base).href, logging: false },
    }, signal, onProgress);
    await call(worker, workerId, 'loadLanguage', {
      langs: language,
      options: { langPath: base.href.replace(/\/$/, ''), lstmOnly: true, gzip: false, cacheMethod: 'none' },
    }, signal, onProgress);
    await call(worker, workerId, 'initialize', { langs: language, oem: 1, config: {} }, signal, onProgress);
    return await use((image, { segmentation = '6', worksheet = false, alphabet = '' } = {}) =>
      call(worker, workerId, 'recognize', {
        image,
        options: { tessedit_pageseg_mode: segmentation, tessedit_char_whitelist: alphabet, user_defined_dpi: '160' },
        output: worksheet ? { text: false, tsv: true } : { text: true },
      }, signal, onProgress, [image.buffer]));
  } finally {
    worker.terminate();
  }
}

function call(worker, workerId, action, payload, signal, onProgress, transfer = []) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const jobId = action;
    const finish = (settle, result) => {
      worker.removeEventListener('message', message);
      worker.removeEventListener('error', workerError);
      worker.removeEventListener('messageerror', workerError);
      signal.removeEventListener('abort', cancel);
      settle(result);
    };
    const message = ({ data }) => {
      if (data?.jobId !== jobId || data?.workerId !== workerId) return;
      if (data.status === 'resolve') finish(resolve, data.data);
      if (data.status === 'reject') finish(reject, new Error('OCR worker failed'));
      if (data.status === 'progress') onProgress(action, data.data?.progress);
    };
    const workerError = (event) => {
      event.preventDefault();
      finish(reject, new Error('OCR worker unavailable'));
    };
    const cancel = () => finish(reject, signal.reason);
    worker.addEventListener('message', message);
    worker.addEventListener('error', workerError);
    worker.addEventListener('messageerror', workerError);
    signal.addEventListener('abort', cancel, { once: true });
    try {
      worker.postMessage({ workerId, jobId, action, payload }, transfer);
    } catch (error) {
      finish(reject, error);
    }
  });
}
