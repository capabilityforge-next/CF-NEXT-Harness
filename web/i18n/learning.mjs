import { packs } from '../skills/index.mjs';
import { localizePractice, retryGuidance } from './learning-practice.mjs';
import { localizeLessonTurn } from './learning-turn.mjs';
import { coverageNoteParts, studyTurnParts } from './lesson-blocks.mjs';
import { routePracticeCopy } from '../skills/motion-route.mjs';
import { intervalPracticeCopy } from '../skills/affine-interval.mjs';
import { coreText, LOCALES } from './index.mjs';
import { validateScene } from '../scene/schema.mjs';
import { geometryCopy, triangleReadingCopy } from './geometry.mjs';
import { particleStudyParts } from './particle-study.mjs';

const topics = {
  math: {
    linear: {
      en: ['Linear functions', 'Read a straight line through its slope, intercept, and coordinates.'],
      es: ['Rectas y funciones afines', 'Interpreta una recta a partir de su pendiente, su intersección con el eje vertical y sus coordenadas.'],
      'zh-Hant': ['一次函數', '用斜率、截距與座標讀懂一條直線。'],
      ja: ['一次関数', '傾き、切片、座標から直線を読み解きます。'],
      ko: ['일차함수', '기울기, 절편, 좌표를 바탕으로 직선을 해석합니다.'],
    },
    proportion: {
      en: ['Direct proportion', 'Build a proportional relationship from a unit rate or price.'],
      es: ['Proporcionalidad directa', 'Expresa una relación de proporcionalidad a partir de una cantidad o un precio por unidad.'],
      'zh-Hant': ['正比例', '從單位用量或單價寫出正比例關係。'],
      ja: ['比例', '1 単位あたりの量や価格から比例の関係を表します。'],
      ko: ['정비례', '단위당 양이나 가격을 이용해 정비례 관계를 식으로 나타냅니다.'],
    },
    intersection: {
      en: ['Where two lines meet', 'Compare two linear relationships and find where they give the same result.'],
      es: ['Intersección de dos rectas', 'Compara dos relaciones lineales y encuentra dónde dan el mismo resultado.'],
      'zh-Hant': ['兩條直線的交點', '比較兩個一次關係，找出結果何時相同。'],
      ja: ['2 本の直線の交点', '2 つの一次関係を比べ、結果が等しくなる点を探します。'],
      ko: ['두 직선의 교점', '두 일차 관계를 비교해 결과가 같아지는 지점을 찾습니다.'],
    },
  },
  physics: {
    motion: {
      en: ['Constant velocity in one dimension', 'See how an object’s position changes over time along a straight line.'],
      es: ['Movimiento rectilíneo uniforme', 'Observa cómo cambia con el tiempo la posición de un objeto que se mueve en línea recta.'],
      'zh-Hant': ['一維等速度運動', '觀察物體在同一直線上的位置如何隨時間改變。'],
      ja: ['等速直線運動', '直線上を進む物体の位置が時間とともにどう変わるかを調べます。'],
      ko: ['등속 직선 운동', '직선 위에서 물체의 위치가 시간에 따라 어떻게 바뀌는지 살펴봅니다.'],
    },
    velocity: {
      en: ['Slope of a position–time graph', 'Use positions at two times to find a constant velocity.'],
      es: ['Pendiente de la gráfica posición-tiempo', 'Usa las posiciones en dos instantes para hallar la velocidad constante.'],
      'zh-Hant': ['位置－時間圖的斜率', '用兩個時刻的位置求出等速度運動的速度。'],
      ja: ['位置と時刻のグラフの傾き', '2 つの時刻の位置から、等速運動の速度を求めます。'],
      ko: ['위치-시간 그래프의 기울기', '두 시각의 위치를 이용해 일정한 속도를 구합니다.'],
    },
    distance: {
      en: ['Displacement and distance', 'Compare signed displacement and the distance traveled over one or two constant-velocity legs.'],
      es: ['Desplazamiento y distancia recorrida', 'Compara el desplazamiento con signo y la distancia recorrida en uno o dos tramos a velocidad constante.'],
      'zh-Hant': ['位移與路程', '比較單段或兩段等速度運動中的位移與實際走過的長度。'],
      ja: ['変位と移動距離', '等速で進む 1 区間または 2 区間の運動で、変位と移動距離を比べます。'],
      ko: ['변위와 이동 거리', '한 구간 또는 두 구간의 등속 운동에서 방향을 포함한 변위와 실제 이동 거리를 비교합니다.'],
    },
  },
  chemistry: {
    balance: {
      en: ['Balancing equations', 'Count atoms on both sides of an equation and see how coefficients change the totals.'],
      es: ['Ajuste de ecuaciones químicas', 'Cuenta átomos a ambos lados de la ecuación y observa cómo los coeficientes cambian los totales.'],
      'zh-Hant': ['原子守恆與配平', '逐類數出反應前後的原子，比較調整係數前後的結果。'],
      ja: ['原子の保存と係数合わせ', '式の左右で原子を数え、係数を変えると合計がどうなるかを確かめます。'],
      ko: ['원자 보존과 반응식 맞추기', '반응식 양쪽의 원자를 세고 계수가 총수를 어떻게 바꾸는지 살펴봅니다.'],
    },
    'atom-count': {
      en: ['Coefficients and subscripts', 'Read how many particles there are and how many atoms each particle contains.'],
      es: ['Coeficientes y subíndices', 'Distingue el número de partículas del número de átomos en cada una.'],
      'zh-Hant': ['係數與下標', '分辨粒子的個數，以及每個粒子所含的原子數。'],
      ja: ['係数と下付き数字', '粒子の個数と、1 個の粒子に含まれる原子数を読み分けます。'],
      ko: ['계수와 아래 첨자', '입자 개수와 입자 하나에 들어 있는 원자 수를 구별합니다.'],
    },
  },
  science: {
    evidence: {
      en: ['What the data shows', 'Read what a chart supports and where its evidence stops.'],
      es: ['Lo que muestran los datos', 'Identifica qué conclusiones respalda una gráfica y cuáles requieren más evidencia.'],
      'zh-Hant': ['用資料找證據', '區分圖表支持的結論與仍需更多證據的推論。'],
      ja: ['データが示すこと', 'グラフから分かることと、さらに証拠が必要なことを区別します。'],
      ko: ['데이터가 보여 주는 것', '그래프가 뒷받침하는 결론과 추가 근거가 필요한 추론을 구별합니다.'],
    },
    variables: {
      en: ['Keeping a test fair', 'Separate what you change, what you measure, and what you keep the same.'],
      es: ['Cómo hacer una comparación justa', 'Distingue lo que cambias, lo que mides y lo que mantienes igual.'],
      'zh-Hant': ['控制變因', '分辨主動改變的條件、測量的結果與維持相同的條件。'],
      ja: ['実験の条件をそろえる', '変える条件、測る結果、そろえる条件を区別します。'],
      ko: ['변인 통제', '바꾸는 조건, 측정하는 결과, 같게 유지하는 조건을 구별합니다.'],
    },
    genetics: {
      en: ['Pea flower inheritance', 'Use a Punnett square to explain probability in a simple single-gene model.'],
      es: ['Herencia del color en flores de guisante', 'Usa un cuadro de Punnett para explicar probabilidades en un modelo sencillo de un solo gen.'],
      'zh-Hant': ['豌豆花色的遺傳機率', '用龐尼特方格解釋簡化單基因模型中的機率。'],
      ja: ['エンドウの花の色と遺伝', '単一遺伝子の簡略モデルで、組み合わせ表から確率を読み取ります。'],
      ko: ['완두 꽃 색 유전', '단일 유전자 단순화 모형의 유전 격자에서 확률을 읽어 냅니다.'],
    },
  },
  english: {
    reading: {
      en: ['Reading for evidence', 'Find details and support an answer with a phrase from a short passage.'],
      es: ['Leer y localizar evidencia', 'Encuentra detalles y justifica una respuesta con una frase de un texto breve.'],
      'zh-Hant': ['短文找證據', '從短文找出細節，引用相關詞句支持答案。'],
      ja: ['短文から根拠を見つける', '短い文章から情報を探し、答えの根拠になる語句を見つけます。'],
      ko: ['지문에서 근거 찾기', '짧은 글에서 세부 정보를 찾고 답을 뒷받침하는 표현을 고릅니다.'],
    },
    connectors: {
      en: ['because and so', 'Identify cause and result and express the same idea with a different connector.'],
      es: ['because y so', 'Identifica causa y resultado y expresa la misma idea con otro conector.'],
      'zh-Hant': ['because 與 so', '辨認原因與結果，試著用另一個連接詞表達同一件事。'],
      ja: ['because と so', '原因と結果を見分け、接続語を変えて同じ内容を表します。'],
      ko: ['because와 so', '원인과 결과를 구별하고 다른 연결어로 같은 뜻을 표현합니다.'],
    },
    past: {
      en: ['Verb forms', 'Use the base form after did and match the subject to the verb in simple present statements.'],
      es: ['Formas verbales', 'Practica la forma base después de did y la concordancia entre sujeto y verbo en presente simple.'],
      'zh-Hant': ['動詞形式', '確認 did 後的動詞原形，以及簡單現在式的主語與動詞一致。'],
      ja: ['動詞の形', 'did の後の原形と、現在形で主語に合う動詞の形を確かめます。'],
      ko: ['동사 형태', 'did 뒤의 원형과 단순현재에서 주어에 맞는 동사 형태를 확인합니다.'],
    },
  },
  japanese: {
    kana: {
      en: ['Reading hiragana', 'Read basic hiragana and recognize dakuten and handakuten in short words.'],
      es: ['Lectura de hiragana', 'Lee el hiragana básico y reconoce las formas con dakuten y handakuten en palabras cortas.'],
      'zh-Hant': ['平假名辨讀', '讀出基本平假名，並在短詞中辨認濁音與半濁音。'],
      ja: ['ひらがなを読む', '基本のひらがなと濁音・半濁音を見分け、短い語を読みます。'],
      ko: ['히라가나 읽기', '짧은 단어에서 기본 히라가나, 탁음, 반탁음을 구별해 읽습니다.'],
    },
    particles: {
      en: ['Sentence patterns and particles', 'Compare で、に、を、へ、は and の in short sentences.'],
      es: ['Estructuras y partículas', 'Compara で、に、を、へ、は y の en oraciones cortas.'],
      'zh-Hant': ['基礎句型與助詞', '在短句中比較 で、に、を、へ、は 和 の。'],
      ja: ['基本の文型と助詞', '短い文の中で、で、に、を、へ、は、のの働きを比べます。'],
      ko: ['기본 문형과 조사', '짧은 문장에서 で、に、を、へ、は와 の의 쓰임을 비교합니다.'],
    },
    reading: {
      en: ['Everyday Japanese reading', 'Find time, place, and action in a short text for your level.'],
      es: ['Lectura de japonés cotidiano', 'Identifica el momento, el lugar y la acción en un texto breve de tu nivel.'],
      'zh-Hant': ['讀懂日常日語', '從符合程度的短文找出時間、地點與動作。'],
      ja: ['身近な日本語を読む', 'レベルに合った短い文章から、時、場所、行動を読み取ります。'],
      ko: ['일상 일본어 읽기', '수준에 맞는 짧은 글에서 시간, 장소, 행동을 찾습니다.'],
    },
  },
};

