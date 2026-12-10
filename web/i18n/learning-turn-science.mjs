import { lessonCopy } from './learning-turn-format.mjs';

const evidenceCopy = {
  '仅凭这组读数还无法确定原因。不同组别可能还有其他条件同时变化。': [
    'These readings alone cannot establish the cause. Other conditions may also have varied between groups.',
    'Estas mediciones por sí solas no permiten determinar la causa. Puede que también hayan variado otras condiciones entre los grupos.',
    '僅憑這組讀數還無法確定原因。各組之間可能還有其他條件同時改變。',
    'この測定値だけでは原因を特定できません。グループ間で、ほかの条件も同時に変わっていた可能性があります。',
    '이 측정값만으로는 원인을 판단할 수 없습니다. 그룹마다 다른 조건도 함께 달라졌을 수 있습니다.',
  ],
  '要检验这个因素，可只改变它，保持其他条件和测量方法一致，并用独立样本重复比较。': [
    'To test this factor, vary it alone, keep other conditions and the measurement method the same, and repeat the comparison with independent samples.',
    'Para poner a prueba ese factor, cambia solo ese factor, mantén iguales las demás condiciones y el método de medición, y repite la comparación con muestras independientes.',
    '要檢驗這個因素，可以只改變這個因素，保持其他條件和測量方法一致，並用獨立樣本重複比較。',
    'この要因を調べるには、その要因だけを変え、ほかの条件と測定方法をそろえ、独立した標本で比較を繰り返します。',
    '이 요인을 검증하려면 해당 요인만 바꾸고 나머지 조건과 측정 방법을 동일하게 유지한 뒤, 독립 표본으로 비교를 반복하세요.',
  ],
  '先看纵轴单位和各组的值。用「记录显示……」完整描述一项可读出的事实。': [
    'Check the units and compare the group values. Describe one fact you can read directly, beginning with “The records show…”',
    'Comprueba las unidades y compara los valores de los grupos. Describe un hecho que puedas leer directamente, comenzando por «Los datos muestran…».',
    '先確認單位，再比較各組數值。用「記錄顯示……」寫出一項能直接讀出的事實。',
    '単位を確認し、各グループの値を比べましょう。「記録からわかるのは…」と始めて、表から直接読み取れる事実を1つ書いてください。',
    '단위를 확인하고 그룹별 값을 비교하세요. “기록을 보면…”으로 시작해 자료에서 직접 읽을 수 있는 사실 하나를 설명하세요.',
  ],
  '观察写看到或测量到的东西。推断要把观察和可能的解释连起来。只看这张图，无法排除别的条件随组别同时改变。': [
    'An observation records what was seen or measured. An inference connects an observation to a possible explanation. Find out which other conditions may have varied between the groups.',
    'Una observación deja constancia de lo visto o medido. Una inferencia relaciona lo observado con una posible explicación. Averigua qué otras condiciones pudieron variar entre los grupos.',
    '觀察記下看到或測量到的結果。推論把觀察與可能的解釋連起來。還要查清楚有哪些條件可能隨組別一起改變。',
    '観察は見たり測ったりした結果を記録することです。推論では観察と考えられる説明を結びつけます。グループ間でほかにどんな条件が変わった可能性があるか確かめましょう。',
    '관찰은 보거나 측정한 것을 기록하는 일입니다. 추론은 관찰과 가능한 설명을 연결합니다. 그룹 사이에 어떤 다른 조건이 달라졌을 수 있는지 살펴보세요.',
  ],
  '图表使用自编豆苗示例，数值表示一周后高度增加了多少。': [
    'These example readings show how much the seedlings grew over one week. The groups received different amounts of light each day.',
    'Estos datos de ejemplo indican cuánto crecieron las plántulas en una semana. Los grupos recibieron distintas horas de luz al día.',
    '這組例資料顯示豆苗一週內的增高量。各組每天的照光時間不同。',
    '例の数値は、苗が1週間でどれだけ伸びたかを表します。グループごとに1日の光の当たる時間が異なります。',
    '예시 자료의 수치는 모종이 일주일 동안 자란 높이입니다. 그룹마다 하루에 빛을 받은 시간이 달랐습니다.',
  ],
  '自编豆苗示例里，各组标签是每天光照时长，数值是一周内的增高量。': [
    'In this seedling example, the labels show hours of light each day. The values show growth in height over one week.',
    'En este ejemplo con plántulas, las etiquetas indican las horas de luz al día. Los valores muestran cuánto crecieron en una semana.',
    '這個豆苗例子中，組別標籤是每日照光時數，數值是一週內的增高量。',
    'この苗の例では、グループ名は1日に光を当てた時間、数値は1週間で伸びた高さを表します。',
    '이 모종 예시에서 그룹 이름은 하루에 빛을 받은 시간이고, 값은 일주일 동안 자란 높이입니다.',
  ],
  '这些是这组记录中的差异。要解释原因，还需知道各组如何分配、哪些条件相同，以及差异能否重复观察到。': [
    'These differences describe this dataset. To explain the cause, check how the groups were assigned, which conditions were kept the same, and whether the difference repeats.',
    'Estas diferencias describen este conjunto de datos. Para explicar su causa, comprueba cómo se formaron los grupos, qué condiciones se mantuvieron constantes y si el resultado se repite.',
    '這是這組記錄中的差異。要解釋原因，需要知道如何分組、哪些條件相同，以及能否再次觀察到相同差異。',
    'これは今回の記録に見られた差です。原因を説明するには、グループ分けの方法、同じにした条件、測定を繰り返したときの結果を確かめましょう。',
    '이 차이는 이번 기록에서 관찰한 내용입니다. 원인을 설명하려면 그룹 배정 방법과 일정하게 유지한 조건, 같은 차이가 반복되는지 확인하세요.',
  ],
};

