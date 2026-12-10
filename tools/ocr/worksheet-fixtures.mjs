// Original synthetic pages for the worksheet browser check. Runs inside its test tab.
export async function makeWorksheetFixture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = kind === 'columns' ? 1240 : 960;
  canvas.height = 1240;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#152420';
  ctx.strokeStyle = '#152420';
  ctx.lineWidth = 6;

  function text(value, x, y, size = 31) {
    ctx.font = size + 'px Arial, Hiragino Sans, sans-serif';
    ctx.fillText(value, x, y);
  }

  function body(start, lines, left = 100) {
    for (const [index, line] of lines.entries()) {
      text(line, left + (index === 0 ? 0 : 38), start + index * 47);
    }
  }

  function outline(points) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.stroke();
  }

  if (kind === 'plain') {
    text('Numbers and Patterns', 100, 106, 43);
    body(230, ['1. Start with 15. Subtract 4, then double.', 'What number do you get? Show the steps.']);
    body(591, ['2. The first three terms are 7, 11, and 15.', 'Write the next two terms and describe the rule.']);
    body(997, ['3. A notebook costs 8 dollars.', 'How much do 6 notebooks cost?']);
  } else if (kind === 'geometry') {
    text('Geometry practice', 100, 106, 43);
    body(190, ['4. Find the perimeter of the rectangle.', 'Check Diagram A before calculating.']);
    ctx.strokeRect(146, 300, 251, 123);
    text('18 cm', 227, 283, 25);
    text('7 cm', 412, 365, 25);
    text('Diagram A', 214, 465, 23);

    body(562, ["5. List the triangle's vertices.", 'Refer to Diagram B.']);
    outline([[275, 671], [134, 859], [454, 859]]);
    text('A', 266, 654, 24);
    text('B', 104, 877, 24);
    text('C', 468, 877, 24);
    text('Diagram B', 218, 921, 23);
    // A separate raw drawing near the same row is a deliberate ownership ambiguity.
    outline([[610, 703], [814, 746], [735, 876], [591, 835]]);

    body(1045, ['6. A square has side length 9 cm.', 'What is its perimeter?']);
  } else if (kind === 'columns') {
    text('Calculation check', 90, 106, 43);
    body(264, ['7. Find half of 26.', 'Explain one way.'], 90);
    body(664, ['8. Find double 14.', 'Write the number.'], 90);
    body(264, ['9. Find one third of 21.', 'Explain one way.'], 682);
    body(664, ['10. Find one half of 38.', 'Write the number.'], 682);
  } else if (kind === 'japanese') {
    text('数の練習', 100, 106, 43);
    body(230, ['1.  7 と 13 の和を求めなさい。', '答えと式を書きます。']);
    body(591, ['2.  18 から 9 を引きなさい。', 'どう考えたか書きます。']);
    body(997, ['3.  6 を二倍にしなさい。', '答えを確かめます。']);
  } else {
    throw new Error('Unknown synthetic worksheet fixture');
  }
  const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { file, png: canvas.toDataURL('image/png').split(',')[1], width: canvas.width, height: canvas.height };
}
