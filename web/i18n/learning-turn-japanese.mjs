import { lessonCopy, markLessonQuotes } from './learning-turn-format.mjs';

const japaneseCopy = {
  '最后一句直接给出星期一归还 DVD 的地点：「窓口へ」。': [
    'The final sentence tells you where to return the DVD on Monday: 「窓口へ」.',
    'La última oración dice dónde devolver el DVD el lunes: 「窓口へ」.',
    '最後一句直接寫出星期一歸還 DVD 的地點「窓口へ」。',
    '最後の一文に、月曜日の DVD の返却先「窓口へ」が書かれています。',
    '마지막 문장에 월요일 DVD 반납 장소인 「窓口へ」가 나와 있어요.',
  ],
  '「時間は」说明接下来说的是时间。「どちらも」包括两个班，「予定どおり」表示按原定安排。': [
    '「時間は」 tells you this line is about time. 「どちらも」 means both classes, and 「予定どおり」 means as scheduled.',
    '「時間は」 indica que la frase trata del horario. 「どちらも」 se refiere a las dos clases y 「予定どおり」 significa según lo previsto.',
    '「時間は」說明這句談的是時間。「どちらも」包含兩班，「予定どおり」表示按原定安排。',
    '「時間は」は時刻についての話です。「どちらも」は午前と午後の両クラスを指し、「予定どおり」は前に決めたとおりという意味です。',
    '「時間は」는 시간에 관한 내용이라는 뜻입니다. 「どちらも」는 두 반 모두를, 「予定どおり」는 예정대로라는 뜻을 나타냅니다.',
  ],
  '题目指定「午前のクラス」，回通知找这个短语。「いつもの教室で」给出上课地点。': [
    'The question specifies 「午前のクラス」, so find that phrase in the notice. 「いつもの教室で」 gives the location: the usual classroom.',
    'La pregunta señala 「午前のクラス」. Busca esa expresión en el aviso. 「いつもの教室で」 indica el lugar: el aula habitual.',
    '題目指定「午前のクラス」，回通知找這個短語。「いつもの教室で」給出上課地點。',
    '質問にある「午前のクラス」をお知らせから探しましょう。「いつもの教室で」が授業をする場所です。',
    '질문에 나온 「午前のクラス」를 안내문에서 찾으세요. 「いつもの教室で」가 수업 장소인 평소 교실을 알려 줍니다.',
  ],
  '先看两个句子的动词，找出哪一句描述活动，哪一句说明谁或什么在某地。': [
    'Look at the verbs first. Which sentence describes an activity? Which one tells you where someone or something is?',
    'Fíjate primero en los verbos. ¿Qué frase describe una actividad? ¿Cuál dice dónde está alguien o algo?',
    '先看兩句的動詞。哪一句描述活動？哪一句說明誰或什麼東西在某地？',
    'まず動詞を見ましょう。どちらが活動についての文ですか。人や物がどこにいるか、またはどこにあるかを伝えるのはどちらですか。',
    '먼저 두 문장의 동사를 보세요. 어느 문장은 활동을 설명하나요? 어느 문장은 사람이나 물건이 있는 곳을 알려 주나요?',
  ],
  '这一组按罗马字给出基本平假名、浊音和半浊音的读法。假名作助词时，先确认它在句中的角色。': [
    'Use basic hiragana and the letters with dakuten or handakuten to read these examples in romaji. When a kana acts as a particle, check its role in the sentence.',
    'Lee estos ejemplos en rōmaji con el hiragana básico y las letras con dakuten o handakuten. Cuando un kana funciona como partícula, fíjate en su papel en la frase.',
    '用羅馬字讀基本平假名、濁音和半濁音的例子。若假名作助詞，先確認它在句中的作用。',
    '清音・濁音・半濁音の読み方をローマ字で確認します。助詞として使うときは、文の中の働きも見ましょう。',
    '기본 히라가나, 탁음, 반탁음의 읽기를 로마자로 확인하세요. 조사로 쓰일 때는 문장에서 맡는 역할도 살펴보세요.',
  ],
  '词尾的「ん」是一个拍（mora）的鼻音，在这里写作 n，后面不加元音。': [
    'Final 「ん」 is a moraic nasal that takes one beat. Here it is written with n alone.',
    'Al final de la palabra, 「ん」 es una nasal que ocupa una mora. Aquí se escribe solo n.',
    '詞尾的「ん」是占一拍（mora）的鼻音。此處單寫成 n。',
    '語末の「ん」は撥音で、1モーラ（1拍）です。ここではローマ字で n だけを書きます。',
    '단어 끝의 「ん」은 한 박자(모라)를 차지하는 비음입니다. 여기서는 로마자로 n만 씁니다.',
  ],
  '把修改前后的两个词并排放好，从第一个位置起逐个对照。': [
    'Put the original and changed words side by side. Compare one position at a time from the start.',
    'Coloca la palabra original y la modificada una al lado de la otra. Compáralas posición por posición desde el principio.',
    '把修改前後的兩個詞並排，從第一個位置起逐字比較。',
    '変更前と変更後の語を並べ、先頭から同じ位置の字を1つずつ比べましょう。',
    '바꾸기 전과 후의 단어를 나란히 놓으세요. 첫 자리부터 한 자리씩 비교하세요.',
  ],
  '用相同的位置对照，就能看清哪个假名替换了，哪些保留了。': [
    'Matching the same positions shows which kana changed and which stayed the same.',
    'Al comparar las mismas posiciones se ve qué kana cambió y cuáles se mantuvieron.',
    '對照相同位置，可以看出哪個假名被替換，以及保留了哪些。',
    '同じ位置を比べると、変えたかなと残ったかながわかります。',
    '같은 자리끼리 비교하면 어떤 가나가 바뀌고 어떤 가나가 그대로인지 알 수 있습니다.',
  ],
  '先看动词。判断空格前是做这件事的地点，还是移动要到的地方。': [
    'Look at the verb. Does the phrase before the blank tell you where the action happens or where someone is going?',
    'Fíjate en el verbo. ¿La expresión antes del espacio indica dónde ocurre la acción o adónde va alguien?',
    '先看動詞。空格前的詞是動作發生的場所，還是移動要到的地方？',
    '動詞を見ましょう。空欄の前の語は、動作をする場所ですか。それとも、移動の行き先ですか。',
    '먼저 동사를 보세요. 빈칸 앞의 말은 행동이 일어나는 장소인가요, 아니면 이동해서 도착할 곳인가요?',
  ],
  '同一个地点可承担不同的角色。动作在那里进行，用 で；移动以那里为目的地，用 に。先看动词和地点的关系。': [
    'The same place can play different roles. Use 「で」 for where an activity happens. Use 「に」 for the destination of a movement. Check how the place relates to the verb.',
    'El mismo lugar puede cumplir funciones distintas. Usa 「で」 para el lugar donde ocurre una actividad. Usa 「に」 para el destino de un desplazamiento. Fíjate en la relación entre el lugar y el verbo.',
    '同一地點可有不同功能。動作發生在那裡時用「で」，移動的目的地是那裡時用「に」。先看地點與動詞的關係。',
    '同じ場所でも、文の中での役割が変わります。動作をする場所には「で」、移動の行き先には「に」を使います。場所と動詞の関係を確認しましょう。',
    '같은 장소도 문장에서 맡는 역할이 달라질 수 있습니다. 행동을 하는 장소에는 「で」, 이동의 목적지에는 「に」를 씁니다. 장소와 동사의 관계를 확인하세요.',
  ],
  '先看假名的形状，再试着读出来。把相似字形分别找一个记忆点。': [
    'Look at the shape of the kana and try reading it. Find one visual clue for each character that looks similar.',
    'Mira la forma del kana e intenta leerlo. Busca un detalle que te ayude a distinguir cada carácter parecido.',
    '先看假名的形狀，再試著讀出來。為每個相似的字找一個記憶特徵。',
    'かなの形を見て、読みを思い出しましょう。似ている字は、それぞれ見分ける手掛かりを1つ探してください。',
    '가나 모양을 보고 읽어 보세요. 비슷하게 생긴 글자는 각각 구별할 특징을 하나씩 찾으세요.',
  ],
  '这一组按罗马字给出基本平假名的参考读法。作为助词时有常见特例，要看它在句中担任的角色。': [
    'These romanizations show the basic hiragana readings. Some kana have a special reading when they act as particles. Check the kana’s role in the sentence.',
    'Estas romanizaciones muestran la lectura básica del hiragana. Algunos kana se leen de manera especial cuando funcionan como partículas. Comprueba su función en la frase.',
    '這組羅馬字提供基本平假名的參考讀法。有些假名作助詞時有特別讀法，要看它在句中的作用。',
    'ローマ字は基本のひらがなの読み方の目安です。助詞になると読み方が変わる字もあるので、文の中での働きを確かめましょう。',
    '이 로마자 표기는 기본 히라가나 읽기의 참고입니다. 조사로 쓰일 때 다르게 읽는 글자도 있으니 문장 안에서의 역할을 확인하세요.',
  ],
  '先找动词，再看动词前的各个助词和名词组合。每个名词跟动作有什么关系？': [
    'Find the verb first. Then look at the noun and particle pairs before it. How does each noun relate to the action?',
    'Busca primero el verbo. Después fíjate en los pares de sustantivo y partícula que lo preceden. ¿Qué relación tiene cada sustantivo con la acción?',
    '先找動詞，再看它前面的名詞與助詞組合。各名詞與動作有什麼關係？',
    'まず動詞を見つけます。次に、その前の名詞と助詞の組み合わせを見ましょう。それぞれの名詞は動作とどう関係していますか？',
    '먼저 동사를 찾고 그 앞에 있는 명사와 조사의 짝을 보세요. 각각의 명사는 동작과 어떤 관계인가요?',
  ],
  '找到动词前的几个短语。每个助词连接的名词，对动作分别起什么作用？': [
    'Find the phrases before the verb. What relationship does each particle show between its noun and the action?',
    'Busca las expresiones antes del verbo. ¿Qué relación indica cada partícula entre su sustantivo y la acción?',
    '找出動詞前的短語。每個助詞所接的名詞，分別與動作有什麼關係？',
    '動詞の前にある語句を見つけます。それぞれの助詞は、名詞と動作のどんな関係を表しますか？',
    '동사 앞에 있는 구절을 찾으세요. 각각의 조사는 명사와 동작 사이에서 어떤 관계를 나타내나요?',
  ],
  'で 可以标记动作发生的地点，也可标记交通工具等手段。看它前面是什么，以及后面的动词。': [
    '「で」 can mark where an action happens or how it is done, for example the means of transport. Look at the noun before it and the verb after it.',
    '「で」 puede marcar dónde sucede una acción o el medio con que se realiza, como el transporte. Fíjate en el sustantivo anterior y en el verbo que sigue.',
    '「で」可標記動作發生的地點，也可標記交通工具等方式。看它前面的名詞與後面的動詞。',
    '「で」は動作の場所や、交通手段などの方法を表せます。前の名詞と後の動詞を確認しましょう。',
    '「で」는 동작이 일어나는 장소나 교통수단 같은 방법을 나타낼 수 있습니다. 앞의 명사와 뒤의 동사를 살펴보세요.',
  ],
  'に 可标记具体时间、到达点或存在的位置。这里要先看后面的动词属于哪类。': [
    '「に」 can mark a specific time, a destination, or a location of existence. Check what kind of verb follows it.',
    '「に」 puede señalar un momento concreto, un destino o el lugar donde está algo. Identifica qué tipo de verbo sigue.',
    '「に」可標記明確時間、目的地或存在的位置。先看後面的動詞是哪一類。',
    '「に」は具体的な時刻、到着先、存在する場所を表せます。後に続く動詞の種類を見ましょう。',
    '「に」는 특정 시각, 도착지 또는 존재하는 위치를 나타낼 수 있습니다. 뒤에 오는 동사의 종류를 확인하세요.',
  ],
  'を 标出动作作用的对象。在「本を 読みます」中，本是读的对象。作为助词常读 o。': [
    '「を」 marks the object of an action. In 「本を 読みます」, the book is what is read. As a particle, 「を」 is usually pronounced o.',
    '「を」 marca el objeto de la acción. En 「本を 読みます」, se lee el libro. Como partícula, 「を」 suele pronunciarse o.',
    '「を」標出動作的對象。以「本を 読みます」為例，讀的對象是書。「を」作助詞時通常讀作 o。',
    '「を」は動作の対象を示します。「本を 読みます」では「本」が読む対象です。助詞の「を」は通常 o と読みます。',
    '「を」는 동작의 대상을 나타냅니다. 「本を 読みます」에서는 책이 읽는 대상입니다. 조사 「を」는 보통 o로 읽습니다.',
  ],
  'へ 标出前往的方向，作助词时读 e。某些移动句也可以用 に 标到达点。': [
    '「へ」 marks the direction of movement. It is pronounced e as a particle. Some sentences about movement can use 「に」 to mark the destination.',
    '「へ」 indica la dirección del movimiento. Como partícula se pronuncia e. Algunas frases de movimiento usan 「に」 para marcar el destino.',
    '「へ」標記前往的方向，作助詞時讀 e。有些移動句也可用「に」標記目的地。',
    '「へ」は移動する方向を表し、助詞としては e と読みます。移動を表す文には、行き先を「に」で示せるものもあります。',
    '「へ」는 이동하는 방향을 나타냅니다. 조사로 쓰면 e로 읽습니다. 이동 문장에서는 「に」로 도착지를 표시할 수도 있습니다.',
  ],
  'は 把前面的词提为话题。作为助词常读 wa。': [
    '「は」 makes the preceding words the topic. As a particle, it is usually pronounced wa.',
    '「は」 presenta como tema lo que va antes. Como partícula, suele pronunciarse wa.',
    '「は」將前面的詞語標為主題，作助詞時通常讀 wa。',
    '「は」は前の語句を話題として示します。助詞としては通常 wa と読みます。',
    '「は」는 앞의 말을 화제로 표시합니다. 조사로 쓰이면 보통 wa로 읽습니다.',
  ],
  'の 可连接两个名词，例如「私の 本」表达书属于谁。': [
    '「の」 can connect two nouns. 「私の 本」 tells you whose book it is.',
    '「の」 puede unir dos sustantivos. 「私の 本」 indica de quién es el libro.',
    '「の」可以連結兩個名詞。例如「私の 本」說明書是誰的。',
    '「の」は2つの名詞をつなげます。「私の 本」では持ち主がわかります。',
    '「の」는 두 명사를 연결할 수 있습니다. 「私の 本」은 누구의 책인지 알려 줍니다.',
  ],
  'と 在「友だちと 行きます」里标记一起行动的人。': [
    'In 「友だちと 行きます」, 「と」 marks the person who goes along.',
    'En 「友だちと 行きます」, 「と」 indica quién acompaña en la acción.',
    '在「友だちと 行きます」中，「と」標記一起行動的人。',
    '「友だちと 行きます」の「と」は、一緒に行く人を示します。',
    '「友だちと 行きます」에서 「と」는 함께 가는 사람을 나타냅니다.',
  ],
  '若问的是读书、喝茶或见面的发生地点，这些句子用地点＋で。换成 に 会改变这里的语法联系；移动的目的地或动作时间另看动词和场景。': [
    'To say where reading, drinking tea, or meeting happens, use the place with 「で」. Changing it to 「に」 changes the grammatical relationship. For a destination or a time, check the verb and context.',
    'Para indicar dónde se lee, se toma el té o se celebra un encuentro, usa el lugar con 「で」. Cambiarlo a 「に」 modifica la relación gramatical. Para un destino o un momento, revisa el verbo y el contexto.',
    '說明在何處讀書、喝茶或見面時，使用地點加「で」。改用「に」會改變語法關係。要表達目的地或動作時間，須看動詞與情境。',
    '読書、お茶を飲むこと、会うことが行われる場所には、場所に「で」を付けます。「に」に替えると文法上の関係が変わります。行き先や時刻は、動詞と場面を確認しましょう。',
    '책을 읽거나 차를 마시거나 만나는 장소에는 장소 뒤에 「で」를 붙입니다. 「に」로 바꾸면 문법 관계가 달라집니다. 목적지나 시각을 나타낼 때는 동사와 상황을 확인하세요.',
  ],
  '这个句式说动作发生场所，保留地点＋で。に 可以在其他句式标记时间、目的地或存在位置。': [
    'This pattern gives the place where an action happens. Keep the place with 「で」. Other patterns can use 「に」 for a time, destination, or place of existence.',
    'Esta estructura indica dónde ocurre la acción. Mantén el lugar con 「で」. Otras estructuras pueden usar 「に」 para un momento, un destino o una ubicación.',
    '這個句型說明動作場地，保留地點加「で」。其他句型可用「に」標記時間、目的地或存在的位置。',
    'この文型は動作の場所を示すので、場所と「で」を使います。ほかの文型では「に」が時刻、行き先、存在する場所を示すことがあります。',
    '이 문형은 동작이 일어나는 장소를 나타내므로 장소와 「で」를 그대로 씁니다. 다른 문형의 「に」는 시각, 목적지 또는 존재하는 위치를 나타낼 수 있습니다.',
  ],
  '図書館で 是动作地点，本を 标出读的对象，読みました 是礼貌体过去式。': [
    '「図書館で」 gives the place of the action. 「本を」 marks what was read. 「読みました」 is the polite past form.',
    '「図書館で」 indica el lugar de la acción. 「本を」 marca lo que se leyó. 「読みました」 es la forma cortés en pasado.',
    '「図書館で」是動作地點，「本を」標明讀的對象，「読みました」是禮貌體過去式。',
    '「図書館で」は動作の場所、「本を」は読む対象です。「読みました」は丁寧な過去の形です。',
    '「図書館で」는 동작의 장소, 「本を」는 읽는 대상입니다. 「読みました」는 공손한 과거형입니다.',
  ],
  'けさ 是今天早上，うちで 指动作地点，お茶を 是喝的东西。': [
    '「けさ」 means this morning. 「うちで」 gives the place, and 「お茶を」 names what was drunk.',
    '「けさ」 significa esta mañana. 「うちで」 indica el lugar y 「お茶を」 señala qué se bebió.',
    '「けさ」是今天早上，「うちで」指出動作地點，「お茶を」表示喝的東西。',
    '「けさ」は今日の朝、「うちで」は動作の場所、「お茶を」は飲むものを表します。',
    '「けさ」는 오늘 아침, 「うちで」는 동작의 장소, 「お茶を」는 마신 것을 나타냅니다.',
  ],
  '七時に 标记时间点，駅で 表示在车站发生「见面」这个动作。': [
    '「七時に」 marks the time. 「駅で」 gives the station as the place where the meeting happens.',
    '「七時に」 marca la hora. 「駅で」 sitúa el encuentro en la estación.',
    '「七時に」標記時間。「駅で」表示見面的動作在車站發生。',
    '「七時に」は時刻を示し、「駅で」は駅が会う場所であることを示します。',
    '「七時に」는 시각을 표시합니다. 「駅で」는 만나는 장소가 역이라는 뜻입니다.',
  ],
  '日曜日に 标记时间，友だちと 说明和谁一起，公園へ 表示前往的方向。': [
    '「日曜日に」 gives the day. 「友だちと」 says who goes along, and 「公園へ」 gives the direction.',
    '「日曜日に」 indica el día. 「友だちと」 dice con quién se va y 「公園へ」 indica la dirección.',
    '「日曜日に」標記時間，「友だちと」說明和誰同行，「公園へ」指出前往方向。',
    '「日曜日に」は時を、「友だちと」は一緒に行く人を、「公園へ」は向かう方向を示します。',
    '「日曜日に」는 때, 「友だちと」는 함께 가는 사람, 「公園へ」는 향하는 방향을 나타냅니다.',
  ],
  'これは 提出正在谈论的对象，私の 表示属于我，です 是礼貌表达。': [
    '「これは」 introduces what the sentence is about. 「私の」 marks possession. 「です」 makes the sentence polite.',
    '「これは」 introduce el tema de la frase. 「私の」 indica posesión. 「です」 da a la frase una forma cortés.',
    '「これは」提出正在討論的事物，「私の」表示屬於我，「です」表示禮貌。',
    '「これは」は話題を示し、「私の」は持ち主を示します。「です」は丁寧な言い方です。',
    '「これは」는 이야기의 화제를 꺼냅니다. 「私の」는 소유를 나타내고 「です」는 공손한 표현입니다.',
  ],
  'バスで 表示使用的交通方式，店へ 指前往的方向。': [
    '「バスで」 tells you the mode of transport. 「店へ」 gives the direction towards the shop.',
    '「バスで」 indica el medio de transporte. 「店へ」 indica que se va hacia la tienda.',
    '「バスで」指出交通方式，「店へ」表示朝店家的方向前往。',
    '「バスで」は交通手段、「店へ」は店に向かうことを示します。',
    '「バスで」는 이동 수단을, 「店へ」는 가게로 향하는 것을 나타냅니다.',
  ],
  '周六下午休诊，下午预约者可改到上午。「午前中に来られない方は」限定条件，「金曜日までに」给出打电话的截止时间。': [
    'The clinic is closed Saturday afternoon. People with afternoon appointments can move them to the morning. 「午前中に来られない方は」 specifies who should call, and 「金曜日までに」 gives the deadline.',
    'La clínica cierra el sábado por la tarde. Quien tenía cita por la tarde puede pasarla a la mañana. 「午前中に来られない方は」 señala quién debe llamar y 「金曜日までに」 da el plazo.',
    '星期六下午休診，下午預約可改到上午。「午前中に来られない方は」限定要打電話的人，「金曜日までに」指出截止日。',
    '土曜午後は休診で、午後の予約は午前中に変更できます。「午前中に来られない方は」が電話をする人を限定し、「金曜日までに」が電話の期限を示します。',
    '토요일 오후에는 진료하지 않습니다. 오후 예약은 오전으로 옮길 수 있습니다. 「午前中に来られない方は」는 누가 전화해야 하는지, 「金曜日までに」는 전화 기한을 알려 줍니다.',
  ],
  '先用水曜日和午後确定是哪一班。「変わります」前的市民センター是新地点。予定どおり说的是时间。': [
    'Use 「水曜日」 and 「午後」 to identify the class. 「市民センター」 before 「変わります」 is the new location. 「予定どおり」 refers to the class time.',
    'Usa 「水曜日」 y 「午後」 para identificar la clase. 「市民センター」 antes de 「変わります」 es el nuevo lugar. 「予定どおり」 se refiere a la hora.',
    '先用「水曜日」和「午後」確定是哪一班。「変わります」前的「市民センター」是新地點。「予定どおり」指上課時間。',
    '「水曜日」と「午後」で該当するクラスを特定します。「変わります」の前にある「市民センター」が新しい場所です。「予定どおり」は時間について述べています。',
    '「水曜日」와 「午後」로 어느 반인지 확인하세요. 「変わります」 앞의 「市民センター」가 새 장소입니다. 「予定どおり」는 수업 시간에 관한 말입니다.',
  ],
  '「が」转入例外：投递口可还书，DVD不能投。最后一句给出替代做法和日期。': [
    '「が」 introduces the exception for DVDs. The return box is for books. The last sentence gives the alternative for DVDs and the day to do it.',
    '「が」 introduce la excepción para los DVD. El buzón de devolución es para libros. La última frase indica qué hacer con los DVD y en qué día.',
    '「が」引出 DVD 的例外。歸還箱供還書使用，最後一句給出 DVD 的替代做法和日期。',
    '「が」はDVDの取り扱いが例外であることを示します。返却ポストは本用です。最後の文にDVDを返す方法と曜日が書かれています。',
    '「が」는 DVD에 적용되는 예외를 이끕니다. 반납함은 책에 사용합니다. 마지막 문장에서 DVD를 대신 어떻게 언제 반납하는지 알려 줍니다.',
  ],
};

