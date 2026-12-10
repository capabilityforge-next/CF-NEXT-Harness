// These strings describe built-in exercises. Their display values never take part in grading.
import { languagePractice } from './learning-practice-language.mjs';

const hans = 'zh-Hans';

function translations(en, es, traditional, ja, ko) {
  return { en, es, 'zh-Hant': traditional, ja, ko };
}

const practiceHints = {
  math: {
    linear: translations(
      'Compare how x and y change between the two points. Which change should you divide by the other?',
      'Compara cuánto cambian x e y entre los dos puntos. ¿Qué cambio debe ir en el numerador?',
      '比較兩點的橫、縱座標變化。想想題目要用哪個變化量除以另一個。',
      '2 点の間で x と y がどれだけ変わるかを比べます。どちらをどちらで割るか考えましょう。',
      '두 점 사이에서 x와 y가 얼마나 변하는지 비교하세요. 어느 변화량을 분자로 써야 할까요?',
    ),
    proportion: translations(
      'Find the price for one item, then check whether there is a fixed fee.',
      'Identifica el precio por unidad y comprueba si hay un cargo fijo.',
      '先找單價，再想想總價是否包含固定費用。',
      '1 個あたりの価格を確かめ、別に固定料金がかかるかを考えましょう。',
      '먼저 한 개의 가격을 확인하고, 고정 요금이 따로 붙는지 살펴보세요.',
    ),
    intersection: translations(
      'Set the two volumes equal at the same time. Compare their starting amounts and rates of change.',
      'Iguala los dos volúmenes para el mismo instante. Compara las cantidades iniciales y sus ritmos de cambio.',
      '令同一時刻的兩個水量算式相等，比較兩邊的初始水量與變化率。',
      '同じ時刻で 2 つの水量の式を等しいと置き、はじめの水量と変化の割合を比べましょう。',
      '같은 시각의 두 물의 양을 같다고 놓고, 시작할 때의 양과 변화율을 비교하세요.',
    ),
  },
  physics: {
    motion: translations(
      'Find the starting position. Work out the displacement and keep track of its direction.',
      'Identifica la posición inicial. Calcula el desplazamiento teniendo en cuenta su dirección.',
      '找出起點，算出帶方向的位移，再將它加到起點座標。',
      '出発位置を確かめ、向きに注意して変位を求めましょう。',
      '출발 위치를 찾고, 방향에 주의하면서 변위를 구하세요.',
    ),
    velocity: translations(
      'Find the change in position and the elapsed time. Subtract in the same order to keep the direction.',
      'Calcula el cambio de posición y el tiempo transcurrido. Resta en el mismo orden para conservar el signo.',
      '比較位置差與時間差。兩者都依相同順序相減，才能保留方向。',
      '位置の差と時刻の差を求めます。向きを保つため、同じ順序で引きましょう。',
      '위치 차이와 시간 차이를 구하세요. 방향을 유지하도록 같은 순서로 빼세요.',
    ),
    distance: translations(
      'Distance counts lengths. If the trip has more than one leg, find each length separately.',
      'La distancia recorrida suma longitudes. Si hay varios tramos, calcula cada longitud por separado.',
      '路程用長度計算。若有好幾段，先分別求出每段長度。',
      '移動距離には進んだ長さを使います。区間が複数あるときは、区間ごとに長さを求めましょう。',
      '이동 거리는 움직인 길이로 셉니다. 구간이 여러 개라면 각 구간의 길이를 따로 구하세요.',
    ),
  },
  chemistry: {
    balance: translations(
      'Pick one kind of atom and count it on both sides. After changing a coefficient, count the other kinds again.',
      'Elige un tipo de átomo y cuéntalo en ambos lados. Tras cambiar un coeficiente, vuelve a contar los demás tipos.',
      '先選一種原子，核對左右計數。改動係數後，再數一次其他種類的原子。',
      '原子を 1 種類選び、左右で数えます。係数を変えたら、ほかの種類も数え直しましょう。',
      '원자 한 종류를 골라 양쪽에서 세세요. 계수를 바꾼 다음 다른 종류도 다시 세어 보세요.',
    ),
    'atom-count': translations(
      'Read the subscript for a single particle first, then work out how many such particles there are.',
      'Lee primero el subíndice de una sola partícula y luego comprueba cuántas partículas iguales hay.',
      '先讀單一粒子的下標，再看這種粒子共有幾個。',
      'まず 1 個の粒子の下付き数字を読み、同じ粒子が何個あるかを確認しましょう。',
      '입자 하나의 아래 첨자를 먼저 읽고, 같은 입자가 몇 개 있는지 확인하세요.',
    ),
  },
  science: {
    evidence: translations(
      'Find the recorded values. Which choices add a cause that the records do not establish?',
      'Localiza los valores registrados. ¿Qué opciones atribuyen una causa que los registros no demuestran?',
      '找出實際記錄的數值。哪些選項把資料沒有證實的原因加了進去？',
      '記録された数値を確認します。記録だけでは分からない原因を加えているのは、どの選択肢でしょうか。',
      '기록된 값을 살펴보세요. 기록이 뒷받침하지 않는 원인을 덧붙인 선택지는 무엇인가요?',
    ),
    variables: translations(
      'In each design, identify what changes. Check whether anything else changes along with it.',
      'Identifica qué cambia en cada diseño. Comprueba si también cambia alguna otra condición.',
      '找出每個設計刻意改變的條件，再看是否有其他條件也跟著改變。',
      'それぞれの実験で変える条件を見つけます。ほかの条件も一緒に変わっていないか確かめましょう。',
      '각 설계에서 무엇이 바뀌는지 찾으세요. 다른 조건도 함께 바뀌는지 확인하세요.',
    ),
    genetics: translations(
      'Each parent passes on one allele. List the four combinations and count the flower color the question asks about.',
      'Cada progenitor transmite un alelo. Enumera las cuatro combinaciones y cuenta las del color que pide la pregunta.',
      '每個親本各傳下一個等位基因。列出四種組合，再數題目指定的花色。',
      '両親はそれぞれ 1 つずつ対立遺伝子を伝えます。4 通りの組み合わせを作り、問われている花の色を数えましょう。',
      '각 부모는 대립유전자를 하나씩 전달합니다. 네 가지 조합을 적고 문제에서 묻는 색을 세세요.',
    ),
  },
  english: {
    reading: translations(
      'Identify what the question is asking for, then look for the phrase in the passage that supports your answer.',
      'Identifica qué pide la pregunta y busca la frase del texto que apoya tu respuesta.',
      '先確認問題在問什麼，再回到原文找支持答案的詞句。',
      '何を尋ねているかを確かめ、答えの根拠になる語句を本文から探しましょう。',
      '무엇을 묻는지 확인하고 답을 뒷받침하는 구절을 지문에서 찾으세요.',
    ),
    connectors: translations(
      'Label the cause and the result. Which one comes after the blank?',
      'Identifica la causa y el resultado. ¿Cuál aparece después del espacio en blanco?',
      '分別標出原因和結果。空格後面出現的是哪一個？',
      '原因と結果に印を付けます。空欄の後ろに来るのはどちらでしょうか。',
      '원인과 결과를 표시하세요. 빈칸 뒤에는 어느 쪽이 나오나요?',
    ),
    past: translations(
      'Look for did. Its presence helps you decide which verb form goes in the blank.',
      'Busca did. Fíjate en si aparece para decidir qué forma verbal va en el espacio.',
      '看看句中有沒有 did，再決定空格要填動詞原形或過去式。',
      'did があるか確かめ、空欄に動詞の原形と過去形のどちらを入れるか考えましょう。',
      'did가 있는지 확인하고 빈칸에 동사 원형과 과거형 중 무엇이 들어갈지 생각해 보세요.',
    ),
  },
  japanese: {
    kana: translations(
      'Think of the row this hiragana belongs to. Compare where the strokes sit in similar characters.',
      'Piensa en la fila a la que pertenece este hiragana. Compara la posición de los trazos con la de caracteres parecidos.',
      '想一想這個平假名是哪一行的字，比較相似字形的筆畫位置。',
      'このひらがなが何行にあるか考え、似た字の線の位置を比べましょう。',
      '이 히라가나가 어느 행에 속하는지 생각하고, 닮은 글자의 획 위치를 비교하세요.',
    ),
    particles: translations(
      'Find the verb first. What role does the word before the blank play?',
      'Encuentra primero el verbo. ¿Qué función cumple la palabra que va antes del espacio?',
      '先找出動詞，再判斷空格前面的詞在句中有什麼作用。',
      'まず動詞を見つけ、空欄の前の語が文の中でどんな役割を持つか考えましょう。',
      '먼저 동사를 찾고 빈칸 앞의 말이 문장에서 어떤 역할을 하는지 생각해 보세요.',
    ),
    reading: translations(
      'Pick out the key words in the question. Read the phrases around the verb and look for evidence.',
      'Identifica las palabras clave de la pregunta. Lee las frases que rodean al verbo y busca la evidencia.',
      '圈出問句中的關鍵詞。看看原句中動詞附近的詞組，找出答案的依據。',
      '設問のキーワードに印を付け、動詞の周りの語句から根拠を探しましょう。',
      '질문의 핵심 말을 표시하고 동사 주변의 구절에서 근거를 찾으세요.',
    ),
  },
};