const coverage = {
  math: {
    en: 'Linear functions, direct proportion, and intersections of two straight lines.',
    es: 'Funciones lineales, proporcionalidad directa e intersección de dos rectas.',
    'zh-Hant': '一次函數、正比例與兩條直線的交點。',
    ja: '一次関数、比例、2 本の直線の交点。',
    ko: '일차함수, 정비례, 두 직선의 교점.',
  },
  physics: {
    en: 'Position and velocity in straight-line motion. Displacement and distance over one or two constant-velocity legs.',
    es: 'Posición y velocidad en línea recta. Desplazamiento y distancia en uno o dos tramos a velocidad constante.',
    'zh-Hant': '直線運動的位置與速度，以及單段或兩段等速度運動的位移與路程。',
    ja: '直線運動の位置と速度。各区間を等速で進む場合の、1 区間または 2 区間の変位と移動距離。',
    ko: '직선 운동의 위치와 속도, 한 구간 또는 두 구간의 등속 운동에서 구하는 변위와 이동 거리.',
  },
  chemistry: {
    en: 'Atom counting and selected textbook balancing tasks. Abstract equations with A, B, and D can have up to four terms.',
    es: 'Recuento de átomos y ejercicios de ajuste seleccionados. Las ecuaciones con A, B y D pueden tener hasta cuatro términos.',
    'zh-Hant': '原子計數與選定的課本配平題，包含最多四項的 A、B、D 抽象粒子式。',
    ja: '原子の数え方と基本的な反応式の係数合わせ。A、B、D を使う仮想の式は 4 項まで扱います。',
    ko: '원자 수 세기와 선택된 교과서 반응식 맞추기. A, B, D를 쓰는 추상식은 최대 네 항까지 다룹니다.',
  },
  science: {
    en: 'Fair tests, reading a single data set, and a simple model of pea flower inheritance.',
    es: 'Control de variables, interpretación de un conjunto de datos y un modelo sencillo de herencia de guisantes.',
    'zh-Hant': '控制變因、解讀單組資料，以及豌豆花色遺傳的簡化模型。',
    ja: '実験条件の比較、1 つのデータの読み取り、エンドウの花の色の簡略モデル。',
    ko: '변인 통제, 단일 데이터셋 읽기, 완두 꽃 색 유전의 단순화 모형.',
  },
  english: {
    en: 'Selected A1–B1 reading and inference, because and so, simple past, and basic present-tense agreement for any age.',
    es: 'Lecturas A1–B1, inferencias, because y so, pasado simple y concordancia básica en presente para todas las edades.',
    'zh-Hant': '精選 A1–B1 閱讀與推論、because 與 so、簡單過去式及基礎現在式的主語與動詞一致，適合各年齡。',
    ja: '全年齢向けに、A1～B1 の短文読解・推論、because と so、単純過去形、現在形の主語に合う動詞の形を扱います。',
    ko: '모든 연령을 위한 A1–B1 읽기와 추론, because와 so, 단순과거, 기본 현재 시제의 주어·동사 일치를 다룹니다.',
  },
  japanese: {
    en: 'Text activities for any age. Basic hiragana with dakuten and handakuten, selected N5 sentence patterns, and selected N4 notices.',
    es: 'Actividades escritas para todas las edades con hiragana básico y formas con dakuten y handakuten, estructuras N5 y avisos N4 seleccionados.',
    'zh-Hant': '適合各年齡的文字練習，包含平假名基本音、濁音與半濁音、精選 N5 句型及 N4 生活通知。',
    ja: '全年齢向けの文字学習です。ひらがなの清音・濁音・半濁音、N5 文型と N4 の生活のお知らせを一部扱います。',
    ko: '모든 연령을 위한 문자 활동으로 기본 히라가나의 청음·탁음·반탁음, 일부 N5 문형과 N4 생활 안내문을 다룹니다.',
  },
};