const meanings = {
  早晨: ['morning', 'mañana', '早晨', '朝', '아침'],
  车站: ['station', 'estación', '車站', '駅', '역'],
  书: ['book', 'libro', '書', '本', '책'],
  猫: ['cat', 'gato', '貓', '猫', '고양이'],
  昨天: ['yesterday', 'ayer', '昨天', '昨日', '어제'],
  今天: ['today', 'hoy', '今天', '今日', '오늘'],
  这里: ['here', 'aquí', '這裡', 'ここ', '여기'],
  水: ['water', 'agua', '水', '水', '물'],
  车: ['car', 'coche', '車', '車', '차'],
  鱼: ['fish', 'pez', '魚', '魚', '물고기'],
  樱花: ['cherry blossom', 'flor de cerezo', '櫻花', '桜', '벚꽃'],
  狗: ['dog', 'perro', '狗', '犬', '개'],
  家里: ['home', 'casa', '家中', '家', '집'],
  学校: ['school', 'escuela', '學校', '学校', '학교'],
  公园: ['park', 'parque', '公園', '公園', '공원'],
  图书馆: ['library', 'biblioteca', '圖書館', '図書館', '도서관'],
  公司: ['office', 'oficina', '公司', '会社', '회사'],
};

const kanaNotes = {
  '作主题助词时常读 wa。': [
    'Usually pronounced wa when it marks the topic.',
    'Suele pronunciarse wa cuando marca el tema.',
    '作主題助詞時通常讀 wa。',
    '話題を示す助詞の場合は、通常 wa と読みます。',
    '화제를 나타내는 조사일 때는 보통 wa로 읽습니다.',
  ],
  '作表示方向的助词时常读 e。': [
    'Usually pronounced e as a particle marking direction.',
    'Suele pronunciarse e como partícula de dirección.',
    '作方向助詞時通常讀 e。',
    '方向を示す助詞の場合は、通常 e と読みます。',
    '방향을 나타내는 조사일 때는 보통 e로 읽습니다.',
  ],
  '作宾语助词时通常读 o。': [
    'Usually pronounced o when it marks the object.',
    'Suele pronunciarse o cuando marca el objeto.',
    '作受詞助詞時通常讀 o。',
    '動作の対象を示す助詞の場合は、通常 o と読みます。',
    '목적어를 나타내는 조사일 때는 보통 o로 읽습니다.',
  ],
};

