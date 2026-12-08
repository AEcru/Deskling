import { convertFileSrc } from '@tauri-apps/api/core';
import type { CatSkinConfig } from './catSkins';
import type { IllustratedCharacter, CompanionSprite } from './illustratedCharacters';

export interface CharacterPack {
  code: string;
  version: string;
  digest: string;
  generation: number;
  name: string;
  names: Record<string, string>;
  appearance: Omit<IllustratedCharacter, 'id'>;
  portrait: string;
  assets: Record<string, string>;
}
interface Registered { definition: IllustratedCharacter; portrait: string; pack: CharacterPack }
let registry = new Map<string, Registered>();
function assetUrl(token: string): string {
  if ('__TAURI_INTERNALS__' in window) return convertFileSrc(token, 'deskling-character');
  const secret = document.querySelector<HTMLMetaElement>('meta[name="kuro-obs-token"]')?.content ?? '';
  return `/character-assets/${encodeURIComponent(token)}?token=${encodeURIComponent(secret)}`;
}
export function syncImportedCharacters(cats: CatSkinConfig[]): void {
  const next = new Map<string, Registered>();
  for (const cat of cats) {
    const pack = cat.characterPack;
    if (!pack || !/^pkg-[0-9a-f]{32}$/.test(cat.id) || !/^[a-z0-9][a-z0-9-]{0,29}\/[a-z0-9][a-z0-9-]{0,29}$/.test(pack.code)
      || !/^[a-f0-9]{64}$/.test(pack.digest) || !pack.appearance || !pack.assets) continue;
    const old = registry.get(cat.id);
    if (old?.pack.digest === pack.digest && old.pack.generation === pack.generation) { next.set(cat.id, old);continue; }
    const url = (name: string) => {
      const token = pack.assets[name];
      if (token !== `${pack.digest}~${name}` || !/^[a-z0-9-]+\.png$/.test(name)) throw Error('Invalid character asset');
      const url=assetUrl(token);return `${url}${url.includes('?')?'&':'?'}generation=${encodeURIComponent(pack.generation)}`;
    };
    const sprites = (value: Record<'left' | 'right', CompanionSprite>) => ({
      left: { ...value.left, url: url(value.left.url) }, right: { ...value.right, url: url(value.right.url) },
    });
    try {
      const a = pack.appearance;
      const definition: IllustratedCharacter = { ...a, id: cat.id, body: url(a.body), hands: sprites(a.hands),
        forearms: a.forearms ? sprites(a.forearms) : undefined };
      next.set(cat.id, { definition, portrait: url(pack.portrait), pack });
    } catch (error) { console.warn('[character-library] Rejected asset mapping', cat.id, error); }
  }
  registry = next;
}
export function importedCharacter(id: string): IllustratedCharacter | undefined { return registry.get(id)?.definition; }
export function importedPortrait(id: string): string | undefined { return registry.get(id)?.portrait; }
export function importedName(id: string, locale: string): string | undefined {
  const pack = registry.get(id)?.pack;
  return pack?.names[locale] || pack?.names['en-US'] || pack?.name;
}
