import { lessonCopy, markLessonQuotes } from './learning-turn-format.mjs';
import { localizeJapaneseBlock } from './learning-turn-japanese.mjs';

const englishCopy = {
  '原文给出的原因如下；别的原因需要额外证据。': [
    'Here is the reason stated in the passage. Another explanation would need more evidence.',
    'Este es el motivo que indica el texto. Otra explicación necesitaría más pruebas.',
    '以下是原文寫出的原因。其他解釋需要更多證據。',
    '以下は原文に書かれている理由です。別の説明には追加の根拠が必要です。',
    '아래는 글에 나온 이유예요. 다른 설명에는 추가 근거가 필요해요.',
  ],
  '先找到问题中的人物和动作，再找原文用来连接原因与结果的词。': [
    'Find the person and action in the question. Then look for the word that connects the reason to the result.',
    'Busca a la persona y la acción de la pregunta. Luego identifica la palabra que une la causa con el resultado.',
    '先找出問題中的人物和動作，再找原文連接原因與結果的詞。',
    '質問の人物と行動を見つけ、原文で原因と結果をつなぐ語を探しましょう。',
    '질문의 인물과 행동을 찾아보세요. 그런 다음 원문에서 원인과 결과를 잇는 말을 찾으세요.',
  ],
  '这道题的原因可以从你给出的原句直接核对。': [
    'The reason is stated in the sentence you provided.',
    'El motivo aparece en la oración que escribiste.',
    '你提供的原句直接寫出了原因。',
    '入力した原文に理由が書かれています。',
    '입력한 원문에 이유가 직접 나와 있어요.',
  ],
  '先圈出句中表示时间的词。判断动作已经发生，还是经常发生，再选择动词形式。': [
    'Find the word or phrase that tells you when the action happens. Decide whether the sentence describes a completed event or a habit, then choose the verb form.',
    'Busca la palabra o expresión que indica cuándo ocurre la acción. Decide si la frase describe un hecho terminado o un hábito y elige la forma verbal.',
    '找出句中表示時間的詞語。先判斷描述的是已完成的事或習慣，再選動詞形式。',
    '時を表す語句を探しましょう。終わった出来事か習慣かを考えて、動詞の形を選びます。',
    '문장에서 시간을 나타내는 표현을 찾으세요. 끝난 일인지 습관인지 판단한 뒤 동사 형태를 고르세요.',
  ],
  '先核对通知适用于谁、允许什么，再比较到达时间和通知规定的时间。': [
    'Find who the notice applies to and what it allows. Compare the arrival time with the time in the notice.',
    'Comprueba a quién se aplica el aviso y qué permite. Compara la hora de llegada con la del aviso.',
    '先確認通知適用於誰、允許什麼，再把到達時間與規定時間相比。',
    'お知らせの対象と許可される行動を確認します。到着時刻とお知らせの時刻を比べましょう。',
    '안내문이 누구에게 적용되고 무엇을 허용하는지 확인하세요. 도착 시각과 안내문의 시각을 비교하세요.',
  ],
  '可以。通知适用于这个人，且到达时间晚于规定时间。': [
    'Yes. The notice applies to this person, and their arrival is after the stated time.',
    'Sí. El aviso se aplica a esta persona y su llegada es posterior a la hora indicada.',
    '可以。通知適用於這個人，而且到達時間晚於規定時間。',
    'できます。この人はお知らせの対象で、指定された時刻より後に到着しています。',
    '할 수 있습니다. 안내문은 이 사람에게 적용되며, 도착 시각은 명시된 시각보다 늦습니다.',
  ],
  '在题目所给的身份、动作和时间下，这条通知没有明确给出许可。': [
    'The notice gives no clear permission for the person, action, and time in this question.',
    'El aviso no da un permiso claro para la persona, la acción y la hora de la pregunta.',
    '針對問題中的身分、動作與時間，通知未明確給出許可。',
    '質問にある人、行動、時刻については、このお知らせに明確な許可がありません。',
    '질문에 나온 사람, 행동, 시각의 조합에 대해 안내문에는 명확한 허용 사항이 없습니다.',
  ],
  '一般现在时描述经常发生的事。这里的主语是第三人称单数，给动词原形加 -s。': [
    'The simple present describes habits. This subject is third-person singular, so add -s to the base verb.',
    'El presente simple describe hábitos. El sujeto está en tercera persona del singular, así que añade -s al verbo base.',
    '簡單現在式用於描述習慣。這裡的主語是第三人稱單數，動詞原形加 -s。',
    '習慣には単純現在形を使います。この主語は三人称単数なので、動詞の原形に -s を付けます。',
    '단순현재는 습관을 나타냅니다. 이 주어는 3인칭 단수이므로 동사 원형에 -s를 붙입니다.',
  ],
  '先找通知明确允许的动作，再找它在什么条件下仍然适用。把原文的动作和条件与你的问题对照。': [
    'Find the action the notice clearly allows and the condition under which it still applies. Compare those words with the question.',
    'Busca la acción que el aviso permite de forma explícita y la condición en que sigue aplicándose. Compara esas palabras con la pregunta.',
    '找出通知明確允許的動作，再找即使在哪種條件下仍可進行。將原文與問題的動作和條件核對。',
    'お知らせで明示された許可の内容と、その許可が引き続き当てはまる条件を探します。質問と照らし合わせましょう。',
    '안내문이 명확히 허용하는 행동과 그 허용이 계속 적용되는 조건을 찾으세요. 그 두 부분을 질문과 비교하세요.',
  ],
  '可以。通知明确允许你问的这个动作，并说明即使在所写的条件下也可以做。': [
    'Yes. The notice explicitly allows the action in your question and says the permission still applies in the stated situation.',
    'Sí. El aviso permite explícitamente la acción de la pregunta e indica que el permiso se mantiene en la situación descrita.',
    '可以。通知明確允許問題所指的動作，並說在寫明的情況下仍然可以做。',
    'できます。お知らせは質問の行動を明確に許可し、記載された状況でもその許可が有効だと示しています。',
    '할 수 있습니다. 안내문은 질문의 행동을 명시적으로 허용하며, 적힌 상황에서도 그 허용이 적용된다고 말합니다.',
  ],
  '这条通知只说明了原文写出的许可。它没有提供足够信息判断另一个动作、对象或方式是否也被允许。': [
    'The notice gives one specific permission. You would need more information to tell whether it also permits the other action, object, or method in your question.',
    'El aviso da un permiso concreto. Hace falta más información para saber si también permite la otra acción, objeto o método de la pregunta.',
    '通知寫的是一項特定許可。要判斷是否也允許問題中另一種動作、對象或方式，還需要更多資料。',
    'お知らせには特定の許可が書かれています。質問にある別の行動、対象、方法も許可されるかは、追加の情報が必要です。',
    '안내문에 특정한 허용 사항이 나옵니다. 질문 속의 다른 행동, 대상, 방법도 허용되는지 알려면 정보가 더 필요합니다.',
  ],
  '这里的 even when 表示：从句写出的情形原本可能让人以为服务不可用，但通知说许可在这个情形下仍然有效。': [
    'Here, “even when” includes a situation in which you might expect the service to be unavailable. The permission still applies in that situation.',
    'Aquí, «even when» incluye una situación en la que cabría esperar que el servicio estuviera cerrado. El permiso sigue vigente en esa situación.',
    '這裡的「even when」納入一種看起來可能無法使用服務的情況，表示許可在該情況下仍然適用。',
    'ここでの「even when」は、利用できないと思いそうな場合も含めます。その場合でも許可は有効です。',
    '여기서 “even when”은 서비스를 이용할 수 없을 것 같은 상황까지 포함합니다. 그 상황에서도 허용은 계속 적용됩니다.',
  ],
  '先看主语是一个人、几个人，还是 I 或 you。再找表示经常发生的时间短语，决定用哪种动词形式。': [
    'Check whether the subject is one person, several people, “I”, or “you”. Then find the phrase that shows the action is habitual and choose the verb form.',
    'Comprueba si el sujeto es una persona, varias personas, «I» o «you». Luego busca la expresión que indica un hábito y elige la forma verbal.',
    '先看主語是一個人、幾個人、「I」或「you」。再找標記習慣的時間詞，決定動詞形式。',
    '主語が1人、複数、「I」、「you」のどれかを確認しましょう。習慣を表す語句を見つけ、動詞の形を選びます。',
    '주어가 한 사람인지, 여러 사람인지, “I” 또는 “you”인지 확인하세요. 반복되는 행동을 나타내는 표현을 찾아 동사 형태를 고르세요.',
  ],
  '一般现在时描述经常发生的事。这里的主语是第三人称单数，要用相应的动词形式。': [
    'The simple present describes habits. This subject is third-person singular, so use the form that agrees with it.',
    'El presente simple describe hábitos. El sujeto está en tercera persona del singular, por lo que elige la forma que concuerda con él.',
    '簡單現在式用於描述習慣。這裡的主語是第三人稱單數，請用相應的動詞形式。',
    '習慣には単純現在形を使います。この主語は三人称単数なので、それに合った動詞の形を使います。',
    '단순현재는 습관을 나타냅니다. 이 주어는 3인칭 단수이므로 거기에 맞는 동사 형태를 씁니다.',
  ],
  '一般现在时描述经常发生的事。这里的主语用动词原形。': [
    'The simple present describes habits. This subject takes the base form of the verb.',
    'El presente simple describe hábitos. Con este sujeto se usa la forma base del verbo.',
    '簡單現在式用於描述習慣。這裡的主語用動詞原形。',
    '習慣には単純現在形を使います。この主語の場合、動詞は原形です。',
    '단순현재는 습관을 나타냅니다. 이 주어에는 동사의 원형을 씁니다.',
  ],
  'on Saturday 给出日期。next to the park 说明图书馆的位置。': [
    '“on Saturday” gives the day. “next to the park” tells you where the library is.',
    '«on Saturday» indica el día. «next to the park» dice dónde está la biblioteca.',
    '「on Saturday」說明是哪一天，「next to the park」指出圖書館的位置。',
    '「on Saturday」は曜日を示します。「next to the park」は図書館の場所を示します。',
    '“on Saturday”는 요일을, “next to the park”는 도서관이 있는 곳을 알려 줍니다.',
  ],
  '第一个 at 后是见面地点。后句 to the market 表明市场是目的地。': [
    'The words after the first “at” give the meeting place. In the next sentence, “to the market” gives the destination.',
    'Las palabras después del primer «at» indican el punto de encuentro. En la frase siguiente, «to the market» indica el destino.',
    '第一個「at」後面的詞指出見面地點。下一句的「to the market」指出目的地。',
    '最初の「at」に続く語句が待ち合わせ場所です。次の文の「to the market」は行き先を示します。',
    '첫 번째 “at” 뒤에 만나는 장소가 나옵니다. 다음 문장의 “to the market”는 목적지를 알려 줍니다.',
  ],
  '先找到 new members，再读同句的地点短语 near the cafe。': [
    'Find “new members” first. Then look in the same sentence for the place phrase “near the cafe.”',
    'Busca primero «new members». En la misma frase, lee la expresión de lugar «near the cafe».',
    '先找「new members」，再讀同一句中的地點語詞「near the cafe」。',
    'まず「new members」を見つけます。同じ文の中で場所を示す「near the cafe」を読みましょう。',
    '먼저 “new members”를 찾으세요. 같은 문장에서 장소를 나타내는 “near the cafe”를 읽어 보세요.',
  ],
  '前句的 but 引出打乱原计划的情况。留言在后面出现，但不是换地点的原因。': [
    '“but” introduces the weather that disrupted the plan. The note comes later and tells people where to go.',
    '«but» introduce el tiempo que alteró el plan. El aviso aparece después y sirve para indicar adónde ir.',
    '「but」引出打亂原計畫的天氣。留言在之後出現，用來通知參加者去哪裡。',
    '「but」は当初の予定を変えた天気の話につなぎます。後に出てくる貼り紙は行き先を知らせるためです。',
    '“but” 뒤에는 원래 계획을 바꾸게 한 날씨가 나옵니다. 뒤에 나온 안내문은 갈 곳을 알리기 위한 것입니다.',
  ],
  'that street 指 River Street，so 后说明封路造成的结果。': [
    '“that street” refers to River Street. The clause after “so” gives the result of the street closing.',
    '«that street» se refiere a River Street. La oración que sigue a «so» indica la consecuencia del cierre.',
    '「that street」指的是 River Street。「so」後面的分句說明道路關閉帶來的結果。',
    '「that street」は River Street を指します。「so」の後は、通行止めによって起きた結果です。',
    '“that street”는 River Street를 가리킵니다. “so” 뒤에는 도로 폐쇄 때문에 생긴 결과가 나옵니다.',
  ],
  '把店员的建议和后一句的动作联系起来：留下号码让店员到货时联系。': [
    'Connect the clerk’s offer to what Nora does next. Leaving her number lets the clerk call when the book arrives.',
    'Relaciona la oferta del dependiente con lo que hace Nora después. Al dejar su número, puede recibir una llamada cuando llegue el libro.',
    '把店員的提議和 Nora 接下來的舉動連起來。她留下號碼，讓店員在書到貨時打電話。',
    '店員の提案と Nora の次の行動を結びつけましょう。電話番号を残せば、本が入荷したときに店員から連絡をもらえます。',
    '점원의 제안과 Nora가 그다음에 한 일을 연결해 보세요. 전화번호를 남기면 책이 들어왔을 때 점원이 연락할 수 있습니다.',
  ],
  '前一处说队伍进入维修区，后一处说取车柜台改设在门旁。结合两处可推断顾客取车无需经过维修区。原文陈述位置变化，目的由读者推断。': [
    'One clue says the line went into the repair area. A later clue puts the pickup counter by the door. Together they suggest people could collect bikes without crossing the repair area. The text gives the change in location and leaves you to infer the purpose.',
    'Una pista dice que la fila entraba en la zona de reparación. Otra sitúa el mostrador de recogida junto a la puerta. Juntas sugieren que se podían recoger las bicicletas sin cruzar el taller. El texto da el cambio de lugar y deja que deduzcas su propósito.',
    '前一處提到排隊的人進了維修區，後一處說取車櫃台移至門旁。兩處合起來，可推論顧客能避開維修區取車。原文給出位置變化，目的須由讀者推論。',
    '列が修理スペースまで入っていたという手掛かりと、受け取りカウンターが入口のそばに移ったという手掛かりを合わせます。修理スペースを通らずに自転車を受け取れるようにした、と推測できます。文章が述べるのは場所の変化で、目的は読者が推測します。',
    '줄이 수리 구역까지 이어졌다는 단서와 수령대가 문 옆으로 옮겨졌다는 단서를 연결하세요. 손님이 수리 구역을 지나지 않고 자전거를 받을 수 있게 했다고 추론할 수 있습니다. 글은 위치 변화를 말하고 목적은 독자가 추론하게 합니다.',
  ],
  '旧方式让已签收的包裹也被重复检查。新货架按签收状态分开，因此可推断目标是快速区分哪些还要签。': [
    'Under the old system, already signed-for packages were checked again. The new shelves separate packages by signature status. This suggests the goal was to see quickly which packages still needed a signature.',
    'Con el sistema anterior volvían a revisar los paquetes ya firmados. Las nuevas estanterías separan los paquetes según tengan firma. Eso sugiere que querían identificar enseguida cuáles faltaban por firmar.',
    '舊方式讓已簽收的包裹也被重複核對。新架子依簽收狀態分開，所以可推論目的是快速辨認還要簽收的包裹。',
    '以前は署名済みの荷物も再確認していました。新しい棚では署名の有無で荷物を分けています。署名が必要な荷物をすぐ見分けられるようにしたと考えられます。',
    '예전에는 서명한 소포도 다시 확인했습니다. 새 선반은 서명 여부에 따라 소포를 나눕니다. 서명이 남은 소포를 빠르게 구별하려는 목적이라고 추론할 수 있습니다.',
  ],
  '新居民说找不到会场；地址和地图为会场提供定位信息。活动日期与场地不变，因此改动解决的是找路问题。': [
    'New residents said they could not find the halls. Street names and a map help them find the venues. The dates and venues stayed the same, so the change helped with directions.',
    'Los vecinos nuevos dijeron que no encontraban las salas. Los nombres de las calles y el mapa les ayudan a ubicarlas. Las fechas y los lugares siguieron igual, así que el cambio facilitaba encontrar el camino.',
    '新住戶說找不到會場。街名和地圖能幫助他們找到會場。活動的日期和場地維持原樣，所以改動解決的是找路問題。',
    '新しい住民は会場を見つけられないと言いました。通りの名前と地図があれば会場の場所がわかります。日程と会場は変わらなかったので、この変更は行き方をわかりやすくするためだと考えられます。',
    '새 주민들은 행사 장소를 찾지 못했다고 했습니다. 거리 이름과 지도가 있으면 장소를 찾을 수 있습니다. 날짜와 장소는 그대로여서, 길을 찾기 쉽게 한 변경이라고 볼 수 있습니다.',
  ],
  '把两个事件拆开。先说出哪个回答「为什么」，哪个回答「结果怎样」，再选连接词。': [
    'Separate the two events. Decide which one answers “Why?” and which one answers “What happened as a result?” Then choose a connector.',
    'Separa los dos hechos. Decide cuál responde a «¿Por qué?» y cuál responde a «¿Qué ocurrió como consecuencia?». Después elige el conector.',
    '把兩件事拆開。先判斷哪件回答「為什麼」，哪件回答「結果如何」，再選連接詞。',
    '2つの出来事を分けます。「なぜ？」に答えるのはどちらで、「その結果どうなった？」に答えるのはどちらか考えてから、接続語を選びましょう。',
    '두 사건을 나누세요. 어느 쪽이 “왜?”에 답하고 어느 쪽이 “그 결과 무슨 일이 일어났나요?”에 답하는지 정한 뒤 연결어를 고르세요.',
  ],
  '把原因放在前面。用逗号和 so 连接两个完整分句，so 后面写结果。': [
    'Put the cause first. Join the two complete clauses with a comma and “so,” then write the result.',
    'Pon primero la causa. Une las dos oraciones completas con una coma y «so», y escribe después el resultado.',
    '把原因放在前面。用逗號和「so」連接兩個完整分句，在「so」之後寫結果。',
    '理由を先に置きます。独立した二つの節をコンマと「so」でつなぎ、「so」の後に結果を書きます。',
    '원인을 먼저 쓰세요. 두 완전한 절을 쉼표와 “so”로 연결하고 “so” 뒤에 결과를 씁니다.',
  ],
  '可以把 because 从句放在句首。用逗号标出原因从句结束的位置，再接结果。': [
    'The “because” clause can come first. Put a comma at the end of the reason clause before you state the result.',
    'La oración con «because» puede ir al principio. Pon una coma al final de la causa y después escribe el resultado.',
    '可以把「because」子句放在句首。用逗號標出原因子句的結尾，再接結果。',
    '「because」の節は文頭に置けます。理由の節の終わりにコンマを置き、その後に結果を書きます。',
    '“because” 절을 문장 처음에 둘 수 있습니다. 이유를 나타내는 절이 끝나는 곳에 쉼표를 넣고 결과를 이어 씁니다.',
  ],
  'because 引出原因，「结果 because 原因」中先说结果，通常不用逗号。在这里，两个完整分句用 so 连接，先说原因，再用逗号和 so 引出结果。': [
    '“because” introduces a reason. Put the result first and then the “because” clause, usually without a comma. To join two full clauses with “so” here, give the reason first and then use a comma and “so” to introduce the result.',
    '«because» introduce la causa. Expresa primero el resultado y luego la oración con «because», generalmente sin coma. Para unir aquí dos oraciones completas con «so», escribe primero la causa y añade una coma y «so» antes del resultado.',
    '「because」引出原因。先說結果，再接「because」分句，通常不用逗號。這裡若用「so」連接兩個完整分句，先說原因，再用逗號和「so」引出結果。',
    '「because」は理由を導きます。結果の後に「because」の節を置き、通常はコンマを入れません。ここで「so」で独立した2つの節をつなぐなら、理由を先に置き、コンマと「so」の後に結果を続けます。',
    '“because”는 이유를 이끕니다. 결과를 먼저 쓰고 “because” 절을 붙이며, 일반적으로 쉼표는 쓰지 않습니다. 여기서 “so”로 완전한 두 절을 연결할 때는 이유 뒤에 쉼표와 “so”를 써서 결과를 이끄세요.',
  ],
  'because 引出原因。「结果 because 原因」通常不用逗号。把 because 原因从句放在句首时，在它后面用逗号。用 so 连接两个完整分句时，先说原因，再用逗号和 so 引出结果。': [
    '“because” introduces a reason. Use “because” after the result, usually without a comma. If the “because” clause comes first, follow it with a comma. When joining two complete clauses with “so”, put the reason first and use a comma before “so”.',
    '«because» introduce la causa. Si va después del resultado, normalmente se escribe sin coma. Si la oración con «because» va al principio, pon una coma al terminarla. Para unir dos oraciones completas con «so», escribe primero la causa y pon una coma antes de «so».',
    '「because」引出原因。放在結果後面時，通常不用逗號。把「because」分句放到句首時，分句後用逗號。用「so」連接兩個完整分句時，先說原因，在「so」前用逗號。',
    '「because」は理由を導きます。結果の後に置く場合、通常はコンマを入れません。「because」の節が文頭に来るときは、その節の後にコンマを入れます。「so」で独立した2つの節を結ぶなら、理由を先に置き、「so」の前にコンマを入れます。',
    '“because”는 이유를 나타냅니다. 결과 뒤에 “because”를 쓸 때는 보통 쉼표를 넣지 않습니다. “because” 절을 문장 처음에 두면 그 절 뒤에 쉼표를 씁니다. “so”로 완전한 두 절을 연결할 때는 이유를 먼저 쓰고 “so” 앞에 쉼표를 넣습니다.',
  ],
  '找句子中哪个词已经标出了过去时间。看看 did 后面是否还要给主要动词加过去式。': [
    'Find the word that already marks the past. Then check what form the main verb takes after “did.”',
    'Busca la palabra que ya marca el pasado. Luego fíjate en la forma que toma el verbo principal después de «did».',
    '找出句中已標示過去時間的詞，再看看「did」後面的主要動詞該用什麼形式。',
    '過去を示している語を探し、「did」の後の動詞がどの形になるか考えましょう。',
    '이미 과거를 나타내는 단어를 찾으세요. 그런 다음 “did” 뒤에 본동사가 어떤 형태로 오는지 확인하세요.',
  ],
  '一般过去时讲已经结束的事件。肯定句用过去式；did 或 did not 已带有过去时信息，后面的主要动词用原形。': [
    'Use the simple past for completed events. In a statement, use the past form. “did” or “did not” already marks the tense, and the next verb takes its base form.',
    'Usa el pasado simple para hechos terminados. En una afirmación, usa la forma de pasado. «did» o «did not» ya marca el tiempo, y el verbo principal va en su forma base.',
    '一般過去式用於已結束的事件。肯定句用過去式。「did」或「did not」已標示時態，後面的主要動詞用原形。',
    '終わった出来事には単純過去形を使います。肯定文の動詞は過去形にします。「did」や「did not」が時制を示す場合、続く動詞は原形です。',
    '끝난 일을 표현할 때 단순과거를 씁니다. 긍정문에서는 동사의 과거형을 쓰세요. “did”나 “did not”이 이미 시제를 나타내므로 뒤에 오는 본동사는 원형을 씁니다.',
  ],
  'read 的现在和过去拼写相同。现在常读 /riːd/，过去读 /red/。': [
    'The present and past forms of “read” have the same spelling. The present is pronounced /riːd/ and the past /red/.',
    'Las formas de presente y pasado de «read» se escriben igual. El presente se pronuncia /riːd/ y el pasado /red/.',
    '「read」的現在式和過去式拼法相同。現在式讀 /riːd/，過去式讀 /red/。',
    '「read」は現在形も過去形も同じつづりです。現在形は /riːd/、過去形は /red/ と発音します。',
    '“read”는 현재형과 과거형의 철자가 같습니다. 현재형은 /riːd/, 과거형은 /red/로 읽습니다.',
  ],
};

