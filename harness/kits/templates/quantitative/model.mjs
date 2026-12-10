// 本课题的数量关系:两个已知量求一个结果。lesson.mjs 通常不用改。
export default {
  // 题面里出现这些词才认作本课题。要窄,否则会抢走别的题。
  keywords: /TODO课题关键词/iu,
  // 沾边但不回答的问法。
  outOfScope: /TODO超范围词/iu,
  // unit 是显示用的单位;also 列同一单位的其他写法(不是别的单位,这里不做换算)。
  first: { names: ['TODO量一'], unit: 'TODO单位一', also: [] },
  second: { names: ['TODO量二'], unit: 'TODO单位二', also: [] },
  result: { unit: 'TODO结果单位', also: [] },
  solve: (first, second) => first / second, // TODO 换成本课题的算式
  // 变式的已知量。选能得到有限小数(不超过三位)的组合。
  practice: random => {
    const second = random(2, 20);
    return { first: second * random(2, 9), second };
  },
};