const questionCopy = {
  '月曜日にDVDをどこに持って行きますか。': [
    'Where should you take the DVD on Monday?', '¿Adónde debes llevar el DVD el lunes?',
    '星期一要把 DVD 帶去哪裡？', '月曜日にDVDをどこに持って行きますか。', '월요일에 DVD를 어디로 가져가야 하나요?',
  ],
  '昨天在哪里读书？': ['Where did they read yesterday?', '¿Dónde leyó ayer?', '昨天在哪裡讀書？', '昨日どこで本を読みましたか？', '어제 어디에서 책을 읽었나요?'],
  '今天早上喝了什么？': ['What did they drink this morning?', '¿Qué bebió esta mañana?', '今天早上喝了什麼？', '今朝は何を飲みましたか？', '오늘 아침에 무엇을 마셨나요?'],
  '约定几点见面？': ['What time did they agree to meet?', '¿A qué hora quedaron?', '約好幾點見面？', '何時に会う約束ですか？', '몇 시에 만나기로 했나요?'],
  '和谁一起去公园？': ['Who are they going to the park with?', '¿Con quién va al parque?', '和誰一起去公園？', '誰と公園に行きますか？', '누구와 공원에 가나요?'],
  '这是谁的笔记本？': ['Whose notebook is it?', '¿De quién es el cuaderno?', '這是誰的筆記本？', 'これは誰のノートですか？', '이것은 누구의 공책인가요?'],
  '今天怎样去店里？': ['How are they going to the shop today?', '¿Cómo va hoy a la tienda?', '今天怎麼去店裡？', '今日はどうやって店に行きますか？', '오늘 어떻게 가게에 가나요?'],
};

