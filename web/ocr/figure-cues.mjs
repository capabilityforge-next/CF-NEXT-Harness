const sideRole = String.raw`hypotenuse|hipotenusa|斜[边邊辺]|빗변|(?:right[- ]angle\s+)?leg|cateto|直角[边邊辺]|직각변`;
const rolePhrase = '(?:(?:the|la|el)\\s+)?(' + sideRole + ')';
const sideId = '([A-Z]{2})(?![A-Za-z])';
const command = /(?:\b(?:find|calculate|determine)\s+(?:(?:the\s+)?length(?:\s+of)?\s+)?|\b(?:(?:what is|what['’]s)\s+the length of|how long is)\s+|\b(?:calcula|halla)\s+(?:la longitud de\s+)?|\b(?:cu[aá]nto mide|cu[aá]l es la longitud de)\s+|(?:求|計算)\s*|(?<![\p{L}])(?=(?:辺|斜辺|변|빗변)\s*[A-Z]{2}))/giu;
const namedSide = new RegExp('^(?:' + rolePhrase + '\\s*(?:[:の]\\s*)?)?' +
  '(?:(?:(?:the\\s+)?side|el segmento|el lado)\\s+|[线線]段\\s*|[边邊辺]|변\\s*)?' + sideId, 'iu');
const appendedRole = new RegExp('^\\s*(?:\\(\\s*' + rolePhrase + '\\s*\\)|,\\s+' + rolePhrase + '(?=\\s*(?:[.;:!?、。，；！？]|$)))', 'iu');
const additionalSide = /^\s*(?:,|\/|(?:and|or|y|o)\b|[、和或])\s*(?:(?:the length of|la longitud de)\s+)?/iu;

export const segmentRolePattern = rolePhrase;
export const segmentRole = (label) => {
  if (!label) return undefined;
  return /^(?:hypotenuse|hipotenusa|斜[边邊辺]|빗변)$/iu.test(label) ? 'hypotenuse' : 'leg';
};

function targetAt(text) {
  const match = namedSide.exec(text);
  if (!match || !/^[A-Z]{2}$/u.test(match[2])) return null;
  const suffix = appendedRole.exec(text.slice(match[0].length));
  const roles = [match[1], suffix?.[1] ?? suffix?.[2]].map(segmentRole).filter(Boolean);
  return {
    side: match[2],
    role: roles[0],
    ambiguous: roles.some(role => role !== roles[0]),
    consumed: match[0].length + (suffix?.[0].length ?? 0),
  };
}

export function requestedSegments(text) {
  let consumedThrough = -1;
  return [...text.matchAll(command)].flatMap(match => {
    if (match.index < consumedThrough) return [];
    const tail = text.slice(match.index + match[0].length);
    const first = targetAt(tail);
    if (!first) return [];
    const joined = additionalSide.exec(tail.slice(first.consumed));
    const second = joined && targetAt(tail.slice(first.consumed + joined[0].length));
    consumedThrough = match.index + match[0].length + first.consumed + (second ? joined[0].length + second.consumed : 0);
    return second ? [first, second] : [first];
  });
}

export function refersToDiagram(text) {
  return /\b(?:triangle|quadrilateral|rectangle|trapezoid|perpendicular|right[- ]angle|line segment|hypotenuse|triángulo|rectángulo|ángulo recto|segmento)\b|∠|三角形|四[边邊]形|矩形|直角|线段|線段|삼각형|사각형|선분|직각|(?:as shown|use|refer to) (?:the )?(?:figure|diagram)|(?:en|según) (?:la figura|el diagrama)|图中|圖中|図中/iu.test(text)
    || requestedSegments(text).length > 0;
}
