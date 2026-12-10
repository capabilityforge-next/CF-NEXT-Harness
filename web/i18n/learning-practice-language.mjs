import { kanaRomaji } from '../skills/japanese-kana.mjs';
import { LOCALES } from './index.mjs';

// Language examples, answer choices, and quoted evidence stay in the language being studied.
function translations(en, es, traditional, ja, ko) {
  return { en, es, 'zh-Hant': traditional, ja, ko };
}

const readingEnglish = {
  library: {
    sourceQuestion: 'Mia 星期几去图书馆？',
    question: translations(
      'What day does Mia go to the library?',
      '¿Qué día va Mia a la biblioteca?',
      'Mia 星期幾去圖書館？',
      'Mia は何曜日に図書館に行きますか。',
      'Mia는 무슨 요일에 도서관에 가나요?',
    ),
    explanation: translations(
      '“on Saturday” tells you the day. “next to the park” tells you where the library is.',
      '«on Saturday» indica el día. «next to the park» indica dónde está la biblioteca.',
      '「on Saturday」指出是哪一天，「next to the park」說明圖書館的位置。',
      '曜日は「on Saturday」で分かります。「next to the park」は図書館の場所です。',
      '“on Saturday”는 요일을 알려 줍니다. “next to the park”는 도서관의 위치를 알려 줍니다.',
    ),
  },
  station: {
    sourceQuestion: '他们在哪里见面？',
    question: translations(
      'Where do they meet?',
      '¿Dónde se encuentran?',
      '他們在哪裡見面？',
      '2 人はどこで会いますか。',
      '두 사람은 어디에서 만나나요?',
    ),
    explanation: translations(
      '“meet at the station” gives the meeting place. “to the market” later in the passage gives their destination.',
      '«meet at the station» indica el lugar de encuentro. «to the market» indica su destino.',
      '「meet at the station」給出見面的地點，後面的「to the market」指出目的地。',
      '待ち合わせの場所は「meet at the station」で分かります。あとの「to the market」は行き先です。',
      '“meet at the station”이 만나는 장소를 알려 줍니다. 뒤의 “to the market”은 목적지를 나타냅니다.',
    ),
  },
  club: {
    sourceQuestion: '新成员在哪里集合？',
    question: translations(
      'Where do the new members meet?',
      '¿Dónde se reúnen los nuevos miembros?',
      '新成員在哪裡集合？',
      '新しく入った人たちはどこに集まりますか。',
      '새 회원들은 어디에서 모이나요?',
    ),
    explanation: translations(
      'Find “new members,” then read “near the cafe” in the same sentence for the meeting place.',
      'Localiza «new members» y busca en esa misma oración «near the cafe», que indica el lugar de reunión.',
      '先找到「new members」，同一句的「near the cafe」就是集合地點。',
      '「new members」を見つけ、同じ文の「near the cafe」で集合場所を確かめます。',
      '“new members”를 찾고 같은 문장의 “near the cafe”에서 모이는 장소를 확인하세요.',
    ),
  },
  garden: {
    sourceQuestion: '为什么把活动改到室内？',
    question: translations(
      'Why was the workshop moved indoors?',
      '¿Por qué se trasladó el taller al interior?',
      '為什麼把活動改到室內？',
      'どうして講座を屋内に移したのですか。',
      '왜 강좌 장소를 실내로 바꾸었나요?',
    ),
    explanation: translations(
      '“rain was expected,” introduced by “but,” explains the change of plan. The note at the gate was left afterward.',
      '«rain was expected», introducido por «but», explica el cambio de planes. El aviso en la entrada se dejó después.',
      '「but」引出改變計畫的原因「rain was expected」。門口的留言是後來才貼的。',
      '「but」に続く「rain was expected」が、予定を変えた理由です。門の掲示はその後の行動です。',
      '“but” 뒤의 “rain was expected”가 계획을 바꾼 이유입니다. 입구의 안내문은 그 뒤에 남겼습니다.',
    ),
  },
  cafe: {
    sourceQuestion: '为什么 Dean 改走另一条路？',
    question: translations(
      'Why does Dean take a different route?',
      '¿Por qué Dean toma otro camino?',
      'Dean 為什麼改走另一條路？',
      'Dean はなぜ別の道を通るのですか。',
      'Dean은 왜 다른 길로 가나요?',
    ),
    explanation: translations(
      '“that street” refers to River Street. In “that street is closed, so he takes a different route,” “so” introduces what happens as a result.',
      '«that street» se refiere a River Street. En «that street is closed, so he takes a different route», «so» introduce la consecuencia.',
      '「that street」指 River Street。「that street is closed, so he takes a different route」中的「so」引出封路的結果。',
      '「that street」は River Street のことです。「that street is closed, so he takes a different route」の「so」が結果を導きます。',
      '“that street”는 River Street를 가리킵니다. “that street is closed, so he takes a different route”에서 “so” 뒤에 결과가 나옵니다.',
    ),
  },
  bookshop: {
    sourceQuestion: 'Nora 为什么留下号码？',
    question: translations(
      'Why did Nora leave her phone number?',
      '¿Por qué Nora dejó su número de teléfono?',
      'Nora 為什麼留下電話號碼？',
      'Nora は何のために電話番号を残したのですか。',
      'Nora는 왜 전화번호를 남겼나요?',
    ),
    explanation: translations(
      'Connect “the clerk offered to call when it came in” with “Nora left her number.” The clerk can then let her know when the book arrives.',
      'Relaciona «the clerk offered to call when it came in» con «Nora left her number». Así el personal de la tienda puede avisarle cuando llegue el libro.',
      '把「the clerk offered to call when it came in」和「Nora left her number」連起來。書到貨時，店員就能聯絡她。',
      '「the clerk offered to call when it came in」と「Nora left her number」を結び付けます。本が入荷したら店員が連絡できます。',
      '“the clerk offered to call when it came in”과 “Nora left her number”를 연결해 보세요. 책이 들어오면 점원이 연락할 수 있습니다.',
    ),
  },
  repair: {
    sourceQuestion: 'Why did the manager probably add a counter by the door?',
    explanation: translations(
      '“the queue reached the repair benches” and “opened a pick-up counter by the door” together suggest that people collecting bikes can avoid crossing the repair area. The passage states what changed, and the reader infers why.',
      '«the queue reached the repair benches» y «opened a pick-up counter by the door» indican que quienes recogen sus bicicletas pueden evitar la zona de reparaciones. El texto explica el cambio y el lector infiere el motivo.',
      '把「the queue reached the repair benches」與「opened a pick-up counter by the door」連起來，就能推論取車的顧客可以避開維修區。原文交代改動，原因由讀者推論。',
      '「the queue reached the repair benches」と「opened a pick-up counter by the door」を合わせると、自転車を受け取る人は修理場を通らずに済むと推測できます。本文が述べるのは変更点で、理由はそこから読み取ります。',
      '“the queue reached the repair benches”와 “opened a pick-up counter by the door”를 연결하면 자전거를 찾는 손님이 수리 구역을 지나지 않아도 됨을 추론할 수 있습니다. 글은 바뀐 점을 알려 주고, 이유는 독자가 추론합니다.',
    ),
  },
  parcel: {
    sourceQuestion: 'Why did Dara probably add the two shelves?',
    explanation: translations(
      'Staff repeatedly checked parcels that were already signed for. Keeping “one for signed parcels and the other for those still waiting” lets them tell at a glance which parcels need a signature.',
      'El personal volvía a revisar paquetes ya firmados. Tener «one for signed parcels and the other for those still waiting» permite identificar enseguida cuáles necesitan firma.',
      '員工曾重複檢查已簽收的包裹。「one for signed parcels and the other for those still waiting」表示貨架依狀態分開，就能快速辨認仍需簽收的包裹。',
      'すでに署名済みの荷物も、職員は重ねて確認していました。「one for signed parcels and the other for those still waiting」のように分けると、まだ署名が必要な荷物がひと目で分かります。',
      '직원들은 이미 서명된 소포까지 다시 확인하고 있었습니다. “one for signed parcels and the other for those still waiting”처럼 나누면 서명이 필요한 소포를 바로 알 수 있습니다.',
    ),
  },
  'community-board': {
    sourceQuestion: 'Why did Lina probably add the map?',
    explanation: translations(
      'New residents “could not find the halls,” so Lina “put a small map beside the list.” The unchanged dates and venues support the inference that the map helps people find where to go.',
      'Los nuevos vecinos «could not find the halls», así que Lina «put a small map beside the list». Las fechas y los lugares se mantuvieron, lo que apoya la idea de que el mapa sirve para orientarse.',
      '新居民「could not find the halls」，所以 Lina「put a small map beside the list」。日期與場地不變，支持地圖是為了幫助大家找路的推論。',
      '新しく来た住民は「could not find the halls」と話しました。そこで Lina は「put a small map beside the list」とあります。日時と会場は変わっていないので、地図は行き先を見つけるためだと読み取れます。',
      '새 주민들은 “could not find the halls”라고 했고, Lina는 “put a small map beside the list”로 대응했습니다. 날짜와 장소가 그대로이므로 지도가 길을 찾도록 돕기 위한 것임을 추론할 수 있습니다.',
    ),
  },
};

