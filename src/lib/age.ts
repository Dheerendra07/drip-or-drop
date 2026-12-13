/** Whole years between a D/M/Y birthday and today; null if the date is invalid. */
export function ageFrom(d: string, m: string, y: string): number | null {
  const day = +d, mon = +m, yr = +y;
  if (!day || !mon || yr < 1900 || mon > 12 || day > 31) return null;
  const b = new Date(yr, mon - 1, day);
  if (b.getMonth() !== mon - 1) return null;
  const now = new Date();
  let age = now.getFullYear() - yr;
  if (now.getMonth() < mon - 1 || (now.getMonth() === mon - 1 && now.getDate() < day)) age--;
  return age;
}
