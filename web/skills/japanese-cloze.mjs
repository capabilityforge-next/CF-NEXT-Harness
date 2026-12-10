import { clarify, normalizeText, source, supported } from './common.mjs';

const slot = /\(\s*\)|\[\s*\]|_{2,}|□/u;
const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const placeNames = '図書館|学校|公園|会社|駅|うち|家|教室|体育館|食堂|カフェ|店';
const clause = new RegExp('(^|[^\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}])('
  + '(?:毎朝|毎日|昨日|きのう|今日|きょう|明日|あした)?[ \\t]*(?<place>' + placeNames + ')[ \\t]*'
  + '(?<slot>' + slot.source + ')[ \\t]*(?<predicate>[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー \\t]{1,44})[。.!]?)'
  + '(?=$|[^\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}])', 'gu');
const activity = /^(?:(?:勉強|仕事|運動|練習|読書|食事|会話|散歩)(?:を)?し|遊び|(?:本|新聞|手紙|お茶|水|映画|写真|日本語|英語)\s*を\s*(?:読み|書き|飲み|見|撮り|話し|勉強し))(?:ます|ました|ません|ています)$/u;
const movement = /^(?:行き|来|帰り|向かい)(?:ます|ました|ません)$/u;
const isolatedParticle = /(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])([にでへをはのと])(?=$|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu;
const evidence = source('japanese.particles.place-cloze', '动作场所与移动目的地的助词选择');
const clarifyCloze = '请提供一个带空格的完整日语句子和可选助词。可核验的入门题包括动作场所和移动目的地。';

export function isJapaneseCloze(text) {
  return slot.test(text) && japanese.test(text);
}

function parseCloze(text) {
  if ((text.match(new RegExp(slot.source, 'gu')) ?? []).length !== 1) return null;
  const parts = Array.from(text.matchAll(clause));
  if (parts.length !== 1) return null;
  const match = parts[0];
  const { place, slot: blank, predicate } = match.groups;
  const verb = predicate.replace(/\s+/gu, '');
  const sentence = match[2].trim();
  if (activity.test(verb)) return { place, solved: sentence.replace(blank, 'で'), sentence, role: 'place', particle: 'で' };
  if (movement.test(verb)) return { place, solved: sentence.replace(blank, 'に'), sentence, role: 'destination', particle: 'に' };
  return null;
}

export function particleCloze(text, priorContext) {
  const supplied = isJapaneseCloze(text);
  const compare = /^(?:why .*?(?:differ|different)|为什么.*?(?:不同|不一样)|なぜ.*?(?:違|変))/iu.test(text);
  if (!supplied && (!compare || typeof priorContext?.clozeSentence !== 'string')) return undefined;
  const original = supplied ? text : normalizeText(priorContext.clozeSentence);
  const result = parseCloze(original);
  if (!result) return clarify(clarifyCloze);

  const choices = [...new Set([...original.replace(result.sentence, '').matchAll(isolatedParticle)].map((match) => match[1]))];
  if (choices.length && !choices.includes(result.particle) || result.role === 'destination' && choices.includes('へ')) {
    return clarify('这些选项无法唯一核验。请确认是在说动作的场所、移动的目的地，还是方向，并列出题目给出的全部助词。');
  }
  const explanation = compare
    ? '同一个地点可承担不同的角色。动作在那里进行，用 で；移动以那里为目的地，用 に。先看动词和地点的关系。'
    : result.role === 'place'
      ? `在这句话里，「${result.place}」是动作发生的地点，用 で。`
      : `在这句话里，「${result.place}」是移动的目的地，用 に。`;
  return supported({
    hint: result.sentence + '\n\n先看动词。判断空格前是做这件事的地点，还是移动要到的地方。',
    explanation,
    facts: [result.solved],
    sources: [evidence],
    context: { clozeSentence: result.sentence, particleRoles: [result.role] },
  });
}