const messages = {
  correct: translations('Correct.', 'Correcto.', '答對了。', '正解です。', '정답입니다.'),
  retry: translations(
    'That answer does not fit the given information. Review the conditions and try again.',
    'Esa respuesta no concuerda con los datos. Revisa las condiciones e inténtalo de nuevo.',
    '這個答案不符合題目條件。請重讀條件後再試一次。',
    'その答えは問題の条件に合いません。条件を見直して、もう一度試しましょう。',
    '그 답은 문제의 조건에 맞지 않습니다. 조건을 다시 읽고 한 번 더 풀어 보세요.',
  ),
  missing: translations(
    'Enter or choose your own answer first.',
    'Escribe o elige tu respuesta primero.',
    '請先填寫或選擇你的答案。',
    'まず自分の答えを入力するか、選びましょう。',
    '먼저 답을 직접 입력하거나 선택하세요.',
  ),
};

const numericKey = (key) => /^(-?\d+)(?:-(-?\d+))(?:-(-?\d+))?(?:-(-?\d+))?$/u.exec(key)?.slice(1)
  .filter((value) => value !== undefined).map(Number);

function mathPractice(topic, key, exercise) {
  const data = numericKey(key);
  if (topic === 'linear' && data?.length === 4) {
    const [m, b, x1, x2] = data;
    const y1 = m * x1 + b;
    const y2 = m * x2 + b;
    if (exercise.prompt !== `展台上的一条直线经过 (${x1}, ${y1}) 和 (${x2}, ${y2})。求斜率。必要时可填写分数。`) return;
    const points = [`(${x1}, ${y1})`, `(${x2}, ${y2})`];
    const dy = y2 - y1;
    const dx = x2 - x1;
    return {
      prompt: translations(
        `A straight line passes through ${points[0]} and ${points[1]}. Find its slope. You can enter a fraction.`,
        `Una recta pasa por ${points[0]} y ${points[1]}. Calcula su pendiente. Puedes escribir una fracción.`,
        `一條直線通過 ${points[0]} 和 ${points[1]}。求斜率，可輸入分數。`,
        `直線が ${points[0]} と ${points[1]} を通ります。傾きを求めてください。分数で入力できます。`,
        `직선이 ${points[0]}과 ${points[1]}을 지납니다. 기울기를 구하세요. 분수로 입력할 수 있습니다.`,
      ),
      explanation: translations(
        `The change in y is ${dy} and the change in x is ${dx}. Divide the change in y by the change in x.`,
        `El cambio en y es ${dy} y el cambio en x es ${dx}. Divide el cambio en y entre el cambio en x.`,
        `縱座標變化是 ${dy}，橫座標變化是 ${dx}。用縱座標變化除以橫座標變化。`,
        `y の変化量は ${dy}、x の変化量は ${dx} です。y の変化量を x の変化量で割ります。`,
        `y 변화량은 ${dy}, x 변화량은 ${dx}입니다. y 변화량을 x 변화량으로 나눕니다.`,
      ),
    };
  }
  if (topic === 'proportion' && data?.length === 2) {
    const [price, count] = data;
    if (exercise.prompt !== `每本方格本 ${price} 元，没有固定费用。买 ${count} 本总共多少钱？填写数值即可。`) return;
    return {
      prompt: translations(
        `A grid notebook costs ${price} yuan, with no fixed fee. How much do ${count} notebooks cost in total? Enter a number.`,
        `Un cuaderno cuadriculado cuesta ${price} yuanes y no hay cargo fijo. ¿Cuánto cuestan ${count} cuadernos en total? Escribe un número.`,
        `每本方格筆記本 ${price} 元，沒有固定費用。買 ${count} 本共多少錢？只需填寫數值。`,
        `方眼ノートは 1 冊 ${price} 元で、固定料金はありません。${count} 冊では合計で何元ですか。数値を入力してください。`,
        `모눈 공책은 한 권에 ${price}위안이며 고정 요금은 없습니다. ${count}권의 가격은 모두 얼마인가요? 숫자로 입력하세요.`,
      ),
      explanation: translations(
        `Each notebook costs the same. Multiply ${price} by ${count} to get the total.`,
        `Cada cuaderno cuesta lo mismo. Multiplica ${price} por ${count} para calcular el total.`,
        `每本單價相同，總價是 ${price} 乘以 ${count}。`,
        `1 冊の価格は同じなので、${price} に ${count} を掛けると合計が出ます。`,
        `한 권의 가격은 모두 같습니다. ${price}에 ${count}을 곱하면 총액이 됩니다.`,
      ),
    };
  }
  if (topic === 'intersection' && data?.length === 4) {
    const [mA, mB, meet, bA] = data;
    const slopeGap = mA - mB;
    const offsetGap = slopeGap * meet;
    const a = `${mA}t+${bA}`;
    const b = `${mB}t+${bA + offsetGap}`;
    if (exercise.prompt !== `计时开始后，A 桶水量为 ${a} 升，B 桶为 ${b} 升。t 以分钟计。经过几分钟时两桶水量相同？`) return;
    const equation = `${slopeGap}t=${offsetGap}`;
    return {
      prompt: translations(
        `After t minutes, bucket A holds ${a} L and bucket B holds ${b} L. After how many minutes do they hold the same amount?`,
        `Después de t minutos, el cubo A contiene ${a} L y el B contiene ${b} L. ¿Cuántos minutos pasan hasta que contienen la misma cantidad?`,
        `經過 t 分鐘後，A 桶有 ${a} L 的水，B 桶有 ${b} L。幾分鐘後兩桶的水量相同？`,
        `t 分後、容器 A の水量は ${a} L、容器 B の水量は ${b} L です。何分後に 2 つの水量が等しくなりますか。`,
        `t분 뒤 통 A에는 ${a} L, 통 B에는 ${b} L의 물이 있습니다. 몇 분 뒤 두 통의 물의 양이 같아지나요?`,
      ),
      explanation: translations(
        `Set the two expressions equal and rearrange to get ${equation}. Divide both sides by the coefficient of t.`,
        `Iguala las dos expresiones y reordena los términos para obtener ${equation}. Divide ambos lados por el coeficiente de t.`,
        `令兩個算式相等，移項後得到 ${equation}，再將等式兩邊除以 t 的係數。`,
        `2 つの式を等しいと置いて移項すると ${equation} です。両辺を t の係数で割ります。`,
        `두 식을 같다고 놓고 정리하면 ${equation}이 됩니다. 식의 양변을 t의 계수로 나눕니다.`,
      ),
    };
  }
}