const readingJapanese = {
  library: {
    sourceQuestion: '昨天在哪里读书？',
    question: translations(
      'Where did the person read yesterday?',
      '¿Dónde leyó ayer la persona?',
      '昨天在哪裡讀書？',
      'きのう、どこで本を読みましたか。',
      '어제 어디에서 책을 읽었나요?',
    ),
    explanation: translations(
      '「図書館で」 gives the place. 「本を」 marks what was read. 「読みました」 is a polite past form.',
      '「図書館で」 indica el lugar, 「本を」 marca lo que se leyó y 「読みました」 es una forma cortés del pasado.',
      '「図書館で」指出動作地點，「本を」指出讀的對象，「読みました」是禮貌體過去式。',
      '「図書館で」は場所、「本を」は読んだものを示します。「読みました」は丁寧な過去の形です。',
      '「図書館で」는 장소, 「本を」는 읽은 대상을 나타냅니다. 「読みました」는 공손한 과거 형태입니다.',
    ),
  },
  tea: {
    sourceQuestion: '今天早上喝了什么？',
    question: translations(
      'What did the person drink this morning?',
      '¿Qué bebió la persona esta mañana?',
      '今天早上喝了什麼？',
      'けさ、何を飲みましたか。',
      '오늘 아침에 무엇을 마셨나요?',
    ),
    explanation: translations(
      '「けさ」 means this morning. 「うちで」 gives the place, and 「お茶を」 marks what was drunk.',
      '「けさ」 significa esta mañana. 「うちで」 indica el lugar y 「お茶を」 marca lo que se bebió.',
      '「けさ」指今天早上，「うちで」指出動作地點，「お茶を」指出喝的東西。',
      '「けさ」は今日の朝、「うちで」は場所を表します。「お茶を」が飲んだものです。',
      '「けさ」는 오늘 아침, 「うちで」는 장소를 나타냅니다. 「お茶を」가 마신 대상입니다.',
    ),
  },
  station: {
    sourceQuestion: '约定几点见面？',
    question: translations(
      'What time is the meeting?',
      '¿A qué hora es el encuentro?',
      '約定幾點見面？',
      '何時に会いますか。',
      '몇 시에 만나기로 했나요?',
    ),
    explanation: translations(
      '「七時に」 marks the time. 「駅で」 gives the station as the place where the meeting happens.',
      '「七時に」 indica la hora y 「駅で」 sitúa el encuentro en la estación.',
      '「七時に」標明時間點，「駅で」指見面這個動作在車站發生。',
      '「七時に」が会う時刻を示します。「駅で」は会う場所です。',
      '「七時に」는 만나는 시각을, 「駅で」는 만나는 장소를 나타냅니다.',
    ),
  },
  park: {
    sourceQuestion: '和谁一起去公园？',
    question: translations(
      'Who is going along to the park?',
      '¿Quién acompaña a la persona al parque?',
      '和誰一起去公園？',
      'だれと公園へ行きますか。',
      '누구와 함께 공원에 가나요?',
    ),
    explanation: translations(
      '「日曜日に」 marks when. 「友だちと」 tells you who is going along, and 「公園へ」 gives the direction.',
      '「日曜日に」 indica cuándo. 「友だちと」 indica con quién va, y 「公園へ」 expresa la dirección.',
      '「日曜日に」標明時間，「友だちと」說明和誰一起，「公園へ」指前往的方向。',
      '「日曜日に」は時、「友だちと」は一緒に行く相手、「公園へ」は向かう先を示します。',
      '「日曜日に」는 시간, 「友だちと」는 함께 가는 사람, 「公園へ」는 향하는 곳을 나타냅니다.',
    ),
  },
  books: {
    sourceQuestion: '这是谁的笔记本？',
    question: translations(
      'Whose notebook is it?',
      '¿De quién es el cuaderno?',
      '這是誰的筆記本？',
      'これはだれのノートですか。',
      '누구의 공책인가요?',
    ),
    explanation: translations(
      '「これは」 introduces the topic. 「私の」 means mine, and 「です」 makes the statement polite.',
      '「これは」 introduce el tema. 「私の」 significa «mío» y 「です」 le da un tono cortés a la afirmación.',
      '「これは」提出談論的主題，「私の」表示屬於我，「です」是禮貌表達。',
      '「これは」で話題を示します。「私の」は自分の持ち物であることを表し、「です」は丁寧な言い方です。',
      '「これは」는 화제를 소개합니다. 「私の」는 내 것이라는 뜻이고, 「です」는 공손한 표현입니다.',
    ),
  },
  bus: {
    sourceQuestion: '今天怎样去店里？',
    question: translations(
      'How is the person getting to the shop today?',
      '¿Cómo va hoy la persona a la tienda?',
      '今天怎麼去店裡？',
      'きょう、何で店へ行きますか。',
      '오늘 무엇을 타고 가게에 가나요?',
    ),
    explanation: translations(
      '「バスで」 gives the means of transportation. 「店へ」 gives the direction of travel.',
      '「バスで」 indica el medio de transporte y 「店へ」 la dirección.',
      '「バスで」指出交通方式，「店へ」表示前往的方向。',
      '「バスで」は交通手段、「店へ」は向かう先を示します。',
      '「バスで」는 교통수단을, 「店へ」는 향하는 곳을 나타냅니다.',
    ),
  },
  clinic: {
    sourceQuestion: '午前中に来られない人は、いつまでに何をしますか。',
    explanation: translations(
      'The clinic is closed on Saturday afternoon. “午前中に来られない方は” tells you who must call, and “金曜日までに” sets Friday as the deadline.',
      'La clínica cierra el sábado por la tarde. «午前中に来られない方は» indica quién debe llamar y «金曜日までに» fija el viernes como plazo.',
      '診所週六下午休診。「午前中に来られない方は」指出哪些人必須打電話，「金曜日までに」表示期限是週五。',
      '土曜の午後は休みです。「午前中に来られない方は」が電話する人を、「金曜日までに」がその期限を示します。',
      '토요일 오후에는 진료하지 않습니다. “午前中に来られない方は”는 전화해야 하는 사람을, “金曜日までに”는 금요일까지라는 기한을 알려 줍니다.',
    ),
  },
  'course-room': {
    sourceQuestion: '水曜日の午後のクラスに参加する人は、どこへ行きますか。',
    explanation: translations(
      'Find “午後のクラスは、市民センターに変わります.” “市民センター” is the new location for the afternoon class. “予定どおり” describes its time.',
      'Localiza «午後のクラスは、市民センターに変わります». «市民センター» es la nueva sede de la clase de la tarde. «予定どおり» se refiere al horario.',
      '從「午後のクラスは、市民センターに変わります」可找到下午班的新地點「市民センター」。「予定どおり」說的是時間照舊。',
      '「午後のクラスは、市民センターに変わります」から、新しい会場は「市民センター」だと分かります。「予定どおり」は時刻のことです。',
      '“午後のクラスは、市民センターに変わります”에서 오후 수업의 새 장소인 “市民センター”를 찾을 수 있습니다. “予定どおり”는 시간이 그대로라는 뜻입니다.',
    ),
  },
  'library-return': {
    sourceQuestion: '日曜日にDVDを返したかった人は、どうしますか。',
    explanation: translations(
      '“DVDは入れないでください” excludes DVDs from the return box. “月曜日に窓口へ持ってきてください” gives the new day and place.',
      '«DVDは入れないでください» excluye los DVD del buzón de devoluciones. «月曜日に窓口へ持ってきてください» indica el nuevo día y lugar.',
      '「DVDは入れないでください」表示 DVD 不能投入還書箱。「月曜日に窓口へ持ってきてください」說明改在週一拿到櫃檯。',
      '「DVDは入れないでください」から、返却ポストに DVD は入れられないと分かります。「月曜日に窓口へ持ってきてください」が返す日と場所です。',
      '“DVDは入れないでください”는 DVD를 반납함에 넣을 수 없다는 뜻입니다. “月曜日に窓口へ持ってきてください”가 반납할 날과 장소를 알려 줍니다.',
    ),
  },
};

