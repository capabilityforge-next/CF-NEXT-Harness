// These translations use reviewed lesson statements and slots filled by the verified solver.
function translations(en, es, traditional, ja, ko) {
  return { en, es, 'zh-Hant': traditional, ja, ko };
}

const directionCopy = translations(
  'The vehicle reversed direction. Both legs count toward the total distance. The sign of each displacement tells you its direction.',
  'El vehículo cambió de sentido. Ambos tramos cuentan para la distancia total. El signo de cada desplazamiento indica su sentido.',
  '車輛改變了方向。每段長度都計入總路程，位移的正負號表示方向。',
  '車は進む向きを変えました。どちらの区間の長さも総移動距離に含まれます。変位の符号は進む向きを表します。',
  '차량이 방향을 바꾸었습니다. 두 구간의 길이가 모두 총 이동 거리에 포함됩니다. 각 변위의 부호는 방향을 나타냅니다.',
);

const physicsCopy = {
  '先看每秒走多远，再看一共走了多少秒。': translations(
    'Find the distance traveled in one second. Then count how many seconds the motion lasts.',
    'Fíjate en la distancia recorrida en un segundo. Luego cuenta cuántos segundos dura el movimiento.',
    '先看每秒走多遠，再看一共走了多少秒。',
    '1 秒で進む距離を確認し、何秒間進むかを考えましょう。',
    '1초에 얼마나 가는지 확인한 다음, 몇 초 동안 움직이는지 보세요.',
  ),
  '速率表示单位时间内走过的长度。整段速率恒定时，路程等于速率乘时间，只需要速率大小和经过的时间。': translations(
    'Speed is distance traveled per unit of time. When speed stays constant, multiply it by the elapsed time to find the distance.',
    'La rapidez indica la distancia recorrida por unidad de tiempo. Si se mantiene constante, multiplícala por el tiempo transcurrido para hallar la distancia.',
    '速率表示單位時間內走過的長度。整段速率恆定時，將速率乘以經過的時間即可求出路程。',
    '速さは単位時間あたりに進む距離です。速さが一定なら、経過時間を掛けると移動距離が求まります。',
    '속력은 단위 시간당 이동 거리입니다. 속력이 일정하면 속력에 경과 시간을 곱해 이동 거리를 구할 수 있습니다.',
  ),
  '把目标位置代入匀速位置式，再用它与起点的位置差求时间。': translations(
    'Use the target position in the constant-velocity equation. Work from its difference from the starting position to find the time.',
    'Sustituye la posición objetivo en la ecuación de velocidad constante. Usa la diferencia entre esa posición y la inicial para hallar el tiempo.',
    '將目標位置代入等速運動的位置式，再用它與起點的位置差求時間。',
    '等速運動の位置の式に目標位置を入れ、出発位置との差を使って時刻を求めましょう。',
    '등속 운동의 위치 식에 목표 위치를 대입하세요. 출발 위치와의 차이로 시각을 구하세요.',
  ),
  '速度不为零时，令 x 等于目标位置，用 t=(x−x₀)/v 求出时刻，再核对它是否在这段运动的时间内。': translations(
    'For nonzero velocity, set x to the target position and solve t=(x−x₀)/v. Then check whether that time falls within the given motion interval.',
    'Con velocidad distinta de cero, usa la posición objetivo como x y calcula t=(x−x₀)/v. Comprueba si ese instante cae dentro del intervalo del movimiento.',
    '速度不為零時，令 x 等於目標位置，用 t=(x−x₀)/v 求時刻，再確認它是否在這段運動期間內。',
    '速度が 0 でなければ、x に目標位置を入れ、t=(x−x₀)/v で時刻を求めます。その時刻が運動の時間内かを確認しましょう。',
    '속도가 0이 아니면 x에 목표 위치를 넣고 t=(x−x₀)/v로 시각을 구합니다. 그 시각이 주어진 운동 구간에 있는지 확인하세요.',
  ),
  '先确定速度的方向和正负号。用带符号的速度乘时间求位移，再和起点位置合起来。': translations(
    'Use the direction of motion to find the sign of the velocity. Multiply signed velocity by time for displacement, then add the starting position.',
    'Usa el sentido del movimiento para determinar el signo de la velocidad. Multiplica la velocidad con signo por el tiempo para hallar el desplazamiento y súmalo a la posición inicial.',
    '用運動方向判斷速度的正負號。將帶正負號的速度乘以時間求位移，再加上起點位置。',
    '進む向きから速度の符号を決めます。符号付きの速度に時間を掛けて変位を求め、出発位置に足します。',
    '움직이는 방향으로 속도의 부호를 정하세요. 부호가 있는 속도에 시간을 곱해 변위를 구한 뒤 출발 위치에 더하세요.',
  ),
  '取向右为正，向左运动时速度为负。': translations(
    'Take right as positive. Moving left gives a negative velocity.', 'Toma la derecha como sentido positivo. Moverse hacia la izquierda da una velocidad negativa.',
    '取向右為正。向左移動時速度為負。', '右向きを正とします。左向きに進むと速度は負です。', '오른쪽을 양의 방향으로 정합니다. 왼쪽으로 움직이면 속도는 음수입니다.',
  ),
  '按通常约定取向右为正，向左运动时速度为负。': translations(
    'Using the usual convention that right is positive, moving left gives a negative velocity.',
    'Con la convención habitual de tomar la derecha como positiva, moverse hacia la izquierda da una velocidad negativa.',
    '按通常的約定取向右為正。向左移動時速度為負。', '通常の約束どおり右向きを正とすると、左へ進むときの速度は負になります。',
    '일반적인 약속에 따라 오른쪽을 양의 방향으로 정합니다. 왼쪽으로 움직이면 속도는 음수입니다.',
  ),
  '取向左为正，向右运动时速度为负。': translations(
    'Take left as positive. Moving right gives a negative velocity.', 'Toma la izquierda como sentido positivo. Moverse hacia la derecha da una velocidad negativa.',
    '取向左為正。向右移動時速度為負。', '左向きを正とします。右向きに進むと速度は負です。', '왼쪽을 양의 방향으로 정합니다. 오른쪽으로 움직이면 속도는 음수입니다.',
  ),
  '比较两段的方向。分别想想什么时候要保留正负号，什么时候只计算各段的长度。': translations(
    'Compare the directions of the two legs. Decide when to keep each sign and when to use each length.',
    'Compara el sentido de los dos tramos. Decide cuándo conservar el signo y cuándo usar solo la longitud.',
    '比較兩段的方向。想想何時要保留正負號，何時要用各段的長度。',
    '2 つの区間で進む向きを比べます。符号を残す場合と、長さだけを使う場合を考えましょう。',
    '두 구간의 방향을 비교하세요. 부호를 유지할 때와 구간의 길이만 사용할 때를 생각하세요.',
  ),
  '沿直线运动时，位移按方向带正负号相加。路程把每段实际走过的长度相加。': translations(
    'Along a straight line, add each signed change in position to find displacement. Add the lengths of the legs to find distance traveled.',
    'En línea recta, suma los cambios de posición con sus signos para hallar el desplazamiento. Suma las longitudes de los tramos para hallar la distancia recorrida.',
    '沿直線移動時，各段的位置變化保留正負號後相加，得出位移。各段長度相加，得出路程。',
    '直線上の変位は、区間ごとの位置の変化を符号付きで足して求めます。移動距離は、区間ごとの長さを足して求めます。',
    '직선에서 변위를 구하려면 각 구간의 위치 변화량을 부호와 함께 더하세요. 이동 거리는 각 구간의 길이를 더해 구합니다.',
  ),
  '总位移为零只说明起点和终点相同。没有移动时路程也是零，往返时仍累计走过的长度。': translations(
    'Zero displacement means the start and finish coincide. Standing still gives zero distance. Going out and back still adds distance.',
    'Un desplazamiento de cero significa que el punto inicial y el final coinciden. Sin movimiento, la distancia recorrida es cero. Un viaje de ida y vuelta sí acumula distancia.',
    '總位移為零表示起點與終點相同。原地不動時路程也為零。往返仍會累計走過的長度。',
    '総変位が 0 なら出発点と終点は同じです。動いていなければ移動距離も 0 です。往復した場合は進んだ分だけ移動距離が増えます。',
    '총 변위가 0이면 출발점과 도착점이 같습니다. 움직이지 않으면 이동 거리도 0입니다. 왕복한 경우에는 이동한 길이가 합산됩니다.',
  ),
  '第一步先找起点和正方向，再看每秒位置往哪一边变化。': translations(
    'Start with the initial position and the positive direction. Which way does the position change each second?',
    'Empieza por la posición inicial y el sentido positivo. ¿En qué sentido cambia la posición cada segundo?',
    '先找出起點並確認正方向。每過一秒，位置會往哪一邊改變？',
    'まず出発位置と正の向きを確かめます。1 秒ごとに位置はどちらに変わるでしょうか。',
    '출발 위치와 양의 방향을 먼저 확인하세요. 매초 위치는 어느 쪽으로 바뀌나요?',
  ),
  '先选两个不同时刻，比较横轴的时间差和纵轴的位置差。': translations(
    'Choose two different times. Compare the time change on the horizontal axis and the position change on the vertical axis.',
    'Elige dos instantes distintos. Compara el intervalo de tiempo en el eje horizontal y el cambio de posición en el eje vertical.',
    '先選兩個不同時刻，再比較橫軸的時間差與縱軸的位置差。',
    '異なる 2 つの時刻を選びます。横軸の時刻の差と縦軸の位置の差を比べましょう。',
    '서로 다른 두 시각을 고르세요. 가로축의 시간 변화량과 세로축의 위치 변화량을 비교하세요.',
  ),
  '分别回答「终点相对起点在哪边」和「车一共走了多长」。': translations(
    'Ask two separate questions. Which side of the starting point did the vehicle end on? How far did it travel along its path?',
    'Contesta dos preguntas por separado. ¿A qué lado del punto de partida quedó el vehículo? ¿Qué longitud recorrió en total?',
    '分開回答兩個問題。終點在起點的哪一邊？車子一路走過的長度是多少？',
    '車の終点が出発点のどちら側にあるかと、どれだけの長さを進んだかを、それぞれ考えましょう。',
    '두 가지를 따로 생각하세요. 도착점이 출발점의 어느 쪽에 있나요? 차량이 움직인 길이는 얼마인가요?',
  ),
  '先确定哪个方向为正。每过一秒，位置按同样的量变化。把这段变化加到起点上。': translations(
    'Choose a direction to be positive. Position changes by the same amount each second. Add the change over the whole interval to the starting position.',
    'Elige un sentido positivo. Cada segundo cambia la posición en la misma cantidad. Suma el cambio de todo el intervalo a la posición inicial.',
    '先選定正方向。每過一秒，位置都改變相同的量。把整段時間的位置變化加到起點座標上。',
    'どちらを正の向きにするか決めます。位置は 1 秒ごとに同じ量だけ変わります。区間全体の変化を出発位置に足します。',
    '어느 쪽을 양의 방향으로 할지 정합니다. 위치는 매초 같은 양만큼 바뀝니다. 구간 전체의 변화량을 출발 위치에 더합니다.',
  ),
  '在选定正方向的一维坐标上，恒定速度给出位移 Δx=vt，位置为 x=x₀+vt。负速度表示朝负方向运动。': translations(
    'Along a line with a chosen positive direction, displacement at constant velocity is Δx=vt and position is x=x₀+vt. A negative velocity means motion in the negative direction.',
    'En una recta con un sentido positivo elegido, el desplazamiento a velocidad constante es Δx=vt y la posición es x=x₀+vt. Una velocidad negativa indica movimiento en el sentido negativo.',
    '在已選定正方向的一維座標上，等速度運動的位移是 Δx=vt，位置是 x=x₀+vt。速度為負表示朝負方向移動。',
    '正の向きを決めた直線上では、等速運動の変位は Δx=vt、位置は x=x₀+vt です。速度が負なら負の向きに進みます。',
    '양의 방향을 정한 직선 위에서 등속 운동의 변위는 Δx=vt이고 위치는 x=x₀+vt입니다. 속도가 음수이면 음의 방향으로 움직입니다.',
  ),
  '位置—时间图的斜率等于单位时间的位置变化。取两个不同时刻，用位置差除以时间差。只知道两点时需要匀速假设才能外推。': translations(
    'The slope of a position–time graph is the change in position per unit of time. Choose two different times and divide the position change by the elapsed time. To use those two points to predict positions outside the interval, assume constant velocity.',
    'La pendiente de la gráfica posición-tiempo es el cambio de posición por unidad de tiempo. Toma dos instantes distintos y divide el cambio de posición entre el tiempo transcurrido. Para predecir posiciones fuera del intervalo con esos dos puntos, supone que la velocidad es constante.',
    '位置－時間圖的斜率等於單位時間的位置變化。取兩個不同時刻，用位置差除以時間差。要用這兩點推算區間外的位置，需要假設速度固定。',
    '位置と時刻のグラフの傾きは、単位時間あたりの位置の変化です。異なる 2 つの時刻を選び、位置の差を経過時間で割ります。その 2 点から区間外の位置を求めるには、等速運動と仮定します。',
    '위치-시간 그래프의 기울기는 단위 시간당 위치 변화량입니다. 서로 다른 두 시각을 골라 위치 차이를 경과 시간으로 나눕니다. 두 점을 이용해 구간 밖의 위치를 추정하려면 등속 운동이라고 가정합니다.',
  ),
  '位移是终点位置减起点位置，可以为负。路程是实际经过的长度。在一次匀速且不掉头的运动中，路程等于位移的绝对值。': translations(
    'Displacement is final position minus starting position and can be negative. Distance is the total length traveled. For constant-velocity motion in one direction, distance equals the absolute value of displacement.',
    'El desplazamiento es la posición final menos la inicial y puede ser negativo. La distancia recorrida es la longitud de la trayectoria. En un movimiento a velocidad constante en un solo sentido, esa distancia equivale al valor absoluto del desplazamiento.',
    '位移是終點位置減去起點位置，可以是負數。路程是實際經過的長度。沿同一方向等速度運動時，路程等於位移的絕對值。',
    '変位は終点の位置から出発位置を引いた値で、負になることもあります。移動距離は実際に進んだ道のりの長さです。向きを変えない等速運動では、移動距離は変位の絶対値です。',
    '변위는 도착 위치에서 출발 위치를 뺀 값이며 음수일 수 있습니다. 이동 거리는 실제로 움직인 길이입니다. 한 방향으로 등속 운동을 하면 이동 거리는 변위의 절댓값과 같습니다.',
  ),
  '每一段先算带方向的位移。分别比较「带符号相加」和「先取每段的长度再相加」。': translations(
    'Work out the signed displacement for each leg. Compare adding the signed values with adding the length of each leg.',
    'Calcula el desplazamiento con signo de cada tramo. Compara la suma con sus signos y la suma de las longitudes de los tramos.',
    '先算每段帶正負號的位移，比較「保留正負號相加」和「取每段長度再相加」的結果。',
    'まず区間ごとに符号付きの変位を求めます。符号を含めて足す場合と、各区間の長さを足す場合を比べましょう。',
    '각 구간의 변위를 부호까지 구하세요. 부호가 있는 값을 더한 결과와 각 구간의 길이를 더한 결과를 비교하세요.',
  ),
  '分段匀速时，每段位移 = 该段速度 × 该段用时。总位移要带符号相加；总路程要先分别取绝对值再相加。': translations(
    'On each constant-velocity leg, displacement = velocity × time. Add the signed displacements for total displacement. Add their absolute values for total distance.',
    'Para cada tramo de velocidad constante, el desplazamiento = velocidad × tiempo. Suma los desplazamientos con sus signos para obtener el desplazamiento total. Suma sus valores absolutos para obtener la distancia total.',
    '每一段等速度運動的位移 = 該段速度 × 該段時間。保留各段位移的正負號相加，得到總位移。各段位移先取絕對值再相加，得到總路程。',
    '区間ごとの等速運動では、変位 = 速度 × 時間です。総変位は符号を含めて足します。総移動距離は各区間の変位の絶対値を足します。',
    '구간마다 등속 운동을 할 때 변위 = 속도 × 시간입니다. 전체 변위는 각 변위를 부호 그대로 더합니다. 총 이동 거리는 각 변위의 절댓값을 더합니다.',
  ),
  '车改变了方向。第二段的长度仍计入路程，它的负号只表示方向。': directionCopy,
  '车改变了方向。每段长度都计入总路程，位移的正负号表示方向。': directionCopy,
  '以下图形使用自编匀速示例。': translations(
    'This graph uses a constant-velocity example written for this lesson.',
    'La gráfica usa un ejemplo de velocidad constante creado para esta lección.',
    '此圖使用為本課撰寫的等速度運動例子。',
    'このグラフは教材用に作成した等速運動の例を使っています。',
    '이 그래프는 수업을 위해 만든 등속 운동 예시를 사용합니다.',
  ),
  '这组数值超过当前图板范围，文字计算仍可核对。': translations(
    'These values are beyond the current graph range. You can still check the calculation in the explanation.',
    'Estos valores quedan fuera del rango actual de la gráfica. Puedes comprobar el cálculo en la explicación.',
    '這組數值超出目前圖示的範圍。仍可核對文字中的計算。',
    'この値は現在のグラフに表示できる範囲を超えています。計算は解説で確認できます。',
    '이 값은 현재 그래프에 표시할 수 있는 범위를 벗어납니다. 계산은 해설에서 확인할 수 있습니다.',
  ),
};

