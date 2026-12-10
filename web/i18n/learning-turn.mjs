import { localizeLanguageBlock } from './learning-turn-language.mjs';
import { localizeScienceBlock } from './learning-turn-science.mjs';
import { localizeStemBlock } from './learning-turn-stem.mjs';

// Localize authored lesson blocks while preserving their verified values and stored source.
function translations(en, es, traditional, ja, ko) {
  return { en, es, 'zh-Hant': traditional, ja, ko };
}

const mathCopy = {
  '按已保存的原题两条直线求交点。屏幕上的图继续显示当前的两条直线。': translations(
    'Use the two lines from the saved original question. The graph still shows the current pair.',
    'Usa las dos rectas de la pregunta original guardada. La gráfica sigue mostrando las rectas actuales.',
    '按已儲存的原題兩條直線求交點。畫面上的圖仍顯示目前的兩條直線。',
    '保存した元の問題の2本の直線を使います。グラフには現在の2本が表示されたままです。',
    '저장한 원래 문제의 두 직선을 사용합니다. 그래프에는 현재 두 직선이 그대로 표시돼요.',
  ),
  '回到那一轮，分别找出斜率、截距和代入的 x，再比较它们各自说明什么。': translations(
    'Look back at that calculation. Find the slope, intercept, and substituted x, then compare what each tells you.',
    'Vuelve a ese cálculo. Identifica la pendiente, el corte con el eje vertical y el valor de x sustituido. Compara qué indica cada uno.',
    '回到那一輪，分別找出斜率、截距與代入的 x，再比較各自代表什麼。',
    'その計算に戻って、傾き、切片、代入した x を確かめます。それぞれが何を表すか比べましょう。',
    '그때의 계산에서 기울기, 절편, 대입한 x를 찾아 각각 무엇을 뜻하는지 비교하세요.',
  ),
  '负斜率表示 x 增大时 y 会下降。某一点的 y 值由 mx 和截距 b 相加得到，所以可以为正、为零或为负。': translations(
    'With a negative slope, y falls as x increases. The value of y at a point is mx plus the intercept b, so it can be positive, zero, or negative.',
    'Con una pendiente negativa, y disminuye cuando x aumenta. En un punto, y es la suma de mx y la ordenada al origen b, así que puede ser positivo, cero o negativo.',
    '負斜率表示 x 增加時 y 會下降。某一點的 y 值是 mx 加上截距 b，可能是正數、零或負數。',
    '傾きが負だと、x が増えるにつれて y は減ります。ある点の y は mx に切片 b を足した値なので、正・ゼロ・負のいずれにもなります。',
    '기울기가 음수이면 x가 커질 때 y는 감소합니다. 한 점의 y값은 mx와 절편 b의 합이므로 양수, 0, 음수가 모두 가능합니다.',
  ),
  '先用已知总价除以已知件数，找到每件单价。再想要买多少件。': translations(
    'Divide the known total cost by the number of items to find the unit price. Then look at how many items you want to buy.',
    'Divide el precio total conocido entre el número de artículos para hallar el precio unitario. Luego fíjate en cuántos quieres comprar.',
    '先用已知總價除以件數，求每件單價。再看想買多少件。',
    'わかっている合計金額を個数で割り、1 個あたりの値段を求めます。次に、買いたい個数を確認しましょう。',
    '아는 총금액을 물건 개수로 나누어 개당 가격을 구하세요. 그런 다음 사려는 개수를 확인하세요.',
  ),
  '单价不变且没有固定费用时，总价等于每件单价乘以数量。正比例图经过原点。': translations(
    'With a constant unit price and zero fixed fees, total cost is unit price times the number of items. The proportional graph passes through the origin.',
    'Con un precio unitario constante y sin cargos fijos, el total es el precio unitario por el número de artículos. La gráfica proporcional pasa por el origen.',
    '單價固定且沒有固定費用時，總價是每件單價乘以數量。正比例圖通過原點。',
    '単価が一定で固定料金が 0 なら、合計金額は単価に個数を掛けた値です。比例のグラフは原点を通ります。',
    '개당 가격이 일정하고 고정 요금이 0이면 총금액은 개당 가격에 개수를 곱한 값입니다. 비례 그래프는 원점을 지납니다.',
  ),
  '用同一顺序求两点的横坐标差和纵坐标差。想想该用哪个差除以哪个，再代入一个点找截距。': translations(
    'Find the changes in x and y between the two points, subtracting in the same order. Which change goes on top when you divide? Then use one point to find the vertical intercept.',
    'Calcula los cambios en x e y entre los dos puntos, restando en el mismo orden. ¿Qué cambio va en el numerador? Después usa uno de los puntos para hallar el corte con el eje vertical.',
    '用同一順序求出兩點的橫座標差與縱座標差。哪個變化量該放在分子？再代入其中一點求出縱截距。',
    '同じ順序で引き、2 点の x の変化量と y の変化量を求めます。分子にはどちらの変化量を置きますか。次に、一方の点を式に入れて切片を求めます。',
    '같은 순서로 빼서 두 점 사이의 x와 y 변화량을 구하세요. 어느 변화량을 분자로 놓아야 할까요? 그런 다음 한 점을 식에 넣어 y절편을 찾으세요.',
  ),
  '先用当前点的 x 算 mx，再加上截距 b。这个和决定点在 x 轴上方还是下方。斜率描述整条线随 x 增大时的变化。': translations(
    'Multiply the current x by m, then add the intercept b. That sum places the point above or below the x-axis. The slope tells you how the whole line changes as x increases.',
    'Multiplica el valor actual de x por m y suma el término b. Esa suma sitúa el punto por encima o por debajo del eje x. La pendiente indica cómo cambia la recta al aumentar x.',
    '先用目前這個點的 x 算 mx，再加上縱截距 b。這個總和決定點在 x 軸上方還是下方。斜率表示 x 增大時直線如何變化。',
    'この点の x に m を掛け、切片 b を足します。その和で点が x 軸の上か下かが決まります。傾きは x が増えるときの直線全体の変化を表します。',
    '현재 점의 x에 m을 곱하고 y절편 b를 더하세요. 그 합에 따라 점이 x축 위나 아래에 놓입니다. 기울기는 x가 늘어날 때 직선 전체가 어떻게 변하는지 보여 줍니다.',
  ),
  '先在图上找 x=0 的位置。再把 x 向右移动一个单位，比较移动前后的高度。': translations(
    'Find x=0 on the graph. Move x one unit to the right and compare the two heights.',
    'Localiza x=0 en la gráfica. Mueve x una unidad hacia la derecha y compara las dos alturas.',
    '先在圖上找 x=0 的位置。將 x 向右移動一個單位，再比較前後的高度。',
    'グラフで x=0 の位置を探します。そこから x を右に 1 目盛り動かし、高さを比べましょう。',
    '그래프에서 x=0인 곳을 찾으세요. x를 오른쪽으로 한 단위 옮기고 두 높이를 비교하세요.',
  ),
  '先问 x 翻倍时 y 会不会也翻倍，再看看 x=0 时图上发生什么。': translations(
    'Start by asking whether y doubles when x doubles. Then check what happens on the graph at x=0.',
    'Comprueba si y se duplica cuando se duplica x. Después mira qué ocurre en la gráfica cuando x=0.',
    '先看 x 加倍時 y 是否也加倍，再觀察 x=0 時圖上會出現什麼。',
    'x を 2 倍にすると y も 2 倍になるか考え、次に x=0 の位置をグラフで見ましょう。',
    'x가 두 배가 되면 y도 두 배가 되는지 생각하세요. 이어서 그래프에서 x=0일 때를 확인하세요.',
  ),
  '先把题目给出的 x 值代入式子。先算含 x 的乘法，再加上常数项。': translations(
    'Substitute the given x into the expression. Multiply first, then add the constant term.',
    'Sustituye x por el valor indicado en la expresión. Primero multiplica y después suma el término constante.',
    '先把題目給的 x 值代入算式。先算含 x 的乘法，再加上常數項。',
    '問題で与えられた x の値を式に代入します。先に x を含む掛け算をして、最後に定数項を足します。',
    '문제에서 주어진 x 값을 식에 대입하세요. x가 들어 있는 곱셈을 먼저 한 다음 상수항을 더하세요.',
  ),
  '分别把 x=0 和 x=1 代入，在式子里找出起始值和一步的变化量。': translations(
    'Try x=0 and x=1 in the expression to see where y starts and how it changes in one step.',
    'Sustituye x=0 y x=1 para hallar el valor inicial de y y cuánto cambia en un paso.',
    '把 x=0 和 x=1 分別代入算式，找出起始值和每一步的變化量。',
    'x=0 と x=1 をそれぞれ式に入れ、y の初めの値と 1 歩分の変化を確かめましょう。',
    '식에 x=0과 x=1을 각각 넣어서 y의 시작값과 한 단위만큼의 변화량을 구해 보세요.',
  ),
  '先把 x 翻倍，看看 y 是否也翻倍。再代入 x=0，检查起始值。': translations(
    'Double x and see whether y doubles too. Then substitute x=0 to check the starting value.',
    'Duplica x y comprueba si también se duplica y. Después sustituye x=0 y comprueba el valor inicial.',
    '把 x 加倍，看看 y 是否也加倍。再代入 x=0，檢查起始值。',
    'x を 2 倍にして、y も 2 倍になるか確認します。次に x=0 を入れて最初の値を確かめましょう。',
    'x를 두 배로 했을 때 y도 두 배가 되는지 확인하세요. 그런 다음 x=0을 대입해 시작값을 구하세요.',
  ),
  '找两条规则给出相同 y 的时刻，把同一个 x 代入两边比较。': translations(
    'Find where the two rules give the same y. Try substituting the same x into both rules.',
    'Busca dónde las dos reglas dan el mismo valor de y. Prueba a sustituir el mismo x en ambas.',
    '找出兩條規則得到相同 y 的位置。試著把同一個 x 代入兩式比較。',
    '2 つの式が同じ y の値になる点を探します。同じ x を両方の式に入れて比べましょう。',
    '두 식의 y가 같은 지점을 찾아보세요. 두 식에 같은 x를 넣고 비교해 보세요.',
  ),
  '把 x 看成向右走的步数。每向右走一步，斜率告诉你高度怎么变。截距说明从什么高度开始。': translations(
    'Think of x as the number of steps to the right. The slope tells you how the height changes with each step. The vertical intercept is the height at x=0.',
    'Piensa en x como la cantidad de pasos hacia la derecha. La pendiente indica cómo cambia la altura en cada paso. La intersección con el eje vertical da la altura en x=0.',
    '把 x 想成向右走的步數。每向右走一步，斜率告訴你高度如何改變。縱截距就是 x=0 時的高度。',
    'x を右に進む歩数と考えましょう。1 歩進むごとの高さの変化が傾きです。切片は x=0 の高さです。',
    'x를 오른쪽으로 움직이는 걸음 수로 생각하세요. 한 걸음마다 높이가 얼마나 바뀌는지를 기울기가 알려 줍니다. y절편은 x=0에서의 높이입니다.',
  ),
  '式中 m 是变化量 Δy/Δx，b 是 x=0 时的函数值。两点的 x 不同就可用纵坐标差除以横坐标差算斜率。': translations(
    'In this equation, m is the rate of change Δy/Δx. The value b is the height at x=0. To find the slope from two points with different x values, divide their change in y by their change in x.',
    'En esta ecuación, m es la razón de cambio Δy/Δx. El valor b es la altura en x=0. Con dos puntos de distinto valor de x, divide el cambio en y entre el cambio en x para obtener la pendiente.',
    '式中 m 是變化率 Δy/Δx，b 是 x=0 時的函數值。只要兩點的 x 不同，就可用縱座標差除以橫座標差求斜率。',
    '式の m は変化の割合 Δy/Δx、b は x=0 のときの値です。x が異なる 2 点なら、y の変化量を x の変化量で割ると傾きが出ます。',
    '식에서 m은 변화율 Δy/Δx이고 b는 x=0일 때의 함숫값입니다. x가 서로 다른 두 점에서는 y 변화량을 x 변화량으로 나누면 기울기가 됩니다.',
  ),
  '当 y=kx 且 k≠0 时，非零 x 对应的 y/x 都等于 k，图像经过原点。额外的固定起点会改变这个比值。': translations(
    'When y=kx and k≠0, the ratio y/x equals k for every nonzero x. The graph passes through the origin. Adding a fixed offset changes the ratio.',
    'Cuando y=kx y k≠0, la razón y/x es k para cada x distinto de cero. La gráfica pasa por el origen. Añadir una cantidad fija cambia esa razón.',
    '當 y=kx 且 k≠0 時，非零 x 對應的 y/x 都等於 k，圖形經過原點。再加上一個固定量會改變這個比值。',
    'y=kx で k≠0 のとき、x が 0 以外なら y/x は常に k です。グラフは原点を通ります。一定の値を加えると、この比は変わります。',
    'y=kx이고 k≠0이면, 0이 아닌 모든 x에서 y/x는 k입니다. 그래프는 원점을 지납니다. 정해진 값을 더하면 이 비율이 바뀝니다.',
  ),
  '斜率改变每步的高度变化。截距保持不变，两条线仍在同一点穿过 y 轴。': translations(
    'The slope changes how the height moves at each step. The two lines still meet the y-axis at the same point.',
    'La pendiente cambia cuánto varía la altura por paso. Las dos rectas siguen cortando el eje y en el mismo punto.',
    '斜率改變每一步的高度變化。縱截距維持不變，兩條線仍在同一點穿過 y 軸。',
    '傾きが変わると、1 歩ごとの高さの変化が変わります。2 本とも y 軸と同じ点で交わります。',
    '기울기가 바뀌면 한 단위마다 높이가 변하는 정도도 달라집니다. 두 직선은 여전히 y축의 같은 점을 지납니다.',
  ),
  '截距改变 x=0 的起始高度。斜率保持不变，每步的高度变化相同。': translations(
    'The intercept changes the height at x=0. The slope stays fixed, so the height changes by the same amount at each step.',
    'El corte con el eje y cambia la altura en x=0. La pendiente se mantiene y cada paso produce el mismo cambio de altura.',
    '縱截距改變 x=0 的起始高度。斜率維持不變，每一步的高度變化相同。',
    '切片を変えると、x=0 での高さが変わります。傾きは同じなので、1 歩ごとの変化は同じです。',
    'y절편이 바뀌면 x=0일 때의 높이가 바뀝니다. 기울기는 그대로여서 한 단위마다 높이가 같은 양만큼 변합니다.',
  ),
  '沿用同一个一次式，把这次的 x 值代入。': translations(
    'Use the same equation and substitute this value for x.',
    'Usa la misma ecuación y sustituye x por este valor.',
    '沿用同一個一次式，代入這一次的 x 值。',
    '同じ式に今回の x の値を代入します。',
    '같은 식에 이번 x 값을 대입하세요.',
  ),
  '交点的横坐标代入两个表达式后纵坐标相同。先令表达式相等，再用所得 x 求 y，最后代回两个式子复核。': translations(
    'At the intersection, substituting its x into both expressions produces the same y. Set the expressions equal to find x, use it to find y, and then check the point in both equations.',
    'En la intersección, el mismo x da el mismo y en ambas expresiones. Iguala las expresiones para hallar x, úsalo para calcular y y comprueba el punto en las dos ecuaciones.',
    '交點的 x 代入兩式會得到相同的 y。令兩式相等求出 x，再用它求 y，最後代回兩式核對。',
    '交点の x を両方の式に入れると、同じ y が出ます。まず両式を等しいと置いて x を求め、次に y を出します。最後に両方の式で確かめます。',
    '교점의 x를 두 식에 넣으면 같은 y가 나옵니다. 두 식을 같다고 놓고 x를 구한 뒤 y를 계산하세요. 마지막에 두 식에 넣어 확인하세요.',
  ),
  '以下图形使用自编示例。': translations(
    'The graph uses an example written for this lesson.',
    'La gráfica usa un ejemplo creado para esta lección.',
    '此圖使用為本課撰寫的例子。',
    'グラフはこのレッスンの例題です。',
    '그래프에는 이 수업을 위해 만든 예시를 사용합니다.',
  ),
  '两条直线重合，每个点都是共同解。': translations(
    'The two lines lie on top of each other. Every point on the line solves both equations.',
    'Las dos rectas coinciden. Cada punto de la recta satisface las dos ecuaciones.',
    '兩條直線重合。線上的每一點都是兩式的共同解。',
    '2 本の直線が重なっています。直線上のすべての点が両方の式の解です。',
    '두 직선이 겹칩니다. 직선 위의 모든 점이 두 식의 공통 해입니다.',
  ),
  '两条直线斜率相同、截距不同，它们平行，没有交点。': translations(
    'The two lines have equal slopes and different intercepts. They are parallel and never meet.',
    'Las dos rectas tienen la misma pendiente y cortan el eje vertical en puntos distintos. Son paralelas y nunca se cortan.',
    '兩條直線斜率相同、截距不同，所以互相平行，沒有交點。',
    '2 本の直線は傾きが同じで切片が異なります。平行なので交点がありません。',
    '두 직선의 기울기는 같고 절편은 다릅니다. 서로 평행이므로 교점이 없습니다.',
  ),
  '交点的 x 在当前图窗范围以外。': translations(
    'The x-coordinate of the intersection is outside the current graph window.',
    'La coordenada x de la intersección queda fuera de la ventana de la gráfica.',
    '交點的 x 座標超出目前圖窗範圍。',
    '交点の x は現在表示できる範囲の外です。',
    '교점의 x좌표가 현재 그래프 범위 밖에 있습니다.',
  ),
  '第一条线经过原点，非零 x 的 y/x 都等于斜率。': translations(
    'The first line passes through the origin. For every nonzero x, y/x equals its slope.',
    'La primera recta pasa por el origen. Para cada x distinto de cero, y/x es igual a su pendiente.',
    '第一條直線經過原點，非零 x 的 y/x 都等於斜率。',
    '1 本目の直線は原点を通ります。x が 0 以外なら y/x は傾きと等しくなります。',
    '첫 번째 직선은 원점을 지납니다. 0이 아닌 모든 x에서 y/x는 기울기와 같습니다.',
  ),
  '按比例系数须非零的一般课本定义，第一条线不表示正比例关系。': translations(
    'The first line does not represent direct proportion under the textbook definition that requires a nonzero constant of proportionality.',
    'La primera recta queda fuera de la definición escolar de proporcionalidad directa, que exige una constante distinta de cero.',
    '依課本常用的定義，比例常數須非零，所以第一條直線不表示正比例。',
    '比例定数は 0 以外とする教科書の定義では、1 本目の直線は比例を表しません。',
    '비례 상수가 0이 아니어야 한다는 교과서 정의에 따르면 첫 번째 직선은 정비례를 나타내지 않습니다.',
  ),
  '第二条线也符合正比例关系。': translations(
    'The second line also represents direct proportion.',
    'La segunda recta también representa una proporcionalidad directa.',
    '第二條直線也符合正比例關係。',
    '2 本目の直線も比例を表します。',
    '두 번째 직선도 정비례를 나타냅니다.',
  ),
  '第二条线不是正比例关系。': translations(
    'The second line does not represent direct proportion.',
    'La segunda recta queda fuera de la proporcionalidad directa.',
    '第二條直線不表示正比例關係。',
    '2 本目の直線は比例を表しません。',
    '두 번째 직선은 정비례를 나타내지 않습니다.',
  ),
  '数值可以计算，当前图窗无法显示该状态。': translations(
    'The value is available as a calculation. This graph window cannot display it.',
    'El valor se puede calcular. La ventana actual de la gráfica no lo muestra.',
    '數值可以計算，目前的圖窗無法顯示這個位置。',
    '数値は計算できます。現在のグラフの表示範囲には入りません。',
    '값은 계산할 수 있습니다. 현재 그래프 범위에서는 표시할 수 없습니다.',
  ),
};