const sentenceMeanings = {
  '昨天在图书馆读了书。': [
    'The speaker read a book at the library yesterday.',
    'La persona que habla leyó un libro en la biblioteca ayer.',
    '說話者昨天在圖書館讀了書。',
    '昨日、図書館で本を読んだという意味です。',
    '말하는 사람은 어제 도서관에서 책을 읽었습니다.',
  ],
  '今天早上在家喝了茶。': [
    'The speaker had tea at home this morning.',
    'La persona que habla tomó té en casa esta mañana.',
    '說話者今天早上在家喝了茶。',
    '今朝、家でお茶を飲んだという意味です。',
    '말하는 사람은 오늘 아침에 집에서 차를 마셨습니다.',
  ],
  '明天七点在车站见面。': [
    'They are meeting at the station at seven tomorrow.',
    'Se encontrarán mañana a las siete en la estación.',
    '約好明天七點在車站見面。',
    '明日の7時に駅で会うという意味です。',
    '내일 일곱 시에 역에서 만납니다.',
  ],
  '星期天和朋友一起去公园。': [
    'The speaker is going to the park with a friend on Sunday.',
    'La persona que habla va al parque con una amistad el domingo.',
    '說話者星期天和朋友一起去公園。',
    '日曜日に友だちと公園へ行くという意味です。',
    '말하는 사람은 일요일에 친구와 공원에 갑니다.',
  ],
  '这是我的笔记本。': [
    'This is my notebook.',
    'Este es mi cuaderno.',
    '這是我的筆記本。',
    'これは自分のノートだという意味です。',
    '이것은 제 공책입니다.',
  ],
  '今天坐公交车去店里。': [
    'The speaker is going to the shop by bus today.',
    'La persona que habla va hoy a la tienda en autobús.',
    '說話者今天搭公車去店裡。',
    '今日はバスで店に行くという意味です。',
    '말하는 사람은 오늘 버스를 타고 가게에 갑니다.',
  ],
};