const variableCopy = {
  '只改变光照强度，用同一时间内的增高量作比较。保持每天光照时长、品种、起始条件、土壤、用水及温度一致。': [
    'Vary only light intensity and compare how much the plants grow over the same period. Keep daily light duration, variety, starting conditions, soil, water, and temperature the same.',
    'Cambia solo la intensidad de la luz y compara cuánto crecen las plantas durante el mismo periodo. Mantén iguales la duración diaria de la luz, la variedad, las condiciones iniciales, el suelo, el agua y la temperatura.',
    '只改變光照強度，比較相同時間內的增高量。保持每日光照時長、品種、起始條件、土壤、用水和溫度一致。',
    '光の強さだけを変え、同じ期間に伸びた高さを比べます。1 日の照明時間、品種、初期条件、土、水、温度をそろえます。',
    '빛의 세기만 바꾸고 같은 기간 동안 자란 높이를 비교하세요. 하루 조명 시간, 품종, 시작 조건, 흙, 물, 온도는 같게 유지하세요.',
  ],
  '先选一种可测的光照条件，例如每天光照时长。用同一时间内的增高量作比较，保持光照强度、品种、起始条件、土壤、用水及温度一致。': [
    'Pick one measurable aspect of light, such as hours of light per day. Compare how much the plants grow over the same period. For this design, keep light intensity, variety, starting conditions, soil, water, and temperature the same.',
    'Elige una condición medible de la luz, como las horas diarias de exposición. Compara cuánto crecen las plantas durante el mismo periodo. En este diseño, mantén iguales la intensidad de luz, la variedad, las condiciones iniciales, el suelo, el agua y la temperatura.',
    '先選一個可測量的光照條件，例如每日光照時長。比較相同時間內的增高量，保持光照強度、品種、起始條件、土壤、用水和溫度一致。',
    '1 日の照明時間など、測れる光の条件を一つ選びます。同じ期間に伸びた高さを比べます。この設計では、光の強さ、品種、初期条件、土、水、温度をそろえます。',
    '하루에 빛을 받는 시간처럼 측정할 수 있는 빛의 조건을 하나 고르세요. 같은 기간 동안 자란 높이를 비교하세요. 이 설계에서는 빛의 세기, 품종, 시작 조건, 흙, 물, 온도를 같게 유지하세요.',
  ],
  '先找变动的纸巾条件和两次测量的单位。再比较实际记录的吸水量。': [
    'Find what changed about the towels and check the units in both measurements. Then compare the recorded amounts of water absorbed.',
    'Identifica qué cambió entre las toallas de papel y comprueba las unidades de ambas medidas. Después compara los volúmenes absorbidos que se registraron.',
    '找出兩片紙巾之間改變的條件，確認兩次量測的單位，再比較記錄的吸水量。',
    '紙タオルの何を変えたかと、2 つの測定の単位を確認します。次に、記録された吸水量を比べましょう。',
    '종이 타월에서 바뀐 조건과 두 측정값의 단위를 확인한 뒤 실제로 기록한 흡수량을 비교하세요.',
  ],
  '比较的因素是纸巾种类，测量的是吸收的水量。': [
    'The factor being compared is towel type. The measurement is the volume of water absorbed.',
    'El factor que se compara es el tipo de toalla de papel. Se midió el volumen de agua absorbido.',
    '比較的因素是紙巾種類，量測的是吸收的水量。',
    '比べる要因は紙タオルの種類です。測定したのは吸い取った水の量です。',
    '비교하는 조건은 종이 타월 종류입니다. 측정한 값은 흡수한 물의 부피입니다.',
  ],
  '这两片纸巾记录的吸水量相同。': [
    'The two towels absorbed the same recorded amount of water.', 'Las dos toallas de papel absorbieron la misma cantidad de agua según los registros.',
    '這兩片紙巾的吸水量記錄相同。', '記録では、2 枚の紙タオルが吸い取った水の量は同じです。', '두 종이 타월의 기록된 물 흡수량은 같습니다.',
  ],
  '数值说明这次记录的差异。要判断其他条件下的表现，需要在控制条件下重复比较。': [
    'The numbers describe this test. Use repeated, controlled comparisons to see what happens under other conditions.',
    'Los valores describen esta prueba. Repite comparaciones controladas para saber qué ocurre bajo otras condiciones.',
    '數值描述的是這次記錄。要了解其他條件下的表現，需要用受控制的條件重複比較。',
    'この数値が示すのは今回の試験です。ほかの条件でどうなるかを調べるには、条件をそろえた比較を繰り返します。',
    '수치는 이번 시험을 설명합니다. 다른 조건에서 어떤 일이 일어나는지 알려면 조건을 통제하고 비교를 반복하세요.',
  ],
  '只改变纸巾种类。保持每片面积、水量、浸泡时间和测量方法相同。每种纸巾都使用多个独立样本。': [
    'Change only the towel type. Keep the area, amount of water, soaking time, and measurement method the same. Use multiple independent samples of each type.',
    'Cambia solo el tipo de toalla de papel. Mantén iguales el área, la cantidad de agua, el tiempo de remojo y el método de medida. Usa varias muestras independientes de cada tipo.',
    '只改變紙巾種類。保持每片面積、水量、浸泡時間和量測方法一致。每種紙巾都使用多份獨立樣本。',
    '紙タオルの種類だけを変えます。面積、水の量、浸す時間、測り方はそろえます。種類ごとに複数の独立した試料を用います。',
    '종이 타월 종류만 바꾸세요. 면적, 물의 양, 담그는 시간, 측정 방법을 같게 유지하세요. 종류마다 여러 독립 표본을 사용하세요.',
  ],
  '改变物体在斜坡上的释放高度。保持物体、斜坡表面、释放方式和测量方法相同。释放高度是这次要比较的因素。': [
    'Change the height at which the object is released on the ramp. Keep the object, ramp surface, release method, and measurement method the same. Release height is the factor being compared.',
    'Cambia la altura desde la que se suelta el objeto en la rampa. Mantén iguales el objeto, la superficie, la forma de soltarlo y el método de medida. La altura de suelta es el factor que se compara.',
    '改變物體在斜坡上的釋放高度。保持物體、斜坡表面、釋放方式和量測方法相同。釋放高度是這次要比較的因素。',
    '斜面上で物体を放す高さを変えます。物体、斜面の表面、放し方、測り方は同じにします。比べるのは放す高さです。',
    '경사로에서 물체를 놓는 높이를 바꾸세요. 물체, 경사로 표면, 놓는 방식과 측정 방법은 같게 유지하세요. 비교하는 조건은 놓는 높이입니다.',
  ],
  '找出两组有意改变的条件，再找记录的时间。对照组别顺序比较两个值。': [
    'Find what changed between the two groups and which times were recorded. Compare the values in the order the groups are listed.',
    'Identifica qué cambió entre los dos grupos y los tiempos registrados. Compara los valores en el orden en que aparecen los grupos.',
    '找出兩組刻意改變的條件，再找記錄的時間。按題面列出的組別順序比較兩個數值。',
    '2 つのグループで変えた条件と、記録された時間を見つけます。グループの順番に沿って数値を比べましょう。',
    '두 그룹에서 바꾼 조건과 기록된 시간을 찾으세요. 그룹이 제시된 순서에 따라 두 값을 비교하세요.',
  ],
  '改变的是叶片长度，测量的是平均下落时间。': [
    'Blade length changed. The measurement is average fall time.', 'Cambió la longitud de las aspas. Se midió el tiempo medio de caída.',
    '改變的是葉片長度，量測的是平均下落時間。', '変えた条件は羽根の長さで、測ったのは平均落下時間です。', '바꾼 조건은 날개 길이이고, 측정값은 평균 낙하 시간입니다.',
  ],
  '改变的是叶片长度，测量的是平均下落时间。题面给出的放手高度相同。': [
    'Blade length changed. The measurement is average fall time. The release height was the same.',
    'Cambió la longitud de las aspas. Se midió el tiempo medio de caída. La altura de suelta fue la misma.',
    '改變的是葉片長度，量測的是平均下落時間。題面給出的放手高度相同。',
    '変えた条件は羽根の長さで、測ったのは平均落下時間です。手を離した高さは同じです。', '바꾼 조건은 날개 길이이고, 측정값은 평균 낙하 시간입니다. 놓은 높이는 같았습니다.',
  ],
  '这两组的平均下落时间相同。': [
    'Both groups have the same average fall time.', 'Los dos grupos tienen el mismo tiempo medio de caída.', '這兩組的平均下落時間相同。',
    '2 つのグループの平均落下時間は同じです。', '두 그룹의 평균 낙하 시간은 같습니다.',
  ],
  '结果描述的是这次测试。要确认差异是否稳定，需要在相同条件下重复比较。': [
    'These results describe this test. Repeat the comparison under the same conditions to find out whether the difference is consistent.',
    'Estos resultados describen esta prueba. Repite la comparación en las mismas condiciones para comprobar si la diferencia se mantiene.',
    '結果描述的是這次測試。要知道差異是否穩定，需要在相同條件下重複比較。',
    'この結果が示すのは今回の試験です。差が繰り返し現れるかどうかを確かめるには、同じ条件で比較を続けます。',
    '결과는 이번 시험을 설명합니다. 차이가 일관적인지 확인하려면 같은 조건에서 비교를 반복하세요.',
  ],
  '如果纸张也不同，叶片长度和纸张都会影响比较。两条平均时间仍是观测结果，单凭差异无法分开叶片和纸张的影响。': [
    'If the paper also differs, blade length and paper both vary. The recorded averages still describe the trials. The difference alone cannot separate the effects of blade length and paper.',
    'Si también cambia el papel, varían la longitud de las aspas y el papel. Los promedios siguen describiendo las pruebas. La diferencia por sí sola no separa los efectos de ambos factores.',
    '若紙張也不同，葉片長度和紙張同時改變。兩項平均時間仍是觀測結果，單憑差異無法區分葉片與紙張的影響。',
    '紙も異なるなら、羽根の長さと紙の両方の条件が変わります。平均時間は試験結果として有効ですが、時間の差だけでは両方の影響を区別できません。',
    '종이도 다르면 날개 길이와 종이 두 조건이 함께 달라집니다. 두 평균값은 관측 결과입니다. 시간 차이만으로는 각각의 영향을 구분할 수 없습니다.',
  ],
  '只改变叶片长度。保持纸张种类、放手高度、放手方式、其余尺寸及测试环境一致。两组都要做独立重复，并用同一方法计时。': [
    'Change only blade length. Keep paper stock, release height and method, other dimensions, and room conditions the same. Run independent repeats in both groups and time them the same way.',
    'Cambia solo la longitud de las aspas. Mantén iguales el tipo de papel, la altura y el método de suelta, las demás dimensiones y el entorno. Repite cada grupo de forma independiente y mide el tiempo del mismo modo.',
    '只改變葉片長度。保持紙張種類、放手高度和方式、其餘尺寸及環境一致。兩組都要獨立重複，並用相同方式計時。',
    '羽根の長さだけを変えます。紙の種類、離す高さと方法、ほかの寸法や室内環境はそろえます。両グループで独立した試行を繰り返し、同じ方法で計時します。',
    '날개 길이만 바꾸세요. 종이 종류, 놓는 높이와 방식, 나머지 크기와 환경을 같게 하세요. 두 그룹 모두 독립적으로 반복하고 같은 방법으로 시간을 재세요.',
  ],
  '比较不同车轮时可以保持斜坡倾角相同。坡度会改变小车下坡过程，影响试验结果。也可以保持每次起点、路面和车辆载重相同。': [
    'Keep the ramp angle the same when comparing wheels. The incline changes the cart’s motion down the ramp and can affect the result. You can also keep the starting point, surface, and load the same.',
    'Mantén el ángulo de la rampa al comparar ruedas. La inclinación cambia el movimiento del carrito y puede afectar al resultado. También puedes mantener el punto de partida, la superficie y la carga.',
    '比較不同車輪時可保持斜坡傾角相同。坡度會改變小車下坡的運動，影響試驗結果。每次起點、路面與載重也可以保持相同。',
    '車輪を比べるときは坂の角度をそろえます。傾きは台車が下る運動を変え、結果に影響します。出発位置、路面、荷物の重さもそろえられます。',
    '바퀴를 비교할 때 경사로 각도를 같게 유지하세요. 경사가 달라지면 수레가 내려오는 움직임과 결과가 달라질 수 있습니다. 출발점, 표면, 짐의 무게도 같게 유지할 수 있습니다.',
  ],
  '先找每组唯一改变的条件和记录的结果。比较两个值，再想想一次比较能说明多大范围。': [
    'Identify the condition that changes and the result each group measures. Compare the two values and consider what one comparison can tell you.',
    'Identifica la condición que cambia y el resultado medido en cada grupo. Compara los dos valores y piensa qué permite saber una sola comparación.',
    '找出每組唯一改變的條件和記錄結果。比較兩個數值，再想想一次比較能說明什麼。',
    '変えた条件と各グループの測定結果を見つけましょう。2つの値を比べ、1回の比較からどこまで言えるか考えます。',
    '각 그룹에서 바꾼 조건과 측정한 결과를 찾으세요. 두 값을 비교하고 한 번의 비교로 무엇을 알 수 있는지 생각하세요.',
  ],
  '两项观察记录的增高量相同。': [
    'The two records show the same increase in height.', 'Los dos registros muestran el mismo aumento de altura.', '兩項觀察記錄的增高量相同。', '2つの観察記録で高さの増加は同じです。', '두 기록에서 자란 길이는 같습니다.',
  ],
  '每种条件分配多份独立样本，并用同一方法测量生长。': [
    'Use multiple independent samples for each condition, and measure growth the same way each time.',
    'Usa varias muestras independientes para cada condición y mide el crecimiento siempre de la misma forma.',
    '每種條件使用多份獨立樣本，並用同一方法測量生長。',
    '各条件に複数の独立した試料を用い、成長は毎回同じ方法で測ります。',
    '각 조건에서 여러 독립 표본을 사용하고 같은 방법으로 성장을 측정하세요.',
  ],
  '改变翼宽，测量飞行距离。保持纸张类型、出手方式、起飞高度和室内条件一致。出手力度或气流的变化也能影响飞行距离。': [
    'Change wing width and measure flight distance. Keep the paper, launch method, launch height, and room conditions the same. Launch force and airflow can also affect distance.',
    'Cambia el ancho de las alas y mide la distancia de vuelo. Mantén iguales el papel, el método y la altura de lanzamiento y las condiciones de la sala. La fuerza del lanzamiento y las corrientes de aire también afectan a la distancia.',
    '改變翼寬並量測飛行距離。紙張類型、出手方式、起飛高度和室內條件要一致。出手力度或氣流變化也可能影響飛行距離。',
    '翼の幅を変え、飛んだ距離を測ります。紙の種類、投げ方、投げる高さ、室内の条件をそろえます。投げる強さや空気の流れも距離に影響します。',
    '날개 폭을 바꾸고 비행 거리를 측정하세요. 종이 종류, 던지는 방식과 높이, 실내 조건을 같게 하세요. 던지는 힘과 공기의 흐름도 거리에 영향을 줄 수 있습니다.',
  ],
  '先圈出打算改变的一项，写下要测的结果。列举两项其他可能改变结果的条件。': [
    'Circle the one thing you plan to change and write down what you will measure. Name two other conditions that might affect your result.',
    'Marca la condición que piensas cambiar y anota qué medirás. Menciona otras dos condiciones que podrían afectar al resultado.',
    '圈出要改變的一項，寫下要測量的結果，並列出另外兩項可能影響結果的條件。',
    '変える条件に丸をつけ、何を測るか書きましょう。結果に影響しそうなほかの条件も2つ挙げてください。',
    '바꿀 조건 하나에 동그라미를 치고 측정할 것을 적으세요. 결과에 영향을 줄 수 있는 다른 조건도 두 가지 적으세요.',
  ],
  '先挑一件你想改变的事，再想要观察什么。把可能影响观察的其他条件保持一样，比较才公平。': [
    'Choose one condition to change and decide what to observe. Keep the other conditions the same so you can compare the results fairly.',
    'Elige una condición que cambiar y decide qué observarás. Mantén iguales las demás condiciones para que la comparación sea justa.',
    '挑一項要改變的條件，再決定要觀察什麼。其他可能影響結果的條件保持相同，才能公平比較。',
    '変えたい条件を1つ選び、何を観察するか決めます。公平に比べるため、ほかの条件は同じにしましょう。',
    '바꿀 조건 하나와 관찰할 것을 정하세요. 공정하게 비교할 수 있도록 나머지 조건은 같게 유지하세요.',
  ],
  '自变量是实验者主动改变的条件，因变量是测量的结果。控制变量让其他条件尽量相同。对照组给出可解释的比较基准。': [
    'The independent variable is what the experimenter changes. The dependent variable is what they measure. Keep other relevant conditions as similar as possible. A control group gives you a baseline for comparison.',
    'La variable independiente es la condición que se modifica. La variable dependiente es el resultado que se mide. Mantén lo más parecidas posible las demás condiciones relevantes. Un grupo de control sirve de referencia.',
    '自變項是實驗者主動改變的條件，依變項是測量結果。其他相關條件要盡量一致。對照組提供比較基準。',
    '独立変数は実験者が変える条件で、従属変数は測定する結果です。関連するほかの条件はできるだけ同じにします。対照群が比較の基準になります。',
    '독립 변수는 실험에서 바꾸는 조건이고 종속 변수는 측정하는 결과입니다. 다른 관련 조건을 가능한 한 같게 유지하세요. 대조군은 비교 기준이 됩니다.',
  ],
  '把比较限定在一个改变的条件。用相同的方法重复测量并记录差异。': [
    'Change only one condition. Repeat the measurements using the same method and record any differences.',
    'Cambia una sola condición. Repite las mediciones con el mismo método y anota las diferencias.',
    '只改變一項條件。用同一方法重複測量並記錄差異。',
    '変える条件は1つにします。同じ方法で測定を繰り返し、差を記録しましょう。',
    '조건 하나만 바꾸세요. 같은 방법으로 여러 번 측정하고 차이를 기록하세요.',
  ],
  '只改变水温，测量食盐完全溶解的时间。保持水量、盐量、盐的颗粒大小和搅拌方式一致，两杯用同一标准判断何时完全溶解。': [
    'Change only the water temperature and measure how long the salt takes to dissolve completely. Use the same water volume, salt amount, grain size, stirring method, and definition of fully dissolved for both cups.',
    'Cambia solo la temperatura del agua y mide cuánto tarda la sal en disolverse por completo. Usa el mismo volumen de agua, cantidad de sal, tamaño de grano, método de agitación y criterio de disolución en ambos vasos.',
    '只改變水溫，測量食鹽完全溶解所需的時間。兩杯的水量、鹽量、鹽粒大小、攪拌方式和判定完全溶解的標準要相同。',
    '水温だけを変え、塩が完全に溶けるまでの時間を測ります。水の量、塩の量、粒の大きさ、かき混ぜ方、溶けきったと判断する基準を両方でそろえます。',
    '물 온도만 바꾸고 소금이 완전히 녹는 데 걸리는 시간을 재세요. 두 컵의 물 양, 소금 양, 알갱이 크기, 젓는 방법, 완전히 녹았다고 판단하는 기준을 같게 하세요.',
  ],
  '改变每天光照时长，记录一周内的增高。保持品种、起始条件、土壤、用水及温度尽量一致。': [
    'Change the hours of light per day and record plant height gained over one week. Keep variety, starting conditions, soil, watering, and temperature as similar as possible.',
    'Cambia las horas de luz al día y registra cuánto crecen las plantas en una semana. Mantén lo más similares posible la variedad, las condiciones iniciales, la tierra, el riego y la temperatura.',
    '更改每日照光時數，記錄一週內的增高量。品種、起始條件、土壤、用水和溫度應盡量一致。',
    '1日に光を当てる時間を変え、1週間で伸びた高さを記録します。品種、初めの条件、土、水やり、温度はできるだけそろえましょう。',
    '하루 빛 노출 시간을 바꾸고 일주일 동안 늘어난 높이를 기록하세요. 품종, 초기 조건, 흙, 물주기, 온도는 가능한 한 같게 유지하세요.',
  ],
  '改变纸巾种类，记录每张吸收的水量。保持纸巾面积、水的条件、浸泡时间与测量方式一样。': [
    'Change the kind of paper towel and record the water each sheet absorbs. Use equal-sized sheets and the same water conditions, soaking time, and measuring method.',
    'Cambia el tipo de papel absorbente y registra cuánta agua absorbe cada hoja. Usa hojas del mismo tamaño, las mismas condiciones del agua y el mismo tiempo de remojo y método de medición.',
    '更換紙巾種類，記錄每張吸收的水量。紙巾面積、水的條件、浸泡時間和測量方式保持相同。',
    'ペーパータオルの種類を変え、1枚が吸う水の量を記録します。紙の面積、水の条件、浸す時間、測り方をそろえます。',
    '종이 타월의 종류를 바꿔 한 장이 흡수하는 물의 양을 기록하세요. 타월의 넓이, 물의 조건, 담그는 시간, 측정 방법은 같게 하세요.',
  ],
  '改变斜坡高度，测量同一段滚动的时间。保持小车、表面、沿斜坡的起止位置和释放方式一样。': [
    'Change the ramp height and time the same stretch of motion. Use the same cart, ramp surface, release method, and start and finish points along the ramp.',
    'Cambia la altura de la rampa y mide el tiempo en el mismo tramo. Usa el mismo carrito, superficie, modo de soltarlo y puntos de inicio y fin en la rampa.',
    '改變斜坡高度，測量滾過同一段所需的時間。小車、斜坡表面、起止點和放手方式保持相同。',
    '斜面の高さを変え、同じ区間を転がる時間を測ります。車、斜面の表面、区間の始点と終点、車を放す方法はそろえます。',
    '경사로의 높이를 바꾸고 같은 구간을 굴러가는 시간을 재세요. 수레, 경사면, 구간의 시작점과 끝점, 놓는 방법을 같게 하세요.',
  ],
  '改变是否遮阳，记录同一段时间内的水温变化。保持容器、水量、初温和测温方法一致。': [
    'Put one sample in shade and record the change in water temperature over the same amount of time. Use the same containers, water volumes, starting temperatures, and measuring methods.',
    'Pon una muestra a la sombra y registra durante el mismo tiempo cómo cambia la temperatura del agua. Usa los mismos recipientes, cantidades de agua, temperaturas iniciales y métodos de medición.',
    '更改是否遮陽，記錄同一段時間內水溫的變化。容器、水量、初溫和測量方法要一致。',
    '片方を日陰に置き、同じ時間で水温がどう変わるか記録します。容器、水の量、最初の水温、測り方をそろえます。',
    '한 시료에만 그늘을 만들고 같은 시간 동안 물 온도의 변화를 기록하세요. 용기, 물 양, 처음 온도, 측정 방법은 같게 하세요.',
  ],
  '同时改变两个条件，单凭这一组结果无法判断是哪个条件造成的差异。': [
    'Two conditions changed at once. Run a comparison with one change at a time to see which condition accounts for the difference.',
    'Cambiaron dos condiciones a la vez. Haz una comparación en la que cambie una sola condición para investigar a qué se debe la diferencia.',
    '同時更改兩項條件時，還需一次只改一項的比較，才能判斷差異從何而來。',
    '2つの条件が同時に変わりました。どちらが差に関係するか確かめるには、条件を1つずつ変えて比べます。',
    '조건 두 가지가 동시에 바뀌었습니다. 어느 조건이 차이를 만들었는지 알아보려면 한 번에 한 조건씩 바꿔 비교하세요.',
  ],
};