const number = '([+-]?(?:\\d+(?:\\.\\d+)?)(?:e[+-]?\\d+)?)';
const numberPattern = (parts) => new RegExp('^' + parts.join(number) + '$', 'u');

function mathLineFact(direction, magnitude, intercept) {
  if (direction === '保持不变' && magnitude === undefined) {
    return translations(
      `Each time x increases by 1, y stays the same. At x=0, y=${intercept}.`,
      `Cada vez que x aumenta en 1, y se mantiene igual. En x=0, y=${intercept}.`,
      `x 每增加 1，y 保持不變。當 x=0 時，y=${intercept}。`,
      `x が 1 増えても y は変わりません。x=0 のとき y=${intercept} です。`,
      `x가 1 늘어나도 y는 그대로입니다. x=0일 때 y=${intercept}입니다.`,
    );
  }
  if (direction === '保持不变' || magnitude === undefined) return;
  const rising = direction === '上升';
  return translations(
    `Each time x increases by 1, y ${rising ? 'rises' : 'falls'} by ${magnitude}. At x=0, y=${intercept}.`,
    `Cada vez que x aumenta en 1, y ${rising ? 'sube' : 'baja'} ${magnitude}. En x=0, y=${intercept}.`,
    `x 每增加 1，y ${rising ? '上升' : '下降'} ${magnitude}。當 x=0 時，y=${intercept}。`,
    `x が 1 増えると y は ${magnitude} ${rising ? '増え' : '減り'}ます。x=0 のとき y=${intercept} です。`,
    `x가 1 늘어날 때마다 y는 ${magnitude}만큼 ${rising ? '증가' : '감소'}합니다. x=0일 때 y=${intercept}입니다.`,
  );
}