function physicsPractice(topic, key, exercise) {
  if (topic === 'distance' && key?.startsWith('segments-')) {
    const segments = /^segments-(-?\d+)-(-?\d+)-(\d+)-(-?\d+)-(\d+)$/u.exec(key)?.slice(1);
    if (!segments) return;
    const [origin, first, firstTime, second, secondTime] = segments;
    if (exercise.prompt !== `搬运车在直轨的 ${origin} 米处起步。第一段以 ${first} 米/秒匀速运动 ${firstTime} 秒，第二段以 ${second} 米/秒匀速运动 ${secondTime} 秒。总路程是多少米？`) return;
    return {
      prompt: translations(
        `A trolley starts at ${origin} m on a straight track. It moves at ${first} m/s for ${firstTime} s and then at ${second} m/s for ${secondTime} s. How many meters does it travel in total?`,
        `Un carro parte de ${origin} m en una vía recta. Se mueve a ${first} m/s durante ${firstTime} s y después a ${second} m/s durante ${secondTime} s. ¿Cuántos metros recorre en total?`,
        `一輛搬運車在直軌的 ${origin} m 位置出發。第一段以 ${first} m/s 行駛 ${firstTime} 秒，第二段以 ${second} m/s 行駛 ${secondTime} 秒。總路程是多少公尺？`,
        `運搬車が直線のレール上の ${origin} m から出発します。初めに ${first} m/s で ${firstTime} s、次に ${second} m/s で ${secondTime} s 進みます。移動距離の合計は何 m ですか。`,
        `운반차가 직선 레일 위 ${origin} m에서 출발합니다. 먼저 ${first} m/s로 ${firstTime}초, 이어서 ${second} m/s로 ${secondTime}초 동안 움직입니다. 총 이동 거리는 몇 m인가요?`,
      ),
      explanation: translations(
        'For each leg, multiply the absolute value of the velocity by the time for that leg. Add the two distances.',
        'Multiplica el valor absoluto de la velocidad por el tiempo de cada tramo. Luego suma las dos distancias recorridas.',
        '每段先用速度的絕對值乘以該段時間，再把兩段路程相加。',
        '区間ごとに速度の絶対値に時間を掛け、2 つの移動距離を足します。',
        '각 구간에서 속도의 절댓값에 걸린 시간을 곱하고, 두 이동 거리를 더합니다.',
      ),
    };
  }
  const data = numericKey(key);
  if (topic === 'velocity' && data?.length === 4) {
    const [t1, dt, x1, v] = data;
    const t2 = t1 + dt;
    const x2 = x1 + v * dt;
    if (exercise.prompt !== `一台小车沿直线匀速运动。在 ${t1} 秒时位置是 ${x1} 米，在 ${t2} 秒时位置是 ${x2} 米。按所给坐标求带符号的速度。`) return;
    return {
      prompt: translations(
        `A cart moves in a straight line at constant velocity. At ${t1} s its position is ${x1} m. At ${t2} s it is at ${x2} m. Find the signed velocity in m/s.`,
        `Un carrito se mueve en línea recta con velocidad constante. En ${t1} s está en ${x1} m y en ${t2} s está en ${x2} m. Halla la velocidad con su signo en m/s.`,
        `一輛小車沿直線等速度運動。第 ${t1} 秒的位置是 ${x1} m，第 ${t2} 秒的位置是 ${x2} m。求帶正負號的速度，單位為 m/s。`,
        `台車が等速で直線上を進みます。${t1} s の位置は ${x1} m、${t2} s の位置は ${x2} m です。符号付きの速度を m/s で求めてください。`,
        `수레가 직선 위에서 등속으로 움직입니다. ${t1} s의 위치는 ${x1} m, ${t2} s의 위치는 ${x2} m입니다. 부호를 포함한 속도를 m/s 단위로 구하세요.`,
      ),
      explanation: translations(
        `Subtract the first position from the second, then divide by the elapsed time of ${dt} s.`,
        `Resta la primera posición de la segunda y divide el resultado entre los ${dt} s transcurridos.`,
        `用後一個位置減去前一個位置，再除以兩者相隔的 ${dt} 秒。`,
        `後の位置から先の位置を引き、時間の差 ${dt} s で割ります。`,
        `나중 위치에서 처음 위치를 빼고, 시간 차이인 ${dt} s로 나눕니다.`,
      ),
    };
  }
  if (data?.length !== 3) return;
  const [origin, speed, time] = data;
  if (topic === 'distance' && exercise.prompt === `一台巡检车从坐标 ${origin} 米处起步，以 ${speed} 米/秒的恒定速度走了 ${time} 秒。它经过的路程是多少米？`) {
    return {
      prompt: translations(
        `A service vehicle starts at ${origin} m and travels at a constant ${speed} m/s for ${time} s. How many meters does it travel?`,
        `Un vehículo de mantenimiento parte de la coordenada ${origin} m y se mueve a ${speed} m/s durante ${time} s. ¿Cuántos metros recorre?`,
        `一輛巡檢車從 ${origin} m 的位置出發，以 ${speed} m/s 等速度行駛 ${time} 秒。它走過多少公尺？`,
        `点検車が位置 ${origin} m から出発し、一定の速度 ${speed} m/s で ${time} s 進みます。移動距離は何 m ですか。`,
        `점검 차량이 좌표 ${origin} m에서 출발해 ${speed} m/s의 일정한 속도로 ${time} s 동안 이동합니다. 이동 거리는 몇 m인가요?`,
      ),
      explanation: translations(
        'Multiply the absolute value of the velocity by the time traveled. The starting position and direction do not change the distance traveled.',
        'Multiplica el valor absoluto de la velocidad por el tiempo de movimiento. La posición inicial y el sentido no cambian la distancia recorrida.',
        '用速度的絕對值乘以運動時間。起點座標和運動方向都不影響這段路程。',
        '速度の絶対値に移動時間を掛けます。出発位置と移動の向きで、この区間の移動距離は変わりません。',
        '속도의 절댓값에 이동 시간을 곱합니다. 출발 위치와 방향은 이 구간의 이동 거리에 영향을 주지 않습니다.',
      ),
    };
  }
  if (topic !== 'motion' || exercise.prompt !== `轨道上有一个机器人，从坐标 ${origin} 米的位置，以 ${speed} 米/秒匀速行进 ${time} 秒。此时的位置坐标是多少米？`) return;
  return {
    prompt: translations(
      `A robot on a track starts at ${origin} m and moves at ${speed} m/s for ${time} s. What is its final position in meters?`,
      `Un robot sobre un riel parte de ${origin} m y se mueve a ${speed} m/s durante ${time} s. ¿Cuál es su posición final en metros?`,
      `軌道上的機器人從座標 ${origin} m 出發，以 ${speed} m/s 等速度行進 ${time} 秒。最後的位置座標是多少公尺？`,
      `レール上のロボットが位置 ${origin} m から、速度 ${speed} m/s で ${time} s 進みます。最後の位置は何 m ですか。`,
      `선로 위 로봇이 위치 ${origin} m에서 출발해 ${speed} m/s로 ${time} s 동안 움직입니다. 최종 위치는 몇 m인가요?`,
    ),
    explanation: translations(
      'Find the signed displacement and add it to the starting position. A negative velocity moves the robot toward smaller coordinates.',
      'Calcula el desplazamiento con su signo y súmalo a la posición inicial. Con velocidad negativa, el robot se mueve hacia coordenadas menores.',
      '先算帶方向的位移，再加起點座標。速度為負時，機器人會移向較小的座標。',
      '符号付きの変位を求めて出発位置に足します。速度が負なら、位置の値が小さくなる向きに進みます。',
      '부호가 있는 변위를 구해 출발 위치에 더합니다. 속도가 음수이면 좌표가 더 작아지는 쪽으로 움직입니다.',
    ),
  };
}