const number = '([+-]?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?)';
const numberPattern = (parts) => new RegExp('^' + parts.join(number) + '$', 'u');

const compass = {
  东: translations('east', 'este', '東', '東', '동쪽'), 西: translations('west', 'oeste', '西', '西', '서쪽'),
  南: translations('south', 'sur', '南', '南', '남쪽'), 北: translations('north', 'norte', '北', '北', '북쪽'),
};

const physicsTemplates = [
  [
    numberPattern(['路程 = ', ' m/s × ', ' s = ', ' m。']),
    (speed, time, distance) => translations(
      'Distance = ' + speed + ' m/s × ' + time + ' s = ' + distance + ' m.',
      'Distancia = ' + speed + ' m/s × ' + time + ' s = ' + distance + ' m.',
      '路程 = ' + speed + ' m/s × ' + time + ' s = ' + distance + ' m。',
      '移動距離 = ' + speed + ' m/s × ' + time + ' s = ' + distance + ' m。',
      '이동 거리 = ' + speed + ' m/s × ' + time + ' s = ' + distance + ' m.',
    ),
  ],
  [
    numberPattern(['速度为 0，物体始终位于 x=', ' m。']),
    (position) => translations(
      'The velocity is 0, so the object stays at x=' + position + ' m.',
      'La velocidad es 0. El objeto permanece en x=' + position + ' m.',
      '速度為 0，物體始終位於 x=' + position + ' m。',
      '速度は 0 なので、物体は x=' + position + ' m にとどまります。',
      '속도가 0이므로 물체는 x=' + position + ' m에 머뭅니다.',
    ),
  ],
  [
    numberPattern(['从 t=0 到 t=', ' s，物体没有到达 x=', ' m。']),
    (time, position) => translations(
      'From t=0 to t=' + time + ' s, the object does not reach x=' + position + ' m.',
      'Entre t=0 y t=' + time + ' s, el objeto no llega a x=' + position + ' m.',
      '從 t=0 到 t=' + time + ' s，物體沒有到達 x=' + position + ' m。',
      't=0 から t=' + time + ' s までに、物体は x=' + position + ' m に達しません。',
      't=0부터 t=' + time + ' s까지 물체는 x=' + position + ' m에 도달하지 않습니다.',
    ),
  ],
  [
    numberPattern(['令 x=', ' m，得到 t=\\(', ' − \\(', '\\)\\)/\\(', '\\)=', ' s。']),
    (position, target, origin, velocity, time) => {
      const result = 't=(' + target + ' − (' + origin + '))/(' + velocity + ')=' + time + ' s';
      return translations(
        'Set x=' + position + ' m to find ' + result + '.',
        'Al sustituir x=' + position + ' m se obtiene ' + result + '.',
        '令 x=' + position + ' m，得到 ' + result + '。',
        'x=' + position + ' m とおくと、' + result + ' です。',
        'x=' + position + ' m를 대입하면 ' + result + '입니다.',
      );
    },
  ],
  [
    /^取([东南西北])向为正。向([东南西北])运动时速度为负。$/u,
    (positive, negative) => {
      const first = compass[positive];
      const other = compass[negative];
      return translations(
        'Take ' + first.en + ' as positive. Motion toward the ' + other.en + ' has negative velocity.',
        'Toma el ' + first.es + ' como sentido positivo. Si el objeto se mueve hacia el ' + other.es + ', su velocidad es negativa.',
        '取' + first['zh-Hant'] + '向為正。向' + other['zh-Hant'] + '移動時，速度為負。',
        first.ja + '向きを正とします。' + other.ja + 'へ進むと速度は負になります。',
        first.ko + '을 양의 방향으로 정합니다. ' + other.ko + '으로 이동할 때 속도는 음수입니다.',
      );
    },
  ],
  [
    new RegExp('^取([东南西北])向为正。两段位移是 ' + number + ' m、' + number + ' m。$', 'u'),
    (direction, first, second) => {
      const name = compass[direction];
      return translations(
        `Take ${name.en} as positive. The displacements are ${first} m and ${second} m.`,
        `Toma el ${name.es} como sentido positivo. Los desplazamientos son ${first} m y ${second} m.`,
        `取${name['zh-Hant']}向為正。兩段位移是 ${first} m、${second} m。`,
        `${name.ja}向きを正とします。2 区間の変位は ${first} m と ${second} m です。`,
        `${name.ko}을 양의 방향으로 정합니다. 두 구간의 변위는 ${first} m와 ${second} m입니다.`,
      );
    },
  ],
  [
    numberPattern(['总位移 ', ' m，总路程 ', ' m。']),
    (displacement, distance) => translations(
      `Total displacement is ${displacement} m. Total distance is ${distance} m.`,
      `El desplazamiento total es ${displacement} m. La distancia total es ${distance} m.`,
      `總位移 ${displacement} m，總路程 ${distance} m。`,
      `総変位は ${displacement} m、総移動距離は ${distance} m です。`,
      `총 변위는 ${displacement} m이고, 총 이동 거리는 ${distance} m입니다.`,
    ),
  ],
  [
    numberPattern(['起点 x₀=', ' m，速度 v=', ' m/s；', ' s 后的位置 x=', ' m。']),
    (origin, velocity, time, position) => translations(
      `Initial position x₀=${origin} m and velocity v=${velocity} m/s. After ${time} s, the position is x=${position} m.`,
      `Posición inicial x₀=${origin} m y velocidad v=${velocity} m/s. Al cabo de ${time} s, la posición es x=${position} m.`,
      `起點 x₀=${origin} m，速度 v=${velocity} m/s。經過 ${time} s，位置是 x=${position} m。`,
      `出発位置は x₀=${origin} m、速度は v=${velocity} m/s です。${time} s 後の位置は x=${position} m です。`,
      `출발 위치는 x₀=${origin} m, 속도는 v=${velocity} m/s입니다. ${time} s 후의 위치는 x=${position} m입니다.`,
    ),
  ],
  [
    numberPattern(['同一段时间的位移是 ', ' m，路程是 ', ' m。']),
    (displacement, distance) => translations(
      `Over that interval, the displacement is ${displacement} m and the distance traveled is ${distance} m.`,
      `Durante ese intervalo, el desplazamiento es ${displacement} m y la distancia recorrida es ${distance} m.`,
      `這段時間的位移是 ${displacement} m，路程是 ${distance} m。`,
      `この区間の変位は ${displacement} m、移動距離は ${distance} m です。`,
      `이 시간 동안 변위는 ${displacement} m, 이동 거리는 ${distance} m입니다.`,
    ),
  ],
  [
    numberPattern(['用位置变化 ', ' m 除以时间差 ', ' s，速度是 ', ' m/s。']),
    (displacement, interval, velocity) => translations(
      `Divide the position change of ${displacement} m by the elapsed time of ${interval} s. The velocity is ${velocity} m/s.`,
      `Divide el cambio de posición de ${displacement} m entre los ${interval} s transcurridos. La velocidad es ${velocity} m/s.`,
      `用位置變化 ${displacement} m 除以時間差 ${interval} s，得到速度 ${velocity} m/s。`,
      `位置の変化 ${displacement} m を経過時間 ${interval} s で割ります。速度は ${velocity} m/s です。`,
      `위치 변화 ${displacement} m를 경과 시간 ${interval} s로 나눕니다. 속도는 ${velocity} m/s입니다.`,
    ),
  ],
  [
    numberPattern(['第一段位移 ', ' m，第二段位移 ', ' m。']),
    (first, second) => translations(
      `The first leg’s displacement is ${first} m. The second leg’s displacement is ${second} m.`,
      `El desplazamiento del primer tramo es ${first} m. El del segundo tramo es ${second} m.`,
      `第一段的位移是 ${first} m，第二段的位移是 ${second} m。`,
      `第 1 区間の変位は ${first} m、第 2 区間の変位は ${second} m です。`,
      `첫 번째 구간의 변위는 ${first} m, 두 번째 구간의 변위는 ${second} m입니다.`,
    ),
  ],
  [
    numberPattern(['总位移 ', ' m，总路程 ', ' m。终点坐标 ', ' m。']),
    (displacement, distance, position) => translations(
      `Total displacement is ${displacement} m and total distance is ${distance} m. The final position is ${position} m.`,
      `El desplazamiento total es ${displacement} m y la distancia total es ${distance} m. La posición final es ${position} m.`,
      `總位移是 ${displacement} m，總路程是 ${distance} m。終點座標是 ${position} m。`,
      `総変位は ${displacement} m、総移動距離は ${distance} m です。終点の位置は ${position} m です。`,
      `전체 변위는 ${displacement} m, 총 이동 거리는 ${distance} m입니다. 최종 위치는 ${position} m입니다.`,
    ),
  ],
];

