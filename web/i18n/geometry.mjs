const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
const copy = {
  title: ['Right triangles', 'Triángulos rectángulos', '直角三角形', '直角三角形', '直角三角形', '직각삼각형'],
  description: ['Use the two sides that meet at the marked right angle to find the hypotenuse.', 'Usa los dos lados que se juntan en el ángulo recto marcado para hallar la hipotenusa.', '从标出的直角和两条直角边求斜边。', '從標出的直角和兩條直角邊求斜邊。', '直角の印を挟む 2 辺から斜辺を求めます。', '직각 표시가 있는 꼭짓점에서 만나는 두 변으로 빗변을 구해요.'],
  number: ['Question number (optional)', 'Número de pregunta (opcional)', '题号（选填）', '題號（選填）', '問題番号（任意）', '문항 번호 (선택 사항)'],
  numberMissing: ['That number was not found clearly. Point to the problem and drag around it, or retake the photo.', 'No se distingue ese número. Marca el contorno de la pregunta o vuelve a hacer la foto.', '没有读清这个题号。请在原图上圈住目标题，或重拍。', '未能辨清這個題號。請在原圖上圈出目標題，或重拍。', 'その番号を確認できません。元画像で範囲を囲むか、撮り直してください。', '해당 번호를 뚜렷하게 찾지 못했어요. 원본에서 문항을 직접 둘러싸거나 다시 찍으세요.'],
  changed: ['Selection changed. Review the new crop. Text and figure notes from the previous selection were cleared.', 'El recorte cambió. Comprueba la nueva selección. Se borraron el texto y las notas de la selección anterior.', '选区已变更。请核对新裁图，上一选区的题面和图形记录已清除。', '選區已變更。請核對新裁圖，上一選區的題文和圖形筆記已清除。', '範囲が変わりました。新しい範囲を確認してください。前の範囲の問題文と図のメモは消去しました。', '선택 영역이 바뀌었어요. 새 영역을 확인하세요. 이전 영역의 문제와 그림 메모를 지웠어요.'],
  checkCrop: ['Read this crop to check the diagram', 'Leer este recorte para comprobar la figura', '识别此选区并检查原图', '辨識此選區並檢查原圖', '選んだ範囲と図を読み取る', '이 영역의 그림 읽기'],
  expandFigure: ['Adjust crop on original', 'Ajustar recorte en la foto original', '在原图上调整选区', '在原圖上調整選區', '元画像で範囲を調整', '원본에서 선택 영역 조정'],
  includeFigure: ['Check the original for this question’s diagram. Expand the crop in the same column to include the whole figure, or retake the photo.',
    'Busca la figura de esta pregunta en la foto original. Amplía el recorte en la misma columna para incluirla completa o vuelve a tomar la foto.',
    '请在原图找这道题自己的图。沿本题所在栏扩框，圈入完整图形，或重新拍照。',
    '請在原圖找這道題自己的圖。沿本題所在欄擴框，圈入完整圖形，或重新拍照。',
    '元画像でこの問題の図を確認してください。同じ欄で範囲を広げて図全体を含めるか、撮り直してください。',
    '원본에서 이 문항의 그림을 확인하세요. 같은 열에서 그림 전체가 들어가도록 영역을 넓히거나 다시 찍으세요.'],
  figureOwnership: ['Check which question this figure belongs to. Crop one question and its own diagram in the same column.',
    'Comprueba a qué pregunta pertenece esta figura. Recorta una sola pregunta y su figura en la misma columna.',
    '还不能确认这张图属于本题。请在同一栏圈出一道题和它自己的原图。',
    '還不能確認這張圖屬於本題。請在同一欄圈出一道題和它自己的原圖。',
    'この図がどの問題に付いているか確認してください。同じ欄の問題一つと、その図だけを囲みます。',
    '이 그림이 어느 문항에 속하는지 확인하세요. 같은 열에서 문항 하나와 해당 그림을 함께 선택하세요.'],
  review: ['Check the highlighted evidence against this original crop.', 'Comprueba los datos resaltados en este recorte original.', '对照这张裁图核对标出的条件。', '對照這張裁圖核對標出的條件。', 'この原画像で、囲まれた条件を確かめてください。', '표시된 조건을 원본 영역과 대조하세요.'],
  mark: ['Possible right-angle square. Check the original.', 'Posible cuadrado de ángulo recto. Comprueba el original.',
    '疑似直角小方框，请核对原图。', '疑似直角小方框，請核對原圖。',
    '直角の四角い印の候補です。原図で確認してください。', '직각 표시로 보이는 부분이에요. 원본을 확인하세요.'],
  recognized: ['Read from the print: {value}', 'Lectura del impreso: {value}', '从印刷标签读到 {value}', '從印刷標籤讀到 {value}', '印刷された表示の読み取り {value}', '인쇄 표기 인식값 {value}'],
  inferred: ['Suggested from the question text and the two other labels: {value}', 'Sugerido por el enunciado y las otras dos letras: {value}', '根据题干和另两个点名推定 {value}', '根據題文和另外兩個點名推定 {value}', '問題文とほかの 2 点からの候補 {value}', '문제와 나머지 두 점의 이름으로 추정한 값 {value}'],
  labelUnknown: ['Label unclear', 'Etiqueta ilegible', '标签未读清', '標籤未辨清', '表示を判読できません', '표기를 읽기 어려워요'],
  corner: ['Marked angle at {point}', 'Ángulo marcado en {point}', '{point} 点处的直角标记', '{point} 點處的直角標記', '{point} の直角の印', '{point}에서의 직각 표시'],
  leg: ['Length of {side}', 'Longitud de {side}', '{side} 的长度', '{side} 的長度', '辺 {side} の長さ', '{side}의 길이'],
  enlargedLabel: ['Enlarged print for {side}', 'Etiqueta ampliada de {side}', '{side} 的放大原图', '{side} 的放大原圖', '辺 {side} の表記を拡大した画像', '{side}의 표기를 확대해서 본 그림'],
  readLength: ['Copy the printed length and unit. Leave any unclear label blank.', 'Copia la medida impresa y la unidad. Deja en blanco lo que no se distinga.', '按原图填边长和单位。看不清就留空。', '按原圖填寫邊長和單位。看不清就留空。', '印刷された長さと単位を入力します。読めない欄は空欄のままで。', '기재된 길이와 단위를 옮겨 적으세요. 읽기 어려우면 비워 두세요.'],
  checkDecimal: ['Check the decimal point or comma and the unit.', 'Comprueba la coma o el punto decimal y la unidad.', '请核对小数点或小数逗号与单位。', '請核對小數點或小數逗號與單位。', '小数点と単位を確かめてください。', '소수점이나 소수 쉼표와 단위를 확인하세요.'],
  confirmedLeg: ['{side} = {value}', '{side} = {value}', '{side} = {value}', '{side} = {value}', '{side} = {value}', '{side} = {value}'],
  verify: ['I checked the square, point labels and both side lengths on this crop.', 'En este recorte veo el pequeño cuadrado del ángulo recto, las letras y las dos longitudes.', '已在此选区核对直角方框、点名和两条边长。', '已在此選區核對直角方框、點名和兩條邊長。', 'この範囲で、直角の印、点の名前、2 辺の長さを確認しました。', '이 영역에서 직각 표시, 점 이름, 두 변의 길이를 확인했어요.'],
  verifyFirst: ['Check the marked right angle and both printed lengths before continuing.', 'Comprueba el ángulo recto marcado y las dos longitudes antes de continuar.', '继续前请核对直角标记和两条印刷边长。', '繼續前請核對直角標記及兩條印刷邊長。', '続ける前に、直角の印と印刷された 2 辺の長さを確認してください。', '계속하기 전에 직각 표시와 인쇄된 두 변의 길이를 확인하세요.'],
  noMark: ['Which vertex has a printed right-angle square? If there is one, crop it with all three vertices or retake the photo. The outline alone does not give a right angle.', '¿Ves el pequeño cuadrado que marca el ángulo recto? Si aparece, inclúyelo en el recorte con los tres vértices o vuelve a tomar la foto. El contorno no basta para confirmar un ángulo recto.', '哪个顶点画有直角小方框？如果有，请把标记和三个顶点一起圈入，或重拍。只凭轮廓无法确认直角。', '哪一個頂點印有直角小方框？若有，請把標記和三個頂點一起圈入，或重拍。單憑外形無法確認直角。', '直角の四角い印はどの頂点にありますか。印があれば 3 つの頂点と一緒に囲むか、撮り直してください。輪郭だけでは直角は確かめられません。', '어느 꼭짓점에 직각 사각형 표시가 있나요? 있다면 꼭짓점 세 개와 함께 선택하거나 다시 찍으세요. 윤곽만으로 직각을 알 수 없어요.'],
  clipped: ['The figure reaches the crop edge. Include every vertex and its label, or retake the photo.', 'La figura llega al borde. Incluye todos los vértices y sus etiquetas, o vuelve a tomar la foto.', '原图触到选区边缘。请圈入所有顶点及标签，或重拍。', '原圖碰到選區邊緣。請圈入所有頂點及標籤，或重拍。', '図が枠の端に達しています。全頂点と表示を含めるか、撮り直してください。', '그림이 영역 가장자리에 닿았어요. 모든 꼭짓점과 표기를 포함하거나 다시 찍으세요.'],
  multiple: ['Several figures are in the crop. Select one question and its own diagram.', 'Hay varias figuras. Selecciona una sola pregunta con su propia figura.', '选区里有多张图。请只圈一道题和其对应的原图。', '選區中有多張圖。請只圈一道題及其對應原圖。', '図が複数あります。1 問とその図だけを選んでください。', '그림이 여러 개예요. 문항 하나와 그 문항의 그림만 선택하세요.'],
  unreadable: ['Which vertex has the right-angle square? The printed mark and labels need a clearer crop.', '¿Qué vértice tiene la escuadra? Hace falta un recorte más claro para distinguirla y leer las etiquetas.', '哪个顶点标了直角？请更清楚地圈入印刷标记和点名。', '哪個頂點標了直角？請圈入更清楚的印刷標記與點名。', '直角の印はどの頂点にありますか。印と点の名前がはっきり見えるように囲んでください。', '어느 꼭짓점이 직각인가요? 표시와 점 이름이 선명한 영역을 선택하세요.'],
  lengths: ['Check labels and both lengths. Use the same printed unit on both sides, or leave it off both if the figure has no unit.', 'Comprueba las letras y las dos longitudes. Escribe la unidad impresa en ambas o déjala fuera en las dos si la figura no la indica.', '核对点名与两条边长。有印刷单位时两条边填同一单位，没有单位时两条都不填。', '核對點名與兩條邊長。圖中有印刷單位時兩邊須用相同單位，沒有時兩邊都不填。', '点の名前と 2 辺の長さを確かめてください。図に単位があれば両方に同じ単位を、なければ両方とも単位なしで入力します。', '점 이름과 두 변의 길이를 확인하세요. 원본에 단위가 있으면 두 변에 같은 단위를 쓰고, 없으면 둘 다 비워 두세요.'],
  scope: ['This method can find the side opposite the marked right angle using both legs. Check which side the question asks for.', 'Este método halla el lado opuesto al ángulo recto marcado a partir de los dos catetos. Comprueba qué lado pide el enunciado.', '此课包用两条直角边求正对标记直角的斜边。请核对题目要找的是哪条边。', '此課包用兩條直角邊求正對標記直角的斜邊。請核對題目要求哪一條邊。', 'ここでは直角を挟む 2 辺から、その直角の向かい側にある斜辺を求めます。どの辺を聞かれているか確かめてください。', '이 방법은 두 직각변으로 직각 맞은편의 빗변을 구해요. 문제에서 묻는 변을 확인하세요.'],
  studentOpen: ['Mark a visible right angle', 'Marcar el ángulo recto visible', '标出看得清的直角', '標出看得清的直角', '見える直角の印を選ぶ', '보이는 직각 표시 선택'],
  studentHeading: ['Check the original diagram yourself', 'Comprueba la figura original', '自己核对原图', '自行核對原圖', '元の図を自分で確かめる', '원본 그림 직접 확인'],
  studentHelp: [
    'Choose the numbered corner with the printed right-angle square. If the square or a label is unreadable, adjust the crop or take another photo.',
    'Elige el vértice numerado con el cuadrado que marca el ángulo recto. Si no se distingue el cuadrado o alguna letra, ajusta el recorte o vuelve a tomar la foto.',
    '请选择印有直角小方框的编号顶点。看不清方框或标签时，请调整选区或重拍。',
    '請選擇印有直角小方框的編號頂點。看不清方框或標籤時，請調整選區或重拍。',
    '直角の四角い印がある頂点の番号を選んでください。印や文字が読めない場合は、範囲を調整するか撮り直してください。',
    '직각 사각형 표시가 있는 꼭짓점 번호를 선택하세요. 표시나 글자가 보이지 않으면 영역을 조정하거나 다시 찍으세요.',
  ],
  studentCornerButton: ['Mark corner {point} as the right angle', 'Marcar el vértice {point} como ángulo recto', '把 {point} 号顶点标为直角', '將 {point} 號頂點標為直角', '頂点 {point} を直角として選ぶ', '{point}번 꼭짓점을 직각으로 표시'],
  studentReadings: ['Read the labels and both legs', 'Lee las letras y las longitudes de los catetos', '核对点名和两条直角边', '核對點名和兩條直角邊', '頂点名と直角を挟む 2 辺を読む', '꼭짓점 이름과 두 직각변 읽기'],
  studentVertexLabel: ['Corner {point} label', 'Letra del vértice {point}', '{point} 号顶点的字母', '{point} 號頂點的字母', '頂点 {point} の文字', '{point}번 꼭짓점 글자'],
  studentRightLabel: ['Right-angle vertex', 'Vértice del ángulo recto', '直角顶点的字母', '直角頂點的字母', '直角の頂点の文字', '직각 꼭짓점 글자'],
  studentLengthHelp: [
    'Enter the two printed lengths that meet at the marked corner. Include their units if shown.',
    'Escribe las longitudes impresas de los dos lados que se juntan en el vértice marcado. Añade las unidades si aparecen.',
    '填写在这个直角顶点相交的两条边的印刷长度。有单位时一并填写。',
    '填寫在此直角頂點相交的兩條邊的印刷長度。有單位時一併填寫。',
    '選んだ頂点で交わる 2 辺の長さを、図の表記どおりに入力してください。単位があれば付けます。',
    '표시한 꼭짓점에서 만나는 두 변의 길이를 인쇄된 대로 입력하세요. 단위가 있으면 함께 적으세요.',
  ],
  studentTargetLabel: ['Side asked for in the problem', 'Lado que pide el enunciado', '题目要求的边', '題目要求的邊', '問題で求める辺', '문제에서 구하라는 변'],
  studentTarget: ['Choose the side asked for', 'Elige el lado que pide el enunciado', '请选择题目要求的边', '請選擇題目要求的邊', '問題で求める辺を選んでください', '문제에서 묻는 변을 선택하세요'],
  studentLabels: [
    'Read the three different vertex letters from the original.',
    'Lee las tres letras distintas de los vértices en el original.',
    '请对照原图填写三个不同的顶点字母。',
    '請對照原圖填寫三個不同的頂點字母。',
    '元の図で頂点の文字を 3 つ確かめてください。',
    '원본에서 서로 다른 꼭짓점 글자 세 개를 확인하세요.',
  ],
  studentVerify: [
    'I can see the square at this corner, all three labels, and both lengths on this question’s original diagram.',
    'Veo la escuadra en este vértice, las tres letras y las dos longitudes en la figura original de esta pregunta.',
    '我能在本题原图看清这个顶点的直角方框、三个点名和两条边长。',
    '我能在本題原圖看清這個頂點的直角方框、三個點名和兩條邊長。',
    'この問題の元の図で、この頂点の直角の印、3 つの頂点名、2 辺の長さを確認しました。',
    '이 문항의 원본에서 이 꼭짓점의 직각 표시와 세 꼭짓점 글자, 두 변의 길이를 확인했어요.',
  ],
  studentReady: ['Check your notes against this original before starting.', 'Comprueba tus datos con este original antes de empezar.', '开始前，请再对照原图核对你填写的条件。', '開始前，請再對照原圖核對你填寫的條件。', '始める前に入力した条件を元の図と照らし合わせてください。', '시작하기 전에 입력한 조건을 원본과 대조하세요.'],
  studentStart: ['Start with my checked conditions', 'Empezar con los datos comprobados', '用我核对的条件开始', '用我核對的條件開始', '確認した条件で始める', '확인한 조건으로 시작'],
  studentSource: [
    'Diagram conditions checked by you on the original.',
    'Tú comprobaste los datos de la figura en el original.',
    '图形条件由你对照原图核对。',
    '圖形條件由你對照原圖核對。',
    '図の条件は、ご自身で元の図を見て確認したものです。',
    '그림 조건은 원본을 보고 직접 확인한 내용이에요.',
  ],
  studentCantRead: ['I can’t read the square or labels', 'No distingo la escuadra o las etiquetas', '我看不清方框或标签', '我看不清方框或標籤', '印や文字が読み取れない', '표시나 글자가 보이지 않아요'],
  studentRetake: [
    'Adjust the crop or take a clearer photo that shows the square, three labels, and both lengths.',
    'Ajusta el recorte o toma una foto más clara donde se vean la escuadra, las tres letras y las dos longitudes.',
    '请调整选区或重拍，确保能看清直角方框、三个点名和两条边长。',
    '請調整選區或重拍，確保能看清直角方框、三個點名和兩條邊長。',
    '直角の印、3 つの頂点名、2 辺の長さが見えるように範囲を調整するか、撮り直してください。',
    '직각 표시와 세 꼭짓점 글자, 두 변의 길이가 보이도록 영역을 조정하거나 다시 찍으세요.',
  ],
  continue: ['Confirm this diagram and start', 'Confirmar la figura y empezar', '确认图形并开始', '確認圖形並開始', '図を確認して始める', '그림을 확인하고 시작'],
  hint: ['The small square marks a right angle at {right}. Find {hyp}, the side across from that vertex. What can you do with the squares of the two sides that meet there?', 'La escuadra indica un ángulo recto en {right}. Busca {hyp}, el lado opuesto. ¿Qué se puede hacer con los cuadrados de los dos lados que forman ese ángulo?', '小方框标出了 {right} 点的直角。找出正对它的边 {hyp}，再想想夹着直角的两条边的平方如何相加。', '小方框標出了 {right} 點的直角。找出正對它的邊 {hyp}，再想想夾著直角的兩條邊的平方如何相加。', '小さな四角は {right} が直角だと示しています。その向かい側の辺 {hyp} を見つけましょう。直角を挟む 2 辺をそれぞれ 2 乗したら、次に何をしますか。', '작은 사각형은 {right}가 직각임을 나타내요. 그 맞은편 변 {hyp}를 찾아보세요. 직각을 이루는 두 변의 길이를 각각 제곱한 뒤에는 무엇을 할까요?'],
  changedLeg: ['{side} changes from {old} to {now}. {kept} still measures {same}, and the angle at {right} stays 90°.', '{side} pasa de {old} a {now}. {kept} sigue midiendo {same} y el ángulo en {right} permanece en 90°.', '{side} 从 {old} 变为 {now}。{kept} 仍是 {same}，{right} 点仍为 90°。', '{side} 從 {old} 變為 {now}。{kept} 仍是 {same}，{right} 點仍為 90°。', '{side} は {old} から {now} に変わります。{kept} は {same}、{right} の角は 90° のままです。', '{side}는 {old}에서 {now}로 바뀌어요. {kept}는 {same}이고 {right}의 각은 90°로 유지돼요.'],
  originalReading: ['Original photo. The edited diagram is unchanged.', 'Foto original. Se conserva la figura editada.', '以下用原照片的条件。当前互动图保持不变。', '以下採用原照片的條件。當前互動圖維持不變。', '元の写真の条件で読み取ります。編集後の図はそのままです。', '원본 사진의 조건이에요. 편집한 그림은 그대로예요.'],
  currentReading: ['Reading the current diagram.', 'Lectura de la figura actual.', '以下使用当前图的条件。', '以下使用當前圖的條件。', '今の図の条件で読み取ります。', '현재 그림의 조건으로 읽어요.'],
  originalLength: ['Original photo · {equation}', 'Foto original · {equation}', '原照片 · {equation}', '原照片 · {equation}', '元の写真 · {equation}', '원본 사진 · {equation}'],
  currentLength: ['Current diagram · {equation}', 'Figura actual · {equation}', '当前图 · {equation}', '當前圖 · {equation}', '現在の図 · {equation}', '현재 그림 · {equation}'],
  calculatedReading: ['Calculated from the two confirmed legs.', 'Cálculo a partir de los dos catetos confirmados.', '由两条已核直角边推导。', '由兩條已核直角邊推導。', '確認済みの 2 辺から計算します。', '확인한 두 직각변으로 계산해요.'],
  printField: ['Number printed next to {side}', 'Número impreso junto a {side}', '{side} 旁的印字', '{side} 旁的印字', '辺 {side} の横に印刷された数値', '{side} 옆에 인쇄된 숫자'],
  printHelp: [
    'Copy the number and any unit you can see on this question’s original photo. Leave it blank if you cannot read it.',
    'Copia el número y la unidad que veas en la foto original de esta pregunta. Si no se distinguen, déjalo en blanco.',
    '只填写你在本题原图上看清的数值和单位。看不清就留空。',
    '只填寫你在本題原圖上看清的數值和單位。看不清就留空。',
    'この問題の元の写真で読める数値と単位を写してください。読めないときは空欄にしてください。',
    '이 문항의 원본 사진에 보이는 숫자와 단위를 옮겨 적으세요. 보이지 않으면 비워 두세요.',
  ],
  printConfirm: ['Confirm printed number', 'Confirmar número impreso', '确认原图印字', '確認原圖印字', '印刷された数値を確認', '인쇄된 숫자 확인'],
  printConfirmed: ['Confirmed photo print', 'Impreso confirmado', '原图印字已确认', '原圖印字已確認', '確認済みの印字', '확인한 원본 인쇄 표기'],
  printInvalid: ['Enter one printed length, including the unit if shown.', 'Escribe una sola medida impresa con su unidad si aparece.', '请填写一个原图印刷边长；原图有单位就一起填写。', '請填寫一個原圖印刷邊長，並附上原圖可見的單位。', '印刷された長さを一つ入力してください。単位の表記があれば一緒に入力してください。', '인쇄된 길이 하나를 입력하세요. 단위가 보이면 함께 입력하세요.'],
  printSaveFailed: ['The reading could not be saved. Check the local save notice and try again.', 'No se pudo guardar la lectura. Comprueba el aviso de guardado local y vuelve a intentarlo.', '印字没能保存。请检查本机保存提示后再试。', '印字未能儲存。請檢查本機儲存提示後重試。', '読み取り値を保存できませんでした。保存状況を確認してからやり直してください。', '표기를 저장하지 못했어요. 이 기기의 저장 안내를 확인하고 다시 시도하세요.'],
  printNeeded: [
    'Open the saved photo details and check the number printed next to {side}. Import the original again if needed, then confirm the reading there.',
    'Abre los detalles de la foto guardada y revisa el número impreso junto a {side}. Si hace falta, vuelve a importar la foto original y confirma allí lo que ves.',
    '请打开本课的原图详情，核对 {side} 旁的标记或数字。需要时重新导入原图，在那里确认你看到的印字。',
    '請開啟本課的原圖詳情，核對 {side} 旁的標記或數字。需要時重新匯入原圖，在那裡確認你看到的印字。',
    'このレッスンの写真の詳細を開き、辺 {side} の横の数値を確認してください。必要なら元の写真を再度読み込み、そこで印字を確認してください。',
    '이 학습에 저장된 사진 세부 정보를 열고 {side} 옆에 인쇄된 숫자를 확인하세요. 필요하면 원본 사진을 다시 불러온 뒤 표기를 확인하세요.',
  ],
  printReadout: [
    'You confirmed that {reading} is printed next to {side} in the original photo.',
    'Confirmaste que junto a {side} aparece impreso {reading} en la foto original.',
    '你已核对的原图印字：{side} 旁印着 {reading}。',
    '你已核對的原圖印字：{side} 旁印著 {reading}。',
    '元の写真で辺 {side} の横に {reading} と印刷されていることを確認しました。',
    '원본 사진의 {side} 옆에 {reading}이 인쇄된 것을 확인했어요.',
  ],
  whyLeg: ['One squared length changes, so the sum changes. The other length stays fixed at the value you kept.', 'Cambia uno de los cuadrados y por eso cambia la suma. El otro cateto conserva la longitud que dejaste fija.', '有一条边的平方变了，平方和也随之改变。另一条边仍是你保留的长度。', '有一條邊的平方變了，平方和也隨之改變。另一條邊仍是你保留的長度。', '片方の辺の平方が変わると、平方の和も変わります。もう片方は指定した長さのままです。', '한 변의 제곱이 바뀌므로 두 제곱의 합도 달라져요. 다른 변은 그대로 둔 길이를 유지해요.'],
  theorem: ['{hyp} is the hypotenuse because it is opposite the right angle at {right}. For a right triangle, the squares of the two legs add to the square of the hypotenuse.', '{hyp} es la hipotenusa porque está frente al ángulo recto en {right}. En un triángulo rectángulo, los cuadrados de los catetos suman el cuadrado de la hipotenusa.', '{hyp} 正对 {right} 点的直角，所以是斜边。直角三角形两条直角边的平方和等于斜边的平方。', '{hyp} 正對 {right} 點的直角，所以是斜邊。直角三角形兩條直角邊的平方和等於斜邊的平方。', '{hyp} は {right} の直角の向かい側にある斜辺です。直角を挟む 2 辺の長さの 2 乗を足すと、斜辺の長さの 2 乗になります。', '{hyp}는 {right}의 직각과 마주 보는 빗변이에요. 직각을 이루는 두 변의 길이를 각각 제곱해 더하면 빗변 길이의 제곱이 돼요.'],
  root: ['A side length is positive, so take the positive square root.', 'Una longitud es positiva. Toma la raíz cuadrada positiva.', '边长为正，因此取正平方根。', '邊長為正，因此取正平方根。', '辺の長さは正なので、正の平方根を取ります。', '변의 길이는 양수이므로 양의 제곱근을 구하세요.'],
  practice: ['A new right triangle has legs of {a} cm and {b} cm. How long is its hypotenuse?', 'Los catetos de otro triángulo rectángulo miden {a} cm y {b} cm. ¿Cuánto mide la hipotenusa?', '另一个直角三角形的两条直角边是 {a} cm 和 {b} cm。斜边多长？', '另一個直角三角形的兩條直角邊是 {a} cm 和 {b} cm。斜邊多長？', '別の直角三角形で、直角を挟む辺は {a} cm と {b} cm です。斜辺の長さは何 cm ですか。', '새 직각삼각형의 두 직각변이 {a} cm와 {b} cm예요. 빗변의 길이는 얼마인가요?'],
  practiceHint: ['Square each leg, add the two squares, then ask which positive length has that square.', 'Eleva cada cateto al cuadrado, suma ambos cuadrados y busca la longitud positiva cuyo cuadrado da esa suma.', '分别平方两条直角边并相加，再找平方等于这个和的正数。', '分別平方兩條直角邊並相加，再找平方等於這個和的正數。', '2 辺の長さを 2 乗して足し、その和が 2 乗になる正の数を探しましょう。', '두 직각변을 각각 제곱해 더한 뒤, 제곱하면 그 합이 되는 양수를 찾으세요.'],
  wrong: ['Check whether you added the squares before taking the square root. Try again.', 'Comprueba si sumaste los cuadrados antes de calcular la raíz. Inténtalo de nuevo.', '检查是否先把两个平方相加，再开平方。请再试一次。', '檢查是否先把兩個平方相加，再開平方。請再試一次。', '2 つの平方を足してから平方根を取ったか、確かめてもう一度試しましょう。', '제곱한 두 값을 더한 뒤 제곱근을 구했는지 확인하고 다시 시도하세요.'],
  correct: ['Correct. {equation}', 'Correcto. {equation}', '正确。{equation}', '正確。{equation}', '正解です。{equation}', '정답이에요. {equation}'],
  followup: ['Which confirmed leg should change, and to what length? Use the same unit. The lesson finds the hypotenuse from two known legs.', '¿Qué cateto confirmado quieres cambiar y a qué longitud? Usa la misma unidad. La lección halla la hipotenusa a partir de dos catetos.', '请告诉我你要改哪条已确认的直角边、改成多长。只支持同一单位下用两条直角边求斜边。', '請告訴我要改哪一條已確認的直角邊和長度。這課以相同單位的兩條直角邊求斜邊。', 'どの確認済みの辺を、どの長さに変えますか。同じ単位を使ってください。ここでは直角を挟む 2 辺から斜辺を求めます。', '확인한 직각변 중 어느 변을 얼마로 바꿀까요? 같은 단위를 사용하세요. 이 학습에서는 두 직각변으로 빗변을 구해요.'],
  figure: ['Right-triangle diagram. A square marks the right angle at {right}.', 'Diagrama de un triángulo rectángulo. La escuadra indica el ángulo recto en {right}.', '直角三角形示意图。小方框标记 {right} 点的直角。', '直角三角形示意圖。小方框標出 {right} 點的直角。', '直角三角形の図。小さな四角は {right} の直角を示します。', '직각삼각형 그림. 작은 사각형은 {right}에서의 직각을 표시해요.'],
  hypothesis: [
    'Hypothesis · With {side} at {length}, {kept} still measures {same} and the angle at {right} stays 90°.',
    'Supuesto · Si {side} mide {length}, {kept} conserva {same} y el ángulo en {right} sigue siendo de 90°.',
    '假设 · 把 {side} 取作 {length}，{kept} 仍为 {same}，{right} 点保持 90°。',
    '假設 · 把 {side} 取作 {length}，{kept} 仍為 {same}，{right} 點維持 90°。',
    '仮定 · {side} を {length} とすると、{kept} は {same}、{right} の角は 90° のままです。',
    '가정 · {side}를 {length}로 놓으면 {kept}는 {same}, {right}의 각도는 90° 그대로예요.',
  ],
  hypothesisSaved: [
    'The diagram still shows the confirmed lengths.',
    'La figura conserva las longitudes comprobadas.',
    '当前图仍显示已核对的边长。',
    '目前的圖仍顯示已核對的邊長。',
    '図には確認した長さが表示されています。',
    '그림에는 확인된 길이가 그대로 표시돼요.',
  ],
  stepAngle: ['Find the right angle', 'Identifica el ángulo recto', '找出直角', '找出直角', '直角を見つける', '직각 찾기'],
  stepSquares: ['Square both legs and add', 'Eleva los catetos al cuadrado y suma', '两条直角边平方后相加', '兩條直角邊平方後相加', '2 辺を 2 乗して足す', '두 직각변의 제곱 더하기'],
  stepRoot: ['Take the square root', 'Calcula la raíz cuadrada', '求正平方根', '求正平方根', '平方根を取る', '양의 제곱근 구하기'],
  stepChanged: ['Change one side, keep the other', 'Cambia un cateto y conserva el otro', '改变一条直角边，另一条不变', '改變一條直角邊，另一條不變', '片方の辺だけを変える', '한 직각변만 바꾸기'],
};