const money = '([$€£][0-9]+(?:\\.[0-9]+)?(?:e[+-]?\\d+)?)';
const mathTemplates = [
  [
    numberPattern(['那一轮的 m=', '，b=', '，x=', '，所以 y=', '。']),
    (slope, intercept, x, y) => translations(
      'In that calculation, m=' + slope + ', b=' + intercept + ', and x=' + x + ', so y=' + y + '.',
      'En ese cálculo, m=' + slope + ', b=' + intercept + ' y x=' + x + ', así que y=' + y + '.',
      '那一輪的 m=' + slope + '，b=' + intercept + '，x=' + x + '，所以 y=' + y + '。',
      'その計算では m=' + slope + '、b=' + intercept + '、x=' + x + ' なので、y=' + y + ' です。',
      '그 계산에서는 m=' + slope + ', b=' + intercept + ', x=' + x + '이므로 y=' + y + '입니다.',
    ),
  ],
  [
    new RegExp('^已知 (\\d+) 件共 ' + money + '。每件单价是 ' + money + ' ÷ (\\d+) = ' + money + '。$', 'u'),
    (quantity, cost, divided, divisor, per) => translations(
      `${quantity} items cost ${cost}. The unit price is ${divided} ÷ ${divisor} = ${per}.`,
      `${quantity} artículos cuestan ${cost}. El precio unitario es ${divided} ÷ ${divisor} = ${per}.`,
      `${quantity} 件共 ${cost}。每件單價是 ${divided} ÷ ${divisor} = ${per}。`,
      `${quantity} 個で ${cost} です。1 個あたりは ${divided} ÷ ${divisor} = ${per} です。`,
      `${quantity}개의 가격은 ${cost}입니다. 개당 가격은 ${divided} ÷ ${divisor} = ${per}입니다.`,
    ),
  ],
  [
    new RegExp('^每件单价 ' + money + '，数量 (\\d+)，总价 ' + money + '。$', 'u'),
    (per, quantity, total) => translations(
      `At ${per} per item, ${quantity} items cost ${total}.`,
      `A ${per} por artículo, ${quantity} artículos cuestan ${total}.`,
      `每件 ${per}，${quantity} 件共 ${total}。`,
      `1 個あたり ${per} なので、${quantity} 個で ${total} です。`,
      `개당 ${per}이므로 ${quantity}개의 총금액은 ${total}입니다.`,
    ),
  ],
  [
    new RegExp('^在 x=' + number + ' 时，第二条线 y=' + number + '。(两条线的 y 相同。|两条线的 y 不同，这个 x 不是交点的横坐标。)$', 'u'),
    (x, y, conclusion) => {
      const same = conclusion === '两条线的 y 相同。';
      return translations(
        `At x=${x}, the second line gives y=${y}. ${same ? 'The two y-values agree.' : 'The values differ, so this x cannot give an intersection.'}`,
        `En x=${x}, la segunda recta da y=${y}. ${same ? 'Los dos valores de y coinciden.' : 'Los valores difieren. Este x no puede ser el de una intersección.'}`,
        `當 x=${x} 時，第二條線的 y=${y}。${same ? '兩條線的 y 相同。' : '兩條線的 y 不同。這個 x 無法形成交點。'}`,
        `x=${x} のとき、2 本目の直線では y=${y} です。${same ? '2 つの y は同じです。' : 'y の値が違うので、この x は交点の x 座標になりません。'}`,
        `x=${x}에서 두 번째 직선의 값은 y=${y}입니다. ${same ? '두 y 값이 같습니다.' : '값이 다르므로 이 x는 교점의 x 좌표가 될 수 없습니다.'}`,
      );
    },
  ],
  [
    new RegExp('^x 每增加 1，y (上升|下降|保持不变)(?: ' + number + ')?；x=0 时 y=' + number + '。$', 'u'),
    mathLineFact,
  ],
  [
    numberPattern(['当 x=', ' 时，把它代入 y=mx\\+b，得 y=', '。']),
    (x, y) => translations(
      `At x=${x}, substitute into y=mx+b to get y=${y}.`,
      `Sustituye x=${x} en y=mx+b para obtener y=${y}.`,
      `當 x=${x} 時，代入 y=mx+b 得到 y=${y}。`,
      `x=${x} を y=mx+b に入れると y=${y} です。`,
      `x=${x}를 y=mx+b에 넣으면 y=${y}입니다.`,
    ),
  ],
  [
    numberPattern(['令两个 y 相等，解得 x=', '。代回其中任意一式，交点为 \\(', ', ', '\\)。']),
    (x, meetX, meetY) => translations(
      `Set the two values of y equal to get x=${x}. Substitute into either expression to find the intersection (${meetX}, ${meetY}).`,
      `Iguala los dos valores de y para obtener x=${x}. Sustituye el valor en cualquiera de las expresiones para encontrar la intersección (${meetX}, ${meetY}).`,
      `令兩個 y 相等，解出 x=${x}。代回任一式，求得交點 (${meetX}, ${meetY})。`,
      `2 つの y を等しいと置くと x=${x} です。どちらかの式に代入すると交点は (${meetX}, ${meetY}) です。`,
      `두 y를 같다고 놓으면 x=${x}입니다. 어느 한 식에 넣으면 교점은 (${meetX}, ${meetY})입니다.`,
    ),
  ],
  [
    numberPattern(['纵坐标变化为 ', '，横坐标变化为 ', '，两者相除得斜率。']),
    (dy, dx) => translations(
      `The change in y is ${dy} and the change in x is ${dx}. Divide the change in y by the change in x to find the slope.`,
      `El cambio en y es ${dy} y el cambio en x es ${dx}. Divide el cambio en y entre el cambio en x para obtener la pendiente.`,
      `縱座標變化為 ${dy}，橫座標變化為 ${dx}。用縱座標變化除以橫座標變化即可求出斜率。`,
      `y の変化量は ${dy}、x の変化量は ${dx} です。y の変化量を x の変化量で割ると傾きが出ます。`,
      `y 변화량은 ${dy}, x 변화량은 ${dx}입니다. y 변화량을 x 변화량으로 나누면 기울기가 됩니다.`,
    ),
  ],
  [
    new RegExp('^图上标记从 x=' + number + ' 移到 x=' + number + '(?:，播放时长 ' + number + ' 秒)?。$', 'u'),
    (from, to, seconds) => translations(
      `The marker moves from x=${from} to x=${to}.` + (seconds ? ` Playback takes ${seconds} s.` : ''),
      `El marcador se mueve de x=${from} a x=${to}.` + (seconds ? ` La reproducción dura ${seconds} s.` : ''),
      `圖上標記從 x=${from} 移到 x=${to}。` + (seconds ? `播放時間為 ${seconds} 秒。` : ''),
      `マーカーは x=${from} から x=${to} に移動します。` + (seconds ? `再生時間は ${seconds} 秒です。` : ''),
      `그래프의 표시는 x=${from}에서 x=${to}로 이동합니다.` + (seconds ? ` 재생 시간은 ${seconds}초입니다.` : ''),
    ),
  ],
];