const kanaGloss = [
  '{kana} → {reading}, meaning “{meaning}”.',
  '{kana} → {reading}, significa «{meaning}».',
  '{kana} → {reading}，意思是「{meaning}」。',
  '{kana} → {reading}。「{meaning}」という意味です。',
  '{kana} → {reading}, 뜻은 “{meaning}”입니다.',
];
const kanaReading = ['{kana} → {reading}', '{kana} → {reading}', '{kana} → {reading}', '{kana} → {reading}', '{kana} → {reading}'];
const readingLine = ['Reading: {reading}', 'Lectura: {reading}', '讀法　{reading}', '読み方　{reading}', '읽기: {reading}'];
const meaningLine = ['Meaning: {meaning}', 'Significado: {meaning}', '句意　{meaning}', '意味　{meaning}', '문장 뜻: {meaning}'];
const readingHint = [
  '{question} Find the verb first, then look at the expressions before it.',
  '{question} Busca primero el verbo y después revisa las expresiones anteriores.',
  '{question} 先讀動詞，再回看前面的短語。',
  '{question} まず動詞を読み、前の語句を見直しましょう。',
  '{question} 먼저 동사를 읽고 앞의 구절을 다시 확인하세요.',
];
const noticeHint = [
  '{question} Find the condition that identifies who the notice applies to. Then look for the action and when to take it.',
  '{question} Busca la condición que indica a quién va dirigido el aviso. Después identifica qué hay que hacer y cuándo.',
  '{question} 先找出通知限定哪些人，再找需要採取的行動和時間。',
  '{question} まずお知らせの対象になる人の条件を探し、次に何をいつするか確かめましょう。',
  '{question} 먼저 안내문이 적용되는 사람의 조건을 찾고, 무엇을 언제 해야 하는지 확인하세요.',
];
const noticePlaceHint = [
  '{question} Check whether the question says morning or afternoon. Then look for the location in that line.',
  '{question} Comprueba si la pregunta se refiere a la mañana o a la tarde. Luego busca el lugar en esa frase.',
  '{question} 先找題目說的是上午還是下午，再看那句提供的地點。',
  '{question} 午前か午後かを確認して、その文に書かれた場所を探しましょう。',
  '{question} 오전과 오후 중 어느 쪽을 묻는지 확인한 뒤 그 문장에서 장소를 찾으세요.',
];
const noticeTimeHint = [
  '{question} Find the line about time and check which classes it applies to.',
  '{question} Busca la frase sobre el horario y comprueba a qué clases se aplica.',
  '{question} 先找到說時間的那一句，再分辨提到的是哪幾班。',
  '{question} 時刻について書かれた文を探して、どのクラスについて述べているか確認しましょう。',
  '{question} 시간에 관한 문장을 찾아 어느 반에 해당하는지 확인하세요.',
];
const japaneseReadingHints = new Map([
  ['先读动词，再回看前面的短语。', readingHint],
  ['先找通知里限制适用对象的条件，再找动作和时间。', noticeHint],
  ['先找题目说的是上午还是下午，再看那一句给出的地点。', noticePlaceHint],
  ['先找到说时间的那一句，再分辨那里提到的是哪几个班。', noticeTimeHint],
]);
const readingAnswer = [
  '{question} Answer: {answer} Evidence: 「{evidence}」',
  '{question} Respuesta: {answer} Pista del texto: 「{evidence}」',
  '{question} 答案是 {answer}，原文依據為「{evidence}」。',
  '{question} 答え　{answer}　本文の根拠は「{evidence}」です。',
  '{question} 답: {answer} 글 속 근거는 「{evidence}」입니다.',
];
const movePlace = [
  'In this sentence 「{place}」 means “{meaning}”. Keep 「で」 after the new place to mark where the action happens.',
  'En esta frase, 「{place}」 significa «{meaning}». Conserva 「で」 después del lugar nuevo para indicar dónde ocurre la acción.',
  '在這句中「{place}」是「{meaning}」。換了地點後，仍保留標記動作場地的「で」。',
  'この文の「{place}」は「{meaning}」という意味です。新しい場所の後にも、動作の場所を表す「で」を付けます。',
  '이 문장에서 「{place}」는 “{meaning}”이라는 뜻입니다. 동작이 일어나는 곳을 나타내도록 새 장소 뒤에도 「で」를 붙이세요.',
];
const nounRoles = [
  '「{place}」 gives the place of the action. 「{object}」 names the object of the verb.',
  '「{place}」 indica el lugar de la acción. 「{object}」 marca el objeto del verbo.',
  '「{place}」指出動作場地。「{object}」標記動詞的對象。',
  '「{place}」は動作の場所、「{object}」は動詞の対象を示します。',
  '「{place}」는 동작의 장소를, 「{object}」는 동사의 대상을 나타냅니다.',
];
const actionPlace = [
  '「{where}」 marks where the action happens.',
  '「{where}」 indica dónde ocurre la acción.',
  '「{where}」標示動作發生的地點。',
  '「{where}」は動作が行われる場所を示します。',
  '「{where}」는 행동이 일어나는 장소를 나타냅니다.',
];
const actionObject = [
  '「{object}」 marks what the action is done to.',
  '「{object}」 indica sobre qué recae la acción.',
  '「{object}」標示動作的對象。',
  '「{object}」は動作の対象を示します。',
  '「{object}」는 행동의 대상을 나타냅니다.',
];

