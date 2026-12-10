export const IMAGE_LIMITS = Object.freeze({
  fileBytes: 12 * 1024 * 1024,
  headerBytes: 512 * 1024,
  sourcePixels: 16_000_000,
  sourceSide: 8192,
  workPixels: 1_800_000,
  workSide: 1920,
});

export class IntakeError extends Error {}

// Read dimensions before asking the browser to decode untrusted image data.
export function imageDimensions(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 &&
      view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452) {
    return { width: view.getUint32(16), height: view.getUint32(20), type: 'image/png' };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpegDimensions(bytes, view);
  if (bytes.length >= 30 && view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57454250) {
    return webpDimensions(bytes, view);
  }
  return null;
}

function jpegDimensions(bytes, view) {
  const frameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 3 < bytes.length && bytes[offset++] === 0xff) {
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda || offset + 2 > bytes.length) break;
    const length = view.getUint16(offset);
    if (length < 2) break;
    if (frameMarkers.has(marker) && length >= 8 && offset + 7 <= bytes.length) {
      return { width: view.getUint16(offset + 5), height: view.getUint16(offset + 3), type: 'image/jpeg' };
    }
    offset += length;
  }
  return null;
}

function webpDimensions(bytes, view) {
  const chunk = view.getUint32(12);
  if (chunk === 0x56503858 && !(bytes[20] & 0x02)) {
    // VP8X 24-bit little-endian dimensions. Animated WebP is excluded.
    const sizeAt = (offset) => 1 + bytes[offset] + (bytes[offset + 1] << 8) + (bytes[offset + 2] << 16);
    return { width: sizeAt(24), height: sizeAt(27), type: 'image/webp' };
  }
  if (chunk === 0x56503820 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff, type: 'image/webp' };
  }
  if (chunk === 0x5650384c && bytes[20] === 0x2f) {
    const size = view.getUint32(21, true);
    return { width: (size & 0x3fff) + 1, height: ((size >>> 14) & 0x3fff) + 1, type: 'image/webp' };
  }
  return null;
}

export function cropPixels(crop, width, height) {
  if (!crop) return { x: 0, y: 0, width, height };
  const coordinates = [crop.x, crop.y, crop.width, crop.height];
  if (coordinates.some((value) => !Number.isFinite(value) || value < 0 || value > 1) ||
      crop.x + crop.width > 1.000001 || crop.y + crop.height > 1.000001) {
    throw new IntakeError('裁切区域已超出图片，请重新选择。');
  }
  const x = Math.floor(crop.x * width);
  const y = Math.floor(crop.y * height);
  const area = {
    x, y,
    width: Math.min(width, Math.ceil((crop.x + crop.width) * width)) - x,
    height: Math.min(height, Math.ceil((crop.y + crop.height) * height)) - y,
  };
  if (area.width < 12 || area.height < 12) throw new IntakeError('裁切区域过小，请扩大到完整题干。');
  return area;
}

function assertSafeSize(width, height) {
  if (width < 12 || height < 12) throw new IntakeError('图片太小，请重拍或手动录入。');
  const { sourcePixels, sourceSide } = IMAGE_LIMITS;
  if (width > sourceSide || height > sourceSide || width * height > sourcePixels) {
    throw new IntakeError('图片像素超出 1600 万上限，请缩小后再导入。');
  }
}

async function loadImage(file, signal) {
  if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { image, width: image.width, height: image.height, release: () => image.close() };
    } catch {
      signal.throwIfAborted();
    }
  }
  signal.throwIfAborted();
  const url = URL.createObjectURL(file);
  const image = new Image();
  let cancel;
  try {
    await new Promise((resolve, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener('abort', cancel, { once: true });
      image.onload = resolve;
      image.onerror = () => reject(new IntakeError('浏览器无法读取图片，请重拍或手动录入。'));
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, release: () => image.removeAttribute('src') };
  } finally {
    signal.removeEventListener('abort', cancel);
    URL.revokeObjectURL(url);
  }
}

export async function inspectImage(file) {
  if (!(file instanceof Blob) || !file.size || file.size > IMAGE_LIMITS.fileBytes) {
    throw new IntakeError('请选择小于 12 MiB 的图片，或手动录入题目。');
  }
  const dimensions = imageDimensions(new Uint8Array(await file.slice(0, IMAGE_LIMITS.headerBytes).arrayBuffer()));
  if (!dimensions) throw new IntakeError('本地识别支持清晰的 JPEG、PNG 或静态 WebP。请转换格式或手动录入。');
  assertSafeSize(dimensions.width, dimensions.height);
  if (dimensions.type === 'image/png') {
    const trailer = new DataView(await file.slice(-12).arrayBuffer());
    // Some browser decoders accept a cut-off PNG as a blank image.
    if (trailer.getUint32(0) !== 0 || trailer.getUint32(4) !== 0x49454e44 || trailer.getUint32(8) !== 0xae426082) {
      throw new IntakeError('浏览器无法打开题图，可以直接填写题面。');
    }
  }
  return dimensions;
}

function sampleInk(canvas) {
  const sample = document.createElement('canvas');
  try {
    const scale = Math.min(1, 384 / Math.max(canvas.width, canvas.height));
    const width = Math.max(1, Math.round(canvas.width * scale));
    const height = Math.max(1, Math.round(canvas.height * scale));
    sample.width = width;
    sample.height = height;
    const context = sample.getContext('2d', { alpha: false });
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(canvas, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    const cells = new Uint8Array(width * height);
    for (let i = 0; i < cells.length; i++) {
      const rgba = i * 4;
      cells[i] = (data[rgba] * 3 + data[rgba + 1] * 6 + data[rgba + 2]) < 1750 ? 1 : 0;
    }
    return { width, height, cells };
  } finally {
    sample.width = 0;
    sample.height = 0;
  }
}

async function preparePixels(file, crop, signal, worksheet) {
  signal.throwIfAborted();
  await inspectImage(file);
  signal.throwIfAborted();
  const source = await loadImage(file, signal);
  const canvas = document.createElement('canvas');
  try {
    try {
      signal.throwIfAborted();
      assertSafeSize(source.width, source.height);
      const area = cropPixels(crop, source.width, source.height);
      const scale = Math.min(1, IMAGE_LIMITS.workSide / Math.max(area.width, area.height),
        Math.sqrt(IMAGE_LIMITS.workPixels / (area.width * area.height)));
      canvas.width = Math.max(1, Math.floor(area.width * scale));
      canvas.height = Math.max(1, Math.floor(area.height * scale));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new IntakeError('浏览器无法处理此图，请手动录入。');
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source.image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
    } finally {
      source.release();
    }
    signal.throwIfAborted();
    const ink = worksheet ? sampleInk(canvas) : null;
    // Canvas encoding drops EXIF metadata before pixels reach the local worker.
    const image = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    signal.throwIfAborted();
    if (!image) throw new IntakeError('浏览器无法处理此图，请手动录入。');
    const bytes = new Uint8Array(await image.arrayBuffer());
    signal.throwIfAborted();
    return { image: bytes, width: canvas.width, height: canvas.height, ink };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function prepareImage(file, crop, signal) {
  return (await preparePixels(file, crop, signal, false)).image;
}

export function prepareWorksheet(file, signal) {
  return preparePixels(file, undefined, signal, true);
}