const readingQuestions = {
  'Mia 星期几去图书馆？': ['Which day does Mia go to the library?', '¿Qué día va Mia a la biblioteca?', 'Mia 星期幾去圖書館？', 'Mia が図書館へ行くのは何曜日ですか？', 'Mia는 무슨 요일에 도서관에 가나요?'],
  '他们在哪里见面？': ['Where do they meet?', '¿Dónde se encuentran?', '他們在哪裡見面？', '2人はどこで会いますか？', '두 사람은 어디에서 만나나요?'],
  '新成员在哪里集合？': ['Where do new members meet?', '¿Dónde se reúnen los nuevos miembros?', '新成員在哪裡集合？', '新しいメンバーはどこに集まりますか？', '새 회원들은 어디에서 모이나요?'],
  '为什么把活动改到室内？': ['Why was the workshop moved indoors?', '¿Por qué se trasladó el taller al interior?', '為什麼把活動改到室內？', 'なぜワークショップの場所を屋内に変えましたか？', '왜 워크숍을 실내로 옮겼나요?'],
  '为什么 Dean 改走另一条路？': ['Why did Dean take a different route?', '¿Por qué tomó Dean otro camino?', '為什麼 Dean 改走另一條路？', 'Dean はなぜ別の道を通りましたか？', 'Dean은 왜 다른 길로 갔나요?'],
  'Nora 为什么留下号码？': ['Why did Nora leave her number?', '¿Por qué dejó Nora su número?', 'Nora 為什麼留下電話號碼？', 'Nora はなぜ電話番号を残しましたか？', 'Nora는 왜 전화번호를 남겼나요?'],
};

