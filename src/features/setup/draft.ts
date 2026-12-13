/**
 * What step 1 of sign-up collected, handed to step 2 in memory. Not route params: on web those end up
 * in the address bar and browser history, and this includes a birthdate. Nothing is written to disk.
 */
export interface ProfileDraft {
  name: string;
  username: string;
  /** YYYY-MM-DD */
  birthdate: string;
  /** local image uri, uploaded when sign-up finishes */
  avatar: string | null;
}

let draft: ProfileDraft | null = null;

export const profileDraft = {
  set: (d: ProfileDraft) => { draft = d; },
  get: () => draft,
  clear: () => { draft = null; },
};