const geneticsCopy = {
  '概率描述每个后代。在有两种表型可能时，四个子代也可能出现与四格比例不同的组合。': [
    'These probabilities describe each offspring. When both traits are possible, the observed proportions in four offspring can differ from the four-cell prediction.',
    'Estas probabilidades describen a cada descendiente. Si ambos rasgos son posibles, la proporción observada en cuatro descendientes puede ser distinta a la predicción de las cuatro casillas.',
    '這些是單一後代的機率。兩種性狀都可能出現時，四個子代的實際比例也可能與四格預測不同。',
    'これは子1個体についての確率です。両方の形質が現れる可能性があるとき、子4個体の内訳は4マスの予測と異なることがあります。',
    '확률은 각 자손에 대한 것입니다. 두 형질이 모두 나타날 수 있는 경우 자손 네 개체에서 관찰한 비율이 네 칸의 예측과 다를 수 있습니다.',
  ],
  '给每个亲本写出可能传下的一份记录，从两边各取一份。等机会的组合一共有几种？': [
    'Write down the alleles each parent could pass on. Take one from each parent. How many equally likely pairings are there?',
    'Anota los alelos que puede transmitir cada progenitor. Toma uno de cada progenitor. ¿Cuántas combinaciones igual de probables hay?',
    '寫出每個親本可能傳給後代的等位基因，再從兩邊各取一個。共有幾種等機率的組合？',
    '各親が子に渡せる対立遺伝子を書き、両方の親から1つずつ選びます。同じ確率の組み合わせは全部で何通りですか？',
    '각 부모가 전할 수 있는 대립유전자를 적고 양쪽에서 하나씩 고르세요. 확률이 같은 조합은 모두 몇 가지인가요?',
  ],
};