const particleExplanations = {
  desk: translations(
    '「家」 is the place where the letter is written, so use 「で」.',
    '「家」 es el lugar donde se escribe la carta, así que se usa 「で」.',
    '「家」是寫信的地點，所以填「で」。',
    '「家」は手紙を書く場所なので「で」を使います。',
    '「家」는 편지를 쓰는 장소이므로 「で」를 씁니다.',
  ),
  hour: translations(
    '「八時」 names a time, so use 「に」.',
    '「八時」 indica una hora concreta, así que se usa 「に」.',
    '「八時」是具體時間點，所以填「に」。',
    '「八時」は時刻なので「に」を使います。',
    '「八時」는 구체적인 시각이므로 「に」를 씁니다.',
  ),
  tea: translations(
    '「お茶」 is what someone drinks, so use 「を」.',
    '「お茶」 indica lo que se bebe, así que se usa 「を」.',
    '「お茶」是喝的對象，所以填「を」。',
    '「お茶」は飲むものなので「を」を使います。',
    '「お茶」는 마시는 대상이므로 「を」를 씁니다.',
  ),
  bag: translations(
    '「友だちの かばん」 means a friend’s bag, so use 「の」.',
    '「友だちの かばん」 significa «el bolso de un amigo», así que se usa 「の」.',
    '「友だちの かばん」表示朋友的包，所以填「の」。',
    '「友だちの かばん」は友だちが持ち主なので「の」を使います。',
    '「友だちの かばん」은 친구의 가방이라는 뜻이므로 「の」를 씁니다.',
  ),
  bus: translations(
    '「バス」 is the means of travel, so use 「で」.',
    '「バス」 es el medio de transporte, así que se usa 「で」.',
    '「バス」是交通工具，所以填「で」。',
    '「バス」は移動手段なので「で」を使います。',
    '「バス」는 교통수단이므로 「で」를 씁니다.',
  ),
  park: translations(
    '「友だちと」 means going with a friend, so use 「と」.',
    '「友だちと」 significa ir con un amigo, así que se usa 「と」.',
    '「友だちと」表示和朋友一起，所以填「と」。',
    '「友だちと」で一緒に行く相手を表します。「と」を使います。',
    '「友だちと」는 친구와 함께 간다는 뜻이므로 「と」를 씁니다.',
  ),
  photo: translations(
    '「公園」 is where someone takes the photo, so use 「で」.',
    '「公園」 indica el lugar donde se toma la foto, así que se usa 「で」.',
    '「公園」是拍照的地點，所以填「で」。',
    '「公園」は写真を撮る場所なので「で」を使います。',
    '「公園」은 사진을 찍는 장소이므로 「で」를 씁니다.',
  ),
  scissors: translations(
    'The scissors are the tool used to cut the paper. Use 「で」.',
    'Las tijeras son la herramienta para cortar el papel. Usa 「で」.',
    '剪刀是剪紙用的工具。請填「で」。',
    '「はさみ」は紙を切る道具です。「で」を使います。',
    '가위는 종이를 자를 때 쓰는 도구예요. 「で」를 씁니다.',
  ),
  brush: translations(
    'The brush is the tool used to write the name. Use 「で」.',
    'El pincel es la herramienta para escribir el nombre. Usa 「で」.',
    '毛筆是寫名字用的工具。請填「で」。',
    '「筆」は名前を書く道具です。「で」を使います。',
    '붓은 이름을 쓸 때 쓰는 도구예요. 「で」를 씁니다.',
  ),
  spoon: translations(
    'The spoon is the utensil used for the soup. Use 「で」.',
    'La cuchara es el utensilio para tomar la sopa. Usa 「で」.',
    '湯匙是喝湯用的餐具。請填「で」。',
    '「スプーン」はスープを飲む道具です。「で」を使います。',
    '숟가락은 수프를 먹을 때 쓰는 도구예요. 「で」를 씁니다.',
  ),
  'station-destination': translations(
    '「駅」 is the destination of 「行きます」, so use 「に」.',
    '「駅」 es el destino de 「行きます」, así que se usa 「に」.',
    '「駅」是「行きます」的目的地，所以用「に」。',
    '「駅」は「行きます」の行き先なので「に」を使います。',
    '「駅」는 「行きます」의 목적지이므로 「に」를 씁니다.',
  ),
  'school-destination': translations(
    '「学校」 is the destination of 「行きます」, so use 「に」.',
    '「学校」 es el destino de 「行きます」, así que se usa 「に」.',
    '「学校」是「行きます」的目的地，所以用「に」。',
    '「学校」は「行きます」の行き先なので「に」を使います。',
    '「学校」는 「行きます」의 목적지이므로 「に」를 씁니다.',
  ),
  'office-destination': translations(
    '「会社」 is the destination of 「行きます」, so use 「に」.',
    '「会社」 es el destino de 「行きます」, así que se usa 「に」.',
    '「会社」是「行きます」的目的地，所以用「に」。',
    '「会社」は「行きます」の行き先なので「に」を使います。',
    '「会社」는 「行きます」의 목적지이므로 「に」를 씁니다.',
  ),
  'new-book': translations(
    '「新しい本」 is what someone reads, so use 「を」.',
    '「新しい本」 indica lo que se lee, así que se usa 「を」.',
    '「新しい本」是讀的對象，所以填「を」。',
    '「新しい本」は読むものなので「を」を使います。',
    '「新しい本」은 읽는 대상이므로 「を」를 씁니다.',
  ),
};

