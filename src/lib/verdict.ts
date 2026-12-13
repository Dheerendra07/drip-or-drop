/** Verdict copy for the results screen. Kind to low scores and to quiet rounds (cold start). */
export function verdictFor(pct: number, total: number): { tier: 'quiet' | 'fire' | 'drip' | 'mixed' | 'bold'; title: string; body: string } {
  if (total < 3) {
    return {
      tier: 'quiet',
      title: total === 0 ? 'A quiet round' : `Only ${total} vote${total === 1 ? '' : 's'} this time`,
      body: 'Not many voters were online. Share your fit to bring your friends in.',
    };
  }
  if (pct >= 85) return { tier: 'fire', title: 'Certified Drip 🔥', body: `${pct}% of ${total} voters loved it.` };
  if (pct >= 70) return { tier: 'drip', title: 'Solid drip', body: `Most of the crowd was into it. ${total} votes.` };
  if (pct >= 50) return { tier: 'mixed', title: 'Split decision', body: 'People were torn. Try a cleaner background or full-length shot.' };
  return { tier: 'bold', title: 'Bold choice!', body: 'Not everyone was ready. Bold fits often win on the next try.' };
}
