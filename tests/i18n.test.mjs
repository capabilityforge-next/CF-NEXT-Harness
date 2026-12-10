import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LOCALES, LOCALE_STORAGE_KEY, coreText, hasTranslation, t, ui } from '../web/i18n/index.mjs';
import { deriveLesson, matchTopic, SKILLS } from '../web/skills/index.mjs';
import { labels } from '../web/i18n/labels.mjs';
import { sceneLabels } from '../web/i18n/scenes.mjs';
import { statusLabels } from '../web/i18n/legacy.mjs';
import { hansLabels } from '../web/i18n/hans.mjs';
import { onlineCopy } from '../web/i18n/online.mjs';

test('the six-language picker and the Simplified Chinese UI catalog cover the complete shell', async () => {
  assert.deepEqual(LOCALES.map(({ id }) => id), ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']);
  const rows = { ...labels, ...sceneLabels, ...statusLabels };
  assert.deepEqual(Object.keys(hansLabels).sort(), Object.keys(rows).sort());
  const fields = (text) => [...text.matchAll(/\{[A-Za-z]+\}/gu)].map(([value]) => value).sort();
  for (const [key, row] of Object.entries(rows)) {
    assert.equal(t(key, {}, 'zh-Hans'), hansLabels[key], key);
    assert.ok(hansLabels[key].trim(), key);
    assert.deepEqual(fields(hansLabels[key]), fields(row[2]), key);
  }
  assert.equal(t('brand', {}, 'zh-Hans'), 'CF NEXT Harness');
  assert.equal(t('brand', {}, 'zh-Hant'), 'CF NEXT Harness');
  assert.equal(t('scene.axis.x', {}, 'zh-Hans'), '横坐标 x');
  assert.match(t('preview.japanese.placeholder', {}, 'zh-Hans'), /図書館で 本を 読みます。/u);
  assert.doesNotMatch(t('scanDescription', {}, 'zh-Hans'), /支持.{0,12}中文/u);
  const online = await readFile(new URL('../web/i18n/online.mjs', import.meta.url), 'utf8');
  const originalKeys = online.split('const hans')[0].matchAll(/^  ([a-zA-Z]+): \[/gmu);
  for (const [, key] of originalKeys) {
    assert.notEqual(onlineCopy(key, 'zh-Hans'), key);
    assert.deepEqual(fields(onlineCopy(key, 'zh-Hans')), fields(onlineCopy(key, 'en')), key);
  }
});

test('every workbench label has a translation in each interface locale', async () => {
  const shell = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
  const marks = [...shell.matchAll(/data-(i18n|ui)(?:-[\w-]+)?="([^"]+)"/gu)];
  assert.ok(marks.length > 60);
  for (const { id } of LOCALES) {
    assert.match(t('brand', {}, id), /^CF NEXT/u);
    for (const [, kind, phrase] of marks) {
      if (kind === 'ui') {
        assert.ok(hasTranslation(phrase), 'Unmapped interface text: ' + phrase);
      } else {
        assert.notEqual(t(phrase, {}, id), phrase, 'Unmapped interface key: ' + phrase);
      }
    }
  }
  assert.equal(t('brand'), 'CF NEXT Harness');
  assert.equal(ui('切换到京都的历史？'), '切换到京都的历史？');
  assert.equal(t('deleteDetails', { title: '図書館 / y = −2x + 1' }, 'es').includes('図書館 / y = −2x + 1'), true);
  assert.equal(coreText('请先确认这道题的所属学科。', {}, 'ko'), '먼저 이 질문의 과목을 선택하세요.');
});

test('only a supported explicit language choice survives a new shell load', async () => {
  const values = new Map();
  globalThis.window = {
    navigator: { language: 'ja', languages: ['ja', 'ko'] },
    localStorage: {
      getItem(key) { return values.get(key); },
      setItem(key, value) { values.set(key, value); },
    },
  };
  try {
    const first = await import('../web/i18n/index.mjs?first');
    assert.equal(first.getLocale(), 'en');
    assert.equal(values.has(LOCALE_STORAGE_KEY), false);
    assert.equal(first.setLocale('es'), 'es');
    assert.equal(first.setLocale('zh-CN'), 'es');
    const second = await import('../web/i18n/index.mjs?reopen');
    assert.equal(second.getLocale(), 'es');
    assert.equal(second.t('ask'), 'Preguntar');
    assert.equal(second.setLocale('zh-Hans'), 'zh-Hans');
    const third = await import('../web/i18n/index.mjs?reopen-simplified');
    assert.equal(third.getLocale(), 'zh-Hans');
    assert.equal(values.get(LOCALE_STORAGE_KEY), 'zh-Hans');
  } finally {
    delete globalThis.window;
  }
});

test('every localized home example fits a real deterministic subject lesson', () => {
  for (const { id: locale } of LOCALES) {
    for (const skillId of Object.keys(SKILLS)) {
      const text = t('preview.' + skillId + '.placeholder', {}, locale);
      const topicId = matchTopic(skillId, text);
      assert.ok(topicId, locale + ' example does not route within ' + skillId);
      for (const phase of ['hint', 'explain']) {
        const lesson = deriveLesson({ skillId, topicId, text, phase });
        assert.equal(lesson.support, 'supported', locale + ' example is not supported for ' + skillId + '/' + phase);
      }
    }
  }
});