const kanaExceptions = {
  'は': translations(
    ' As a topic particle, は is usually read wa.',
    ' Como partícula temática, は se suele leer wa.',
    ' 作主題助詞時，は 通常讀作 wa。',
    ' 話題を示す助詞の「は」は、普通 wa と読みます。',
    ' 화제를 표시하는 조사로 쓰일 때 は는 보통 wa로 읽습니다.',
  ),
  'へ': translations(
    ' As a direction particle, へ is usually read e.',
    ' Como partícula de dirección, へ se suele leer e.',
    ' 作方向助詞時，へ 通常讀作 e。',
    ' 方向を示す助詞の「へ」は、普通 e と読みます。',
    ' 방향을 나타내는 조사로 쓰일 때 へ는 보통 e로 읽습니다.',
  ),
  'を': translations(
    ' As an object particle, を is usually read o.',
    ' Como partícula de objeto, を se suele leer o.',
    ' 作受詞助詞時，を 通常讀作 o。',
    ' 目的語を示す助詞の「を」は、普通 o と読みます。',
    ' 목적어를 표시하는 조사로 쓰일 때 を는 보통 o로 읽습니다.',
  ),
};

const sourceConnectors = ['because', 'so', 'or'];
const pastForms = { go: 'went', see: 'saw', take: 'took', ride: 'rode', call: 'called', visit: 'visited', walk: 'walked', watch: 'watched' };
const studyLanguages = LOCALES.map(({ id }) => id);

