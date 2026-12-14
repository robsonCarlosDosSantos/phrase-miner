// Caixa de entrada: palavras minadas por estado, e o ecrã de completar a frase.

import { useMemo, useState } from 'preact/hooks';
import { charCount, MAX_HINT_LENGTH, MAX_TEXT_LENGTH, phraseProblems, wordStatus } from '../../lib/cartridge';
import { checkSentence } from '../../lib/iplus1';
import type { MinedWord, WordStatus } from '../../lib/types';
import { Panel, play, Sentence, VerdictBadge } from '../common';
import type { Store } from '../store';

export const STATUS_TEXT: Record<WordStatus, string> = {
  needs_sentence: 'FALTA FRASE',
  needs_translation: 'FALTA TRADUÇÃO',
  ready: 'PRONTA',
  in_cartridge: 'NO CARTUCHO',
};

const FILTERS: Array<WordStatus | 'all'> = ['all', 'needs_sentence', 'needs_translation', 'ready', 'in_cartridge'];

export function InboxScreen({ store }: { store: Store }) {
  const [filter, setFilter] = useState<WordStatus | 'all'>('all');
  const [editing, setEditing] = useState<string | null>(null);
  const words = useMemo(
    () => [...store.state.words].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [store.state.words],
  );
  const counts = useMemo(() => {
    const result: Record<string, number> = { all: words.length };
    for (const word of words) result[wordStatus(word)] = (result[wordStatus(word)] ?? 0) + 1;
    return result;
  }, [words]);

  const current = editing === null ? undefined : words.find((w) => w.id === editing);
  if (current !== undefined) {
    return <EditWord key={current.id} store={store} word={current} onClose={() => setEditing(null)} />;
  }

  const shown = filter === 'all' ? words : words.filter((w) => wordStatus(w) === filter);
  return (
    <div class="screen">
      <Panel title="CAIXA">
        <div class="chips" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f} type="button" class={`chip ${filter === f ? 'chip-on' : ''}`}
              onClick={() => { play('ui_move'); setFilter(f); }}
            >
              {f === 'all' ? 'TODAS' : STATUS_TEXT[f]} {counts[f] ?? 0}
            </button>
          ))}
        </div>
        {shown.length === 0 && <p class="muted">Nada por aqui. Vá minerar!</p>}
        <ul class="list">
          {shown.map((word) => (
            <li key={word.id}>
              <button type="button" class="row" onClick={() => { play('ui_confirm'); setEditing(word.id); }}>
                <span class="row-word">{word.word}</span>
                <span class={`badge badge-${wordStatus(word)}`}>{STATUS_TEXT[wordStatus(word)]}</span>
                {word.sentence !== '' && <span class="row-sub">{word.sentence}</span>}
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Counter({ text, max }: { text: string; max: number }) {
  const count = charCount(text.trim());
  return <span class={`counter ${count > max ? 'over' : ''}`}>{count}/{max}</span>;
}

export function EditWord({ store, word, onClose }: { store: Store; word: MinedWord; onClose: () => void }) {
  const [draft, setDraft] = useState<MinedWord>(word);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const known = useMemo(() => new Set(store.state.known.words), [store.state.known.words]);
  const set = (field: keyof MinedWord) => (event: Event) => {
    const value = (event.currentTarget as HTMLInputElement).value;
    setDraft((d) => ({ ...d, [field]: value }));
  };
  const check = draft.sentence.trim() === '' ? null : checkSentence(draft.sentence, draft.word, known);
  const problems = phraseProblems(draft);
  const inCartridge = word.cartridgeId !== null;

  const save = async (event: Event) => {
    event.preventDefault();
    if (draft.word.trim() === '') {
      play('try_again');
      return;
    }
    const iPlus1 = check !== null && check.targetFound && check.verdict === 'i+1';
    play(iPlus1 ? 'perfect' : 'ui_confirm');
    await store.updateWord(draft, iPlus1);
    onClose();
  };

  const remove = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    play('ui_back');
    await store.deleteWord(word.id);
    onClose();
  };

  return (
    <form class="screen" onSubmit={save}>
      <Panel title="COMPLETAR">
        {inCartridge && (
          <p class="note">Esta frase já está num cartucho (nº {word.n}). Se mudar a frase, a voz é gerada de novo.</p>
        )}
        <label>
          PALAVRA NOVA
          <input value={draft.word} onInput={set('word')} autoCapitalize="off" spellcheck={false} required />
        </label>
        <label>
          FRASE i+1 <Counter text={draft.sentence} max={MAX_TEXT_LENGTH} />
          <textarea value={draft.sentence} onInput={set('sentence')} rows={2} placeholder="Uma frase em que só esta palavra é nova." />
        </label>
        {check !== null && (
          <div class="check">
            <VerdictBadge check={check} />
            <Sentence sentence={draft.sentence} target={draft.word} known={known} />
            {check.unknown.length > 0 && (
              <p class="muted">Também novas: {check.unknown.join(', ')}. Só um aviso: o jogador decide.</p>
            )}
          </div>
        )}
        <label>
          TRADUÇÃO
          <input value={draft.translation} onInput={set('translation')} placeholder="Português natural, não literal." />
        </label>
        <label>
          DICA <Counter text={draft.hint} max={MAX_HINT_LENGTH} />
          <input value={draft.hint} onInput={set('hint')} placeholder="Uso ou contexto (opcional)." />
        </label>
        <label>
          FONTE
          <input value={draft.source} onInput={set('source')} />
        </label>
        <label>
          NOTA
          <input value={draft.note} onInput={set('note')} />
        </label>
        {problems.length > 0 && draft.sentence.trim() !== '' && (
          <ul class="problems">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        <div class="actions">
          <button type="button" class="btn" onClick={() => { play('ui_back'); onClose(); }}>VOLTAR</button>
          <button type="submit" class="btn btn-primary">GUARDAR</button>
        </div>
        {!inCartridge && (
          <button type="button" class="btn btn-danger btn-small" onClick={remove}>
            {confirmDelete ? 'APAGAR MESMO?' : 'APAGAR'}
          </button>
        )}
      </Panel>
    </form>
  );
}