const observation = [
  ['All groups recorded {value}.', 'Todos los grupos registraron {value}.', '各組的記錄都是 {value}。', 'すべてのグループの記録は {value} です。', '모든 그룹의 기록은 {value}입니다.'],
  ['The highest reading was {value} for {groups}.', 'La lectura más alta fue {value} en {groups}.', '觀察值最高的是 {groups}，為 {value}。', '最大の観察値は {groups} の {value} です。', '관찰값이 가장 큰 그룹은 {groups}이며 값은 {value}입니다.'],
  ['The lowest reading was {value} for {groups}. The range is {difference}.', 'La lectura más baja fue {value} en {groups}. La diferencia entre los extremos es {difference}.', '觀察值最低的是 {groups}，為 {value}。最高與最低值相差 {difference}。', '最小の観察値は {groups} の {value} です。最大値と最小値の差は {difference} です。', '관찰값이 가장 작은 그룹은 {groups}이며 값은 {value}입니다. 최댓값과 최솟값의 차이는 {difference}입니다.'],
];
const learner = (text) => ({ text, learnerData: true });
const number = '[+-]?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?';
const quantity = '(' + number + '(?: [\\p{Script=Han}A-Za-z/%]{1,16})?)';
const allValues = new RegExp('^各组记录相同，都是 ' + quantity + '。$', 'u');
const maximum = new RegExp('^(.{1,136})的观察值最大，为 ' + quantity + '。$', 'u');
const minimum = new RegExp('^(.{1,136})的观察值最小，为 ' + quantity + '。最大值和最小值相差 ' + quantity + '。$', 'u');

