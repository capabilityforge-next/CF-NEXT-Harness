// 本课题的数量关系:两个已知量求一个结果。lesson.mjs 通常不用改。
// 质量和体积的常见写法。模板只认「量名在前、数值在后」,日语、韩语、西语的连接词要写进量名。
const MASS = ['质量', '質量', '质量约为', '质量m', '質量m', '质量 m', '質量 m', '質量は', '質量が', '질량은', '질량이', '질량', 'mass', 'masa', 'masa es', 'masa de', 'masa es de', 'm=', 'm ='];
const VOLUME = ['体积', '體積', '体積', '体积约为', '体积V', '體積V', '体积 V', '體積 V', '体積は', '体積が', '부피는', '부피가', '부피', 'volume', 'volumen', 'volumen es', 'volumen de', 'volumen es de', 'V=', 'V ='];

// 以下用于拒答。模板读不到某个量时会沿用上一轮的值,所以读不稳的说法一律在这里拦下。
const LINK = '\\s*(?:是|为|為|=|:|改为|改為|改成|变为|變為|is|of|to)?\\s*';
const any = list => `(?:${list.join('|')})`;
const BOTH = any([...MASS, ...VOLUME]);
const REFUSE = [
  // 浮沉、比较多个物体、空心或混合
  '浮|沉|沈|float|sink|flota|hunde|뜨|뜰|뜹|뜬|(?<!어)떠|가라앉',
  '甲|乙|两个|兩個|两种|兩種|哪个|哪個|哪一|比较|比較|compare|which (?:one|object|block|is (?:denser|heavier)|has the)|compara|空心|混合|hollow|mixture|どちら|비교|어느',
  // 反求质量
  '求(?:出)?(?:它|其|该物体|這個物體|这个物体)?的?(?:质量|質量|体积|體積)(?!\\s*[mV]?\\s*(?:是|为|為|=)?\\s*\\d|和|与|與|、)',
  '(?:质量|質量|体积|體積)(?:应该|應該)?(?:是|为|為|有)?(?:多少|多大|几|幾)',
  '多重|多少\\s*(?:g|克|公克)(?![/每拉\\w])|多少\\s*(?:cm|立方)',
  '\\b(?:find|calculate|determine|what is|what\'s) (?:the |its )?(?:mass|volume)\\b(?! (?:of |is )?\\d| and)',
  'how (?:heavy|big|large|much (?:mass|volume|does)|many (?:grams(?! per)|cubic))',
  '(?:calcula|halla|cu[aá]l es) (?:la |el |su )?(?:masa|volumen)\\b(?! (?:es )?(?:de )?\\d| y)|cu[aá]nt[ao]s? (?:masa|volumen|pesa|gramos(?! por)|cent[ií]metros)',
  '(?:質量|体積)(?:を求め|は(?:何|いくら|どれ))',
  '(?:질량|부피)(?:은|는|이|가|을|를)?\\s*(?:얼마|구하|몇)',
  // 单位换算,以及别的「密度」
  'kg\\s*/\\s*m|千克\\s*(?:/|每)\\s*立方米|换算|換算|convert|convierte|환산',
  '人口|电荷|電荷|能量密度|电流|電流|磁通|磁感|数密度|數密度|相对密度|相對密度|比重|电阻|電阻|population|charge|energy|current|flux|number density|relative density|optical|resistiv',
  // 相对变化、未知量、汉字数字:模板读不出来
  '增加|增大|减少|減少|减小|減小|加倍|翻倍|一半|倍|未知|切|増え|減っ|半分|늘어|늘었|늘리|줄어|줄었|줄이|절반|double|halve|\\bhalf|twice|increase|decrease|\\bmore\\b|\\bless\\b|doble|mitad|aumenta|disminuye',
  '[一二两兩三四五六七八九十百千]+\\s*(?:克|公克|立方)|克拉',
  // 状态或温度变化:给出的体积不再是所问状态的体积
  '融化|熔化|化成|化为|凝固|结冰|結冰|汽化|液化|加热|加熱|冷却|冷卻|压缩|壓縮|melt|freez|\\bheat|\\bcool|compress|funde|derrite|congela|calienta|溶け|凍|녹|얼[리었면어]',
  // 总质量、容器、更换:给出的数不一定就是所求物体的
  '总|總|合计|合計|空瓶|空杯|连同|連同|倒出|剩|换了|換了|更大|更小|合わせ|全体|空の|전체|합친|total|empty|bigger|smaller|larger|different|vac[ií]',
  // 题里有数字,却有一处提到质量或体积而后面没有紧跟数值(「体积不知道」「体积也变了」);「不变」除外
  `^(?=[\\s\\S]*\\d)[\\s\\S]*?(?=质量|質量|体积|體積|体積|질량|부피|mass|masa|volume)(?!${BOTH}${LINK}-?\\d)(?!(?:质量|質量|体积|體積)(?:保持)?不[变變])`,
  // 容器题:质量和体积常常属于不同的东西
  '杯|瓶|容器|量筒|コップ|びん|컵|병|비커|\\b(?:cup|glass|bottle|beaker|container|flask|jar)\\b|\\b(?:vaso|botella|recipiente|frasco)\\b',
  // 零或负数
  `${BOTH}${LINK}(?:-|0+(?:\\.0+)?(?![\\d.]))`,
  // 同一个量给了两次
  `${any(MASS)}${LINK}\\d[\\s\\S]*${any(MASS)}${LINK}\\d`,
  `${any(VOLUME)}${LINK}\\d[\\s\\S]*${any(VOLUME)}${LINK}\\d`,
  // 有数字没有紧跟在质量或体积后面(单位里的 m3、小数逗号除外)
  `(?<![\\d.])(?<!\\d,)(?<!m\\^?)(?<!${BOTH}${LINK}-?)\\d`,
];

export default {
  // 题面里出现这些词才认作本课题。要窄,否则会抢走别的题。
  keywords: /(?<!人口|电荷|電荷|能量|电流|電流|磁通|数|數|相对|相對)密度|\b(?<!population |charge |energy |current |flux |number |relative |optical )density\b|\bdensidad\b(?! de (?:poblaci|carga|energ|corriente))|밀도|ρ/iu,
  // 沾边但不回答的问法。
  outOfScope: new RegExp(REFUSE.join('|'), 'iu'),
  // unit 是显示用的单位;also 列同一单位的其他写法(不是别的单位,这里不做换算)。
  first: { names: MASS, unit: 'g', also: ['克', '公克', 'グラム', '그램', 'gram', 'grams', 'gramo', 'gramos'] },
  second: {
    names: VOLUME, unit: 'cm³',
    // 负责人 2026-12-08 决定接受 mL:1 mL = 1 cm³,数值不用换算(见 knowledge.json K3)。
    also: ['mL', '毫升', 'ミリリットル', '밀리리터', 'milliliter', 'milliliters', 'millilitre', 'millilitres', 'mililitro', 'mililitros', 'cm^3', '立方厘米', '立方公分', '立方センチメートル', '세제곱센티미터', 'cubic centimeter', 'cubic centimeters', 'cubic centimetre', 'cubic centimetres', 'centímetro cúbico', 'centímetros cúbicos'],
  },
  result: { unit: 'g/cm³', also: ['g/mL', '克/毫升', 'g/cm^3', '克/立方厘米', '克每立方厘米', '公克/立方公分'] },
  solve: (mass, volume) => mass / volume,
  // 体积取 10 的倍数,密度取一位小数,质量就是整数。
  practice: random => {
    const tens = random(1, 20);
    const tenths = random(5, 120);
    return { first: tens * tenths, second: tens * 10 };
  },
};
