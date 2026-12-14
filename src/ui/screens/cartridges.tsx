// Cartuchos: criar, acrescentar frases prontas, gerar vozes (custo antes) e exportar o zip.

import { useMemo, useState } from 'preact/hooks';
import {
  buildCartridgeJson, CARTRIDGE_COLORS, cartridgeProblems, MAX_TITLE_LENGTH, phraseProblems, uniqueId, wordStatus,
} from '../../lib/cartridge';
import { audioKey } from '../../lib/db';
import {
  estimateCredits, jobsFor, remainingCredits, SPEED_NORMAL, SPEED_SLOW, synthesize, VoiceError,
} from '../../lib/elevenlabs';
import type { CartridgeRecord, MinedWord } from '../../lib/types';
import { buildCartridgeZip } from '../../lib/zip';
import { download, Panel, play } from '../common';
import type { Store } from '../store';

export function CartridgesScreen({ store }: { store: Store }) {
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const cartridges = [...store.state.cartridges].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const current = cartridges.find((c) => c.id === open);

  if (current !== undefined) {
    return <CartridgeDetail store={store} record={current} onClose={() => setOpen(null)} />;
  }
  if (creating) {
    return <NewCartridge store={store} onClose={(id) => { setCreating(false); setOpen(id); }} />;
  }
  const ready = store.state.words.filter((w) => wordStatus(w) === 'ready').length;
  return (
    <div class="screen">
      <Panel title="CARTUCHOS">
        <p class="muted">{ready} {ready === 1 ? 'frase pronta' : 'frases prontas'} para pôr num cartucho.</p>
        <ul class="list">
          {cartridges.map((c) => {
            const count = store.state.words.filter((w) => w.cartridgeId === c.id).length;
            return (
              <li key={c.id}>
                <button type="button" class="row" onClick={() => { play('ui_confirm'); setOpen(c.id); }}>
                  <span class="cart-icon" style={{ background: c.color }} />
                  <span class="row-word">{c.title}</span>
                  <span class="row-sub">{count} {count === 1 ? 'frase' : 'frases'}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" class="btn btn-primary" onClick={() => { play('ui_confirm'); setCreating(true); }}>
          + NOVO CARTUCHO
        </button>
      </Panel>
    </div>
  );
}

function NewCartridge({ store, onClose }: { store: Store; onClose: (id: string | null) => void }) {
  const [title, setTitle] = useState('Mineração');
  const [color, setColor] = useState(CARTRIDGE_COLORS[0]);
  const id = uniqueId(title, new Set(store.state.cartridges.map((c) => c.id)));
  const record: CartridgeRecord = {
    id, title: title.trim(), description: 'Frases mineradas no Phrase Miner.', color, voiceId: null, nextN: 1,
    createdAt: new Date().toISOString(),
  };
  const problems = cartridgeProblems(record);
  const create = async (event: Event) => {
    event.preventDefault();
    if (problems.length > 0) {
      play('try_again');
      return;
    }
    play('cartridge_insert');
    await store.saveCartridge(record);
    onClose(record.id);
  };
  return (
    <form class="screen" onSubmit={create}>
      <Panel title="NOVO CARTUCHO">
        <label>
          NOME <span class="counter">{[...title.trim()].length}/{MAX_TITLE_LENGTH}</span>
          <input value={title} onInput={(e) => setTitle(e.currentTarget.value)} maxLength={MAX_TITLE_LENGTH} />
        </label>
        <p class="muted">Id no jogo: <code>{id}</code> (liga o progresso; nunca muda).</p>
        <div class="colors" role="radiogroup" aria-label="Cor">
          {CARTRIDGE_COLORS.map((c) => (
            <button
              key={c} type="button" role="radio" aria-checked={c === color} aria-label={c}
              class={`swatch ${c === color ? 'swatch-on' : ''}`} style={{ background: c }}
              onClick={() => { play('ui_move'); setColor(c); }}
            />
          ))}
        </div>
        <div class="cart-preview" style={{ '--cart': color }}>
          <span class="cart-label">{title.trim() || '???'}</span>
        </div>
        {problems.length > 0 && <ul class="problems">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
        <div class="actions">
          <button type="button" class="btn" onClick={() => { play('ui_back'); onClose(null); }}>VOLTAR</button>
          <button type="submit" class="btn btn-primary">CRIAR</button>
        </div>
      </Panel>
    </form>
  );
}

type VoiceState =
  | { kind: 'idle' }
  | { kind: 'confirm'; credits: number; remaining: number | null }
  | { kind: 'running'; done: number; total: number }
  | { kind: 'error'; message: string }
  | { kind: 'done'; count: number };

function CartridgeDetail({ store, record, onClose }: { store: Store; record: CartridgeRecord; onClose: () => void }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [voice, setVoice] = useState<VoiceState>({ kind: 'idle' });
  const [exportNote, setExportNote] = useState('');
  const inside = useMemo(
    () => store.state.words.filter((w) => w.cartridgeId === record.id).sort((a, b) => (a.n ?? 0) - (b.n ?? 0)),
    [store.state.words, record.id],
  );
  const ready = store.state.words.filter((w) => wordStatus(w) === 'ready');
  const validReady = ready.filter((w) => phraseProblems(w).length === 0);
  const json = buildCartridgeJson(record, store.state.words);
  const hasAudio = (n: number, slow: boolean) => store.state.audio.has(audioKey(record.id, n, slow));
  const jobs = jobsFor(json.phrases, hasAudio);
  const voiceConfig = store.state.voice;
  const voiceId = record.voiceId ?? voiceConfig.voiceId;

  const toggle = (word: MinedWord) => {
    play('ui_move');
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(word.id)) next.delete(word.id);
      else next.add(word.id);
      return next;
    });
  };

  const add = async () => {
    const words = validReady.filter((w) => picked.has(w.id));
    if (words.length === 0) {
      play('try_again');
      return;
    }
    play('cartridge_insert');
    await store.addToCartridge(record, words);
    setPicked(new Set());
  };

  const askVoices = async () => {
    if (voiceConfig.apiKey === '' || voiceId === '') {
      setVoice({ kind: 'error', message: 'Falta a chave ou a voz do ElevenLabs (separador MAIS).' });
      return;
    }
    const credits = estimateCredits(jobs, voiceConfig.modelId);
    let remaining: number | null = null;
    try {
      remaining = (await remainingCredits(voiceConfig.apiKey))?.remaining ?? null;
    } catch {
      remaining = null;
    }
    setVoice({ kind: 'confirm', credits, remaining });
  };

  const runVoices = async () => {
    setVoice({ kind: 'running', done: 0, total: jobs.length });
    let done = 0;
    try {
      for (const job of jobs) {
        const blob = await synthesize(
          { apiKey: voiceConfig.apiKey, voiceId, modelId: voiceConfig.modelId }, job.text,
          job.slow ? SPEED_SLOW : SPEED_NORMAL,
        );
        await store.putAudio(audioKey(record.id, job.n, job.slow), blob);
        done += 1;
        setVoice({ kind: 'running', done, total: jobs.length });
      }
      play('level_up');
      setVoice({ kind: 'done', count: done });
    } catch (error) {
      play('try_again');
      const message = error instanceof VoiceError ? error.message : String(error);
      setVoice({ kind: 'error', message: `Parou em ${done}/${jobs.length}: ${message}` });
    }
  };

  const exportZip = async () => {
    const blobs = new Map<string, Blob>();
    for (const phrase of json.phrases) {
      for (const slow of [false, true]) {
        const blob = await store.getAudio(audioKey(record.id, phrase.n, slow));
        if (blob !== undefined) blobs.set(`${phrase.n}/${slow}`, blob);
      }
    }
    const result = await buildCartridgeZip(record, store.state.words, (n, slow) => blobs.get(`${n}/${slow}`));
    download(result.blob, result.fileName);
    play('cartridge_insert');
    setExportNote(
      result.missingAudio === 0
        ? 'Pronto: descompacte e arraste a pasta para a janela do Phrase Quest.'
        : `Faltam ${result.missingAudio} áudios: o jogo mostra essas frases sem voz.`,
    );
  };

  const audioCount = json.phrases.length * 2 - jobs.length;
  return (
    <div class="screen">
      <Panel title={record.title.toUpperCase()}>
        <div class="cart-preview" style={{ '--cart': record.color }}>
          <span class="cart-label">{record.title}</span>
        </div>
        <p class="muted">
          {inside.length} {inside.length === 1 ? 'frase' : 'frases'} · {audioCount}/{json.phrases.length * 2} áudios · id <code>{record.id}</code>
        </p>
        <ol class="phrases">
          {inside.map((w) => (
            <li key={w.id} value={w.n ?? undefined}>
              {w.sentence} <span class="muted">({w.word})</span>
              {(!hasAudio(w.n ?? 0, false) || !hasAudio(w.n ?? 0, true)) && <span class="badge badge-needs_translation">SEM VOZ</span>}
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title="ACRESCENTAR">
        {ready.length === 0 && <p class="muted">Nenhuma frase pronta. Complete frases na CAIXA.</p>}
        <ul class="list">
          {ready.map((w) => {
            const problems = phraseProblems(w);
            return (
              <li key={w.id}>
                <label class={`pick ${problems.length > 0 ? 'pick-bad' : ''}`}>
                  <input type="checkbox" checked={picked.has(w.id)} disabled={problems.length > 0} onChange={() => toggle(w)} />
                  <span>
                    <b>{w.word}</b> {w.sentence}
                    {problems.length > 0 && <span class="row-sub">{problems.join(' ')}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {ready.length > 0 && (
          <button type="button" class="btn btn-primary" disabled={picked.size === 0} onClick={add}>
            PÔR {picked.size} NO CARTUCHO
          </button>
        )}
      </Panel>

      <Panel title="VOZES">
        {jobs.length === 0 && json.phrases.length > 0 && <p class="muted">Todas as frases têm voz.</p>}
        {voice.kind === 'idle' && jobs.length > 0 && (
          <button type="button" class="btn" onClick={askVoices}>GERAR {jobs.length} ÁUDIOS…</button>
        )}
        {voice.kind === 'confirm' && (
          <div class="confirm">
            <p>
              {jobs.length} áudios (normal e lento) custam cerca de <b>{voice.credits}</b> créditos do ElevenLabs
              {voice.remaining === null ? '.' : `. Tem ${voice.remaining}.`}
            </p>
            <div class="actions">
              <button type="button" class="btn" onClick={() => setVoice({ kind: 'idle' })}>CANCELAR</button>
              <button type="button" class="btn btn-primary" onClick={runVoices}>GERAR</button>
            </div>
          </div>
        )}
        {voice.kind === 'running' && (
          <div class="progress" role="progressbar" aria-valuenow={voice.done} aria-valuemax={voice.total}>
            <div class="progress-bar" style={{ width: `${(100 * voice.done) / Math.max(1, voice.total)}%` }} />
            <span>{voice.done}/{voice.total}</span>
          </div>
        )}
        {voice.kind === 'done' && <p class="good">{voice.count} áudios gerados.</p>}
        {voice.kind === 'error' && (
          <>
            <p class="bad">{voice.message}</p>
            <button type="button" class="btn btn-small" onClick={() => setVoice({ kind: 'idle' })}>OK</button>
          </>
        )}
      </Panel>

      <Panel title="EXPORTAR">
        <button type="button" class="btn btn-primary" disabled={json.phrases.length === 0} onClick={exportZip}>
          ⬇ DESCARREGAR ZIP
        </button>
        {exportNote !== '' && <p class="muted">{exportNote}</p>}
        <button type="button" class="btn" onClick={() => { play('ui_back'); onClose(); }}>VOLTAR</button>
      </Panel>
    </div>
  );
}