const chemistryCopy = {
  '下标描述一个粒子的组成，改下标会改变粒子。要配平这条反应，保留原化学式，只改它们前面的系数。': translations(
    'A subscript describes the makeup of one particle. Changing it gives a different particle. To balance this reaction, keep each formula and adjust only the coefficients in front.',
    'El subíndice describe la composición de una partícula. Cambiarlo da otra partícula. Para ajustar esta reacción, conserva las fórmulas y modifica solo los coeficientes que las preceden.',
    '下標描述一個粒子的組成。改下標會改變粒子。要配平這條反應，保留原化學式，只改前面的係數。',
    '下付き数字は粒子 1 個の組成を表します。変えると別の粒子になります。この反応式を釣り合わせるには、化学式を保ち、前に付く係数だけを調整します。',
    '아래 첨자는 입자 하나의 구성을 나타냅니다. 첨자를 바꾸면 다른 입자가 됩니다. 이 반응식을 맞추려면 화학식을 유지하고 앞의 계수만 조절하세요.',
  ),
  '两侧各类原子的总数同倍增加，方程式仍旧守恒。最小系数可约去共同因数。': translations(
    'The totals of each kind of atom increase by the same factor on both sides, so the equation stays balanced. Divide all coefficients by their common factor to get the smallest ratio.',
    'El total de cada tipo de átomo aumenta por el mismo factor en ambos lados. La ecuación queda ajustada. Divide los coeficientes por su factor común para hallar la proporción mínima.',
    '兩側各類原子的總數同倍增加，方程式維持平衡。係數約去公因數即可得到最小比。',
    '左右で各原子の合計が同じ倍率で増えるため、式は釣り合ったままです。係数を共通因数で割ると最小の比になります。',
    '양쪽의 각 원자 총수가 같은 배율로 늘어나므로 반응식은 균형을 유지합니다. 계수를 공약수로 나누면 가장 작은 비가 됩니다.',
  ),
  '挑一种元素，分别找它的下标和整个粒子的系数。两种数字各在数什么？': translations(
    'Choose an element. Find its subscript and the coefficient in front of the formula. What does each number count?',
    'Elige un elemento. Localiza su subíndice y el coeficiente delante de la fórmula. ¿Qué cuenta cada número?',
    '挑一種元素，分別找出它的下標與化學式前的係數。兩種數字各在數什麼？',
    '元素を 1 種類選び、その下付き数字と式の前にある係数を探します。それぞれ何を数えているでしょうか。',
    '원소 하나를 골라 아래 첨자와 화학식 앞의 계수를 찾으세요. 두 숫자는 각각 무엇을 세나요?',
  ),
  '先看一个粒子有几个这种原子。元素后没有下标时按 1 计，再乘粒子前面的系数。': translations(
    'Count the atoms of this element in one particle. When the element has no subscript, count 1. Multiply that count by the coefficient in front of the formula.',
    'Cuenta los átomos de ese elemento en una partícula. Si el elemento no tiene subíndice, cuenta 1. Multiplica ese número por el coeficiente que va delante de la fórmula.',
    '先數一個粒子含有幾個這種原子。元素後沒有下標時以 1 計，再乘以化學式前的係數。',
    '粒子 1 個にその元素の原子がいくつ含まれるか数えます。元素に下付き数字がなければ 1 個です。その数に式の前の係数を掛けます。',
    '입자 하나에 그 원소의 원자가 몇 개 들어 있는지 셉니다. 원소 뒤에 아래 첨자가 없으면 1개로 셉니다. 그 수를 화학식 앞의 계수와 곱합니다.',
  ),
  '选一种原子，逐边计算「下标×系数」后相加。只改该粒子的前置系数，再看其他原子会不会跟着变化。': translations(
    'Pick one kind of atom. On each side, multiply its subscript by the coefficient for each formula that contains it, then add those counts. Change a coefficient in front of the formula and check the other atoms again.',
    'Elige un tipo de átomo. En cada lado, multiplica su subíndice por el coeficiente de cada fórmula que lo contiene y suma esos productos. Cambia un coeficiente y vuelve a contar los demás átomos.',
    '選一種原子。在每一側，將含有它的各粒子式按「下標 × 係數」計算，再把數量加總。調整前置係數後，再核對其他原子。',
    '原子を 1 種類選びます。式の左右それぞれで、その原子を含む式の「下付き数字 × 係数」を合計します。式の前に置く係数を変え、ほかの原子を数え直しましょう。',
    '원자 한 종류를 고르세요. 식 양쪽에서 그 원자를 포함하는 각 화학식의 아래 첨자 × 계수를 계산해 각각 더하세요. 화학식 앞 계수를 바꾼 다음 다른 원자도 다시 세어 보세요.',
  ),
  '先给四项的前置系数各取一个名字，逐种列出前后相等的守恒关系，再找能同时满足它们的最小整数比例。': translations(
    'Name the four coefficients. Write one conservation equation per kind of atom, then find the smallest whole-number ratio that satisfies all of them.',
    'Asigna un nombre a cada uno de los cuatro coeficientes. Escribe una igualdad de conservación por cada tipo de átomo y busca la menor proporción de números enteros que cumpla todas.',
    '先為四個前置係數各取一個名字。逐種原子列出兩側數量相等的式子，再找出同時滿足所有等式的最小整數比例。',
    '4 つの係数それぞれに文字を割り当てます。原子の種類ごとに左右の数が等しい式を書き、すべてを満たす最小の整数比を探しましょう。',
    '네 계수에 각각 이름을 붙이세요. 원자 종류마다 양쪽 개수가 같다는 식을 적고, 모든 식을 만족하는 가장 작은 정수비를 찾으세요.',
  ),
  '同一种原子在反应前后总数相等。系数表示有多少个相同粒子。改变下标会改变化学式表示的粒子。': translations(
    'The total count of each kind of atom is the same before and after the reaction. A coefficient counts how many identical particles there are. Changing a subscript changes the particle represented by the formula.',
    'El número total de átomos de cada tipo es igual antes y después de la reacción. El coeficiente cuenta cuántas partículas iguales hay. Cambiar un subíndice cambia la partícula representada por la fórmula.',
    '同一種原子在反應前後的總數相等。係數表示有幾個相同粒子。更改下標會改變粒子式所表示的粒子。',
    'どの種類の原子も、反応の前後で合計は同じです。係数は同じ粒子の個数を表します。下付き数字を変えると、式の表す粒子が変わります。',
    '각 원자의 총수는 반응 전후에 같습니다. 계수는 같은 입자가 몇 개 있는지 나타냅니다. 아래 첨자를 바꾸면 화학식이 나타내는 입자가 달라집니다.',
  ),
  '配平给出最小的正整数计量比。逐种元素核对反应前后的原子总数，保持粒子式的下标不变。': translations(
    'Balancing uses the smallest positive whole-number ratio. Check the total atom count on both sides for each element. Keep the formula subscripts unchanged.',
    'Para ajustar la ecuación, utiliza la menor proporción de enteros positivos. Comprueba el número de átomos de cada elemento a ambos lados y conserva los subíndices de las fórmulas.',
    '配平使用最小的正整數計量比。逐一核對反應前後每種元素的原子總數，保留粒子式的下標。',
    '係数合わせでは最小の正の整数比を使います。元素ごとに反応前後の原子の合計を確かめ、式の下付き数字はそのままにします。',
    '반응식의 계수는 가장 작은 양의 정수비로 맞춥니다. 원소마다 반응 전후의 원자 총수를 확인하고 화학식의 아래 첨자는 그대로 둡니다.',
  ),
};