function chemistryPractice(topic, key, exercise) {
  if (topic === 'atom-count') {
    const data = /^(\d+)-(A\d*B(\d+))$/u.exec(key);
    if (!data) return;
    const [, count, ascii, atoms] = data;
    const source = /^桌面上有 (\d+) 个同样的抽象粒子 (A[0-9₀-₉]*B[0-9₀-₉]+)。其中合计有几个 B 原子？$/u.exec(exercise.prompt);
    if (!source || source[1] !== count || source[2].normalize('NFKC') !== ascii) return;
    const formula = source[2];
    return {
      prompt: translations(
        `There are ${count} identical abstract particles, each written ${formula}. How many B atoms are there in total?`,
        `Hay ${count} partículas abstractas iguales, cada una con fórmula ${formula}. ¿Cuántos átomos B hay en total?`,
        `桌上有 ${count} 個相同的抽象粒子 ${formula}。其中共有幾個 B 原子？`,
        `同じ抽象粒子 ${formula} が ${count} 個あります。B の原子は合計でいくつありますか。`,
        `같은 추상 입자 ${formula}가 ${count}개 있습니다. B 원자는 모두 몇 개인가요?`,
      ),
      explanation: translations(
        `Each particle has ${atoms} B atoms. Multiply that by the ${count} particles.`,
        `Cada partícula contiene ${atoms} átomos B. Multiplica esa cantidad por las ${count} partículas.`,
        `每個粒子有 ${atoms} 個 B 原子，共有 ${count} 個粒子，把兩個數量相乘。`,
        `粒子 1 個あたり B の原子が ${atoms} 個あります。その数に粒子の個数 ${count} を掛けます。`,
        `입자 하나에 B 원자가 ${atoms}개 있습니다. 여기에 입자 개수 ${count}을 곱합니다.`,
      ),
    };
  }
  if (topic !== 'balance') return;
  const fourTermKey = /^four-(\d)-(\d)-(\d)$/u.exec(key);
  const count = fourTermKey ? 4 : 3;
  if (!fourTermKey && !/^A\d*B\d*$/u.test(key)) return;
  const digits = (value) => value === '1' ? '' : value;
  const equationKey = fourTermKey
    ? `A${digits(fourTermKey[1])}B + B${digits(fourTermKey[2])}D → AB${digits(fourTermKey[3])} + D2`
    : `A2 + B2 → ${key}`;
  const source = /^只改前面的系数，配平抽象粒子式 (.+)。从左到右填([三四])个最小正整数，用空格隔开。$/u.exec(exercise.prompt);
  if (!source || source[1].normalize('NFKC') !== equationKey || source[2] !== (count === 4 ? '四' : '三')) return;
  const equation = source[1];
  const ratioValues = /得到比例 (\d+(?:、\d+){2,3})；/u.exec(exercise.feedback)?.[1]?.split('、');
  const ratio = ratioValues?.length === count ? ratioValues.join(' : ') : null;
  return {
    prompt: translations(
      `Balance the abstract equation ${equation} by changing the coefficients in front. Enter the ${count} coefficients in the smallest positive whole-number ratio, left to right, separated by spaces.`,
      `Ajusta la ecuación abstracta ${equation} cambiando los coeficientes que van delante. Escribe los ${count} coeficientes enteros positivos de la menor proporción, de izquierda a derecha y separados por espacios.`,
      `只調整粒子式前的係數，配平抽象式 ${equation}。從左到右填入最小正整數比例中的 ${count} 個係數，以空格隔開。`,
      `式 ${equation} で、粒子式の前に置く係数を調整します。左右の原子の数がそろう最も小さい正の整数の組を、左から ${count} つ、空白で区切って入力してください。`,
      `입자식 앞의 계수를 조정해 추상식 ${equation}의 양쪽 원자 수를 맞추세요. 가장 작은 양의 정수비에 해당하는 계수 ${count}개를 왼쪽부터 공백으로 구분해 입력하세요.`,
    ),
    explanation: translations(
      'Find the smallest whole-number ratio that gives the same total for each kind of atom on both sides.' + (ratio ? ` Use ${ratio} to check the totals.` : ' Check those totals again with your coefficients.'),
      'Busca la menor proporción de números enteros que iguale el total de cada tipo de átomo a ambos lados.' + (ratio ? ` Comprueba los totales con ${ratio}.` : ' Comprueba los totales con tus coeficientes.'),
      '找出讓每種原子在兩側數目相同的最小正整數比例。' + (ratio ? `用 ${ratio} 核對各類原子的數目。` : '再用這組係數核對每種原子的數目。'),
      '原子の種類ごとに左右の合計が等しくなる最小の整数比を使います。' + (ratio ? ` ${ratio} でそれぞれの合計を確かめます。` : ' 選んだ係数でもう一度原子を数えます。'),
      '원자마다 양쪽의 개수가 같아지는 가장 작은 정수비를 구합니다.' + (ratio ? ` ${ratio}로 각 원자의 개수를 다시 확인합니다.` : ' 구한 계수로 각 원자를 다시 세어 보세요.'),
    ),
  };
}

