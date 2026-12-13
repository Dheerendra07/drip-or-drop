/**
 * Plain-language copy for why a fit came down or uploads are paused. Keys match report reasons.
 * Rule numbers follow the list in Settings → Privacy & safety.
 */
const REASONS: Record<string, { title: string; body: string; rule: string }> = {
  minor: { title: 'Someone may be under 18', body: 'Only adults can appear in fits, including in the background.', rule: 'Rule 1 · Just you, 18+' },
  multiple_people: { title: 'More than one person in the photo', body: 'Drip or Drop rates one fit at a time.', rule: 'Rule 1 · Just you in the photo' },
  nudity: { title: 'Nudity or sexual content', body: 'Fits are rated in public, so keep it clothed.', rule: 'Rule 2 · No nudity' },
  hate: { title: 'Hate or harassment', body: 'Names, captions and photos can’t target anyone.', rule: 'Rule 3 · No hate or body-shaming' },
  harassment: { title: 'Hate or harassment', body: 'Names, captions and photos can’t target anyone.', rule: 'Rule 3 · No hate or body-shaming' },
  not_me: { title: 'Photo of someone else', body: 'Someone said this photo was posted without their OK.', rule: 'Rule 4 · Only photos of you' },
  spam: { title: 'Spam or an ad', body: 'Fits are for rating outfits, not promoting things.', rule: 'Community rules · No spam' },
  other: { title: 'It broke a community rule', body: 'Several people reported it and it was hidden for review.', rule: 'Community rules' },
};

export function reasonCopy(reason: string | null | undefined) {
  return REASONS[reason ?? 'other'] ?? REASONS.other;
}

/** "47:59:12" */
export function hms(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