const reviewedSources = new Set(['lesson', 'verified', 'model']);
const mathSource = /^math\.(?:linear|proportion|intersection)$/u;

function sourcePart(block, reference, sourceLocale) {
  // Reuse the reviewers' language boundaries. The stored Simplified source stays verbatim.
  const target = /^(?:en|ja)(?:-|$)/u;
  if (reference?.text === block && target.test(reference.lang ?? '')) {
    return { text: block, lang: reference.lang };
  }
  const ranges = [];
  for (const { text, lang, learnerData } of reference?.runs ?? []) {
    if ((!learnerData && !target.test(lang ?? '')) || !text) continue;
    let start = block.indexOf(text);
    while (start >= 0 && ranges.some((range) => start < range.end && start + text.length > range.start)) {
      start = block.indexOf(text, start + text.length);
    }
    if (start >= 0) ranges.push({ start, end: start + text.length, run: { text, lang, learnerData } });
  }
  const part = { text: block, lang: sourceLocale };
  if (!ranges.length) return part;
  const runs = [];
  let cursor = 0;
  for (const { start, end, run } of ranges.sort((a, b) => a.start - b.start)) {
    if (cursor < start) runs.push({ text: block.slice(cursor, start) });
    runs.push(run);
    cursor = end;
  }
  if (cursor < block.length) runs.push({ text: block.slice(cursor) });
  return { ...part, runs };
}