const element = '([A-Z][a-z]?)';
const formula = '(?:[A-Z][a-z]?[0-9₀-₉]*)+';
const term = '(?:[1-9][0-9]? )?' + formula;
const side = term + '(?: \\+ ' + term + '){0,3}';
const tallySide = '(?:0|[1-9]?[a-d])(?: \\+ (?:0|[1-9]?[a-d])){0,3}';
const conservationPattern = new RegExp('^' + element + '：(' + tallySide + ' = ' + tallySide + ')$', 'u');

function particleCount(count) {
  return {
    en: count === '1' ? 'particle' : 'particles',
    es: count === '1' ? 'partícula' : 'partículas',
  };
}

function atomCount(count) {
  return {
    en: count === '1' ? 'atom' : 'atoms',
    es: count === '1' ? 'átomo' : 'átomos',
  };
}

function preserveEquation(equation, status) {
  return status === '每种原子的总数前后相同' ? translations(
    `${equation}. Each kind of atom has the same total on both sides.`,
    `${equation}. El total de cada tipo de átomo es el mismo a ambos lados.`,
    `${equation}。每種原子的總數在兩側相同。`,
    `${equation}。どの種類の原子も、左右の合計が同じです。`,
    `${equation}. 각 종류의 원자 총수가 양쪽에서 같습니다.`,
  ) : translations(
    `${equation}. At least one kind of atom has different totals on the two sides.`,
    `${equation}. Al menos un tipo de átomo tiene totales distintos a ambos lados.`,
    `${equation}。至少有一種原子在兩側的總數不同。`,
    `${equation}。左右の合計が異なる原子が少なくとも 1 種類あります。`,
    `${equation}. 한 종류 이상의 원자 총수가 양쪽에서 다릅니다.`,
  );
}

