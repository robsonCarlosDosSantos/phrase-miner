// MAIS: progresso do minerador, vocabulário do jogo, ElevenLabs, cópia de segurança e créditos.

import { useState } from 'preact/hooks';
import { makeBackup, parseBackup } from '../../lib/backup';
import { DEFAULT_MODEL_ID, remainingCredits } from '../../lib/elevenlabs';
import { parseKnownWords } from '../../lib/knownWords';
import { currentStreak, minerLevel, TROPHIES } from '../../lib/rewards';
import { download, Panel, play } from '../common';
import type { Store, VoiceConfig } from '../store';
import { parseCaseWords } from '../../lib/caseWords';

export function MoreScreen({ store }: { store: Store }) {
  const { stats, words, known } = store.state;
  const [message, setMessage] = useState('');
  const [voice, setVoice] = useState<VoiceConfig>(store.state.voice);
  const [credits, setCredits] = useState('');

  const importKnown = async (event: Event) => {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (file === undefined) return;
    try {
      const parsed = parseKnownWords(await file.text());
      await store.saveKnown({ words: parsed.words, day: parsed.day, importedAt: new Date().toISOString() });
      play('great');
      setMessage(`Vocabulário: ${parsed.words.length} palavras conhecidas.`);
    } catch (error) {
      play('try_again');
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const importCases = async (event: Event) => {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (file === undefined) return;
    try {
      const added = await store.importCaseWords(parseCaseWords(await file.text()));
      play(added > 0 ? 'great' : 'ui_confirm');
      setMessage(added > 0 ? `${added} palavra(s) dos casos na caixa: falta a frase i+1.` : 'Nenhuma palavra nova nos casos.');
    } catch (error) {
      play('try_again');
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const exportBackup = () => {
    const backup = makeBackup(store.state.words, store.state.cartridges, new Date());
    const day = backup.exportedAt.slice(0, 10);
    download(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `phrase-miner-${day}.json`);
    play('ui_confirm');
  };

  const importBackup = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (file === undefined) return;
    try {
      const added = await store.importBackup(parseBackup(await file.text()));
      play('great');
      setMessage(`Cópia importada: ${added} palavras novas.`);
    } catch (error) {
      play('try_again');
      setMessage(error instanceof Error ? error.message : String(error));
    }
    input.value = '';
  };

  const saveVoice = async (event: Event) => {
    event.preventDefault();
    await store.saveVoice({ ...voice, apiKey: voice.apiKey.trim(), voiceId: voice.voiceId.trim(), modelId: voice.modelId.trim() || DEFAULT_MODEL_ID });
    play('ui_confirm');
    setCredits('Guardado neste navegador.');
  };

  const checkCredits = async () => {
    try {
      const result = await remainingCredits(voice.apiKey.trim());
      setCredits(result === null ? 'A chave funciona, mas não pode ler o saldo (sem "User → Read").' : `Saldo: ${result.remaining} de ${result.limit} créditos.`);
    } catch (error) {
      setCredits(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div class="screen">
      {message !== '' && <p class="toast-inline">{message}</p>}
      <Panel title="MINERADOR">
        <div class="stats">
          <div><b>NÍVEL {minerLevel(stats.xp)}</b><span>{stats.xp} XP</span></div>
          <div><b>{currentStreak(stats, new Date())}</b><span>DIAS SEGUIDOS</span></div>
          <div><b>{words.length}</b><span>PALAVRAS</span></div>
        </div>
        <div class="trophies">
          {TROPHIES.map((t) => (
            <div key={t.count} class={`trophy trophy-${t.tier} ${words.length >= t.count ? 'trophy-on' : ''}`}>
              <span class="star" aria-hidden="true" />
              <span>{t.name}</span>
              <span class="muted">{t.count}</span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="VOCABULÁRIO DO JOGO">
        <p class="muted">
          {known.words.length === 0
            ? 'Ainda sem vocabulário: só as ~300 palavras mais comuns contam como conhecidas.'
            : `${known.words.length} palavras conhecidas (importadas a ${known.importedAt.slice(0, 10)}).`}
        </p>
        <p class="muted">
          No Mac, o jogo grava <code>known_words.json</code> em ~/Library/Application Support/Godot/app_userdata/Phrase Quest/.
        </p>
        <label class="btn file-btn">
          IMPORTAR known_words.json
          <input type="file" accept=".json,application/json" onChange={importKnown} />
        </label>
        <p class="muted">
          As palavras que guarda nos casos do jogo ficam em <code>case_words.json</code>, na mesma pasta.
        </p>
        <label class="btn file-btn">
          IMPORTAR case_words.json
          <input type="file" accept=".json,application/json" onChange={importCases} />
        </label>
      </Panel>

      <Panel title="ELEVENLABS">
        <form onSubmit={saveVoice}>
          <p class="muted">
            Use uma chave só para o Miner, com permissão de texto-para-voz e limite de créditos. Fica só neste navegador.
          </p>
          <label>
            CHAVE
            <input type="password" autoComplete="off" value={voice.apiKey} onInput={(e) => setVoice({ ...voice, apiKey: e.currentTarget.value })} />
          </label>
          <label>
            VOICE ID
            <input value={voice.voiceId} autoCapitalize="off" spellcheck={false} onInput={(e) => setVoice({ ...voice, voiceId: e.currentTarget.value })} />
          </label>
          <label>
            MODELO
            <input value={voice.modelId} autoCapitalize="off" spellcheck={false} onInput={(e) => setVoice({ ...voice, modelId: e.currentTarget.value })} />
          </label>
          <div class="actions">
            <button type="button" class="btn" disabled={voice.apiKey.trim() === ''} onClick={checkCredits}>VER SALDO</button>
            <button type="submit" class="btn btn-primary">GUARDAR</button>
          </div>
          {credits !== '' && <p class="muted">{credits}</p>}
        </form>
      </Panel>

      <Panel title="CÓPIA DE SEGURANÇA">
        <p class="muted">Passe as palavras do telemóvel para o computador (sem áudio nem chave).</p>
        <div class="actions">
          <button type="button" class="btn" onClick={exportBackup}>EXPORTAR</button>
          <label class="btn file-btn">
            IMPORTAR
            <input type="file" accept=".json,application/json" onChange={importBackup} />
          </label>
        </div>
      </Panel>

      <Panel title="CRÉDITOS">
        <p class="muted">
          Fontes Press Start 2P e VT323 (SIL Open Font License). Arte e sons do Phrase Quest. Voices generated with ElevenLabs.
        </p>
      </Panel>
    </div>
  );
}
