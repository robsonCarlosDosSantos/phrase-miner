import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { estimateCredits, jobsFor, synthesize, VoiceError } from '../src/lib/elevenlabs';
import { buildCartridgeZip } from '../src/lib/zip';
import type { CartridgeRecord, MinedWord } from '../src/lib/types';

describe('ElevenLabs (sem rede: fetch falso)', () => {
  it('custo: normal e lenta das frases sem áudio', () => {
    const jobs = jobsFor([{ n: 1, text: 'Hello there' }, { n: 2, text: 'Bye' }], (n, slow) => n === 1 && !slow);
    expect(jobs).toEqual([{ n: 1, text: 'Hello there', slow: true }, { n: 2, text: 'Bye', slow: false }, { n: 2, text: 'Bye', slow: true }]);
    expect(estimateCredits(jobs, 'eleven_multilingual_v2')).toBe(17);
    expect(estimateCredits(jobs, 'eleven_flash_v2_5')).toBe(9);
  });

  it('pede o áudio com a chave no cabeçalho e repete em 429', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    let first = true;
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (first) {
        first = false;
        return new Response('slow down', { status: 429 });
      }
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    }) as unknown as typeof fetch;
    const blob = await synthesize({ apiKey: 'k', voiceId: 'v 1', modelId: '' }, 'Hi', 0.75, fakeFetch, async () => {});
    expect(blob.size).toBe(3);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain('/v1/text-to-speech/v%201?output_format=mp3_44100_128');
    expect((calls[0].init.headers as Record<string, string>)['xi-api-key']).toBe('k');
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ model_id: 'eleven_multilingual_v2', voice_settings: { speed: 0.75 } });
  });

  it('não repete em 401', async () => {
    let count = 0;
    const fakeFetch = (async () => {
      count += 1;
      return new Response('bad key', { status: 401 });
    }) as unknown as typeof fetch;
    await expect(synthesize({ apiKey: 'k', voiceId: 'v', modelId: '' }, 'Hi', 1, fakeFetch, async () => {})).rejects.toBeInstanceOf(VoiceError);
    expect(count).toBe(1);
  });
});

describe('zip do cartucho', () => {
  it('pasta com cartridge.json e áudio', async () => {
    const record: CartridgeRecord = {
      id: 'mining', title: 'Mineração', description: '', color: '#257179', voiceId: null, nextN: 2,
      createdAt: '2026-12-14T10:00:00.000Z',
    };
    const words: MinedWord[] = [{
      id: 'a', word: 'gist', sentence: 'I got the gist.', translation: 'Percebi a ideia.', hint: '', source: '',
      note: '', createdAt: '2026-12-14T10:00:00.000Z', cartridgeId: 'mining', n: 1,
    }];
    const result = await buildCartridgeZip(record, words, (n, slow) => (slow ? undefined : new Blob([String(n)])));
    expect(result.fileName).toBe('Mineração.zip');
    expect(result.missingAudio).toBe(1);
    const zip = await JSZip.loadAsync(await result.blob.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(['Mineração/', 'Mineração/audio/', 'Mineração/audio/001.mp3', 'Mineração/cartridge.json']);
    const json = JSON.parse(await zip.file('Mineração/cartridge.json')!.async('string'));
    expect(json.phrases[0].target).toBe('gist');
  });
});