export function geometryCopy(key, locale, values = {}) {
  return (copy[key]?.[locales.indexOf(locale)] ?? copy[key]?.[0] ?? '').replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? '');
}

export const triangleNumber = (value) => String(Number(value.toFixed(8)));
export const hypotenuse = ({ legs }) => Math.sqrt(legs[0] ** 2 + legs[1] ** 2);

export function triangleValues(scene) {
  const [first, right, last] = scene.points;
  const sides = [first + right, right + last];
  const [a, b] = scene.legs.map(triangleNumber);
  const unit = scene.unit ? ' ' + scene.unit : '';
  const hyp = first + last;
  const sum = scene.legs[0] ** 2 + scene.legs[1] ** 2;
  const c = hypotenuse(scene);
  const shown = Number.isInteger(c) ? '= ' + c : '≈ ' + Number(c.toFixed(4));
  return { right, sides, a, b, unit, hyp, sum: triangleNumber(sum), shown };
}

export function triangleReadingCopy(locale, scene, phase, before = null, reference) {
  const v = triangleValues(scene);
  const t = (key, values = v) => geometryCopy(key, locale, values);
  if (phase === 'hint') return [t('hint')];
  const result = [
    t('theorem'),
    `${v.sides[0]}² + ${v.sides[1]}² = ${v.hyp}²\n${v.a}² + ${v.b}² = ${v.sum}`,
    `${t('root')}\n${v.hyp} = √${v.sum} ${v.shown}${v.unit}`,
  ];
  const changed = before ? scene.legs.findIndex((value, i) => value !== before.legs[i]) : -1;
  if (changed >= 0) {
    result.unshift(t('changedLeg', {
      side: v.sides[changed], old: triangleNumber(before.legs[changed]) + v.unit,
      now: triangleNumber(scene.legs[changed]) + v.unit, kept: v.sides[1 - changed],
      same: triangleNumber(scene.legs[1 - changed]) + v.unit, right: v.right,
    }));
    if (reference === 'change') result.splice(1, 0, t('whyLeg'));
  }
  if (reference === 'original' || reference === 'current') result.unshift(t(reference + 'Reading'));
  if (reference === 'calculated') result.unshift(t('calculatedReading'));
  return result;
}
