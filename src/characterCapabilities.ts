export const CODING_BUDDY_ID = 'coding-buddy';
import { importedCharacter } from './importedCharacterRegistry';
export const REAL_TABBY_ID = 'real-tabby';
export const COCOA_PUPPY_ID = 'cocoa-puppy';
export const FANTUAN_GOLDEN_ID = 'fantuan-golden';
export const BAIBAI_WHITE_ID = 'baibai-white';
export const LUCKY_TABBY_ID = 'lucky-tabby';
const ILLUSTRATED_CHARACTERS = new Set<string>([CODING_BUDDY_ID, REAL_TABBY_ID, COCOA_PUPPY_ID, FANTUAN_GOLDEN_ID, BAIBAI_WHITE_ID, LUCKY_TABBY_ID]);

const TWO_DIMENSIONAL_CHARACTERS = new Set(['dafeiyu', ...ILLUSTRATED_CHARACTERS]);

/** Keep renderer and menu capabilities consistent for illustrated characters. */
export function supportsCatFeatures(id: string | undefined): boolean {
  return !TWO_DIMENSIONAL_CHARACTERS.has(id ?? 'black') && !importedCharacter(id ?? '');
}

export function isIllustratedCompanion(id: string | undefined): boolean {
  return ILLUSTRATED_CHARACTERS.has(id ?? '') || Boolean(importedCharacter(id ?? ''));
}

export function supportsTreats(id: string | undefined): boolean {
  return id !== 'dafeiyu';
}

export function supportsDeviceInteraction(id: string | undefined): boolean {
  return id !== 'dafeiyu';
}
