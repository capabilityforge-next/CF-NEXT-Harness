import { block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { source, isShortWhy } from './common.mjs';

const clause = /“([^”\n]{2,180})”|「([^」\n]{2,180})」|『([^』\n]{2,180})』|"([^"\n]{2,180})"/gu;
const extractQuotes = text => [...text.matchAll(clause)].map(match => match.slice(1).find(Boolean));
const end = value => value.trim().replace(/[.!?。！？\s]+$/u, '').trim();
const canonical = value => end(value).toLowerCase().replace(/[’]/gu, "'").replace(/\s+/gu, ' ');
const openEN = /\b(?:how (?:can|could|do|should|would) (?:i|we|you) (?:politely )?(?:ask|say|request|phrase)|(?:make|say|ask|phrase|express|rewrite|rephrase)\b[^!?\n]{0,95}\b(?:politely|more polite|more formal|politely asking)|polite (?:one[- ]sentence )?(?:request|way to ask|way to say|permission)|asking (?:for permission|someone to)|can (?:you|we) practice (?:requests|asking))\b|(?:英语|英文).{0,12}(?:礼貌|禮貌).{0,10}(?:问|問|说|說)/iu;
const openJA = /(?:丁寧|ていねい|敬語|許可|許し|お願い|頼み方|依頼|失礼にならない)(?:[^。！？\n]{0,55})(?:言[いえう]|２|二|2|変え|使[いえう]|表現|頼|聞|言葉|方|にし|言え)|どう(?:言[いえう]|頼|頼め)|(?:日语|日語).{0,22}(?:礼貌|禮貌|敬语|敬語)|\b(?:polite|politely|permission|formal)\b.{0,36}\b(?:Japanese|日本語)\b|\bJapanese\b.{0,36}\b(?:polite|politely|permission|formal)\b/iu;
const comparisons = /\b(?:same (?:meaning|request)|what about|how about|could i (?:say|write|use)|can i (?:also )?(?:say|write|use)|is (?:this|that|my (?:sentence|answer))|would this|why|which (?:one|sounds)|other (?:ways?|versions?)|another (?:version|way)|more (?:polite|formal|casual)|my (?:attempt|answer|sentence)|does .{1,70}sound)\b|(?:どう違|違い|どちら|どういう|はどう|もいい|も使|使え|同じ|丁寧|自然|場合|なら|私の答え|理由)|为什么|為什麼|[还還]能|可不可以|可以.{0,18}[吗嗎]|有没有|有沒有|[另再]一[种種]|어째서|왜|다른 표현|괜찮|\b(?:puedo decir|por qu[eé]|otra forma|m[aá]s formal)\b/iu;
const newExercise = /^(?:new (?:task|question|example|exercise)|another (?:question|scenario)|start (?:a )?new|另[开開]|新(?:问题|問題|题目|題目)|(?:別の|新しい)(?:課題|問題|場面)|새 문제)/iu;
const effect = '(?:borrow|use|open|close|move|reschedule|take|keep|read|look|see|sit|leave|come|join|bring|show|lend|tell|help|send|pass|turn|lower|raise|repeat|check|explain|wait|speak|write|call|return|pick up|put|hand|switch|turn off|turn on)';
const validEnglish = new RegExp('^' + effect + '(?: [A-Za-z0-9’\'-]+){0,16}$', 'iu');
const noGuessEN = /\b(?:or|unless|except|without|rather|not|never|don['’]t|whether|either|if|before|after|first|then)\b/iu;
const enForms = [
  { goal: 'proposal', pattern: /^(?:(?:can|could|shall) we|would it be possible to)\s+(.+?)(?:,?\s+please)?$/iu },
  { goal: 'permission', tone: 'direct', pattern: /^(?:can|could|may) i\s+(.+)$/iu },
  { goal: 'permission', tone: 'conditional', pattern: /^(?:would it be (?:ok(?:ay)?|all right)|is it (?:ok(?:ay)?|all right)) if i\s+(.+)$/iu },
  { goal: 'request', tone: 'conditional', pattern: /^would you be able to\s+(.+)$/iu },
  { goal: 'request', tone: 'direct', pattern: /^(?:can|could|would|will) you\s+(?:please\s+)?(.+?)(?:,?\s+please)?$/iu },
];
const jaForms = [
  { goal: 'permission', pattern: /^(.+?[てで])も(?:いい|良い|よい|大丈夫|よろしい)ですか$/u },
  { goal: 'permission', pattern: /^(.+?[てで])も(?:よろしいでしょうか|構いませんか|かまいませんか)$/u },
  { goal: 'request', pattern: /^(.+?[てで])(?:ください|下さい|くれますか|くれませんか|もらえますか|いただけますか|いただけませんか|いただけないでしょうか)$/u },
];
const jaCharacter = /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\p{N}ー々、\s]{1,65}[てで]$/u;
const complexJa = /(?:ない|なく|じゃ|ではなく|または|それとも|たら|けれど)/u;
const hintCue = /\b(?:just (?:one|a) hint|hint only|let me try)\b|(?:ヒント(?:を一つ|をひとつ|だけ)|答えを先に作らず|答え全部は書かず|(?:言い方の)?形だけ)|只[给給]提示|힌트만|solo una pista/iu;
const reviewing = /\b(?:optional adjustment|natural|how does.*sound|already good|omit(?:ting)?|don['’]t rewrite)\b|自然|言い方|書き換えず|書き換えない|どう違/iu;
const declineEN = /^(thank(?:s| you)(?:[^.!?\n]{0,43})?)[.,]\s*(?:but\s+)?(.{3,135})$/iu;
const reasonEN = /\b(?:[Ii] (?:have to work|work|(?:am|'m) working|cannot leave|have (?:a|another)|(?:am|'m) busy))\b/iu;
const apologeticEN = /\b(?:i (?:can['’]t|cannot|won['’]t be able to) (?:make it|come|go|join)|i (?:have to work|work|(?:am|['’]m) working|have (?:a|another) commitment))\b|\bi['’]m working\b/iu;
const declineJA = /^(.*?ありがとう(?:ございます)?)[。！、!\s]+(?:でも[、,]?\s*)?(.{2,95})$/u;
const rejectJA = /(?:行けない|行けません|行けそうに(?:ない|ありません)|参加でき(?:ない|ません)|参加できそうにない)/u;
const activityStem = frame => frame?.goal === 'proposal' && frame.language === 'en'
  ? canonical(frame.action).replace(/^(?:move|reschedule)\s+(?:my|our|the|an?|this)\s+(appointment|meeting|shift)\s+(?:to|for)\s+/, '$1 → ')
  : canonical(frame.action);

function readForm(language, value) {
  const text = end(value);
  const match = (language === 'en' ? enForms : jaForms).find(form => form.pattern.test(text));
  if (!match) return null;
  const action = text.match(match.pattern)[1].trim().replace(/^please\s+|,?\s+please$/giu, '');
  return { goal: match.goal, action };
}

function actionEN(text, quoted) {
  const action = text.replace(/\s*[.!?]\s+(?=(?:how|could|please|what|i['’]d (?:like|love) to write|i want to write)\b)[\s\S]*$/iu, '');
  const form = action.match(/\b(?:ask|want|need|request)\s+(?:(?:for )?permission\s+)?to\s+(.+)/iu) ??
    action.match(/\b(?:ask|request)\s+[^.!?\n:]{1,45}?\s+(?:if|whether)\s+(?:i|we)\s+(?:can|could|may)\s+(.+)/iu);
  if (form) {
    const expression = end(form[1]);
    const appointment = /^(?:move|reschedule) (?:my|our|the|an?|this) (?:appointment|meeting|shift) (?:to|for) /iu.test(expression);
    return { goal: appointment ? 'proposal' : 'permission', action: expression };
  }
  const request = action.match(/\b(?:ask|want|need)\s+[^.!?\n:]{1,45}?\s+to\s+(.+)/iu);
  if (request) return { goal: 'request', action: end(request[1]) };
  const imperative = quoted && end(quoted).replace(/^please\s+/iu, '').replace(/\s+please$/iu, '');
  return imperative && validEnglish.test(imperative) ? { goal: 'request', action: imperative } : null;
}

function actionJA(text, quoted) {
  const request = /^(?:[^。！？、]{1,28}[、,]\s*)?(?:(?:先生|上司|店員|友だち|友達|同僚|受付の方|係の人|隣の人|担当者|相手)に)?([^。！？]{2,65}[てで])(?:ほしい|欲しい|もらいたい|いただきたい)(?:です)?(?:[。！？]|$)/u.exec(text);
  if (request) return { goal: 'request', action: request[1].trim() };
  const stem = quoted && end(quoted).replace(/(?:ね|よ)$/u, '');
  return stem && jaCharacter.test(stem) && /お願い|頼|依頼|request/iu.test(text) ? { goal: 'request', action: stem } : null;
}

function taskFrom(language, input) {
  const cue = language === 'en' ? openEN : openJA;
  const quotes = extractQuotes(input);
  if (quotes.length === 1 && reviewing.test(input) && decline(language, quotes[0])) return { language, mode: 'decline', original: quotes[0] };
  if (!cue.test(input)) return null;
  const leading = /^([^.!?。！？\n]{3,120}[?!.。！？])(?=\s|[\p{Script=Han}\p{Script=Hiragana}])/u.exec(input)?.[1];
  const quoted = quotes.length === 1 ? quotes[0] : !quotes.length ? leading : null;
  const text = input.replace(/\s*\b(?:and give (?:me )?(?:two|a few) versions|give (?:me )?(?:a )?hint(?: first)?|no spoilers?|do not show (?:the )?answer)[.!?\s]*$/iu, '');
  let frame = quoted && readForm(language, quoted);
  if (!frame && language === 'en') frame = actionEN(text, quotes.length === 1 ? quoted : null);
  if (!frame && language === 'ja') frame = actionJA(text, quotes.length <= 1 ? quoted : null);
  if (!frame) return { language, missing: true };
  const valid = language === 'en' ? validEnglish.test(frame.action) && !noGuessEN.test(frame.action)
    : jaCharacter.test(frame.action) && !complexJa.test(frame.action);
  return valid ? { ...frame, language } : { language, missing: true };
}

function decline(language, value) {
  const text = end(value).replace(/[’]/gu, "'");
  const match = (language === 'ja' ? declineJA : declineEN).exec(text);
  if (!match) return null;
  if (language === 'ja' ? !rejectJA.test(match[2]) : !apologeticEN.test(match[2])) return null;
  return { soft: /そうに/u.test(match[2]), reason: reasonEN.test(match[2]) || /\bi'm working\b/iu.test(match[2]),
    usual: /\bi work late\b/iu.test(match[2]), declinePhrase: match[2] };
}

export function languageActivityInterest(language, text) {
  return ((language === 'en' ? openEN : openJA).test(text) ||
    reviewing.test(text) && extractQuotes(text).some(value => decline(language, value))) &&
    (language === 'en' ? !/^\s*(?:passage|notice|read|text)\s*:/iu.test(text) : !/読解|原文|本文.*(?:書|あり|ある)/u.test(text));
}

export function languageActivityFollowup(language, text, context) {
  const activity = context?.languageActivity;
  if (activity?.language !== language || newExercise.test(text)) return null;
  const candidate = askAttempt(language, text);
  const confirmsDecline = activity.mode === 'decline' && extractQuotes(text).filter(value => decline(language, value)).length === 1;
  if (isShortWhy(text) || comparisons.test(text) || candidate || confirmsDecline || extractQuotes(text).length === 1) {
    if (languageActivityInterest(language, text) && /\b(?:ask (?:\w+ ){0,3}to|scenario)\b|(?:別の|新しい)(?:問題|場面)/iu.test(text)) {
      const next = taskFrom(language, text);
      if (next?.action && canonical(next.action) !== canonical(activity.action)) return null;
    }
    return { type: 'language-activity', activity, attempt: Boolean(candidate || confirmsDecline) };
  }
  return null;
}

function askAttempt(language, text) {
  const quotes = extractQuotes(text);
  if (quotes.length === 1) return readForm(language, quotes[0]);
  if (quotes.length > 1) return null;
  const direct = text.split(/(?<=[!?。！？])\s+/u)[0];
  return readForm(language, direct);
}

const copy = {
  hint: ['Who should do the action, you or the other person? Start your request with that person in mind.',
    '¿Quién hará la acción, tú o la otra persona? Empieza la petición teniendo en cuenta quién la hará.',
    '先判断动作由谁做：自己还是对方？根据这点来开头。', '先判斷動作由誰做：自己還是對方？根據這點來開頭。',
    'その動作をするのは自分ですか、それとも相手ですか。まずそこを考えましょう。', '행동을 할 사람은 나인가요, 상대방인가요? 그에 맞춰 말을 시작해 보세요.'],
  extended: ['Keep the action and its details. Think about how much choice the wording gives the listener.',
    'Mantén la acción y sus detalles. Piensa cuánto margen le deja al interlocutor la forma de pedirlo.',
    '保留动作和细节，再想哪种措辞给对方留出更多商量的空间。', '保留動作和細節，再想哪種措辭給對方留出更多商量的空間。',
    '動作と細かい条件はそのままにして、相手にどのくらい判断をゆだねる表現かを考えましょう。', '행동과 조건은 그대로 두고 상대방에게 얼마나 선택의 여지를 주는 표현인지 생각해 보세요.'],
  permission: ['You are asking if you may do the action. Keep yourself as the person doing it.',
    'Pides permiso para actuar tú. Mantente como la persona que hará la acción.',
    '这是为自己的行为征求许可。两种表达中，动作都由你做。', '這是為自己的行為徵求許可。兩種表達中，動作都由你做。',
    '自分がその動作をする許可を求めます。どちらも動作をするのは自分です。', '내가 행동해도 되는지 허락을 구하는 표현입니다. 두 표현 모두 내가 행동합니다.'],
  request: ['You are asking the other person to do the action. Keep the original details when you make it more polite.',
    'Pides que la otra persona haga la acción. Conserva los detalles al formularlo con más cortesía.',
    '这是请对方做某件事。换成礼貌说法时，保留原来的动作和细节。', '這是請對方做某件事。換成禮貌說法時，保留原來的動作和細節。',
    '相手に動作をお願いする表現です。丁寧にしても、元の動作と条件は残します。', '상대에게 행동을 부탁하는 표현입니다. 더 공손하게 말해도 원래 행동과 조건을 유지하세요.'],
  proposal: ['This is a proposal for both sides to consider. State the change you want and leave room to agree.',
    'Es una propuesta que ambas partes pueden valorar. Indica el cambio y deja margen para llegar a un acuerdo.',
    '这是提议双方商量。说明你想改什么，并让对方有机会决定。', '這是提議雙方商量。說明你想改什麼，並讓對方有機會決定。',
    '双方で検討する提案です。何を変えたいかを示し、相手にも選ぶ余地を残しましょう。',
    '서로 검토할 제안입니다. 바꾸려는 내용을 밝히고 상대가 결정할 여지를 주세요.'],
  start: ['Start with one polite opening, then add the action yourself · {frame}',
    'Empieza con una fórmula cortés y añade tú la acción · {frame}', '用一个礼貌的开头，后面的动作由你补上 · {frame}',
    '用一個禮貌的開頭，後面的動作由你補上 · {frame}', '丁寧な型を一つ選び、動作は自分で入れましょう · {frame}',
    '정중한 틀을 하나 잡고 행동은 직접 넣어 보세요 · {frame}'],
  addContext: ['I can comment on that sentence. For exact feedback, check that it still says what you want changed.',
    'Puedo comentar esa frase. Para valorarla con precisión, comprueba que mantiene lo que quieres cambiar.',
    '可以点评你这句话。要核对是否完全符合场景，再看它有没有说清想改的内容。',
    '可以點評你這句話。要核對是否完全符合場景，再看它有沒有說清想改的內容。',
    'その文の言い方を確認できます。場面に合うかは、何を変えたいかが入っているかも確かめましょう。',
    '문장의 표현은 살펴볼 수 있어요. 상황에 맞는지는 바꾸려는 내용이 들어 있는지도 확인하세요.'],
  wording: ['The wording can still be polite when it asks the other person to act. That is a different request from asking permission for your own action.',
    'Puede seguir siendo cortés al pedir que actúe la otra persona. Es distinto de pedir permiso para actuar tú.',
    '请对方做事也可以很礼貌，但用途变成了请求对方行动，而非询问自己能否行动。',
    '請對方做事也可以很禮貌，但用途變成了請求對方行動，而非詢問自己能否行動。',
    '相手に動作をお願いする表現も丁寧にできます。自分がする許可を求める場合とは使い分けます。',
    '상대에게 부탁하는 말도 정중할 수 있습니다. 내가 행동할 허락을 구하는 말과 용도가 달라요.'],
  speaker: ['Both expressions can be polite. Your new wording asks permission to do it yourself, which changes who is to act.',
    'Las dos expresiones pueden ser corteses. La nueva pide permiso para que tú actúes, por lo que cambia quién lo hace.',
    '两种说法都可以礼貌。新句在询问自己能否行动，改变了原本请对方做事的意思。',
    '兩種說法都可以禮貌。新句在詢問自己能否行動，改變了原本請對方做事的意思。',
    'どちらも丁寧に言えます。新しい文は自分がする許可を求めるので、動作をする人が変わります。',
    '두 표현 모두 공손할 수 있어요. 새 표현은 내가 행동할 허락을 묻기 때문에 행동하는 사람이 달라져요.'],
  alternatives: ['Two ways to express it · {one} / {two}', 'Dos formas de expresarlo · {one} / {two}',
    '两种可用的说法 · {one} / {two}', '兩種可用的說法 · {one} / {two}',
    '二つの言い方 · {one} / {two}', '두 가지 표현 · {one} / {two}'],
  compare: ['The first is a shorter everyday form. The second makes more room for the listener to decline. The choice depends on the relationship and setting.',
    'La primera es una forma breve y cotidiana. La segunda deja más margen para negarse. La elección depende de la relación y de la situación.',
    '第一种简短，常用于日常对话；第二种给对方留的余地更多。根据关系和场合来选。',
    '第一種簡短，常用於日常對話；第二種給對方留的餘地更多。依關係和場合來選。',
    '最初は日常の短い表現です。二つ目は相手が断る余地を広げます。関係や場面に合わせて選びます。',
    '첫 번째는 짧은 일상 표현입니다. 두 번째는 상대가 거절할 여지를 더 줍니다. 관계와 상황에 맞춰 고르세요.'],
  fits: ['Your sentence fits this situation. It keeps the action and who does it.',
    'Tu frase encaja en esta situación. Mantiene la acción y quién la realiza.',
    '这句话适合当前场景。它保留了原动作和执行者。', '這句話適合目前場景。它保留了原動作和執行者。',
    'この場面に合う言い方です。元の動作と、誰がするかが保たれています。', '이 상황에 맞는 문장입니다. 행동과 행동하는 사람이 그대로입니다.'],
  shift: ['That wording changes the action or who is supposed to do it. Check both before choosing a sentence.',
    'Esa formulación cambia la acción o quién debe hacerla. Comprueba ambas cosas antes de elegir la frase.',
    '这个说法改变了动作或执行者。重新核对这两点，再选句型。', '這個說法改變了動作或執行者。重新核對這兩點，再選句型。',
    'その言い方だと、動作か、誰がするかが変わります。両方を確認してから言い方を選びましょう。',
    '그 표현은 행동이나 행동하는 사람을 바꿉니다. 문장을 고르기 전에 두 가지를 확인하세요.'],
  unclear: ['I can compare short requests and permission phrases here. Point out the action and who will do it, or quote the one sentence you want to check.',
    'Aquí puedo comparar peticiones breves y frases para pedir permiso. Indica la acción y quién la hará, o cita la frase que quieres revisar.',
    '这里可以比较简短的请求和许可表达。请指出动作和执行者，或引用你想核对的那一句。',
    '這裡可以比較簡短的請求和許可表達。請指出動作和執行者，或引用你想核對的那一句。',
    '短い依頼や許可の表現を比べられます。動作と誰がするか、または確認したい一文を示してください。',
    '짧은 부탁이나 허락 표현을 비교할 수 있습니다. 행동과 행동하는 사람을 알려 주거나 확인할 문장 한 개를 인용하세요.'],
  review: ['Read both aloud or silently. Keep the same action and try one more wording of your own.',
    'Lee ambas frases en voz alta o en silencio. Mantén la acción e intenta formular una alternativa propia.',
    '读一遍这两句话。保留同一个动作，再试着用自己的话写一句。', '讀一遍這兩句話。保留同一個動作，再試著用自己的話寫一句。',
    '二つを読んで、動作を変えずに自分でもう一通り書いてみましょう。',
    '두 문장을 읽어 보세요. 행동을 바꾸지 않고 자기 표현으로 한 문장을 더 써 보세요.'],
  decline: ['You thank the person first and then decline. That sequence is natural for a friendly invitation.',
    'Primero das las gracias y luego rechazas la invitación. Es una secuencia natural entre amigos.',
    '先道谢再婉拒，这个顺序适合朋友之间的邀请。', '先道謝再婉拒，這個順序適合朋友之間的邀請。',
    'お礼を先に言い、続けて断っています。友だちからの誘いには自然な流れです。',
    '먼저 감사하고 그다음 거절하는 순서예요. 친구의 초대에 자연스럽습니다.'],
  implicitReason: ['The reason is still clear from the work clause. In this context, the listener can connect it to the refusal without “because”.',
    'El motivo sigue claro en la frase sobre el trabajo. En este contexto se entiende su relación con el rechazo sin “because”.',
    '工作那一小句仍给出了原因。在这个场景，对方不用看到 because 也能把它和婉拒连起来。',
    '工作那一小句仍給出了原因。在這個情境，對方不用看到 because 也能把它和婉拒連起來。',
    '仕事を伝える節が理由として伝わります。この場面では “because” がなくても相手は辞退と結び付けられます。',
    '일한다는 구절이 여전히 이유를 알려 줍니다. 이 상황에서는 “because” 없이도 거절과 연결해서 이해할 수 있어요.'],
  specificReason: ['If you mean this one evening, “I have to work late” makes that obligation clearer. It is an optional change to the reason phrase.',
    'Si te refieres a esta noche concreta, “I have to work late” aclara la obligación. Es un cambio opcional del motivo.',
    '如果是今晚这一次，「I have to work late」会更清楚地点出原因。这一小处可改可不改。',
    '如果是今晚這一次，「I have to work late」會更清楚地點出原因。這一小處可改可不改。',
    'その晩だけの予定なら “I have to work late” とすると事情が明確です。理由の部分だけの任意の工夫です。',
    '이번 저녁만 뜻한다면 “I have to work late”가 의무를 더 분명히 말해 줍니다. 이유 부분의 선택적인 조정입니다.'],
  softer: ['“行けそうにない” sounds less definite and a little softer. “行けない” is clearer when you already know you cannot go.',
    '“行けそうにない” suena menos definitivo y suaviza el rechazo. “行けない” es más claro si ya sabes que no puedes ir.',
    '「行けそうにない」留有不确定，也更委婉一点。「行けない」适合已经确定去不了的时候。',
    '「行けそうにない」留有不確定，也更委婉一點。「行けない」適合已經確定去不了的時候。',
    '「行けそうにない」は見込みを伝えるため、少しやわらかく聞こえます。「行けない」は行けないと分かっているときに明確です。',
    '“行けそうにない”는 가능성이 낮다는 뜻이라 조금 더 부드럽습니다. 못 간다는 사실이 확실하면 “行けない”가 명확해요.'],
};

function examples({ language, goal, action }) {
  if (language === 'ja') return goal === 'permission' ? [action + 'もいいですか。', action + 'もよろしいでしょうか。']
    : [action + 'ください。', action + 'いただけますか。'];
  const lower = action[0].toLowerCase() + action.slice(1);
  if (goal === 'proposal') return ['Could we ' + lower + '?', 'Would it be possible to ' + lower + '?'];
  return goal === 'permission' ? ['Could I ' + lower + '?', 'Would it be all right if I ' + lower + '?']
    : ['Could you ' + lower + ', please?', 'Would you be able to ' + lower + '?'];
}

export function languageActivityLesson(language, { text, settings, intent }) {
  const previous = intent?.type === 'language-activity' ? intent.activity : null;
  if (!previous && !languageActivityInterest(language, text)) return null;
  const quotes = previous ? extractQuotes(text) : [];
  const proposed = previous ? (quotes.length === 1 ? quotes[0] : quotes.length === 0 && readForm(language, text) ? text : null) : null;
  const check = previous ? askAttempt(language, text) : null;
  let activity = previous ?? taskFrom(language, text);
  const details = frame => ({ coaching: true, context: { languageActivity: frame },
    sources: [source((language === 'en' ? 'english' : 'japanese') + '.expression.request', '按场景比较请求或许可表达')] });
  if (activity?.mode === 'decline') {
    const alternatives = quotes.filter(value => decline(language, value));
    const current = alternatives.length === 1 ? decline(language, alternatives[0])
      : !quotes.length ? decline(language, activity.original) : null;
    if (!current) return clarifyBlock(block(copy.unclear));
    const reading = current.soft ? block(copy.softer, {}, [{ text: '行けそうにない', lang: 'ja' }, { text: '行けない', lang: 'ja' }])
      : language === 'en' && current.reason && previous ? block(copy.implicitReason)
      : language === 'en' && current.usual ? block(copy.specificReason, {}, [{ text: 'I have to work late', lang: 'en' }]) : null;
    return verifiedBlocks(block(copy.hint), block(copy.decline), reading ? [reading] : [], details(activity));
  }
  if (!activity?.action && !check || !previous && hintCue.test(text)) {
    if (!activity || !hintCue.test(text)) return clarifyBlock(block(copy.unclear));
    const frame = language === 'ja' ? activity.goal === 'request' ? '〜ていただけますか' : '〜てもよろしいですか'
      : activity.goal === 'proposal' ? 'Could we …?' : 'Could …?';
    return verifiedBlocks(block(copy.start, { frame }, [{ text: frame, lang: language }]),
      block(copy.addContext), [], details(activity));
  }
  const firstAttempt = Boolean(previous && !activity.action && check);
  if (firstAttempt) activity = { ...check, language };
  const talksAboutEnding = language === 'ja' && proposed && /^(?:て)?(?:いただけますか|もらえますか|ください|もいいですか|もよろしいでしょうか)$/u.test(end(proposed)) && comparisons.test(text);
  if (quotes.length > 1 || proposed && !check && !talksAboutEnding || previous && !proposed && !comparisons.test(text) && !isShortWhy(text)) {
    return clarifyBlock(block(copy.unclear));
  }
  const advanced = ['A2', 'B1', 'B2', 'C1', 'C2', 'N4', 'N3', 'N2', 'N1'].includes(settings?.level);
  const [one, two] = examples(activity);
  const summary = firstAttempt ? copy.addContext : check
    ? (check.goal !== activity.goal && check.goal === 'request' && activity.goal === 'permission' ? copy.wording
      : check.goal === 'permission' && activity.goal === 'request' && language === 'ja' ? copy.speaker
      : check.goal === activity.goal && activityStem({ ...check, language }) === activityStem(activity) ? copy.fits : copy.shift)
    : copy[activity.goal];
  const facts = [block(copy.alternatives, { one, two }, [{ text: one, lang: language }, { text: two, lang: language }]),
    block(advanced ? copy.compare : copy.review)];
  return verifiedBlocks(block(advanced ? copy.extended : copy.hint), block(summary), facts, details(activity));
}
