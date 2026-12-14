// Vozes do ElevenLabs a partir do navegador (CORS aberto, verificado a 13/12/2026).
// Os mesmos parâmetros do tools/generate_audio.py do jogo: normal 1.0x e lenta 0.75x.

export const API_BASE = 'https://api.elevenlabs.io';
export const OUTPUT_FORMAT = 'mp3_44100_128';
export const DEFAULT_MODEL_ID = 'eleven_multilingual_v2';
export const SPEED_NORMAL = 1.0;
export const SPEED_SLOW = 0.75;
export const STABILITY = 0.6;
export const SIMILARITY_BOOST = 0.75;
export const MAX_RETRIES = 3;
export const RETRY_BASE_MS = 2000;

export interface VoiceJob {
  readonly n: number;
  readonly text: string;
  readonly slow: boolean;
}

/** Modelos flash/turbo custam metade dos créditos por caractere. */
export function creditsPerChar(modelId: string): number {
  const model = modelId.toLowerCase();
  return model.includes('flash') || model.includes('turbo') ? 0.5 : 1;
}

export function estimateCredits(jobs: readonly VoiceJob[], modelId: string): number {
  const chars = jobs.reduce((sum, job) => sum + [...job.text].length, 0);
  return Math.ceil(chars * creditsPerChar(modelId));
}

/** Duas gravações (normal e lenta) por frase que ainda não tem áudio. */
export function jobsFor(
  phrases: ReadonlyArray<{ n: number; text: string }>,
  hasAudio: (n: number, slow: boolean) => boolean,
): VoiceJob[] {
  const jobs: VoiceJob[] = [];
  for (const phrase of phrases) {
    for (const slow of [false, true]) {
      if (!hasAudio(phrase.n, slow)) {
        jobs.push({ n: phrase.n, text: phrase.text, slow });
      }
    }
  }
  return jobs;
}

export class VoiceError extends Error {}

export interface VoiceSettings {
  readonly apiKey: string;
  readonly voiceId: string;
  readonly modelId: string;
}

type Fetch = typeof fetch;
type Sleep = (ms: number) => Promise<void>;

const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withRetries(
  action: () => Promise<Response>,
  what: string,
  sleep: Sleep,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let response: Response | null = null;
    try {
      response = await action();
    } catch (error) {
      if (attempt >= MAX_RETRIES) {
        throw new VoiceError(`${what}: falha de rede (${String(error)})`);
      }
    }
    if (response !== null) {
      if (response.ok) {
        return response;
      }
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) {
        const detail = (await response.text()).slice(0, 300);
        throw new VoiceError(`${what}: HTTP ${response.status} ${detail}`);
      }
    }
    await sleep(RETRY_BASE_MS * 2 ** attempt);
  }
}

export async function synthesize(
  settings: VoiceSettings,
  text: string,
  speed: number,
  fetchImpl: Fetch = fetch,
  sleep: Sleep = realSleep,
): Promise<Blob> {
  const url = `${API_BASE}/v1/text-to-speech/${encodeURIComponent(settings.voiceId)}?output_format=${OUTPUT_FORMAT}`;
  const body = JSON.stringify({
    text,
    model_id: settings.modelId || DEFAULT_MODEL_ID,
    voice_settings: { stability: STABILITY, similarity_boost: SIMILARITY_BOOST, speed },
  });
  const response = await withRetries(
    () => fetchImpl(url, {
      method: 'POST',
      headers: { 'xi-api-key': settings.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body,
    }),
    `"${text}" (${speed}x)`,
    sleep,
  );
  return new Blob([await response.arrayBuffer()], { type: 'audio/mpeg' });
}

/** Saldo de créditos; null se a chave não tiver a permissão "User → Read". */
export async function remainingCredits(
  apiKey: string,
  fetchImpl: Fetch = fetch,
): Promise<{ remaining: number; limit: number } | null> {
  const response = await fetchImpl(`${API_BASE}/v1/user/subscription`, { headers: { 'xi-api-key': apiKey } });
  if (response.status === 401 || response.status === 403) {
    return null;
  }
  if (!response.ok) {
    throw new VoiceError(`saldo: HTTP ${response.status}`);
  }
  const info = (await response.json()) as { character_limit: number; character_count: number };
  return { remaining: info.character_limit - info.character_count, limit: info.character_limit };
}