function valuesForDisplay(groups, value, difference, locale) {
  const joiner = locale === 'ja' || locale === 'zh-Hant' ? '、' : ', ';
  const groupLabels = groups.split('、').flatMap((text, index) =>
    index === 0 ? [learner(text)] : [{ text: joiner }, learner(text)]);
  const valueFragment = (reading) => /\p{Script=Han}/u.test(reading)
    ? learner(reading)
    : reading;
  return { groups: groupLabels, value: valueFragment(value), difference: valueFragment(difference) };
}

const factors = {
  水量: ['water volume', 'el volumen de agua', '水量', '水の量', '물의 양'],
  盐量: ['the amount of salt', 'la cantidad de sal', '鹽量', '塩の量', '소금의 양'],
  搅拌方式: ['the stirring method', 'el método de agitación', '攪拌方式', 'かき混ぜ方', '젓는 방법'],
  盐粒大小: ['the size of the salt grains', 'el tamaño de los granos de sal', '鹽粒大小', '塩の粒の大きさ', '소금 알갱이 크기'],
};

const confound = [
  'Water temperature and {factor} changed together. A difference in dissolving time could come from either change.',
  'La temperatura del agua y {factor} variaron a la vez. Cualquiera de los dos cambios podría explicar una diferencia en el tiempo de disolución.',
  '{factor}和水溫同時變動。即使溶解時間有差異，兩項改變都可能是原因。',
  '水温と{factor}が同時に変わりました。溶ける時間に差が出ても、どちらの変化でも説明できる可能性があります。',
  '물 온도와 {factor}이(가) 동시에 바뀌었습니다. 녹는 시간의 차이는 어느 변화 때문일 수도 있습니다.',
];