const hansCoverage = {
  math: '一次函数、正比例，以及两条直线的交点。',
  physics: '直线运动的位置和速度，以及一段或两段匀速运动的位移和路程。',
  chemistry: '原子计数和部分课本配平题，包含最多四项的 A、B、D 抽象粒子式。',
  science: '控制变量、解读一组实验数据，以及简化的豌豆花色遗传模型。',
  english: '面向各年龄的 A1–B1 阅读与推断、because 和 so、一般过去时及基本的主谓一致练习。',
  japanese: '面向各年龄的文字练习，涵盖平假名、浊音和半浊音，以及部分 N5 句型和 N4 日常通知。',
};
const locales = new Set(LOCALES.map(({ id }) => id));

function displayLocale(locale) {
  return locales.has(locale) ? locale : 'en';
}

function packCopy(skillId, topicId, language) {
  const pack = packs.get(skillId, topicId);
  const index = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].indexOf(language);
  return pack ? [pack.title[index], pack.description[index]] : null;
}

export function learningTopic(skill, topic, locale) {
  if (!topic) return topic;
  const language = displayLocale(locale);
  if (topic.id === 'right-triangle') return {
    ...topic, title: geometryCopy('title', language), description: geometryCopy('description', language),
    sourceLocale: 'zh-Hans', displayLocale: language,
  };
  const translation = topics[skill?.id ?? skill]?.[topic.id]?.[language] ??
    packCopy(skill?.id ?? skill, topic.id, language);
  return translation
    ? { ...topic, title: translation[0], description: translation[1], sourceLocale: 'zh-Hans', displayLocale: language }
    : { ...topic, sourceLocale: 'zh-Hans', displayLocale: 'zh-Hans' };
}

