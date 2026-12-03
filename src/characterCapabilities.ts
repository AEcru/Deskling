export const CODING_BUDDY_ID = 'coding-buddy';

const TWO_DIMENSIONAL_CHARACTERS = new Set(['dafeiyu', CODING_BUDDY_ID]);

/** Keep renderer and menu capabilities consistent for illustrated characters. */
export function supportsCatFeatures(id: string | undefined): boolean {
  return !TWO_DIMENSIONAL_CHARACTERS.has(id ?? 'black');
}

export function isIllustratedCompanion(id: string | undefined): boolean {
  return id === CODING_BUDDY_ID;
}

export function supportsTreats(id: string | undefined): boolean {
  return id !== 'dafeiyu';
}

export function supportsDeviceInteraction(id: string | undefined): boolean {
  return id !== 'dafeiyu';
}
