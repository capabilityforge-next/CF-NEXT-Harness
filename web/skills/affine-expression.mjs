const tokenPattern = /(?:\d+(?:[.,]\d+)?|\.\d+)|x(?![\p{Script=Latin}\p{Script=Greek}\p{N}_])|[+\-*/()×·⋅÷]/iuy;
const scopeBoundary = /^(?:[;:!?。！？、；：」』”"]|,(?!\s*\d)|\.(?=\s|$)|(?:(?:only )?(?:on|for|over|within)|with|where|defined|and (?:its|the) domain|find|give|calculate|what|is defined|en|con|para|donde|calcula)(?![\p{L}\p{N}_])|(?:在|只在|且|的定义域|的定義域|の定義域|で|において|에서|일 때))/iu;
const zero = [0n, 1n];
const one = [1n, 1n];
const scale = 1_000_000n;
const operator = { '×': '*', '·': '*', '⋅': '*', '÷': '/' };

function fraction(numerator, denominator) {
  if (!denominator) return null;
  if (denominator < 0n) return fraction(-numerator, -denominator);
  let remainder = numerator < 0n ? -numerator : numerator;
  let divisor = denominator;
  while (divisor) [remainder, divisor] = [divisor, remainder % divisor];
  const n = numerator / remainder;
  const d = denominator / remainder;
  return n.toString().length <= 24 && d.toString().length <= 24 ? [n, d] : null;
}

const plus = (a, b, direction = 1n) => fraction(a[0] * b[1] + direction * b[0] * a[1], a[1] * b[1]);
const times = (a, b) => fraction(a[0] * b[0], a[1] * b[1]);
const negative = ([n, d]) => [-n, d];

function decimal(text) {
  // Preserve the project's treatment of a lone three-digit comma group.
  if (/,\d{3}$/u.test(text)) return null;
  const [whole, remainder = ''] = text.replace(',', '.').split('.');
  if (whole.length > 7 || remainder.length > 6) return null;
  const divisor = 10n ** BigInt(remainder.length);
  return fraction(BigInt((whole || '0') + remainder), divisor);
}

function scaledValue([n, d]) {
  const shifted = n * scale;
  if (shifted % d !== 0n) return undefined;
  const compact = shifted / d;
  return compact >= -100n * scale && compact <= 100n * scale
    ? Number(compact) / Number(scale) : undefined;
}

function tokensFor(text) {
  const tokens = [];
  let offset = 0;
  let ended = 0;
  while (offset < text.length) {
    const space = /^\s*/u.exec(text.slice(offset))[0];
    offset += space.length;
    tokenPattern.lastIndex = offset;
    const token = tokenPattern.exec(text);
    if (!token) {
      const clean = offset === text.length || scopeBoundary.test(text.slice(offset)) &&
        (space.length > 0 || /^[,.;:!?。！？、；：」』”"\p{Script=Han}\p{Script=Hiragana}\p{Script=Hangul}]/u.test(text.slice(offset)));
      return { tokens: clean ? tokens : [], end: ended };
    }
    tokens.push(operator[token[0]] ?? token[0].toLowerCase());
    offset = tokenPattern.lastIndex;
    ended = offset;
    if (tokens.length > 48) return { tokens: [], end: ended };
  }
  return { tokens, end: ended };
}

function apply(left, mark, right) {
  let m, b;
  if (mark === '+' || mark === '-') {
    const direction = mark === '+' ? 1n : -1n;
    m = plus(left.m, right.m, direction);
    b = plus(left.b, right.b, direction);
  } else if (mark === '/') {
    if (right.m[0] || !right.b[0]) return null;
    const inverse = [right.b[1], right.b[0]];
    m = times(left.m, inverse);
    b = times(left.b, inverse);
  } else {
    if (left.m[0] && right.m[0]) return null;
    m = left.m[0] ? times(left.m, right.b) : times(right.m, left.b);
    b = times(left.b, right.b);
  }
  return m && b ? { m, b } : null;
}

/** Consume the complete RHS of a bounded affine expression and reduce it to exact m and b. */
export function readAffineExpression(text) {
  const { tokens, end } = tokensFor(text);
  let next = 0;
  function factor(depth) {
    if (depth > 12) return null;
    const token = tokens[next++];
    if (token === '-' || token === '+') {
      const value = factor(depth + 1);
      return token === '-' && value ? { m: negative(value.m), b: negative(value.b) } : value;
    }
    if (token === '(') {
      const inner = sum(depth + 1);
      return tokens[next++] === ')' ? inner : null;
    }
    if (token === 'x') return { m: one, b: zero };
    const value = token && /^\d|^\.\d/u.test(token) ? decimal(token) : null;
    return value ? { m: zero, b: value } : null;
  }
  function product(depth) {
    let value = factor(depth);
    let divided = false;
    while (value && next < tokens.length) {
      const token = tokens[next];
      const explicit = token === '*' || token === '/';
      const implicit = token === 'x' || token === '(';
      if (!explicit && !implicit) break;
      // x/2x is ambiguous. Ask for brackets instead of picking the division boundary.
      if (implicit && (divided || tokens[next - 1] === 'x' && token === 'x')) return null;
      if (explicit) next++;
      const operand = factor(depth);
      if (!operand) return null;
      value = apply(value, explicit ? token : '*', operand);
      divided = token === '/';
    }
    return value;
  }
  function sum(depth) {
    let value = product(depth);
    while (value && (tokens[next] === '+' || tokens[next] === '-')) {
      const operation = tokens[next++];
      const right = product(depth);
      if (!right) return null;
      value = apply(value, operation, right);
    }
    return value;
  }
  const value = sum(0);
  if (!value || next !== tokens.length) return { line: null, end };
  const m = scaledValue(value.m), b = scaledValue(value.b);
  return { line: m !== undefined && b !== undefined ? { m, b } : null, end };
}
