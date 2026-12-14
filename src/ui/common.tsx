// Peças pequenas partilhadas: sons, Bit, frase destacada, descarregar ficheiros.

import { Fragment, type ComponentChildren } from 'preact';
import { checkSentence, type CheckResult } from '../lib/iplus1';
import { splitWords, tokenize } from '../lib/normalize';

export type Sfx = 'ui_confirm' | 'ui_move' | 'ui_back' | 'great' | 'perfect' | 'level_up' | 'cartridge_insert' | 'try_again' | 'almost';

const sounds = new Map<Sfx, HTMLAudioElement>();

export function play(name: Sfx): void {
  try {
    let audio = sounds.get(name);
    if (audio === undefined) {
      audio = new Audio(`./sfx/${name}.wav`);
      audio.volume = 0.5;
      sounds.set(name, audio);
    }
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  } catch {
    // Sem som (por exemplo, nos testes): não faz mal.
  }
}

export type BitMood = 'idle' | 'happy' | 'think' | 'sad';

/** O Bit, mascote do jogo (folha 6×8 de 32 px; linha 0 parado, 4 contente, 3 a pensar, 6 triste). */
export function Bit({ mood, size = 64 }: { mood: BitMood; size?: number }) {
  const row = { idle: 0, happy: 4, think: 3, sad: 6 }[mood];
  const scale = size / 32;
  return (
    <div
      class={`bit bit-${mood}`}
      aria-hidden="true"
      style={{
        width: `${size}px`, height: `${size}px`,
        backgroundSize: `${192 * scale}px ${256 * scale}px`,
        backgroundPosition: `0 -${row * size}px`,
      }}
    />
  );
}

export function Panel({ title, children }: { title?: string; children: ComponentChildren }) {
  return (
    <section class="panel">
      {title !== undefined && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export const VERDICT_TEXT: Record<CheckResult['verdict'], string> = {
  'i+0': 'SEM PALAVRA NOVA',
  'i+1': 'i+1',
  'i+2': 'i+2',
  'i+3': 'i+3 OU MAIS',
};

/** A frase com o alvo em amarelo sublinhado e as outras palavras novas a laranja. */
export function Sentence({ sentence, target, known }: { sentence: string; target: string; known: ReadonlySet<string> }) {
  const check = checkSentence(sentence, target, known);
  const targetWords = new Set(tokenize(target).map((t) => t.word));
  const unknown = new Set(check.unknown);
  const words = splitWords(sentence);
  const tokens = tokenize(sentence);
  return (
    <p class="sentence">
      {words.map((raw, index) => {
        const mine = tokens.filter((t) => t.owner === index).map((t) => t.word);
        const cls = mine.some((w) => targetWords.has(w)) ? 'w-target' : mine.some((w) => unknown.has(w)) ? 'w-new' : '';
        return <Fragment key={index}>{index > 0 && ' '}<span class={cls}>{raw}</span></Fragment>;
      })}
    </p>
  );
}

export function VerdictBadge({ check }: { check: CheckResult }) {
  if (!check.targetFound) {
    return <span class="badge badge-red">ALVO FORA DA FRASE</span>;
  }
  const cls = check.verdict === 'i+1' ? 'badge-gold' : check.verdict === 'i+2' ? 'badge-yellow' : 'badge-red';
  return <span class={`badge ${cls}`}>{VERDICT_TEXT[check.verdict]}</span>;
}

export function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function readFile(file: File): Promise<string> {
  return file.text();
}