function conservationCopy(relations) {
  const parsed = relations.split('；').map((part) => conservationPattern.exec(part));
  if (parsed.some((part) => !part)) return;
  const text = parsed.map(([, symbol, expression]) => symbol + ': ' + expression).join(', ');
  const cjkText = parsed.map(([, symbol, expression]) => symbol + '：' + expression).join('、');
  return translations(
    `Label the coefficients a, b, c, and d from left to right. Conservation gives ${text}.`,
    `Llama a, b, c y d a los coeficientes de izquierda a derecha. La conservación da ${text}.`,
    `從左到右將係數設為 a、b、c、d。原子守恆關係為 ${cjkText}。`,
    `左から係数を a、b、c、d とします。原子の保存から ${cjkText} が成り立ちます。`,
    `왼쪽부터 계수를 a, b, c, d로 놓습니다. 원자 보존에 따라 ${text}입니다.`,
  );
}

const chemistryTemplates = [
  [
    new RegExp('^(' + formula + ') 会改变原反应采用的粒子。保持原化学式，只改它们前面的系数来配平。$', 'u'),
    (candidate) => translations(
      `${candidate} changes the species in the original reaction. To balance the original equation, keep its formulas and change only the coefficients in front.`,
      `${candidate} cambia la especie de la reacción original. Para ajustar la ecuación original, conserva sus fórmulas y cambia solo los coeficientes que van delante.`,
      `${candidate} 會改變原反應的粒子。要配平原式，保持原化學式，只改它們前面的係數。`,
      `${candidate} にすると元の反応で使う粒子が変わります。元の式を合わせるには、化学式を保ち、前に置く係数だけを変えます。`,
      `${candidate}로 바꾸면 원래 반응에 쓰인 입자가 달라집니다. 원래 반응식의 균형을 맞추려면 화학식은 그대로 두고 앞의 계수만 바꾸세요.`,
    ),
  ],
  [
    new RegExp('^' + element + ' 原子计数：左侧 ([0-9× +]+)=(\\d+)，右侧 ([0-9× +]+)=(\\d+)。$', 'u'),
    (symbol, left, leftTotal, right, rightTotal) => translations(
      `Count ${symbol} atoms. Left: ${left}=${leftTotal}. Right: ${right}=${rightTotal}.`,
      `Cuenta los átomos de ${symbol}. Izquierda: ${left}=${leftTotal}. Derecha: ${right}=${rightTotal}.`,
      `${symbol} 原子計數。左側 ${left}=${leftTotal}，右側 ${right}=${rightTotal}。`,
      `${symbol} の原子を数えます。左辺は ${left}=${leftTotal}、右辺は ${right}=${rightTotal} です。`,
      `${symbol} 원자 개수를 셉니다. 왼쪽은 ${left}=${leftTotal}, 오른쪽은 ${right}=${rightTotal}입니다.`,
    ),
  ],
  [
    new RegExp('^(\\d+) 个 (' + formula + ') 粒子，按每个粒子的组成分别计数。$', 'u'),
    (count, expression) => {
      const units = particleCount(count);
      return translations(
        `${count} ${units.en} of ${expression}. Count each kind of atom using the composition of one particle.`,
        `Hay ${count} ${units.es} de ${expression}. Cuenta cada tipo de átomo a partir de la composición de una partícula.`,
        `共有 ${count} 個 ${expression} 粒子。按單個粒子的組成計算每種原子的數量。`,
        `${expression} の粒子が ${count} 個あります。1 個の粒子の中身から種類ごとの原子を数えます。`,
        `${expression} 입자가 ${count}개 있습니다. 입자 하나의 구성으로 원자 종류별 개수를 셉니다.`,
      );
    },
  ],
  [
    new RegExp('^' + element + '：每个粒子有 (\\d+) 个；(\\d+) 个粒子共有 (\\d+) 个。$', 'u'),
    (symbol, per, count, total) => {
      const atomsPerParticle = atomCount(per);
      const totalAtoms = atomCount(total);
      const units = particleCount(count);
      return translations(
        `${symbol}: ${per} ${atomsPerParticle.en} per particle. The ${count} ${units.en} ${count === '1' ? 'contains' : 'contain'} ${total} ${totalAtoms.en} in total.`,
        `${symbol}: ${per} ${atomsPerParticle.es} por partícula. En ${count} ${units.es} hay ${total} ${totalAtoms.es} en total.`,
        `${symbol}：每個粒子有 ${per} 個原子，${count} 個粒子共有 ${total} 個原子。`,
        `${symbol} は粒子 1 個に ${per} 個あり、粒子 ${count} 個では合計 ${total} 個です。`,
        `${symbol}: 입자 하나에 ${per}개씩 있으므로 입자 ${count}개에 모두 ${total}개 있습니다.`,
      );
    },
  ],
  [
    new RegExp('^(' + side + ' → ' + side + ')，(每种原子的总数前后相同|仍有原子种类的总数不同)。$', 'u'),
    preserveEquation,
  ],
  [
    new RegExp('^' + element + ' 原子：左侧 (\\d+) 个，右侧 (\\d+) 个。$', 'u'),
    (symbol, left, right) => translations(
      `${symbol} atoms: ${left} on the left and ${right} on the right.`,
      `Átomos de ${symbol}: ${left} a la izquierda y ${right} a la derecha.`,
      `${symbol} 原子：左側 ${left} 個，右側 ${right} 個。`,
      `${symbol} の原子は左辺に ${left} 個、右辺に ${right} 個です。`,
      `${symbol} 원자는 왼쪽에 ${left}개, 오른쪽에 ${right}개입니다.`,
    ),
  ],
  [
    /^从左到右设系数为 a、b、c、d。守恒关系是 (.+)。$/u,
    conservationCopy,
  ],
];

function localize(copy, templates, block, locale) {
  if (Object.hasOwn(copy, block)) return copy[block][locale];
  for (const [pattern, render] of templates) {
    const match = pattern.exec(block);
    if (match) return render(...match.slice(1))?.[locale];
  }
}

export function localizeStemBlock(evidenceId, block, locale) {
  if (/^physics\.(?:motion|velocity|distance(?:\.(?:segments|directions))?)$/u.test(evidenceId)) {
    return localize(physicsCopy, physicsTemplates, block, locale);
  }
  if (/^chemistry\.(?:atom-count|balance)$/u.test(evidenceId)) {
    return localize(chemistryCopy, chemistryTemplates, block, locale);
  }
}