function matchMathText(block, language) {
  if (Object.hasOwn(mathCopy, block)) return mathCopy[block][language];
  for (const [pattern, translate] of mathTemplates) {
    const match = pattern.exec(block);
    if (match) return translate(...match.slice(1))?.[language];
  }
}

export function localizeLessonTurn(message, language) {
  if (message?.role !== 'assistant' || !reviewedSources.has(message.source) || typeof message.text !== 'string') return message;
  const sourceLocale = 'zh-Hans';
  const evidenceId = message.evidence?.find(({ id }) => typeof id === 'string')?.id ?? '';
  const subject = evidenceId.split('.')[0];
  const referenceLanguage = language === sourceLocale ? 'es' : language;
  let hasLegacyProse = false;
  const parts = message.text.split(/\n\s*\n/u).map((block) => {
    const localized = mathSource.test(evidenceId) ? matchMathText(block, referenceLanguage) :
      ['physics', 'chemistry'].includes(subject) ? localizeStemBlock(evidenceId, block, referenceLanguage) :
        subject === 'science' ? localizeScienceBlock(evidenceId, block, referenceLanguage) :
          localizeLanguageBlock(evidenceId, block, referenceLanguage);
    if (language === sourceLocale) return sourcePart(block, localized, sourceLocale);
    if (typeof localized === 'string') return { text: localized, lang: language };
    if (localized?.text) return { ...localized, lang: localized.lang ?? language };
    hasLegacyProse = true;
    return { text: block, lang: sourceLocale };
  });
  return {
    ...message,
    text: parts.map(({ text }) => text).join('\n\n'),
    parts,
    sourceLocale,
    displayLocale: hasLegacyProse ? sourceLocale : language,
    hasLegacyProse,
  };
}