function instructionalParts(copy, original, target, simplified) {
  return Object.fromEntries(studyLanguages.map((locale) => [locale, [
    { text: locale === 'zh-Hans' ? simplified : copy[locale], lang: locale }, { text: original, lang: target },
  ]]));
}

function languageReading(bank, key, exercise, target) {
  const entry = Object.hasOwn(bank, key) && bank[key];
  if (!entry) return;
  const breakAt = exercise.prompt.lastIndexOf('\n\n');
  if (breakAt < 0 || exercise.prompt.slice(breakAt + 2) !== entry.sourceQuestion) return;
  const passage = exercise.prompt.slice(0, breakAt);
  const parts = Object.fromEntries(studyLanguages.map((locale) => [locale, [
    { text: passage, lang: target },
    { text: entry.question?.[locale] ?? entry.sourceQuestion, lang: entry.question ? locale : target },
  ]]));
  return {
    parts, sourceLocale: entry.question ? 'zh-Hans' : target,
    ...(entry.question ? {} : { promptLocale: target }),
    choiceLocale: target, explanation: entry.explanation,
  };
}

const noticeAnswerKeys = { 'notice-tool-room': true, 'notice-pass-box': false, 'notice-hired-bikes': true, 'notice-entry-forms': false };
const presentAnswerForms = { 'present-carry': 'carries', 'present-have': 'have', 'present-watch': 'watches',
  'present-read': 'read', 'present-study': 'studies', 'present-go': 'go' };

