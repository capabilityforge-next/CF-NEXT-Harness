// A fake pack (synthetic content) for adapter tests only, not a real topic.
const row = text => ['en', 'es', 'zh', 'zt', 'ja', 'ko'].map(tag => `[${tag}] ${text}`);
const read = (text, pattern) => Number(pattern.exec(text)?.[1] ?? NaN);

export default {
  api: 1,
  id: 'fake-density',
  skillId: 'physics',
  version: '0.0.1',
  title: row('Fake density'),
  description: row('Adapter test only'),
  starter: '密度题:质量 200 g,体积 100 cm³。',
  detect: text => /密度|density/iu.test(text),
  derive({ text, data }) {
    const known = { ...data };
    const mass = read(text, /(?:质量|mass)\D{0,6}?(\d+(?:\.\d+)?)/iu);
    const volume = read(text, /(?:体积|volume)\D{0,6}?(\d+(?:\.\d+)?)/iu);
    if (Number.isFinite(mass)) known.mass = mass;
    if (volume > 0) known.volume = volume;
    if (!known.mass || !known.volume) {
      return { support: 'clarify', ask: row(known.mass ? 'Give the volume' : 'Give the mass'), data: known };
    }
    return {
      support: 'supported', hint: row('Divide mass by volume'),
      answer: [row(`density = ${known.mass / known.volume} g/cm³`)], data: known,
    };
  },
  practice(random) {
    const volume = random(2, 51);
    return {
      key: `v${volume}`, prompt: row(`mass ${volume * 3} g, volume ${volume} cm³`), hint: row('mass / volume'),
      explanation: row('the answer is 3'), answer: '3', grading: { kind: 'number', value: 3, units: ['g/cm³'] },
    };
  },
};