const variableCases = {
  'glider-wing': {
    source: ['只改翼宽，保持纸张、出手方式和起飞高度相同，测量飞行距离。', '换宽翼时也换成更厚的纸。', '其中一架从更高的位置放飞。'],
    prompt: translations(
      'Which design fairly tests how wing width affects a paper airplane’s flight distance?',
      '¿Qué diseño permite comparar de forma justa cómo afecta el ancho de las alas a la distancia de vuelo de un avión de papel?',
      '要比較翼寬如何影響紙飛機的飛行距離，哪種設計最公平？',
      '紙飛行機の翼の幅が飛ぶ距離にどう影響するかを比べます。どの方法なら公平ですか。',
      '종이비행기 날개 폭이 비행 거리에 어떤 영향을 주는지 공정하게 비교하려면 어떻게 해야 할까요?',
    ),
    choices: translations(
      ['Change only wing width. Keep the paper, launch method, and launch height the same. Measure flight distance.', 'When making the wider wings, also use thicker paper.', 'Launch one plane from a higher spot.'],
      ['Cambia solo el ancho de las alas. Mantén iguales el papel, la forma de lanzar y la altura del lanzamiento. Mide la distancia.', 'Para el avión de alas más anchas, usa también un papel más grueso.', 'Lanza uno de los aviones desde una altura mayor.'],
      ['只改變翼寬。紙張、出手方式與起飛高度不變，並量測飛行距離。', '製作寬翼時也換成比較厚的紙。', '其中一架從較高的位置放飛。'],
      ['翼の幅だけを変える。紙、投げ方、高さをそろえ、飛んだ距離を測る。', '翼を広くする方では、より厚い紙も使う。', '片方だけ高い位置から飛ばす。'],
      ['날개 폭만 바꿉니다. 종이, 던지는 방법, 던지는 높이는 같게 유지하고 비행 거리를 잽니다.', '날개를 넓힐 때 더 두꺼운 종이도 사용합니다.', '한 비행기는 더 높은 곳에서 날립니다.'],
    ),
    explanation: translations(
      'Change only wing width and measure flight distance. Keep paper type, launch method and height, and room conditions the same. Launch force and airflow can affect the result.',
      'Cambia solo el ancho de las alas y mide la distancia. Mantén iguales el tipo de papel, la forma y altura del lanzamiento y las condiciones interiores. La fuerza del lanzamiento y las corrientes de aire pueden afectar al resultado.',
      '只改變翼寬並量測飛行距離。保持相同紙張類型、出手方式、起飛高度和室內條件。出手力度與氣流也可能影響結果。',
      '翼の幅だけを変え、飛んだ距離を測ります。紙の種類、投げ方、高さ、室内の条件をそろえます。投げる強さや空気の流れも結果に影響します。',
      '날개 폭만 바꾸고 비행 거리를 측정합니다. 종이 종류, 던지는 방식과 높이, 실내 조건을 같게 합니다. 던지는 힘이나 공기 흐름도 결과에 영향을 줄 수 있습니다.',
    ),
  },
  'salt-temperature': {
    source: ['保持水量、盐量与搅拌方式一致，只改变水温。', '水温较高的一杯用更多水。', '只搅拌较冷的一杯，其余条件相同。'],
    prompt: translations(
      'Which design fairly tests how water temperature affects the time it takes a fixed amount of table salt to dissolve?',
      '¿Qué diseño compara de forma justa cómo influye la temperatura del agua en el tiempo que tarda en disolverse una cantidad fija de sal de mesa?',
      '要比較水溫如何影響固定量食鹽溶解所需的時間，哪種實驗設計最公平？',
      '同じ量の食塩が溶けるまでの時間に水温がどう影響するかを調べます。どの方法が公平ですか。',
      '물 온도가 일정량의 소금이 녹는 시간에 어떤 영향을 주는지 보려면 어느 설계가 가장 공정할까요?',
    ),
    choices: translations(
      ['Keep the amounts of water and salt and the way you stir the same. Change only the water temperature.', 'Use more water in the warmer cup.', 'Stir only the cooler cup and keep everything else the same.'],
      ['Mantén iguales las cantidades de agua y sal y la forma de agitar. Cambia solo la temperatura del agua.', 'Usa más agua en el vaso más caliente.', 'Agita únicamente el vaso más frío y mantén lo demás igual.'],
      ['維持相同水量、鹽量與攪拌方式，只改變水溫。', '水溫較高的那一杯使用更多水。', '只攪拌較冷的一杯，其他條件相同。'],
      ['水と食塩の量、混ぜ方をそろえ、水温だけを変える。', '温かいほうのカップにより多くの水を入れる。', '冷たいほうだけ混ぜ、ほかの条件はそろえる。'],
      ['물과 소금의 양, 젓는 방식을 그대로 두고 물 온도만 바꿉니다.', '더 따뜻한 컵에 물을 더 넣습니다.', '더 차가운 컵만 젓고, 나머지 조건은 같게 유지합니다.'],
    ),
    explanation: translations(
      'Change only water temperature and measure the time until the salt dissolves completely. Keep water and salt amounts, grain size, and stirring the same. Use the same rule to decide when all the salt has dissolved.',
      'Cambia solo la temperatura del agua y mide el tiempo hasta que se disuelva toda la sal. Mantén iguales las cantidades de agua y sal, el tamaño de los granos y la agitación. Aplica el mismo criterio para decidir cuándo se ha disuelto por completo.',
      '只改變水溫，測量食鹽完全溶解的時間。維持相同水量、鹽量、鹽粒大小與攪拌方式，並用同一標準判斷是否完全溶解。',
      '水温だけを変えて、食塩が完全に溶ける時間を測ります。水と食塩の量、粒の大きさ、混ぜ方をそろえ、同じ基準で溶け切ったかを判断します。',
      '물 온도만 바꾸고 소금이 모두 녹는 시간을 잽니다. 물과 소금의 양, 소금 알갱이 크기, 젓는 방식을 같게 하며 완전히 녹았는지 같은 기준으로 판단합니다.',
    ),
  },
  light: {
    source: ['用同批豆苗，相同土壤和用水，只改变每天光照时长。', '同时改变每天光照时长和浇水量。', '只观察光照最多的一株，不记录它开始时的高度。'],
    prompt: translations(
      'Which design is fairest for testing whether the hours of daily light affect how much bean seedlings grow in one week?',
      '¿Qué diseño permite comprobar mejor si las horas de luz al día afectan al crecimiento de las plántulas de frijol en una semana?',
      '要比較每日光照時間是否影響豆苗一週的增高量，哪個設計最公平？',
      '1 日の光の長さが豆の苗の 1 週間の伸びに影響するかを調べます。どの方法なら公平に比べられますか。',
      '하루 빛을 받는 시간이 콩 모종의 일주일간 성장에 영향을 주는지 보려면 어느 설계가 가장 공정할까요?',
    ),
    choices: translations(
      ['Use seedlings from the same batch, soil, and amount of water. Change only the hours of daily light.', 'Change both the hours of daily light and the amount of water.', 'Observe only the seedling that receives the most light and skip measuring its starting height.'],
      ['Usa plántulas del mismo lote, el mismo suelo y la misma cantidad de agua. Cambia solo las horas de luz al día.', 'Cambia tanto las horas de luz al día como la cantidad de agua.', 'Observa solo la plántula que recibe más luz y omite medir su altura inicial.'],
      ['使用同批豆苗、相同土壤及水量，只改變每日光照時間。', '同時改變每日光照時間與澆水量。', '只觀察光照最多的一株，不記錄它原本的高度。'],
      ['同じ時期に育てた苗を使い、土と水の量をそろえて、1 日の光の長さだけを変える。', '1 日の光の長さと水の量を両方変える。', '最も長く光を当てた苗だけを見て、最初の高さは測らない。'],
      ['같은 묶음의 모종과 같은 흙, 같은 양의 물을 사용합니다. 하루 빛을 받는 시간만 바꿉니다.', '하루 빛을 받는 시간과 물의 양을 모두 바꿉니다.', '빛을 가장 오래 받은 모종만 보고, 처음 높이는 측정하지 않습니다.'],
    ),
    explanation: translations(
      'Change the hours of daily light and measure the height gained over a week. Keep variety, starting conditions, soil, water, and temperature as similar as possible.',
      'Cambia las horas de luz al día y mide cuánto crecen las plantas en una semana. Mantén lo más similares posible la variedad, las condiciones iniciales, el suelo, el agua y la temperatura.',
      '改變每日光照時間，記錄一週增高量，盡量維持相同品種、起始條件、土壤、水量與溫度。',
      '1 日の光の長さを変え、1 週間の高さの増加を測ります。品種、初めの条件、土、水、温度はなるべくそろえます。',
      '하루 빛을 받는 시간을 바꾸고 일주일 동안 늘어난 키를 측정합니다. 품종, 시작 조건, 흙, 물, 온도를 최대한 같게 유지합니다.',
    ),
  },
  towel: {
    source: ['剪成相同大小，用相同水和同样等待时间，只更换纸巾种类。', '同时改变纸巾种类和切下的面积。', '给一种纸巾 10 秒，给另一种纸巾 60 秒。'],
    prompt: translations(
      'Which design changes only one condition when comparing how much water two kinds of paper towel absorb?',
      '¿Qué diseño cambia una sola condición al comparar cuánta agua absorben dos tipos de papel absorbente?',
      '要比較兩種紙巾吸水量，哪個設計只改變一項條件？',
      '2 種類のペーパータオルが吸い取る水の量を比べます。どの方法なら条件を 1 つだけ変えていますか。',
      '두 종류의 종이 타월이 흡수하는 물의 양을 비교할 때 어느 설계가 조건 하나만 바꾸나요?',
    ),
    choices: translations(
      ['Cut both to the same size. Use the same water and waiting time and change only the type of towel.', 'Change both the type of towel and the size of the piece.', 'Give one type 10 seconds and the other type 60 seconds.'],
      ['Corta las muestras al mismo tamaño. Usa la misma agua y el mismo tiempo de espera. Cambia solo el tipo de papel.', 'Cambia el tipo de papel y el tamaño de la muestra al mismo tiempo.', 'Dale a un tipo 10 segundos y al otro 60 segundos.'],
      ['剪成相同大小，使用相同的水和等待時間，只更換紙巾種類。', '同時改變紙巾種類與剪下的面積。', '讓一種紙巾吸水 10 秒，另一種吸水 60 秒。'],
      ['同じ大きさに切り、水と待ち時間をそろえ、タオルの種類だけを変える。', 'タオルの種類と切り取る面積の両方を変える。', '一方は 10 秒、もう一方は 60 秒にする。'],
      ['같은 크기로 자르고, 같은 물과 대기 시간을 사용하며 타월 종류만 바꿉니다.', '타월 종류와 잘라 낸 면적을 모두 바꿉니다.', '한 종류는 10초, 다른 종류는 60초 동안 물에 댑니다.'],
    ),
    explanation: translations(
      'Change the type of towel and measure the water each piece absorbs. Keep the size, water conditions, soaking time, and measurement method the same.',
      'Cambia el tipo de papel y mide cuánta agua absorbe cada muestra. Mantén iguales el tamaño, las condiciones del agua, el tiempo de remojo y la forma de medir.',
      '改變紙巾種類，測量每張吸收的水量。維持相同的面積、水的條件、浸泡時間與測量方式。',
      'タオルの種類だけを変え、それぞれが吸い取った水の量を測ります。面積、水の条件、浸す時間、測り方は同じにします。',
      '타월 종류를 바꾸고 종이 한 장이 흡수한 물의 양을 측정합니다. 면적, 물의 조건, 담그는 시간, 측정 방법을 같게 합니다.',
    ),
  },
  ramp: {
    source: ['用同一辆小车和同一斜坡表面，在同一位置无推力释放，只改斜坡高度。', '每提高斜坡时也换一辆更轻的小车。', '用不同的计时起点测每次滚下的时间。'],
    prompt: translations(
      'Which method isolates the effect of ramp height on how long a cart takes to reach the bottom?',
      '¿Qué método aísla el efecto de la altura de una rampa sobre el tiempo que tarda un carrito en llegar abajo?',
      '要比較斜坡高度對小車滑到底所需時間的影響，哪種方法控制了其他條件？',
      '斜面の高さが、台車が下まで転がる時間にどう影響するかを調べます。どの方法がほかの条件をそろえていますか。',
      '경사로 높이가 수레가 아래에 도달하는 시간에 미치는 영향을 알아볼 때 어느 방법이 다른 조건을 통제하나요?',
    ),
    choices: translations(
      ['Use the same cart and ramp surface. Release the cart without pushing from the same point and change only the ramp height.', 'Use a lighter cart each time the ramp is raised.', 'Start timing at a different point on each run.'],
      ['Usa el mismo carrito y la misma superficie. Suéltalo sin empujar desde el mismo punto y cambia solo la altura de la rampa.', 'Usa un carrito más ligero cada vez que subas la rampa.', 'Empieza a medir el tiempo en un punto distinto en cada bajada.'],
      ['用同一輛小車和同一斜坡表面，在同一位置不施推力放開，只改變斜坡高度。', '每次提高斜坡時，也換一輛較輕的小車。', '每次在不同位置開始計時。'],
      ['同じ台車と斜面を使い、同じ位置から押さずに放し、斜面の高さだけを変える。', '斜面を高くするたびに、より軽い台車に替える。', '転がるたびに違う位置から時間を測る。'],
      ['같은 수레와 경사면을 사용합니다. 같은 위치에서 밀지 않고 놓으며 경사로 높이만 바꿉니다.', '경사로를 높일 때마다 더 가벼운 수레로 바꿉니다.', '굴러 내려갈 때마다 서로 다른 지점부터 시간을 잽니다.'],
    ),
    explanation: translations(
      'Change the ramp height and time the same segment on each run. Keep the cart, surface, start and end points along the ramp, and method of release the same.',
      'Cambia la altura de la rampa y mide el mismo tramo en cada bajada. Mantén iguales el carrito, la superficie, los puntos de inicio y fin a lo largo de la rampa y la forma de soltarlo.',
      '改變斜坡高度，測量同一段的滑行時間。小車、表面、沿斜坡的起點與終點、放開的方式都保持相同。',
      '斜面の高さを変え、同じ区間を転がる時間を測ります。台車、表面、斜面に沿った始点と終点、放し方をそろえます。',
      '경사로 높이를 바꾸면서 같은 구간을 구르는 시간을 잽니다. 수레, 표면, 경사로의 시작점과 끝점, 놓는 방식을 같게 유지합니다.',
    ),
  },
  shade: {
    source: ['用相同的盘、水量、初始水温及测量时间，只给其中一个盘遮阳。', '给遮阳的盘换成更大且有更多水的盘。', '把一个盘放到阳光下、另一个放到冰箱里。'],
    prompt: translations(
      'Which method makes the fairest comparison of how shade affects the water temperature in two dishes?',
      '¿Qué método permite comparar mejor cómo afecta la sombra a la temperatura del agua en dos recipientes?',
      '要比較遮陽是否影響兩個盤子中的水溫變化，哪種方法最公平？',
      '日よけが 2 つの容器の水温の変化に与える影響を調べます。どの方法が最も公平ですか。',
      '그늘이 두 접시의 물 온도 변화에 미치는 영향을 가장 공정하게 비교하는 방법은 무엇인가요?',
    ),
    choices: translations(
      ['Use identical dishes, the same amount and starting temperature of water, and the same measurement interval. Shade only one dish.', 'Make the shaded dish bigger and add more water.', 'Put one dish in the sun and the other in a refrigerator.'],
      ['Usa recipientes iguales, la misma cantidad y temperatura inicial del agua, y el mismo intervalo de medición. Pon solo uno a la sombra.', 'Usa un recipiente más grande para la sombra y llénalo con más agua.', 'Pon un recipiente al sol y el otro en un refrigerador.'],
      ['使用相同的盤子、水量、初始水溫與測量時間，只讓其中一盤遮陽。', '將遮陽的盤子換成更大、水更多的盤子。', '一盤放在陽光下，另一盤放進冰箱。'],
      ['容器、水の量と初めの温度、測る時間をそろえ、片方だけに日よけを置く。', '日よけのあるほうの容器を大きくし、水の量も増やす。', '片方を日なたに、もう片方を冷蔵庫に入れる。'],
      ['같은 접시와 물의 양, 초기 수온, 측정 간격을 사용합니다. 한 접시에만 그늘을 만듭니다.', '그늘 쪽 접시를 더 큰 것으로 바꾸고 물을 더 넣습니다.', '한 접시는 햇볕에 두고, 다른 접시는 냉장고에 넣습니다.'],
    ),
    explanation: translations(
      'Change whether the dish is shaded and record the temperature change over the same interval. Keep the containers, water amounts, initial temperatures, and measurements the same.',
      'Cambia si el recipiente recibe sombra y registra el cambio de temperatura durante el mismo intervalo. Mantén iguales los recipientes, las cantidades de agua, las temperaturas iniciales y la forma de medir.',
      '只改變是否遮陽，記錄同一段時間內的水溫變化。容器、水量、初溫與測量方式都保持一致。',
      '日よけの有無だけを変え、同じ時間内の水温の変化を記録します。容器、水の量、初めの温度、測り方はそろえます。',
      '그늘이 있는지만 바꾸고 같은 시간 동안의 온도 변화를 기록합니다. 용기, 물의 양, 초기 수온, 측정 방법을 같게 합니다.',
    ),
  },
};