export function learningCoverage(skill, locale) {
  const id = skill?.id ?? skill;
  const language = displayLocale(locale);
  return (language === 'zh-Hans' ? hansCoverage[id] : coverage[id]?.[language]) ?? skill?.coverage ?? '';
}

export function learningExercise(exercise, locale) {
  const interval = /^math:linear:interval:(-?\d+),(-?\d+),(-?\d+),(-?\d+)$/u.exec(exercise?.id ?? '');
  if (interval) {
    const language = displayLocale(locale);
    const index = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].indexOf(language);
    const copy = intervalPracticeCopy(...interval.slice(1).map(Number));
    const prompt = copy.prompt[index];
    const standard = localizePractice(exercise, language);
    const guided = retryGuidance(exercise, language, copy.hint[index]);
    const feedback = exercise.status === 'correct' ? copy.feedback[index] : guided ??
      (exercise.feedback && exercise.feedback !== exercise.attempts?.at(-1)?.feedback ? copy.hint[index] : standard.feedback);
    return { ...standard, retryGuided: Boolean(guided), prompt, promptParts: [{ text: prompt, lang: language }], feedback,
      feedbackLocale: language, promptLocale: language, displayLocale: language };
  }
  const route = /^physics:distance:avg-route-(\d+)-(\d+)-(\d+)-(\d+)-(\d+)$/u.exec(exercise?.id ?? '');
  if (route) {
    const language = displayLocale(locale);
    const index = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].indexOf(language);
    const copy = routePracticeCopy(...route.slice(1));
    const prompt = copy.prompt[index];
    const standard = localizePractice(exercise, language);
    const guided = retryGuidance(exercise, language, copy.hint[index]);
    const feedback = exercise.status === 'correct' ? copy.feedback[index] : guided ??
      (exercise.feedback && exercise.feedback !== exercise.attempts?.at(-1)?.feedback ? copy.hint[index] : standard.feedback);
    return { ...standard, retryGuided: Boolean(guided), prompt, promptParts: [{ text: prompt, lang: language }], feedback, feedbackLocale: language,
      promptLocale: language, displayLocale: language };
  }
  const triple = /^math:right-triangle:(\d+)-(\d+)-(\d+)$/u.exec(exercise?.id ?? '');
  if (triple) {
    const [, a, b, c] = triple;
    const language = displayLocale(locale);
    const t = (key, values) => geometryCopy(key, language, values);
    const text = t('practice', { a, b });
    const feedback = exercise.feedback && (exercise.status === 'correct'
      ? t('correct', { equation: `√(${a}² + ${b}²) = ${c} cm` })
      : exercise.feedback === exercise.attempts?.at(-1)?.feedback ? t('wrong') : t('practiceHint'));
    return { ...exercise, prompt: text, promptParts: [{ text, lang: language }], choiceLabels: [],
      feedback, feedbackLocale: language, promptLocale: language, displayLocale: language };
  }
  return exercise ? localizePractice(exercise, displayLocale(locale)) : exercise;
}