const animateLocation = [
  '「{activity}」 marks where an action happens. 「{where}」 with 「{verb}」 marks where a person or an animal is.',
  '「{activity}」 indica dónde ocurre una acción. 「{where}」 con 「{verb}」 indica dónde está una persona o un animal.',
  '「{activity}」標記動作發生的地點。「{where}」搭配「{verb}」，標記人或動物所在的地點。',
  '「{activity}」は動作の場所を表します。「{where}」は「{verb}」と一緒に、人や動物がいる場所を表します。',
  '「{activity}」는 동작이 일어나는 곳을 나타냅니다. 「{where}」는 「{verb}」와 함께 사람이나 동물이 있는 곳을 나타냅니다.',
];
const inanimateLocation = [
  '「{activity}」 marks where an action happens. 「{where}」 with 「{verb}」 marks where an object is.',
  '「{activity}」 indica dónde ocurre una acción. 「{where}」 con 「{verb}」 indica dónde está un objeto.',
  '「{activity}」標記動作發生的地點。「{where}」搭配「{verb}」，標記物品所在的地點。',
  '「{activity}」は動作の場所を表します。「{where}」は「{verb}」と一緒に、物がある場所を表します。',
  '「{activity}」는 동작이 일어나는 곳을 나타냅니다. 「{where}」는 「{verb}」와 함께 물건이 있는 곳을 나타냅니다.',
];