function permissionExercise(key, exercise) {
  const parts = exercise.prompt.split('\n\n');
  if (parts.length !== 2) return undefined;
  const explanation = noticeAnswerKeys[key] ? translations(
    'The notice explicitly covers the action and condition in the question.',
    'El aviso cubre explícitamente la acción y la condición de la pregunta.',
    '通知明確寫出問題中的動作與條件。',
    'お知らせには質問の行動と条件が明記されています。',
    '안내문은 질문의 행동과 조건을 모두 명시합니다.',
  ) : translations(
    'The question asks about a different action. More information is needed to tell if it is allowed.',
    'La pregunta plantea una acción distinta. Hace falta más información para saber si se permite.',
    '問題詢問的是另一個動作。需要更多資訊才能判斷是否允許。',
    '質問では別の行動を尋ねています。許可されるか判断するには、さらに情報が必要です。',
    '질문은 다른 행동에 관한 것입니다. 그 행동이 허용되는지 알려면 정보가 더 필요합니다.',
  );
  return {
    sourceLocale: 'en', promptLocale: 'en', choiceLocale: 'en', explanation,
    parts: Object.fromEntries(studyLanguages.map((locale) => [locale, parts.map((text) => ({ text, lang: 'en' }))])),
  };
}

function presentExercise(key, exercise) {
  const word = presentAnswerForms[key];
  if (!word || !exercise.choices?.includes(word)) return undefined;
  const singular = ['present-carry', 'present-watch', 'present-study'].includes(key);
  const explanation = singular ? translations(
    `The subject is third-person singular. Use “${word}”.`,
    `El sujeto está en tercera persona del singular. Usa «${word}».`,
    `主語是第三人稱單數，應用「${word}」。`,
    `主語は三人称単数なので「${word}」を使います。`,
    `주어가 3인칭 단수이므로 “${word}”를 씁니다.`,
  ) : translations(
    `This subject takes the base form “${word}”.`,
    `Con este sujeto se usa la forma base «${word}».`,
    `這個主語應用動詞原形「${word}」。`,
    `この主語には原形の「${word}」を使います。`,
    `이 주어에는 원형 “${word}”를 씁니다.`,
  );
  return { sourceLocale: 'en', promptLocale: 'en', choiceLocale: 'en', explanation };
}

