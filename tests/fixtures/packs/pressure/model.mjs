export default {
  keywords: /压强|壓強|\bpressure\b/iu,
  outOfScope: /液体|液體|水下|\bliquid\b/iu,
  first: { names: ['压力', 'force'], unit: 'N', also: ['牛', '牛顿'] },
  second: { names: ['受力面积', 'area'], unit: 'm²' },
  result: { unit: 'Pa' },
  solve: (force, area) => force / area,
  practice: random => {
    const second = random(2, 20);
    return { first: second * random(2, 90), second };
  },
};
