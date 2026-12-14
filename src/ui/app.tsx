// A aplicação: separadores em baixo (pensados para o telemóvel), HUD em cima e recompensas.

import { useEffect, useState } from 'preact/hooks';
import { currentStreak, minerLevel } from '../lib/rewards';
import { Bit, play, type BitMood } from './common';
import { CartridgesScreen } from './screens/cartridges';
import { InboxScreen } from './screens/inbox';
import { MineScreen } from './screens/mine';
import { MoreScreen } from './screens/more';
import { useStore } from './store';

type Tab = 'mine' | 'inbox' | 'cartridges' | 'more';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'mine', label: 'MINERAR' },
  { id: 'inbox', label: 'CAIXA' },
  { id: 'cartridges', label: 'CARTUCHOS' },
  { id: 'more', label: 'MAIS' },
];

export function App() {
  const store = useStore();
  const [tab, setTab] = useState<Tab>('mine');
  const [mood, setMood] = useState<BitMood>('idle');
  const { state } = store;
  const reward = state.reward;

  useEffect(() => {
    if (reward === null) return;
    setMood('happy');
    if (reward.trophy !== null) play('level_up');
    const timer = setTimeout(() => setMood('idle'), 1600);
    return () => clearTimeout(timer);
  }, [reward?.key]);

  if (!state.ready) {
    return <div class="loading">A CARREGAR…</div>;
  }
  const pending = state.words.filter((w) => w.cartridgeId === null).length;
  return (
    <div class="app">
      <header class="hud">
        <Bit mood={mood} size={48} />
        <div class="hud-text">
          <h1>PHRASE MINER</h1>
          <p>
            <span class="xp">NÍV {minerLevel(state.stats.xp)} · {state.stats.xp} XP</span>
            <span class="streak">SEQ {currentStreak(state.stats, new Date())}</span>
          </p>
        </div>
        {reward !== null && (
          <div key={reward.key} class={`pop pop-${reward.kind}`}>
            {reward.kind === 'mine' && <span class="cart" aria-hidden="true" />}
            {reward.text}
            {reward.trophy !== null && <b> TROFÉU {reward.trophy}!</b>}
          </div>
        )}
      </header>
      <main>
        {tab === 'mine' && <MineScreen store={store} />}
        {tab === 'inbox' && <InboxScreen store={store} />}
        {tab === 'cartridges' && <CartridgesScreen store={store} />}
        {tab === 'more' && <MoreScreen store={store} />}
      </main>
      <nav class="tabs">
        {TABS.map((t) => (
          <button
            key={t.id} type="button" class={`tab ${tab === t.id ? 'tab-on' : ''}`} aria-current={tab === t.id}
            onClick={() => { play('ui_move'); setTab(t.id); }}
          >
            {t.label}
            {t.id === 'inbox' && pending > 0 && <span class="dot">{pending}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