const alleles = [
  'In this model {upper} is the dominant purple-flower allele and {lower} is the recessive white-flower allele. Each parent passes on one of its two alleles, with either equally likely. The two choices are independent. A plant with at least one {upper} has purple flowers.',
  'En este modelo, {upper} es el alelo dominante para flores moradas y {lower} el recesivo para flores blancas. Cada progenitor transmite uno de sus dos alelos con la misma probabilidad. Ambos aportes son independientes. Basta un alelo {upper} para tener flores moradas.',
  '在此模型中，{upper} 是顯性的紫花等位基因，{lower} 是隱性的白花等位基因。每個親本等機率傳下一個等位基因，兩者互相獨立。至少帶一個 {upper} 的植株會開紫花。',
  'このモデルでは {upper} が紫の花の顕性対立遺伝子、{lower} が白の花の潜性対立遺伝子です。両親はそれぞれ2つのうち1つを同じ確率で渡します。両方の親の選ばれ方は独立で、{upper} が1つ以上あれば紫の花になります。',
  '이 모형에서 {upper}는 보라색 꽃의 우성 대립유전자이고 {lower}는 흰색 꽃의 열성 대립유전자입니다. 각 부모는 두 대립유전자 중 하나를 같은 확률로 전합니다. 두 부모의 선택은 서로 독립이며 {upper}가 하나라도 있으면 보라색 꽃이 핍니다.',
];
const probability = [
  'Genotypes in the four cells: {cells}. Purple flowers: {purple}/4. White flowers: {white}/4.',
  'Genotipos de las cuatro casillas: {cells}. Flores moradas: {purple}/4. Flores blancas: {white}/4.',
  '四個格子的基因型比例為 {cells}。紫花機率為 {purple}/4，白花為 {white}/4。',
  '4つのマスの遺伝子型は {cells} です。紫の花は {purple}/4、白の花は {white}/4 です。',
  '네 칸의 유전자형은 {cells}입니다. 보라색 꽃의 확률은 {purple}/4이고 흰색 꽃은 {white}/4입니다.',
];
const sampleNote = [
  'These are model probabilities for one offspring. When both flower colours are possible, a sample of four plants can give a different ratio.',
  'Son probabilidades del modelo para un descendiente. Cuando ambos colores son posibles, una muestra de cuatro plantas puede dar una proporción distinta.',
  '這是針對一株後代的模型機率。兩種花色都可能時，四株樣本的比例可能不同。',
  'これは子1株についてのモデル上の確率です。両方の花色があり得るとき、実際に4株を観察した比は違うことがあります。',
  '이 값은 자손 한 개체에 대한 모형의 확률입니다. 두 꽃 색이 모두 나올 수 있다면 실제로 네 개체를 조사했을 때 비율이 달라질 수 있습니다.',
];
const allWhite = [
  'All four cells represent white flowers in this cross.',
  'Las cuatro casillas representan flores blancas en este cruce.',
  '這個組合中的四個格子全是白花。',
  'この交配では、4つのマスがすべて白の花です。',
  '이 교배에서 네 칸은 모두 흰색 꽃을 나타냅니다.',
];
const noWhite = [
  'In this cross the probability of white flowers is zero.',
  'En este cruce, la probabilidad de flores blancas es cero.',
  '這個組合出現白花的機率為零。',
  'この交配で白の花が出る確率は0です。',
  '이 교배에서 흰색 꽃이 나올 확률은 0입니다.',
];
const sampleSource = '这些是单株后代的模型概率。如果两种表型都可能，四格不保证四株样本恰好按比例开花。';

const conditionName = {
  温度: ['temperature', 'la temperatura', '溫度', '温度', '온도'],
  光照: ['light', 'la luz', '光照', '光', '빛'],
  浇水量: ['amount of water', 'la cantidad de agua', '澆水量', '水の量', '물의 양'],
  土壤: ['soil', 'el suelo', '土壤', '土', '흙'],
  观察时长: ['observation period', 'la duración de la observación', '觀察時長', '観察期間', '관찰 기간'],
  品种: ['plant variety', 'la variedad de planta', '品種', '品種', '품종'],
  初始高度: ['starting height', 'la altura inicial', '初始高度', '最初の高さ', '처음 높이'],
};
const trialNumber = '([+-]?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?)';
const measuredPlant = '((?:plant|pot|group)\\s+[A-Za-z0-9-]{1,12})';
const trialRow = measuredPlant + '在 ' + trialNumber + ' (°[CF]|h|mL) 下增高 ' + trialNumber + ' ([a-z]+)。';
const trialPair = new RegExp('^' + trialRow + trialRow + '$', 'iu');
const trialDifference = new RegExp('^' + measuredPlant + '比' + measuredPlant + '多长 ' + trialNumber + ' ([a-z]+)。$', 'iu');
const trialLimits = '这两条记录只说明这次比较。要判断结果是否稳定或哪种条件普遍更合适，需要重复测量更多独立样本。';

const bladeNames = {
  短叶组: ['short-blade group', 'grupo de aspas cortas', '短葉組', '短い羽根のグループ', '짧은 날개 그룹'],
  长叶组: ['long-blade group', 'grupo de aspas largas', '長葉組', '長い羽根のグループ', '긴 날개 그룹'],
};
const bladeTimes = new RegExp('^按题面顺序，(短叶组|长叶组)平均下落 ' + trialNumber + ' s，(短叶组|长叶组)平均下落 ' + trialNumber + ' s。$', 'u');
const bladeDifference = new RegExp('^这次测试里，(短叶组|长叶组)的平均下落时间多 ' + trialNumber + ' s。$', 'u');

const towelLabels = '((?:(?:towel|type|sample)\\s+)?[A-Za-z0-9][A-Za-z0-9-]{0,14})';
const volume = trialNumber + ' (mL|L)';
const towelVolumes = new RegExp('^记录中，' + towelLabels + ' 吸收 ' + volume + '，' + towelLabels + ' 吸收 ' + volume + '。$', 'iu');
const towelDifference = new RegExp('^这次测试里，' + towelLabels + ' 比 ' + towelLabels + ' 多吸收 ' + volume + '。$', 'iu');
const towelConditions = {
  面积: ['the area', 'el área', '面積', '面積', '면적'],
  浸泡时间: ['the soaking time', 'el tiempo de remojo', '浸泡時間', '浸す時間', '담그는 시간'],
  水量: ['the amount of water', 'la cantidad de agua', '水量', '水の量', '물의 양'],
};