function sciencePractice(topic, key, exercise) {
  if (topic === 'variables') {
    const entry = Object.hasOwn(variableCases, key) && variableCases[key];
    if (!entry || exercise.choices?.length !== entry.source.length
      || !exercise.choices.every((choice) => entry.source.includes(choice))) return;
    return entry;
  }
  if (topic === 'genetics') {
    const parents = /^(BB|Bb|bb)-(BB|Bb|bb)$/u.exec(key)?.slice(1);
    if (!parents) return;
    const cross = parents.join(' × ');
    if (exercise.prompt !== `只考虑豌豆花色的完全显性简化模型，B 表示显性紫花，b 表示隐性白花。亲本是 ${cross}。一株后代是白花的概率是多少？可填分数、小数或百分数。`) return;
    const count = [...parents[0]].filter((allele) => allele === 'b').length * [...parents[1]].filter((allele) => allele === 'b').length;
    return {
      prompt: translations(
        `In a simple complete-dominance model for pea flowers, B is dominant (purple) and b is recessive (white). The cross is ${cross}. What is the probability that one offspring has white flowers? Enter a fraction, decimal, or percentage.`,
        `En un modelo simple de dominancia completa para el color de las flores de guisante, B es dominante (morado) y b es recesivo (blanco). El cruce es ${cross}. ¿Cuál es la probabilidad de que un descendiente tenga flores blancas? Escribe una fracción, un decimal o un porcentaje.`,
        `在豌豆花色的完全顯性簡化模型中，B 是顯性（紫花），b 是隱性（白花）。親本為 ${cross}。一株後代開白花的機率是多少？可填分數、小數或百分比。`,
        `エンドウの花の色を完全優性の簡略モデルで考えます。B は優性（紫）、b は劣性（白）です。親の組み合わせが ${cross} のとき、子の 1 株が白い花をつける確率はどれですか。分数、小数、百分率で入力できます。`,
        `완두 꽃 색의 완전 우성 단순화 모형에서 B는 우성(보라색), b는 열성(흰색)입니다. 부모 조합이 ${cross}일 때, 자손 한 개체가 흰 꽃을 피울 확률은 얼마인가요? 분수, 소수, 백분율로 입력할 수 있습니다.`,
      ),
      explanation: translations(
        `Each parent contributes one allele. Only bb gives white flowers, and ${count} of the 4 equally likely cells contain bb.`,
        `Cada progenitor aporta un alelo. Solo bb da flores blancas y aparece en ${count} de las 4 casillas igualmente probables.`,
        `每個親本各傳一個等位基因。白花只來自 bb，4 個等可能格子中有 ${count} 格是 bb。`,
        `両親からそれぞれ 1 つずつ対立遺伝子を受け取ります。白い花は bb だけで、同じ確率の 4 マスのうち ${count} マスが bb です。`,
        `부모에게서 대립유전자를 하나씩 받습니다. bb만 흰 꽃을 피우고, 확률이 같은 4칸 중 ${count}칸이 bb입니다.`,
      ),
    };
  }
  const values = numericKey(key);
  if (topic !== 'evidence' || values?.length !== 3 || new Set(values).size !== 3) return;
  const [a, b, c] = values;
  if (exercise.prompt !== `三组种子的发芽数分别为 甲组 ${a}、乙组 ${b}、丙组 ${c}。只根据这些记录，哪句话可以成立？`) return;
  const index = values.indexOf(Math.max(...values));
  const winner = ['甲', '乙', '丙'][index];
  const latin = ['A', 'B', 'C'][index];
  return {
    source: [winner + '组记录最高。还需要实验条件才能说明原因。', '甲组发芽数最大，所以一定是因为用水最多。', '这次结果证明改用任意种子都能重复这个结果。'],
    prompt: translations(
      `The numbers of seeds that sprouted were ${a} in group A, ${b} in group B, and ${c} in group C. Which statement is supported by these records alone?`,
      `Germinaron ${a} semillas en el grupo A, ${b} en el grupo B y ${c} en el grupo C. ¿Qué afirmación respaldan por sí solos estos registros?`,
      `三組種子的發芽數是甲組 ${a}、乙組 ${b}、丙組 ${c}。只根據這些紀錄，哪一句話有依據？`,
      `発芽した種の数は A 組が ${a}、B 組が ${b}、C 組が ${c} でした。この記録だけで言えることはどれですか。`,
      `싹이 난 씨앗 수는 A 그룹 ${a}개, B 그룹 ${b}개, C 그룹 ${c}개입니다. 이 기록만으로 뒷받침되는 설명은 무엇인가요?`,
    ),
    choices: translations(
      [`Group ${latin} had the highest count. We need the experimental conditions to explain the cause.`, 'Group A had the highest count, so it must have received the most water.', 'This result proves that any kind of seed would give the same result.'],
      [`El grupo ${latin} tuvo el mayor recuento. Para explicar la causa se necesitan las condiciones del experimento.`, 'El grupo A tuvo el mayor recuento, así que debió de recibir más agua.', 'El resultado demuestra que cualquier tipo de semilla daría el mismo resultado.'],
      [`${winner}組紀錄最高。仍需知道實驗條件才能說明原因。`, '甲組發芽數最多，所以它一定用水最多。', '這次結果證明改用任何種子都能重現這個結果。'],
      [`${latin} 組の発芽数が最も多い。理由を説明するには実験条件が必要だ。`, 'A 組の発芽数が最も多いので、水も一番多かったはずだ。', 'どんな種類の種を使っても同じ結果になると証明された。'],
      [`${latin} 그룹의 발아 수가 가장 많습니다. 원인을 설명하려면 실험 조건을 알아야 합니다.`, 'A 그룹의 발아 수가 가장 많으므로 물을 가장 많이 받았음이 틀림없습니다.', '어떤 종류의 씨앗을 써도 같은 결과가 나온다는 점이 증명되었습니다.'],
    ),
    explanation: translations(
      `The three counts show that group ${latin} recorded the most sprouts. The records give neither the conditions that changed nor evidence of repetition.`,
      `Los tres recuentos muestran que el grupo ${latin} registró más brotes. No indican qué cambió en el experimento ni si se repitió.`,
      `比較三個數字可知，${winner}組的發芽數最多。紀錄沒有交代改變了哪些條件，也沒有提供重複實驗的證據。`,
      `3 つの数を比べると、${latin} 組の発芽数が最も多いと分かります。どの条件を変えたか、測定を繰り返したかは、この記録からは分かりません。`,
      `세 수를 비교하면 ${latin} 그룹에서 싹이 가장 많이 났습니다. 어떤 조건을 바꿨는지, 실험을 반복했는지는 기록에 없습니다.`,
    ),
  };
}