function englishPractice(topic, key, exercise) {
  if (topic === 'reading') {
    if (Object.hasOwn(noticeAnswerKeys, key)) return permissionExercise(key, exercise);
    return languageReading(readingEnglish, key, exercise, 'en');
  }
  if (topic === 'connectors') {
    const answer = /^(?:walk|window|train|reading|bag|water)-(so|because)$/u.exec(key)?.[1];
    const instruction = 'Choose the connector.\n';
    if (!answer || !exercise.prompt.startsWith(instruction) || exercise.choices?.length !== 3
      || !exercise.choices.every((choice) => sourceConnectors.includes(choice))) return;
    const example = exercise.prompt.slice(instruction.length);
    const localized = translations('Choose the connector.', 'Elige el conector.', '選擇連接詞。', '接続語を選んでください。', '연결어를 고르세요.');
    return {
      parts: instructionalParts(localized, example, 'en', '选出合适的连词。'), sourceLocale: 'en', choiceLocale: 'en',
      explanation: answer === 'so'
        ? translations('The result comes after the blank, so use “so.”', 'Después del espacio viene el resultado. Usa «so».', '空格後是結果，所以用「so」。', '空欄の後ろに結果が来るので「so」を使います。', '빈칸 뒤에 결과가 오므로 “so”를 씁니다.')
        : translations('The cause comes after the blank, so use “because.”', 'Después del espacio viene la causa. Usa «because».', '空格後是原因，所以用「because」。', '空欄の後ろに原因が来るので「because」を使います。', '빈칸 뒤에 원인이 오므로 “because”를 씁니다.'),
    };
  }
  if (topic !== 'past') return;
  if (Object.hasOwn(presentAnswerForms, key)) return presentExercise(key, exercise);
  const variant = /^([a-z]+)-(true|false)$/u.exec(key);
  if (!variant || !Object.hasOwn(pastForms, variant[1])) return;
  const [, base, question] = variant;
  const usesDid = question === 'true';
  if (!(usesDid ? /^Did Jo _____ .+ yesterday\?$/u : /^Yesterday, Jo _____ .+\.$/u).test(exercise.prompt)) return;
  const past = pastForms[base];
  return {
    sourceLocale: 'en', promptLocale: 'en', choiceLocale: 'en',
    explanation: usesDid ? translations(
      '“did” already marks the past. Use the base form of the main verb.',
      '«did» ya indica el pasado. Usa la forma base del verbo principal.',
      '「did」已標示過去，主要動詞用原形。',
      '「did」が過去を示すので、中心の動詞は原形にします。',
      '“did”가 이미 과거를 나타내므로 본동사는 원형을 씁니다.',
    ) : translations(
      `The action happened in the past and the sentence has no “did.” Use the past form “${past}.”`,
      `La acción ocurrió en el pasado y la oración no lleva «did». Usa el pasado «${past}».`,
      `動作發生在過去，句中沒有「did」，所以用過去式「${past}」。`,
      `過去の出来事で、文に「did」がないので、過去形の「${past}」を使います。`,
      `과거의 일이고 문장에 “did”가 없으므로 과거형 “${past}”를 씁니다.`,
    ),
  };
}

