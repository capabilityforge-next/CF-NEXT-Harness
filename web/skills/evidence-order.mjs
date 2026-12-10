function witness(edges, start, end) {
  const queue = [{ key: start, evidence: [] }];
  const seen = new Set([start]);
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    for (const { before, after, evidence } of edges) {
      if (before !== current.key) continue;
      const path = [...new Set([...current.evidence, ...evidence])];
      if (after === end) return path;
      if (!seen.has(after)) {
        seen.add(after);
        queue.push({ key: after, evidence: path });
      }
    }
  }
  return null;
}

// A two-way implication is inconsistent evidence, even if one of its paths is shorter.
export function compareEvidenceOrder(edges, left, right) {
  if (left === right) return { status: 'missing' };
  const before = witness(edges, left, right);
  const after = witness(edges, right, left);
  if (before && after) return { status: 'conflict', evidence: [...new Set([...before, ...after])] };
  if (!before && !after) return { status: 'missing' };
  return { status: 'ordered', first: before ? left : right, second: before ? right : left, evidence: before ?? after };
}
