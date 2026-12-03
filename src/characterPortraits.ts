import type { CatSkinConfig } from './catSkins';
import black from './assets/character-portraits/black.webp';
import ragdoll from './assets/character-portraits/ragdoll.webp';
import orange from './assets/character-portraits/orange-tabby.webp';
import calico from './assets/character-portraits/calico.webp';
import tuxedo from './assets/character-portraits/tuxedo.webp';
import siamese from './assets/character-portraits/siamese.webp';
import buddy from './assets/coding-buddy.png';
import dafeiyu from './assets/dafeiyu/notail_idle.webp';

const portraits: Readonly<Record<string, string>> = {
  black, ragdoll, 'orange-tabby': orange, calico, tuxedo, siamese,
  'coding-buddy': buddy, dafeiyu,
};

/** Custom skins can replace builtin IDs; their original icon remains the fallback. */
export function characterPortrait(cat: CatSkinConfig): string | null {
  return cat.builtin === false ? null : portraits[cat.id] ?? null;
}