export function learningTurn(message, locale) {
  const language = displayLocale(locale);
  if (Array.isArray(message?.coverageNotes) && message.coverageNotes.length &&
      message.coverageNotes.every(note => typeof note.lines?.[2] === 'string')) {
    const suffix = '\n\n' + message.coverageNotes.map(note => note.lines[2]).join('\n\n');
    if (message.text.endsWith(suffix)) {
      const baseText = message.text.slice(0, -suffix.length);
      const base = message.source === 'clarification' && !message.studyBlocks
        ? { ...message, text: coreText(baseText, {}, language), displayLocale: language }
        : learningTurn({ ...message, coverageNotes: undefined, text: baseText }, language);
      const notes = coverageNoteParts(message.coverageNotes, language).map((part, index) =>
        index === 0 ? { ...part, coverageStart: true } : part);
      const parts = [...(base.parts ?? [{ text: base.text, lang: base.displayLocale ?? language }]), ...notes];
      return { ...base, coverageNotes: message.coverageNotes, parts, text: parts.map(part => part.text).join('\n\n') };
    }
  }
  const translated = studyTurnParts(message, language);
  if (translated) return { ...message, text: translated.map(({ text }) => text).join('\n\n'), parts: translated,
    displayLocale: language, hasLegacyProse: false };
  if (message?.particleStudy && message.role === 'assistant' && ['verified', 'lesson'].includes(message.source)) {
    const language = displayLocale(locale);
    const parts = particleStudyParts(message.particleStudy, language, message.phase);
    if (parts.length) return { ...message, text: parts.map(part => part.text).join('\n\n'), parts, displayLocale: language, hasLegacyProse: false };
  }
  const scene = validateScene(message?.geometry?.scene);
  if (scene?.kind === 'triangle' && message.role === 'assistant' && ['lesson', 'verified'].includes(message.source)) {
    const language = displayLocale(locale);
    const previous = validateScene(message.geometry.before);
    const before = previous?.kind === 'triangle' && previous.unit === scene.unit &&
      previous.points.join('') === scene.points.join('') ? previous : null;
    const blocks = triangleReadingCopy(language, scene, message.phase, before, message.geometry.reference);
    const focus = message.onlineFocus?.focus;
    if (Number.isInteger(focus) && focus > 1 && focus <= blocks.length) {
      const [preferred] = blocks.splice(focus - 1, 1);
      blocks.unshift(preferred);
    }
    return { ...message, text: blocks.join('\n\n'), parts: blocks.map((text) => ({ text, lang: language })), displayLocale: language };
  }
  return localizeLessonTurn(message, displayLocale(locale));
}

export function learningEvidence(entry, locale) {
  if (typeof entry?.id !== 'string' || entry.origin !== 'CF NEXT 自编课包') return entry;
  const [skill, topic] = entry.id.split('.');
  const language = displayLocale(locale);
  if (/^english\.reading\.supplied-(?:cause|notice|words)$|^japanese\.reading\.supplied-clause$/u.test(entry.id)) {
    const supplied = {
      en: 'Original text you supplied', es: 'Texto original que escribiste', 'zh-Hans': '你提供的原文',
      'zh-Hant': '你提供的原文', ja: '入力した原文', ko: '직접 입력한 원문',
    };
    return { ...entry, title: supplied[language], displayLocale: language };
  }
  if (entry.id === 'math.right-triangle') return { ...entry, title: geometryCopy('title', language), displayLocale: language };
  const title = (topics[skill]?.[topic]?.[language] ?? packCopy(skill, topic, language))?.[0];
  if (!title) return { ...entry, displayLocale: 'zh-Hans' };
  const level = / · (A1|A2|B1)$/u.exec(entry.title)?.[0] ?? '';
  return { ...entry, title: title + level, displayLocale: language };
}