function japanesePractice(topic, key, exercise) {
  if (topic === 'reading') return languageReading(readingJapanese, key, exercise, 'ja');
  if (topic === 'particles') {
    const instruction = '选一个助词填进空格。\n';
    if (!Object.hasOwn(particleExplanations, key) || !exercise.prompt.startsWith(instruction)) return;
    const copy = translations(
      'Choose a particle to fill the blank.',
      'Elige una partícula para completar la oración.',
      '選擇適合填進空格的助詞。',
      '空欄に入る助詞を選んでください。',
      '빈칸에 들어갈 조사를 고르세요.',
    );
    return {
      parts: instructionalParts(copy, exercise.prompt.slice(instruction.length), 'ja', instruction.trim()),
      choiceLocale: 'ja', explanation: particleExplanations[key],
    };
  }
  if (topic !== 'kana' || exercise.prompt !== `平假名「${key}」单独出现时，哪一个罗马字标记对应它？`) return;
  const romaji = kanaRomaji(key);
  if (!romaji) return;
  const prompt = translations(
    `Which romanized spelling represents the hiragana 「${key}」 on its own?`,
    `¿Qué forma romanizada corresponde al hiragana 「${key}」 cuando aparece solo?`,
    `平假名「${key}」單獨出現時，對應哪個羅馬字？`,
    `ひらがなの「${key}」が単独で出てきたとき、対応するローマ字はどれですか。`,
    `히라가나 「${key}」가 단독으로 나올 때 어떤 로마자로 표기하나요?`,
  );
  const explanation = translations(
    `「${key}」 corresponds to ${romaji}.`,
    `「${key}」 se representa como ${romaji}.`,
    `「${key}」對應 ${romaji}。`,
    `「${key}」のローマ字表記は ${romaji} です。`,
    `「${key}」의 로마자 표기는 ${romaji}입니다.`,
  );
  const note = kanaExceptions[key];
  if (note) for (const locale of Object.keys(explanation)) explanation[locale] += note[locale];
  return { prompt, explanation, choiceLocale: 'ja-Latn' };
}

export function languagePractice(skill, topic, key, exercise) {
  if (typeof exercise.prompt !== 'string') return;
  if (skill === 'english') return englishPractice(topic, key, exercise);
  if (skill === 'japanese') return japanesePractice(topic, key, exercise);
}