const combinedKana = [
  'Together, {kana} is written as {roman} in romaji.',
  'En conjunto, {kana} se escribe {roman} en rōmaji.',
  '{kana} 連讀時寫成羅馬字 {roman}。',
  '{kana} を続けて読むと、ローマ字では {roman} と書きます。',
  '{kana}를 이어 읽으면 로마자로 {roman}라고 적습니다.',
];
const restoredKana = [
  'The hiragana for {roman} is {kana}.',
  'El hiragana de {roman} es {kana}.',
  '羅馬字 {roman} 對應平假名 {kana}。',
  '{roman} をひらがなで書くと {kana} です。',
  '{roman}를 히라가나로 쓰면 {kana}입니다.',
];
const dakutenCopy = [
  'Adding dakuten to 「{base}」 gives 「{voiced}」, written {roman} in romaji.',
  'Añadir dakuten a 「{base}」 da 「{voiced}」, que se escribe {roman} en rōmaji.',
  '「{base}」加濁點後寫成「{voiced}」，以羅馬字寫作 {roman}。',
  '「{base}」に濁点をつけると「{voiced}」になり、ローマ字では {roman} と書きます。',
  '「{base}」에 탁점을 붙인 글자는 「{voiced}」이며, 로마자로 {roman}라고 씁니다.',
];
const handakutenCopy = [
  'Adding the small handakuten circle to 「{base}」 gives 「{voiced}」, written {roman} in romaji.',
  'Añadir el pequeño círculo handakuten a 「{base}」 da 「{voiced}」, que se escribe {roman} en rōmaji.',
  '「{base}」加上小圓圈半濁點後寫成「{voiced}」，以羅馬字寫作 {roman}。',
  '「{base}」に小さな丸の半濁点をつけると「{voiced}」になり、ローマ字では {roman} と書きます。',
  '「{base}」에 작은 원 모양의 반탁점을 붙이면 「{voiced}」가 되며, 로마자로 {roman}라고 씁니다.',
];
const preservedKana = [
  'In 「{before}」 and 「{after}」, the kana in the same positions are {kana}.',
  'En 「{before}」 y 「{after}」, los kana que conservan su posición son {kana}.',
  '「{before}」和「{after}」中，在相同位置保留的假名是 {kana}。',
  '「{before}」と「{after}」で同じ位置に残ったかなは {kana} です。',
  '「{before}」와 「{after}」에서 같은 자리에 남은 가나는 {kana}입니다.',
];
const replacedKana = [
  'The kana at each position changed between 「{before}」 and 「{after}」.',
  'El kana cambió en cada posición entre 「{before}」 y 「{after}」.',
  '「{before}」與「{after}」的每個位置都換了假名。',
  '「{before}」から「{after}」にすると、各位置のかなが変わっています。',
  '「{before}」에서 「{after}」로 바꾸면서 각 자리의 가나가 바뀌었습니다.',
];
const splitKana = [
  'Read each kana: {parts}.', 'Lee cada kana: {parts}.', '逐字讀：{parts}。',
  'かなごとの読みは {parts} です。', '가나를 하나씩 읽으면 {parts}입니다.',
];
const location = [
  'In this sentence, 「{place}」 is where the action happens. Use 「で」.',
  'En esta frase, 「{place}」 es donde ocurre la acción. Usa 「で」.',
  '在這個句子中，「{place}」是動作場所，應用「で」。',
  'この文では「{place}」が動作の場所なので、「で」を使います。',
  '이 문장에서 「{place}」는 행동이 일어나는 장소이므로 「で」를 씁니다.',
];
const destination = [
  'In this sentence, 「{place}」 is the destination. Use 「に」.',
  'En esta frase, 「{place}」 es el destino. Usa 「に」.',
  '在這個句子中，「{place}」是移動的目的地，應用「に」。',
  'この文では「{place}」が移動の行き先なので、「に」を使います。',
  '이 문장에서 「{place}」는 이동의 목적지이므로 「に」를 씁니다.',
];

const targetJapanese = (text) => ({ text, lang: 'ja' });
const kanaGlossPattern = /^([\p{Script=Hiragana}]+) → ([a-zōū]+)，意思是「([^」]+)」。$/u;
const kanaReadingPattern = /^([\p{Script=Hiragana}]+) → ([a-zōū]+(?: · [a-zōū]+)*)。(.*)$/u;
const japaneseSentence = /^(?=[\s\S]*[\p{Script=Hiragana}\p{Script=Katakana}])[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}A-Z0-9\s、。，,.？！!?：:「」・ー]+(?:ました|でした|です|ます|ません|ください|か)[。？！!?.]?$/u;
const japaneseReading = /^[\p{Script=Hiragana}\p{Script=Katakana}\s、。，,.・ー？！!?]+$/u;
const japanesePhrase = /[\p{Script=Hiragana}\p{Script=Katakana}]|^(?:水曜日|午後|市民センター|本|学校|図書館|公園|駅|会社|教室|体育館|食堂|店|家)$/u;

function markedJapanese(copy, locale) {
  return markLessonQuotes(copy, locale, 'ja', (phrase) => japanesePhrase.test(phrase));
}

function displayQuestion(question, locale) {
  if (Object.hasOwn(questionCopy, question)) return lessonCopy(questionCopy[question], locale);
  if (japaneseSentence.test(question)) return targetJapanese(question);
  return undefined;
}

