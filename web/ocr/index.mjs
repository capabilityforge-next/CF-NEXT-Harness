import { IntakeError, prepareImage, prepareWorksheet } from './image.mjs';
import { worksheetIssue, worksheetLayout } from './page-layout.mjs';
import { readPrintedText, withPrintedReader } from './tesseract.mjs';
import { reviewTriangle } from './triangle-review.mjs';
import { refersToDiagram } from './figure-cues.mjs';

export { inspectImage } from './image.mjs';
export const OCR_LANGUAGES = Object.freeze(['eng', 'jpn']);
const deadlineMs = 20_000;
const reviewWarning = '请对照原图核对数字、负号、分数线、上下标、单位和图形标签，并补录所需的图形关系。';
const stages = { load: 'engine', loadLanguage: 'language', initialize: 'initialize', recognize: 'recognize' };
let active = false;

function manual(warning, confidence) {
  return { status: 'manual', text: '', ...(confidence === undefined ? {} : { confidence }), warnings: [warning] };
}

export function classifyOcrResult(data) {
  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  const confidence = Number.isFinite(data?.confidence) && data.confidence >= 0 && data.confidence <= 100
    ? data.confidence : undefined;
  if (!/[\p{L}\p{N}]/u.test(text) || confidence === undefined || confidence < 70) {
    return manual('本地识别没有可靠读清题面，请重拍、裁切或手动录入。', confidence);
  }
  if (text.length > 2000) return manual('识别内容过长，请裁切到一道题后重试。', confidence);
  return { status: 'confirm', text, confidence, warnings: [reviewWarning] };
}

async function runLocalOcr(signal, onProgress, issue, recognize) {
  if (active) return issue('busy');
  const controller = new AbortController();
  const cancel = () => controller.abort('cancelled');
  const timeout = setTimeout(() => controller.abort('timeout'), deadlineMs);
  signal?.addEventListener('abort', cancel, { once: true });
  const stopped = new Promise((resolve) => {
    controller.signal.addEventListener('abort', () => {
      resolve(issue(controller.signal.reason));
    }, { once: true });
  });
  const progress = (stage, value) => {
    if (controller.signal.aborted || !Number.isFinite(value)) return;
    try {
      onProgress?.({ stage, progress: Math.max(0, Math.min(1, value)) });
    } catch {
      // A UI listener cannot interrupt cleanup or change the OCR result.
    }
  };

  active = true;
  const scan = (async () => {
    try {
      return await recognize(controller.signal, progress);
    } catch (error) {
      if (controller.signal.aborted) return stopped;
      return error instanceof IntakeError ? issue('unreadable', error) : issue('unavailable');
    } finally {
      active = false;
      clearTimeout(timeout);
      signal?.removeEventListener('abort', cancel);
    }
  })();
  return Promise.race([scan, stopped]);
}

function recognitionIssue(reason, error) {
  if (reason === 'cancelled') return { status: 'cancelled', text: '', warnings: [] };
  const message = {
    busy: '上一张图片还在处理，请稍后重试或手动录入。',
    timeout: '本地识别超时，请裁切后重试或手动录入。',
    'unsupported-language': '本地识别支持印刷英语和横排印刷日语，请手动录入其他文本。',
    unavailable: '本地识别暂不可用，可继续手动录入。',
  };
  return manual(error?.message ?? message[reason] ?? message.unavailable);
}

/**
 * crop uses fractional x/y/width/height against the displayed orientation.
 * Even a high-confidence result must be explicitly confirmed.
 */
export async function recognizeImage(file, { language = 'eng', crop, regions, signal, onProgress, diagram = false } = {}) {
  if (signal?.aborted) return recognitionIssue('cancelled');
  if (!OCR_LANGUAGES.includes(language)) return recognitionIssue('unsupported-language');
  if (regions !== undefined && (!Array.isArray(regions) || regions.length !== 1 || crop)) {
    return manual('请一次只裁切一道题。');
  }
  return runLocalOcr(signal, onProgress, recognitionIssue, async (scanSignal, progress) => {
    progress('prepare', 0);
    const image = await prepareImage(file, crop ?? regions?.[0], scanSignal);
    progress('prepare', 1);
    const report = (action, amount) => progress(stages[action], amount);
    return withPrintedReader(language, scanSignal, report, async (read) => {
      const data = await read(image.slice());
      const review = classifyOcrResult(data);
      if (language === 'eng' && (diagram || refersToDiagram(data.text ?? ''))) {
        try {
          review.triangle = await reviewTriangle(image, read, scanSignal, data.text ?? '');
        } catch (error) {
          if (scanSignal.aborted) throw error;
          review.triangle = { status: 'unreadable' };
        }
      }
      return review;
    });
  });
}

/**
 * The worksheet pass returns normalized crop candidates and uncertainty only.
 * Use recognizeImage separately after the reader has chosen or adjusted a crop.
 */
export async function detectWorksheet(file, { language = 'eng', signal, onProgress } = {}) {
  const issue = (reason) => reason === 'cancelled' ? worksheetIssue(null, 'cancelled') : worksheetIssue(reason);
  if (signal?.aborted) return issue('cancelled');
  if (!OCR_LANGUAGES.includes(language)) return issue('unsupported-language');
  return runLocalOcr(signal, onProgress, issue, async (scanSignal, progress) => {
    progress('prepare', 0);
    const { image, width, height, ink } = await prepareWorksheet(file, scanSignal);
    progress('prepare', 1);
    const data = await readPrintedText(image, language, scanSignal, (action, amount) => progress(stages[action], amount),
      { worksheet: true });
    return worksheetLayout({ tsv: data.tsv, confidence: data.confidence, width, height, ink });
  });
}
