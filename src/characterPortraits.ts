import type { CatSkinConfig } from './catSkins';
import { importedPortrait } from './importedCharacterRegistry';
import black from './assets/character-portraits/black.webp';
import ragdoll from './assets/character-portraits/ragdoll.webp';
import orange from './assets/character-portraits/orange-tabby.webp';
import calico from './assets/character-portraits/calico.webp';
import tuxedo from './assets/character-portraits/tuxedo.webp';
import siamese from './assets/character-portraits/siamese.webp';
import buddy from './assets/coding-buddy.png';
import lucky from './assets/lucky-tabby/body.png';
import baibai from './assets/baibai-white/body.png';
import fantuan from './assets/fantuan-golden/body.png';
import realTabby from './assets/real-tabby/portrait.png';
import cocoaPuppy from './assets/cocoa-puppy/portrait.png';
import dafeiyu from './assets/dafeiyu/notail_idle.webp';

const portraits: Readonly<Record<string, string>> = {
  black, ragdoll, 'orange-tabby': orange, calico, tuxedo, siamese,
  'lucky-tabby': lucky, 'baibai-white': baibai, 'fantuan-golden': fantuan, 'coding-buddy': buddy, 'real-tabby': realTabby, 'cocoa-puppy': cocoaPuppy, dafeiyu,
};

/** Custom skins can replace builtin IDs; their original icon remains the fallback. */
export function characterPortrait(cat: CatSkinConfig): string | null {
  return importedPortrait(cat.id) ?? (cat.builtin === false ? null : portraits[cat.id] ?? null);
}