const stemPractice = { math: mathPractice, physics: physicsPractice, chemistry: chemistryPractice, science: sciencePractice };

export function retryGuidance(exercise, language, hint) {
  if (exercise.status !== 'retry' || exercise.feedback !== exercise.attempts?.at(-1)?.feedback ||
      exercise.feedback !== '这次的答案与题目条件不符。可以重读条件，再提交一次。' || !hint) return null;
  const opening = {
    en: 'Try this next.', es: 'Prueba este paso.', 'zh-Hans': '试试这一步。', 'zh-Hant': '試試這一步。', ja: '次はここを確認しましょう。', ko: '다음 단계를 시도해 보세요.',
  };
  return opening[language] + (language.startsWith('zh') || language === 'ja' ? '' : ' ') + hint;
}

function practiceFeedback(exercise, spec, language, hint) {
  if (!exercise.feedback) return { text: exercise.feedback, lang: null };
  const guided = retryGuidance(exercise, language, hint);
  if (guided) return { text: guided, lang: language, guided: true };
  if (language === hans) return { text: exercise.feedback, lang: hans };
  if (exercise.status === 'correct' && spec?.explanation?.[language]) {
    return { text: messages.correct[language] + ' ' + spec.explanation[language], lang: language };
  }
  if (exercise.feedback === '这次的答案与题目条件不符。可以重读条件，再提交一次。') {
    return { text: messages.retry[language], lang: language };
  }
  if (exercise.feedback === '先提交你的独立答案。') {
    return { text: messages.missing[language], lang: language };
  }
  if (hint && exercise.status !== 'correct' && exercise.hintUsed === true
    && exercise.feedback !== exercise.attempts?.at(-1)?.feedback) {
    return { text: hint, lang: language };
  }
  return { text: exercise.feedback, lang: hans };
}