function localizeKana(block, locale) {
  const voiced = /^「([\p{Script=Hiragana}])」是「([\p{Script=Hiragana}])」加(浊点|半浊点)后的写法，罗马字写 ([a-z]+)。$/u.exec(block);
  if (voiced) return lessonCopy(voiced[3] === '浊点' ? dakutenCopy : handakutenCopy, locale, {
    voiced: targetJapanese(voiced[1]), base: targetJapanese(voiced[2]), roman: voiced[4],
  });

  const comparison = /^「([\p{Script=Hiragana}]+)」和「([\p{Script=Hiragana}]+)」(?:中，在相同位置保留的假名是 ([\p{Script=Hiragana}](?:、[\p{Script=Hiragana}])*)。|在相同位置没有保留同一个假名。)$/u.exec(block);
  if (comparison) {
    const [, before, after, preserved] = comparison;
    const pair = { before: targetJapanese(before), after: targetJapanese(after) };
    if (!preserved) return lessonCopy(replacedKana, locale, pair);
    const separator = locale === 'ja' || locale === 'zh-Hant' ? '、' : ', ';
    const kana = preserved.split('、').flatMap((text, index) =>
      index ? [{ text: separator }, targetJapanese(text)] : [targetJapanese(text)]);
    return lessonCopy(preservedKana, locale, { ...pair, kana });
  }

  const gloss = kanaGlossPattern.exec(block);
  if (gloss && Object.hasOwn(meanings, gloss[3])) {
    return lessonCopy(kanaGloss, locale, {
      kana: targetJapanese(gloss[1]), reading: gloss[2], meaning: lessonCopy(meanings[gloss[3]], locale),
    });
  }
  const combined = /^([\p{Script=Hiragana}]+) 连读可写作 ([a-zōū]+)。$/u.exec(block);
  if (combined) return lessonCopy(combinedKana, locale, { kana: targetJapanese(combined[1]), roman: combined[2] });
  const reverse = /^罗马字 ([a-zōū]+) 对应平假名 ([\p{Script=Hiragana}]+)。$/u.exec(block);
  if (reverse) return lessonCopy(restoredKana, locale, { kana: targetJapanese(reverse[2]), roman: reverse[1] });
  const breakdown = /^逐个假名读：([\p{Script=Hiragana}] → [a-z]+(?:、[\p{Script=Hiragana}] → [a-z]+)*)。$/u.exec(block);
  if (breakdown) {
    const parts = breakdown[1].split('、').flatMap((pair, index) => {
      const [kana, roman] = pair.split(' → ');
      const separator = locale === 'ja' || locale === 'zh-Hant' ? '、' : ', ';
      const reading = [targetJapanese(kana), { text: ' → ' + roman }];
      return index === 0 ? reading : [{ text: separator }, ...reading];
    });
    return lessonCopy(splitKana, locale, { parts });
  }
  const reading = kanaReadingPattern.exec(block);
  if (!reading) return undefined;
  if (reading[3] && !Object.hasOwn(kanaNotes, reading[3])) return undefined;
  const localized = lessonCopy(kanaReading, locale, { kana: targetJapanese(reading[1]), reading: reading[2] });
  if (reading[3]) {
    const note = '. ' + lessonCopy(kanaNotes[reading[3]], locale);
    localized.text += note;
    localized.runs.push({ text: note });
  }
  return localized;
}

function localizeReading(block, locale) {
  const hint = /^(.+?) (先.+。)$/u.exec(block);
  const copy = hint && japaneseReadingHints.get(hint[2]);
  const hintedQuestion = copy && displayQuestion(hint[1], locale);
  if (hintedQuestion) return lessonCopy(copy, locale, { question: hintedQuestion });

  const result = /^(.+?) 答案是 (.+?)(?:，原句依据是 | 原文依据是 )(.+)。$/u.exec(block);
  const answeredQuestion = result && displayQuestion(result[1], locale);
  if (answeredQuestion) return lessonCopy(readingAnswer, locale, {
    question: answeredQuestion, answer: targetJapanese(result[2]), evidence: targetJapanese(result[3]),
  });

  const meaning = /^句意 (.+)$/u.exec(block);
  if (meaning && Object.hasOwn(sentenceMeanings, meaning[1])) {
    return lessonCopy(meaningLine, locale, { meaning: lessonCopy(sentenceMeanings[meaning[1]], locale) });
  }
  return undefined;
}

export function localizeJapaneseBlock(evidenceId, block, locale) {
  if (!/^japanese\.(?:kana|particles\.[a-z-]+|reading\.[a-z-]+)$/u.test(evidenceId)) return undefined;
  if (Object.hasOwn(japaneseCopy, block)) return markedJapanese(lessonCopy(japaneseCopy[block], locale), locale);
  if (evidenceId === 'japanese.kana') return localizeKana(block, locale);
  if (evidenceId === 'japanese.particles.place-cloze') {
    const role = /^在这句话里，「(.+)」是(动作发生的地点，用 で|移动的目的地，用 に)。$/u.exec(block);
    if (role) {
      return markedJapanese(lessonCopy(role[2].endsWith('で') ? location : destination, locale, { place: role[1] }).text, locale);
    }
    const blank = /^(?=.*(?:\(\s*\)|\[\s*\]|_{2,}|□))[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}()\[\]□_\s、。.]+$/u;
    if (blank.test(block)) return targetJapanese(block);
  }
  if (block.startsWith('读法 ')) {
    const pronunciation = block.slice('读法 '.length);
    return japaneseReading.test(pronunciation)
      ? lessonCopy(readingLine, locale, { reading: targetJapanese(pronunciation) }) : undefined;
  }
  if (evidenceId === 'japanese.particles.place-contrast') {
    const comparison = /^「([\p{Script=Han}\p{Script=Hiragana}]+で)」标记动作发生的地点。「([\p{Script=Han}\p{Script=Hiragana}]+に)」和「(います|いました|あります|ありました)」一起标记(人或动物|物品)所在的地点。$/u.exec(block);
    if (comparison) {
      const [, activity, where, verb, entity] = comparison;
      return lessonCopy(entity === '物品' ? inanimateLocation : animateLocation, locale, {
        activity: targetJapanese(activity), where: targetJapanese(where), verb: targetJapanese(verb),
      });
    }
  }
  if (evidenceId.startsWith('japanese.reading.')) {
    const reading = localizeReading(block, locale);
    if (reading) return reading;
  }
  if (japaneseSentence.test(block) && !/答案是|原[句文]依据/u.test(block)) return targetJapanese(block);

  const roles = /^([\p{Script=Han}\p{Script=Hiragana}]+で) 是动作地点；动作在这个地方进行。([\p{Script=Han}\p{Script=Hiragana}]+を) 是动作对象；这个名词是动词所指的对象。$/u.exec(block);
  if (roles) return lessonCopy(nounRoles, locale, { place: targetJapanese(roles[1]), object: targetJapanese(roles[2]) });
  const actionAt = /^([\p{Script=Han}\p{Script=Hiragana}]+で) 是动作地点；动作在这个地方进行。$/u.exec(block);
  if (actionAt) return lessonCopy(actionPlace, locale, { where: targetJapanese(actionAt[1]) });
  const actsOn = /^([\p{Script=Han}\p{Script=Hiragana}]+を) 是动作对象；这个名词是动词所指的对象。$/u.exec(block);
  if (actsOn) return lessonCopy(actionObject, locale, { object: targetJapanese(actsOn[1]) });
  const place = /^在这个动作地点的句子中，(.+) 是「([^」]+)」。地点换了，表示动作地点的助词 で 保留。$/u.exec(block);
  if (place && Object.hasOwn(meanings, place[2])) {
    return markedJapanese(lessonCopy(movePlace, locale, { place: place[1], meaning: lessonCopy(meanings[place[2]], locale) }).text, locale);
  }
  return undefined;
}
