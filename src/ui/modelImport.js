// استيراد شخصية احترافية من ملف VRM أو GLB/GLTF (ملف واحد).
import { idbSet } from '../data/storage.js';
import { uid } from '../data/project.js';

function pickFile(accept) {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => res(inp.files[0] || null);
    inp.click();
  });
}

export async function importModelFile({ busy, toast }, file = null) {
  file = file || (await pickFile('.vrm,.glb'));
  if (!file) return null;
  if (file.size > 150e6) { toast('الملف كبير جداً (الحد 150 ميغابايت)'); return null; }
  busy('جارٍ فحص النموذج…');
  try {
    const bytes = await file.arrayBuffer();
    const { parseModel } = await import('../engine/modelActor.js');
    const inst = await parseModel(bytes);
    const { VRMUtils } = await import('@pixiv/three-vrm');
    VRMUtils.deepDispose(inst.scene);
    const id = 'm_' + uid();
    const key = 'model:' + id;
    await idbSet(key, bytes);
    const base = file.name.replace(/\.(vrm|glb)$/i, '');
    const i = inst.info;
    toast(i.format === 'vrm' ? 'تم استيراد شخصية VRM بنجاح' : `تم استيراد GLB${i.expressions.length ? ' مع تعابير الوجه' : ' (بدون تعابير وجه)'}`, 5000);
    return {
      id, kind: 'model', name: i.name || base, gender: 'm', modelHeight: 1.72,
      bio: 'شخصية احترافية مستوردة',
      model: { key, format: i.format, file: file.name, title: i.name, authors: i.authors, license: i.license, commercial: i.commercial, expressions: i.expressions },
      voice: { pitch: 1, rate: 1, eleven: '' },
    };
  } catch (e) {
    console.error(e);
    toast('⚠ تعذّر استيراد النموذج: ' + e.message, 8000);
    return null;
  } finally { busy(false); }
}
