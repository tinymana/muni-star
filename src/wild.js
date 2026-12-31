// Animals with opinions. One a round at most, never on a green, and each course has its own.
// the holes each of them hangs around on
export const HAUNTS = (c) => {
  const id = c.id, H = c.holes, wet = (q) => {
    // water beside the way from tee to green
    const [tx, tz] = q.tee, [gx, gz] = q.green;
    for (let u = 0.15; u < 1; u += 0.05) if (c.dist(tx + (gx - tx) * u, tz + (gz - tz) * u, 3) < 26) return true;
    return false;
  };
  return H.map((q, i) => i).filter((i) => (id === 'mulligan' || id === 'lagoon' ? wet(H[i]) : H[i].par > 3));
};
