// This topic's quantities: two known values give one result. lesson.mjs usually needs no change.
// Common spellings of mass and volume. The template only reads name-then-value, so Japanese, Korean and Spanish connectors are part of the name.
const MASS = ['质量', '質量', '质量约为', '质量m', '質量m', '质量 m', '質量 m', '質量は', '質量が', '질량은', '질량이', '질량', 'mass', 'masa', 'masa es', 'masa de', 'masa es de', 'm=', 'm ='];
const VOLUME = ['体积', '體積', '体積', '体积约为', '体积V', '體積V', '体积 V', '體積 V', '体積は', '体積が', '부피는', '부피가', '부피', 'volume', 'volumen', 'volumen es', 'volumen de', 'volumen es de', 'V=', 'V ='];

// The following are for refusals. The template reuses last turn's value when it cannot read a quantity, so unreliable phrasings are all stopped here.
const LINK = '\\s*(?:是|为|為|=|:|改为|改為|改成|变为|變為|is|of|to)?\\s*';
const any = list => `(?:${list.join('|')})`;
const BOTH = any([...MASS, ...VOLUME]);
const REFUSE = [
  // Floating or sinking, comparing several objects, hollow or mixed
  '浮|沉|沈|float|sink|flota|hunde|뜨|뜰|뜹|뜬|(?<!어)떠|가라앉',
  '甲|乙|两个|兩個|两种|兩種|哪个|哪個|哪一|比较|比較|compare|which (?:one|object|block|is (?:denser|heavier)|has the)|compara|空心|混合|hollow|mixture|どちら|비교|어느',
  // Solving for mass instead
  '求(?:出)?(?:它|其|该物体|這個物體|这个物体)?的?(?:质量|質量|体积|體積)(?!\\s*[mV]?\\s*(?:是|为|為|=)?\\s*\\d|和|与|與|、)',
  '(?:质量|質量|体积|體積)(?:应该|應該)?(?:是|为|為|有)?(?:多少|多大|几|幾)',
  '多重|多少\\s*(?:g|克|公克)(?![/每拉\\w])|多少\\s*(?:cm|立方)',
  '\\b(?:find|calculate|determine|what is|what\'s) (?:the |its )?(?:mass|volume)\\b(?! (?:of |is )?\\d| and)',
  'how (?:heavy|big|large|much (?:mass|volume|does)|many (?:grams(?! per)|cubic))',
  '(?:calcula|halla|cu[aá]l es) (?:la |el |su )?(?:masa|volumen)\\b(?! (?:es )?(?:de )?\\d| y)|cu[aá]nt[ao]s? (?:masa|volumen|pesa|gramos(?! por)|cent[ií]metros)',
  '(?:質量|体積)(?:を求め|は(?:何|いくら|どれ))',
  '(?:질량|부피)(?:은|는|이|가|을|를)?\\s*(?:얼마|구하|몇)',
  // Unit conversion, and other kinds of density
  'kg\\s*/\\s*m|千克\\s*(?:/|每)\\s*立方米|换算|換算|convert|convierte|환산',
  '人口|电荷|電荷|能量密度|电流|電流|磁通|磁感|数密度|數密度|相对密度|相對密度|比重|电阻|電阻|population|charge|energy|current|flux|number density|relative density|optical|resistiv',
  // Relative changes, unknowns, numbers written in Chinese characters: the template cannot read them
  '增加|增大|减少|減少|减小|減小|加倍|翻倍|一半|倍|未知|切|増え|減っ|半分|늘어|늘었|늘리|줄어|줄었|줄이|절반|double|halve|\\bhalf|twice|increase|decrease|\\bmore\\b|\\bless\\b|doble|mitad|aumenta|disminuye',
  '[一二两兩三四五六七八九十百千]+\\s*(?:克|公克|立方)|克拉',
  // Change of state or temperature: the given volume is no longer the volume in the state asked about
  '融化|熔化|化成|化为|凝固|结冰|結冰|汽化|液化|加热|加熱|冷却|冷卻|压缩|壓縮|melt|freez|\\bheat|\\bcool|compress|funde|derrite|congela|calienta|溶け|凍|녹|얼[리었면어]',
  // Total mass, containers, replacements: the numbers may not belong to the object asked about
  '总|總|合计|合計|空瓶|空杯|连同|連同|倒出|剩|换了|換了|更大|更小|合わせ|全体|空の|전체|합친|total|empty|bigger|smaller|larger|different|vac[ií]',
  // There are numbers, but mass or volume is mentioned without a value right after it (「体积不知道」 volume unknown, 「体积也变了」 volume changed too); 「不变」 (unchanged) is allowed
  `^(?=[\\s\\S]*\\d)[\\s\\S]*?(?=质量|質量|体积|體積|体積|질량|부피|mass|masa|volume)(?!${BOTH}${LINK}-?\\d)(?!(?:质量|質量|体积|體積)(?:保持)?不[变變])`,
  // Container questions: mass and volume often belong to different things
  '杯|瓶|容器|量筒|コップ|びん|컵|병|비커|\\b(?:cup|glass|bottle|beaker|container|flask|jar)\\b|\\b(?:vaso|botella|recipiente|frasco)\\b',
  // Zero or negative
  `${BOTH}${LINK}(?:-|0+(?:\\.0+)?(?![\\d.]))`,
  // The same quantity given twice
  `${any(MASS)}${LINK}\\d[\\s\\S]*${any(MASS)}${LINK}\\d`,
  `${any(VOLUME)}${LINK}\\d[\\s\\S]*${any(VOLUME)}${LINK}\\d`,
  // A number that does not directly follow mass or volume (except the 3 in m3 and decimal commas)
  `(?<![\\d.])(?<!\\d,)(?<!m\\^?)(?<!${BOTH}${LINK}-?)\\d`,
];

export default {
  // A question belongs to this topic only if it contains these words. Keep them narrow, or it will take over other questions.
  keywords: /(?<!人口|电荷|電荷|能量|电流|電流|磁通|数|數|相对|相對)密度|\b(?<!population |charge |energy |current |flux |number |relative |optical )density\b|\bdensidad\b(?! de (?:poblaci|carga|energ|corriente))|밀도|ρ/iu,
  // Related phrasings that are not answered.
  outOfScope: new RegExp(REFUSE.join('|'), 'iu'),
  // unit is the displayed unit; also lists other spellings of the same unit (not other units: no conversion here).
  first: { names: MASS, unit: 'g', also: ['克', '公克', 'グラム', '그램', 'gram', 'grams', 'gramo', 'gramos'] },
  second: {
    names: VOLUME, unit: 'cm³',
    // mL is accepted (decided 2026-12-08): 1 mL = 1 cm³, so no conversion is needed (see knowledge.json K3).
    also: ['mL', '毫升', 'ミリリットル', '밀리리터', 'milliliter', 'milliliters', 'millilitre', 'millilitres', 'mililitro', 'mililitros', 'cm^3', '立方厘米', '立方公分', '立方センチメートル', '세제곱센티미터', 'cubic centimeter', 'cubic centimeters', 'cubic centimetre', 'cubic centimetres', 'centímetro cúbico', 'centímetros cúbicos'],
  },
  result: { unit: 'g/cm³', also: ['g/mL', '克/毫升', 'g/cm^3', '克/立方厘米', '克每立方厘米', '公克/立方公分'] },
  solve: (mass, volume) => mass / volume,
  // With volumes in multiples of 10 and densities to one decimal place, masses are whole numbers.
  practice: random => {
    const tens = random(1, 20);
    const tenths = random(5, 120);
    return { first: tens * tenths, second: tens * 10 };
  },
};
