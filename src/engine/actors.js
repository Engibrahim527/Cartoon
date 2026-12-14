// مصنع الممثلين: شخصية مبنية بالكود، أو نموذج احترافي مستورد (VRM / GLB)
import { buildCharacter } from './character.js';
import { Performer } from './animator.js';
import { VRMUtils } from '@pixiv/three-vrm';

export const isModel = (def) => def && def.kind === 'model';

export async function createActor(def) {
  if (isModel(def)) {
    const { modelBytes, parseModel, createModelActor } = await import('./modelActor.js');
    const inst = await parseModel(await modelBytes(def));
    const p = createModelActor(inst, def);
    p.dispose = () => VRMUtils.deepDispose(inst.scene);
    return p;
  }
  return new Performer(buildCharacter(def));
}

export function createActorFallback(def) {
  // بديل عند فشل تحميل النموذج: شخصية مبنية بالكود بنفس الاسم
  return new Performer(buildCharacter({ ...def, kind: undefined, gender: def.gender || 'male', age: 'adult', build: 'average', height: 1,
    skin: '#c99a74', hair: { style: 'short', color: '#2a1d14' }, headwear: 'none', beard: 'none', eyes: '#3b2a1e', outfit: 'casual',
    colors: { primary: '#556070', secondary: '#c9b48a', accent: '#8a3b2a' } }));
}