function localizeExperiment(block, locale) {
  const absorption = towelVolumes.exec(block);
  if (absorption) {
    const [, first, left, leftUnit, second, right, rightUnit] = absorption;
    return lessonCopy([
      `The records show ${first} absorbed ${left} ${leftUnit} and ${second} absorbed ${right} ${rightUnit}.`,
      `Los registros muestran que ${first} absorbió ${left} ${leftUnit} y ${second} absorbió ${right} ${rightUnit}.`,
      `記錄中，${first} 吸收 ${left} ${leftUnit}，${second} 吸收 ${right} ${rightUnit}。`,
      `記録では ${first} が ${left} ${leftUnit}、${second} が ${right} ${rightUnit} 吸い取りました。`,
      `기록에서 ${first}는 ${left} ${leftUnit}, ${second}는 ${right} ${rightUnit}를 흡수했습니다.`,
    ], locale);
  }
  const absorbedMore = towelDifference.exec(block);
  if (absorbedMore) {
    const [, more, less, difference, volumeUnit] = absorbedMore;
    return lessonCopy([
      `In this test, ${more} absorbed ${difference} ${volumeUnit} more than ${less}.`,
      `En esta prueba, ${more} absorbió ${difference} ${volumeUnit} más que ${less}.`,
      `這次測試中，${more} 比 ${less} 多吸收 ${difference} ${volumeUnit}。`,
      `今回の試験では、${more} が ${less} より ${difference} ${volumeUnit} 多く吸い取りました。`,
      `이번 시험에서 ${more}가 ${less}보다 ${difference} ${volumeUnit} 더 많이 흡수했습니다.`,
    ], locale);
  }
  const towelConfound = /^如果(面积|浸泡时间|水量)也改变，纸巾种类和\1都会影响比较。已有数值仍是这次的观测，无法仅凭它们区分两种因素的作用。$/u.exec(block);
  if (towelConfound) {
    const factor = lessonCopy(towelConditions[towelConfound[1]], locale);
    return lessonCopy([
      `If ${factor} also changes, both towel type and ${factor} affect the comparison. The values remain valid observations. They cannot isolate the effect of towel type alone.`,
      `Si también cambia ${factor}, tanto el tipo de toalla como ${factor} afectan a la comparación. Los valores siguen siendo observaciones válidas. Por sí solos no aíslan el efecto del tipo de toalla.`,
      `如果${factor}也改變，紙巾種類和${factor}都會影響比較。原有數值仍是有效觀測，無法單憑這些數值區分兩者的作用。`,
      `${factor}も変えると、紙タオルの種類と${factor}の両方が比較に関わります。数値は観察結果として有効です。この数値だけでは紙タオルの種類の影響を分けられません。`,
      `${factor}도 바뀌면 종이 타월 종류와 ${factor} 모두 비교에 영향을 줍니다. 수치는 여전히 관찰 결과입니다. 이 값만으로는 종이 타월 종류의 영향만 구분할 수 없습니다.`,
    ], locale);
  }
  const blades = bladeTimes.exec(block);
  if (blades) {
    const [, groupA, secondsA, groupB, secondsB] = blades;
    const first = lessonCopy(bladeNames[groupA], locale);
    const second = lessonCopy(bladeNames[groupB], locale);
    return lessonCopy([
      `In the order listed, the ${first} averaged ${secondsA} s and the ${second} averaged ${secondsB} s.`,
      `En el orden indicado, el ${first} promedió ${secondsA} s y el ${second} promedió ${secondsB} s.`,
      `按題面順序，${first}平均下落 ${secondsA} s，${second}平均下落 ${secondsB} s。`,
      `問題に出る順に、${first}の平均落下時間は ${secondsA} s、${second}は ${secondsB} s です。`,
      `제시된 순서로 ${first}의 평균은 ${secondsA} s이고 ${second}의 평균은 ${secondsB} s입니다.`,
    ], locale);
  }
  const bladeDelta = bladeDifference.exec(block);
  if (bladeDelta) {
    const group = lessonCopy(bladeNames[bladeDelta[1]], locale);
    const time = bladeDelta[2];
    return lessonCopy([
      `In this test, the ${group} took ${time} s longer on average.`,
      `En esta prueba, el ${group} tardó ${time} s más de media.`,
      `這次測試中，${group}的平均下落時間多 ${time} s。`,
      `今回の試験では、${group}の平均落下時間が ${time} s 長くなりました。`,
      `이번 시험에서 ${group}의 평균 낙하 시간이 ${time} s 더 길었습니다.`,
    ], locale);
  }
  const term = (name) => Object.hasOwn(conditionName, name) ? lessonCopy(conditionName[name], locale) : undefined;
  const list = (source) => source.split('、').map(term).join(['zh-Hant', 'ja'].includes(locale) ? '、' : ', ');
  const initial = /^改变的条件是([^，]+)，测量的是植物增高量。(?:题面给出的相同条件有([^。]+)。)?$/u.exec(block);
  if (initial && term(initial[1])) {
    const factor = term(initial[1]);
    const main = lessonCopy([
      `The changed variable is ${factor}. The measured result is the increase in plant height.`,
      `La variable que cambia es ${factor}. El resultado medido es el aumento de altura de la planta.`,
      `改變的條件是${factor}，測量的是植物增高量。`,
      `変えた条件は${factor}です。測った結果は植物の高さの増加です。`,
      `바꾼 조건은 ${factor}입니다. 측정한 결과는 식물이 자란 길이입니다.`,
    ], locale);
    if (!initial[2]) return main;
    const same = list(initial[2]);
    return main + ' ' + lessonCopy([
      `The stated conditions kept the same are ${same}.`, `Las condiciones que se mantuvieron iguales son ${same}.`,
      `題面給出的相同條件有${same}。`, `同じにした条件は${same}です。`, `제시된 공통 조건은 ${same}입니다.`,
    ], locale);
  }
  const pair = trialPair.exec(block);
  if (pair) {
    const [, labelA, conditionA, unitA, resultA, sizeA, labelB, conditionB, unitB, resultB, sizeB] = pair;
    const forRow = (label, condition, unit, result, size) => lessonCopy([
      `${label} grew ${result} ${size} at ${condition} ${unit}.`, `${label} creció ${result} ${size} con ${condition} ${unit}.`,
      `${label} 在 ${condition} ${unit} 下增高 ${result} ${size}。`, `${label} は ${condition} ${unit} で ${result} ${size} 伸びました。`,
      `${label}은 ${condition} ${unit}에서 ${result} ${size} 자랐습니다.`,
    ], locale);
    return forRow(labelA, conditionA, unitA, resultA, sizeA) + ' ' + forRow(labelB, conditionB, unitB, resultB, sizeB);
  }
  const difference = trialDifference.exec(block);
  if (difference) {
    const [, higher, lower, amount, unit] = difference;
    return lessonCopy([
      `${higher} grew ${amount} ${unit} more than ${lower}.`, `${higher} creció ${amount} ${unit} más que ${lower}.`,
      `${higher} 比 ${lower} 多長 ${amount} ${unit}。`, `${higher} は ${lower} より ${amount} ${unit} 多く伸びました。`,
      `${higher}은 ${lower}보다 ${amount} ${unit} 더 자랐습니다.`,
    ], locale);
  }
  const confounded = /^若([^也]+)也不同，([^和]+)和[^都]+都随组别改变。这次增高差异无法分开两者的影响。$/u.exec(block);
  if (confounded && term(confounded[1]) && term(confounded[2])) {
    const first = term(confounded[1]);
    const second = term(confounded[2]);
    return lessonCopy([
      `If ${first} differs too, both ${second} and ${first} vary between groups. The observed growth cannot separate their effects.`,
      `Si también cambia ${first}, varían tanto ${second} como ${first} entre los grupos. La diferencia de crecimiento no permite separar sus efectos.`,
      `若${first}也不同，${second}與${first}同時隨組別改變。這次的增高差異無法分開兩者的影響。`,
      `${first}も異なると、グループ間で${second}と${first}の両方が変わります。成長の差だけでは、それぞれの影響を区別できません。`,
      `${first}도 다르면 그룹 간에 ${second}와 ${first}가 모두 달라집니다. 성장 차이만으로 각 조건의 영향을 구분할 수 없습니다.`,
    ], locale);
  }
  const repeat = /^重复时只改变([^。]+)。保持([^相]+)相同。$/u.exec(block);
  if (repeat && term(repeat[1])) {
    const factor = term(repeat[1]);
    const same = list(repeat[2]);
    return lessonCopy([
      `When repeating the study, change only ${factor} and keep ${same} the same.`,
      `Al repetir el estudio, cambia solo ${factor} y mantén sin cambios ${same}.`,
      `重複比較時只改變${factor}。保持${same}相同。`,
      `比較を繰り返すときは${factor}だけを変え、${same}をそろえます。`,
      `실험을 반복할 때는 ${factor}만 바꾸고 ${same}은 같게 유지하세요.`,
    ], locale);
  }
  if (block === trialLimits || block === '每个条件只有一个样本记录。' + trialLimits) {
    const limit = lessonCopy([
      'These records describe this comparison. To see how reliable the result is or decide which condition generally works better, repeat the study with more independent samples.',
      'Estos registros describen esta comparación. Para saber si el resultado es fiable o qué condición suele ser mejor, repite el estudio con más muestras independientes.',
      '這兩筆記錄描述本次比較。若要判斷結果是否穩定，或哪種條件普遍更合適，需要用更多獨立樣本重複測量。',
      'この記録が示すのは今回の比較です。結果が安定しているか、一般にどの条件が適しているかを確かめるには、独立した試料を増やして繰り返し測ります。',
      '이 기록은 이번 비교의 결과입니다. 결과가 안정적인지 또는 어떤 조건이 대체로 적합한지 알려면 더 많은 독립 표본으로 반복 측정해야 합니다.',
    ], locale);
    return block === trialLimits ? limit : lessonCopy([
      'There is one recorded sample per condition.', 'Hay una sola muestra registrada por condición.', '每種條件只有一份樣本記錄。', '各条件で記録された試料は1つです。', '각 조건에서 기록한 표본은 하나입니다.',
    ], locale) + ' ' + limit;
  }
}