// Pack practice carries its own six-language rows, in pack API order.
function packSpec(copy) {
  const byLocale = row => row && Object.fromEntries(
    ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].map((id, index) => [id, row[index]]));
  return { prompt: byLocale(copy.prompt), hint: byLocale(copy.hint), explanation: byLocale(copy.explanation) };
}

export function localizePractice(exercise, language) {
  const [skill, topic, key] = typeof exercise.id === 'string' ? exercise.id.split(':', 3) : [];
  const pack = exercise.copy ? packSpec(exercise.copy) : null;
  const spec = pack ?? (Object.hasOwn(stemPractice, skill)
    ? stemPractice[skill](topic, key, exercise)
    : languagePractice(skill, topic, key, exercise));
  const hint = language === hans ? exercise.hint : pack ? pack.hint[language] :
    Object.hasOwn(practiceHints, skill) && Object.hasOwn(practiceHints[skill], topic)
      ? practiceHints[skill][topic][language] : null;
  const feedback = practiceFeedback(exercise, spec, language, hint);
  const sourceLocale = spec?.sourceLocale ?? hans;
  const promptLocale = spec?.promptLocale ?? (spec ? language : sourceLocale);
  const promptParts = spec?.parts?.[language] ?? [{ text: spec?.prompt?.[language] ?? exercise.prompt, lang: promptLocale }];
  const choices = exercise.choices ?? [];
  return {
    ...exercise,
    prompt: promptParts.map(({ text }) => text).join('\n\n'),
    promptParts,
    choiceLabels: choices.map((choice) => spec?.choices?.[language]?.[spec.source.indexOf(choice)] ?? choice),
    choiceLocales: choices.map((choice) => (spec?.choices?.[language]?.[spec.source.indexOf(choice)] ? language : spec?.choiceLocale ?? sourceLocale)),
    feedback: feedback.text,
    feedbackLocale: feedback.lang,
    retryGuided: Boolean(feedback.guided),
    sourceLocale,
    displayLocale: promptLocale,
    promptLocale,
  };
}
