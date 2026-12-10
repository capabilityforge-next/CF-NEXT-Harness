// This topic's quantities: two known values give one result. lesson.mjs usually needs no change.
export default {
  // A question belongs to this topic only if it contains these words. Keep them narrow, or it will take over other questions.
  keywords: /TODO_TOPIC_KEYWORDS/iu,
  // Related phrasings that are not answered.
  outOfScope: /TODO_OUT_OF_SCOPE_WORDS/iu,
  // unit is the displayed unit; also lists other spellings of the same unit (not other units: no conversion here).
  first: { names: ['TODO quantity one'], unit: 'TODO unit one', also: [] },
  second: { names: ['TODO quantity two'], unit: 'TODO unit two', also: [] },
  result: { unit: 'TODO result unit', also: [] },
  solve: (first, second) => first / second, // TODO replace with this topic's formula
  // Known values for variants. Choose combinations that give at most three decimal places.
  practice: random => {
    const second = random(2, 20);
    return { first: second * random(2, 9), second };
  },
};