const basicReadingHint = [
  '{question} Find the person and action in the question, then locate the relevant phrase in the passage.',
  '{question} Localiza la persona y la acción de la pregunta. Luego busca la expresión correspondiente en el texto.',
  '{question} 先在問題中找出人物和動作，再回原文圈出相關語詞。',
  '{question} まず質問の人物と動作を探し、本文で対応する語句に印をつけましょう。',
  '{question} 질문에서 사람과 행동을 찾고, 지문에서 그에 해당하는 표현을 찾아 표시하세요.',
];
const inferenceHint = [
  '{question} Find how things were before and what the person changed. Link the two clues.',
  '{question} Busca cómo eran las cosas antes y qué cambió la persona. Relaciona las dos pistas.',
  '{question} 先找事情原本的情形，再找人物做了什麼改變。把這兩處線索連起來。',
  '{question} 変更の前の状態と、その人物が変えたことを探し、2つの手掛かりを結びつけましょう。',
  '{question} 원래 상황과 인물이 바꾼 것을 찾으세요. 두 단서를 연결해 보세요.',
];
const readingAnswer = [
  '{question} Answer: {answer} Evidence: “{evidence}”.',
  '{question} Respuesta: {answer} Pista del texto: «{evidence}».',
  '{question} 答案是 {answer} 原文依據為「{evidence}」。',
  '{question} 答えは {answer} です。本文の根拠は「{evidence}」です。',
  '{question} 답은 {answer}입니다. 지문의 근거는 “{evidence}”입니다.',
];
const reasonAndResult = [
  'The reason is “{reason}”. The result is “{result}”.',
  'La causa es «{reason}». El resultado es «{result}».',
  '原因是「{reason}」，結果是「{result}」。',
  '理由は「{reason}」、結果は「{result}」です。',
  '이유는 “{reason}”이고, 결과는 “{result}”입니다.',
];
const verbForms = [
  'The past tense of “{base}” is “{past}”.',
  'El pasado de «{base}» es «{past}».',
  '「{base}」的過去式是「{past}」。',
  '「{base}」の過去形は「{past}」です。',
  '“{base}”의 과거형은 “{past}”입니다.',
];

