// O zip do cartucho: uma pasta com o nome do cartucho, pronta para pôr em cartridges/.

import JSZip from 'jszip';
import { audioFileName, buildCartridgeJson, folderName } from './cartridge';
import type { CartridgeRecord, MinedWord } from './types';

export type AudioLookup = (n: number, slow: boolean) => Blob | undefined;

export async function buildCartridgeZip(
  record: CartridgeRecord,
  words: readonly MinedWord[],
  audio: AudioLookup,
): Promise<{ blob: Blob; fileName: string; missingAudio: number }> {
  const json = buildCartridgeJson(record, words);
  const folder = folderName(record.title);
  const zip = new JSZip();
  const root = zip.folder(folder);
  if (root === null) {
    throw new Error('Não foi possível criar a pasta no zip.');
  }
  root.file('cartridge.json', `${JSON.stringify(json, null, 2)}\n`);
  const audioFolder = root.folder('audio');
  let missingAudio = 0;
  for (const phrase of json.phrases) {
    for (const slow of [false, true]) {
      const blob = audio(phrase.n, slow);
      if (blob === undefined) {
        missingAudio += 1;
      } else {
        audioFolder?.file(audioFileName(phrase.n, slow), blob);
      }
    }
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  return { blob, fileName: `${folder}.zip`, missingAudio };
}