export function localizeScienceBlock(evidenceId, block, locale) {
  const copy = { 'science.evidence': evidenceCopy, 'science.variables': variableCopy, 'science.genetics': geneticsCopy }[evidenceId];
  if (!copy) return undefined;
  if (Object.hasOwn(copy, block)) return lessonCopy(copy[block], locale);

  if (evidenceId === 'science.evidence') {
    const identical = allValues.exec(block);
    if (identical) return lessonCopy(observation[0], locale, valuesForDisplay('', identical[1], '', locale));
    const highest = maximum.exec(block);
    if (highest) return lessonCopy(observation[1], locale, valuesForDisplay(highest[1], highest[2], '', locale));
    const lowest = minimum.exec(block);
    if (lowest) return lessonCopy(observation[2], locale, valuesForDisplay(lowest[1], lowest[2], lowest[3], locale));
  }
  if (evidenceId === 'science.variables') {
    const experiment = localizeExperiment(block, locale);
    if (experiment) return experiment;
    const match = /^(水量|盐量|搅拌方式|盐粒大小)和水温同时变化。即使测出溶解时间不同，也无法仅凭这组比较把差异归给水温。$/u.exec(block);
    if (match) return lessonCopy(confound, locale, { factor: lessonCopy(factors[match[1]], locale) });
  }
  if (evidenceId === 'science.genetics') {
    const traitGene = /^完全显性的简化模型中，([A-Z]) 是显性等位基因，([a-z]) 是隐性等位基因。每个亲本等机会传下一份。两个都是隐性等位基因时才表现隐性性状。$/u.exec(block);
    if (traitGene) {
      const [, upper, lower] = traitGene;
      return lessonCopy([
        `${upper} is dominant and ${lower} is recessive in this complete-dominance model. Each parent passes on one allele with equal chances. The recessive trait appears when both alleles are recessive.`,
        `${upper} es dominante y ${lower} es recesivo en este modelo de dominancia completa. Cada progenitor transmite un alelo con la misma probabilidad. El rasgo recesivo aparece cuando ambos alelos son recesivos.`,
        `在完全顯性的簡化模型中，${upper} 是顯性等位基因，${lower} 是隱性等位基因。每個親本以相同機會傳下一份。兩份都隱性時，才表現隱性性狀。`,
        `この完全優性のモデルでは ${upper} が優性、${lower} が劣性です。各親は等しい確率で対立遺伝子を1つ伝えます。両方が劣性のときに劣性形質が現れます。`,
        `이 완전 우성 모형에서 ${upper}는 우성 대립유전자이고 ${lower}는 열성 대립유전자입니다. 각 부모는 같은 확률로 하나를 전달합니다. 두 대립유전자가 모두 열성이면 열성 형질이 나타납니다.`,
      ], locale);
    }
    const traitChance = /^四个等机会的组合：([A-Za-z]{2}(?:、[A-Za-z]{2}){3})。显性性状概率 ([0-4])\/4，隐性性状概率 ([0-4])\/4（(\d{1,3})%）。$/u.exec(block);
    if (traitChance) {
      const [, cells, dominant, recessive, percent] = traitChance;
      const ordered = cells.replaceAll('、', ', ');
      return lessonCopy([
        `There are four equally likely combinations: ${ordered}. The chance of the dominant trait is ${dominant}/4. The chance of the recessive trait is ${recessive}/4 (${percent}%).`,
        `Hay cuatro combinaciones igual de probables: ${ordered}. La probabilidad del rasgo dominante es ${dominant}/4 y la del recesivo es ${recessive}/4 (${percent}%).`,
        `四個等機會的組合為 ${cells}。顯性性狀機率 ${dominant}/4，隱性性狀機率 ${recessive}/4（${percent}%）。`,
        `等しい確率の4通りは ${cells} です。優性形質の確率は ${dominant}/4、劣性形質の確率は ${recessive}/4（${percent}%）です。`,
        `가능성이 같은 네 가지 조합은 ${ordered}입니다. 우성 형질은 ${dominant}/4이고 열성 형질은 ${recessive}/4(${percent}%)입니다.`,
      ], locale);
    }
    const gene = /^在这个简化模型里，([A-Z]) 表示显性紫花，([a-z]) 表示隐性白花。每个亲本等机会传下一份记录，两边组合独立；只要有一个显性记录，按题设就开紫花。$/u.exec(block);
    if (gene) return lessonCopy(alleles, locale, { upper: gene[1], lower: gene[2] });
    const chances = /^四格中基因型的比例为 ([A-Za-z]{2} [1-4]\/4(?:，[A-Za-z]{2} [1-4]\/4)*)。紫花概率 ([0-4])\/4，白花概率 ([0-4])\/4。$/u.exec(block);
    if (chances) return lessonCopy(probability, locale, { cells: chances[1].replaceAll('，', ', '), purple: chances[2], white: chances[3] });
    if (block === sampleSource) return lessonCopy(sampleNote, locale);
    if (block === sampleSource + '该组合在题设的简化模型下白花概率为零，不会出现白花。') {
      return lessonCopy(sampleNote, locale) + ' ' + lessonCopy(noWhite, locale);
    }
    if (block === sampleSource + '该组合在题设的简化模型下四格都是白花。') {
      return lessonCopy(sampleNote, locale) + ' ' + lessonCopy(allWhite, locale);
    }
  }
  return undefined;
}