const noticeCondition = [
  'The key condition is “{condition}”.', 'La condición clave es «{condition}».', '關鍵條件是「{condition}」。',
  '条件の根拠は「{condition}」です。', '주요 조건은 “{condition}”입니다.',
];
const timedEvidence = [
  'The arrival time “{arrival}” is after “{opens}”. The notice gives “{path}” as the route.',
  'La llegada a las «{arrival}» es posterior a «{opens}». El aviso indica «{path}» como acceso.',
  '到達時間「{arrival}」晚於「{opens}」。通知指定通道為「{path}」。',
  '到着時刻の「{arrival}」は「{opens}」より後です。お知らせが指定する経路は「{path}」です。',
  '도착 시각 “{arrival}”은 “{opens}”보다 늦습니다. 안내문이 지정한 통로는 “{path}”입니다.',
];
const pastTimeClue = [
  '“{time}” tells you the event is already in the past, so use the simple past.',
  '«{time}» sitúa el hecho en el pasado. Usa el pasado simple.',
  '「{time}」說明動作已經發生，所以用簡單過去式。',
  '「{time}」から、すでに起きた出来事とわかります。単純過去形を使います。',
  '“{time}”은 이미 일어난 일을 나타내므로 단순과거형을 씁니다.',
];
const routineClue = [
  '“{time}” tells you that the action is a habit.',
  '«{time}» indica que la acción es habitual.',
  '「{time}」指出動作經常發生。',
  '「{time}」は繰り返し行う習慣を表します。',
  '“{time}”은 반복하는 습관을 나타냅니다.',
];
const fillVerb = [
  'Use the verb “{verb}”.', 'Usa el verbo «{verb}».', '使用動詞「{verb}」。',
  '動詞は「{verb}」を使います。', '동사 “{verb}”를 씁니다.',
];

