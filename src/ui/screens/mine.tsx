// Minerar uma palavra: guarda em segundos, mesmo sem frase.

import { useMemo, useState } from 'preact/hooks';
import { checkSentence } from '../../lib/iplus1';
import { Panel, play, Sentence, VerdictBadge } from '../common';
import type { Store } from '../store';

export function MineScreen({ store }: { store: Store }) {
  const [word, setWord] = useState('');
  const [sentence, setSentence] = useState('');
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const known = useMemo(() => new Set(store.state.known.words), [store.state.known.words]);
  const lastSource = useMemo(() => {
    const sorted = [...store.state.words].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sorted.find((w) => w.source !== '')?.source ?? '';
  }, [store.state.words]);

  const submit = async (event: Event) => {
    event.preventDefault();
    if (word.trim() === '') {
      play('try_again');
      return;
    }
    play('great');
    await store.mine({ word, sentence, source, note });
    setWord('');
    setSentence('');
    setNote('');
  };

  const check = sentence.trim() !== '' && word.trim() !== '' ? checkSentence(sentence, word, known) : null;

  return (
    <form class="screen" onSubmit={submit}>
      <Panel title="MINERAR">
        <label>
          PALAVRA NOVA
          <input
            value={word} onInput={(e) => setWord(e.currentTarget.value)} autoCapitalize="off" autoComplete="off"
            spellcheck={false} placeholder="ex.: stumbled" required
          />
        </label>
        <label>
          FRASE (OPCIONAL)
          <textarea
            value={sentence} onInput={(e) => setSentence(e.currentTarget.value)} rows={2}
            placeholder="ex.: I stumbled on a great café."
          />
        </label>
        {check !== null && (
          <div class="check">
            <VerdictBadge check={check} />
            <Sentence sentence={sentence} target={word} known={known} />
          </div>
        )}
        <label>
          FONTE
          <input
            value={source} onInput={(e) => setSource(e.currentTarget.value)} list="sources"
            placeholder={lastSource === '' ? 'filme, série, artigo, link' : lastSource}
          />
          <datalist id="sources">
            {[...new Set(store.state.words.map((w) => w.source).filter((s) => s !== ''))].slice(0, 10).map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label>
          NOTA
          <input value={note} onInput={(e) => setNote(e.currentTarget.value)} />
        </label>
        <button type="submit" class="btn btn-primary">⛏ MINERAR</button>
      </Panel>
    </form>
  );
}