const targetEnglish = (text) => ({ text, lang: 'en' });
const englishText = /^[\p{Script=Latin}\d][\p{Script=Latin}\p{M}\d\s.,;:’'"?!/–()\-]*$/u;

const referencedEnglish = new Set(['on Saturday', 'next to the park', 'at', 'to the market', 'new members',
  'near the cafe', 'but', 'that street', 'so', 'because', 'did', 'did not', 'read', 'even when', 'I', 'you']);

function displayQuestion(question, locale) {
  if (Object.hasOwn(readingQuestions, question)) return lessonCopy(readingQuestions[question], locale);
  if (englishText.test(question)) return targetEnglish(question);
  return undefined;
}

function englishBlock(evidenceId, block, locale) {
  if (!/^english\.(?:connectors|past(?:\.(?:present-agreement|time-choice))?|reading\.[a-z-]+)$/u.test(evidenceId)) return undefined;
  if (Object.hasOwn(englishCopy, block)) {
    return markLessonQuotes(lessonCopy(englishCopy[block], locale), locale, 'en', (phrase) => referencedEnglish.has(phrase));
  }
  if (evidenceId === 'english.reading.supplied-cause') {
    const causal = /^(原句|原因) “(.+)”$/u.exec(block);
    if (causal && englishText.test(causal[2])) {
      const labels = causal[1] === '原句' ? [
        'Original sentence', 'Oración original', '原句', '原文', '원문',
      ] : ['Reason', 'Motivo', '原因', '理由', '이유'];
      return lessonCopy(labels.map((label) => label + ' · {phrase}'), locale, { phrase: targetEnglish(causal[2]) });
    }
  }
  if (evidenceId === 'english.reading.supplied-notice') {
    const marked = /^关键条件是 “(.+)”。$/u.exec(block);
    if (marked && englishText.test(marked[1])) {
      return lessonCopy(noticeCondition, locale, { condition: targetEnglish(marked[1]) });
    }
    const timed = /^到达时间 “(.+)” 晚于规定时间 “(.+)”。通知指定的通道是 “(.+)”。$/u.exec(block);
    if (timed && timed.slice(1).every((phrase) => englishText.test(phrase))) {
      return lessonCopy(timedEvidence, locale, {
        arrival: targetEnglish(timed[1]), opens: targetEnglish(timed[2]), path: targetEnglish(timed[3]),
      });
    }
  }
  if (evidenceId === 'english.past.present-agreement' || evidenceId === 'english.past.time-choice') {
    const past = /^这里的时间提示 “([A-Za-z0-9 ]+)” 表示动作已经发生，因此用过去式。$/u.exec(block);
    if (past) return lessonCopy(pastTimeClue, locale, { time: targetEnglish(past[1]) });
    const routine = /^时间提示 “([A-Za-z0-9 ]+)” 表示经常发生的动作。$/u.exec(block);
    if (routine) return lessonCopy(routineClue, locale, { time: targetEnglish(routine[1]) });
    const filled = /^(?:空格应填|应使用动词) “([a-z]+)”。$/u.exec(block);
    if (filled) return lessonCopy(fillVerb, locale, { verb: targetEnglish(filled[1]) });
  }
  const isReading = evidenceId.startsWith('english.reading.');
  if (isReading) {
    const hint = /^(.+?) (先找到问题中的人物和动作，再回(?:到)?原文圈出相关短语。|先找事情原来是什么样，再找人物做了什么改变。把两处线索连起来。)$/u.exec(block);
    const hintedQuestion = hint && displayQuestion(hint[1], locale);
    if (hintedQuestion) {
      const row = hint[2].startsWith('先找事情') ? inferenceHint : basicReadingHint;
      return lessonCopy(row, locale, { question: hintedQuestion });
    }
    const result = /^(.+?) 答案是 (.+?) 证据是 “(.+)”。$/u.exec(block);
    const answeredQuestion = result && displayQuestion(result[1], locale);
    if (answeredQuestion && englishText.test(result[2]) && englishText.test(result[3])) {
      return lessonCopy(readingAnswer, locale, {
        question: answeredQuestion, answer: targetEnglish(result[2]), evidence: targetEnglish(result[3]),
      });
    }
  }
  if (evidenceId === 'english.connectors') {
    const clauses = /^原因是 “(.+)”，结果是 “(.+)”。$/u.exec(block);
    if (clauses && clauses.slice(1).every((text) => englishText.test(text))) {
      return lessonCopy(reasonAndResult, locale, { reason: targetEnglish(clauses[1]), result: targetEnglish(clauses[2]) });
    }
  }
  if (evidenceId === 'english.past') {
    const verb = /^([a-z]+) 的过去式是 ([a-z]+)。$/u.exec(block);
    if (verb) return lessonCopy(verbForms, locale, { base: targetEnglish(verb[1]), past: targetEnglish(verb[2]) });
  }
  if (englishText.test(block)) return targetEnglish(block);
  return undefined;
}

export function localizeLanguageBlock(evidenceId, block, locale) {
  if (evidenceId.startsWith('english.')) return englishBlock(evidenceId, block, locale);
  if (evidenceId.startsWith('japanese.')) return localizeJapaneseBlock(evidenceId, block, locale);
  return undefined;
}
