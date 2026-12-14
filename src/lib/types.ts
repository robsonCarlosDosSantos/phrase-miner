// Modelos de dados do Miner (guardados no IndexedDB e na cópia de segurança).

export interface MinedWord {
  /** Identificador interno (não vai para o cartucho). */
  id: string;
  /** A palavra nova (vira o `target` da frase no cartucho). */
  word: string;
  /** A frase de exemplo i+1, em inglês. */
  sentence: string;
  /** Tradução natural em português (obrigatória no jogo). */
  translation: string;
  /** Uso ou contexto, nunca regra gramatical (opcional, até 80 caracteres). */
  hint: string;
  /** Onde a palavra foi encontrada: filme, artigo, link. */
  source: string;
  /** Nota livre do jogador (não vai para o cartucho). */
  note: string;
  /** Data e hora em ISO 8601. */
  createdAt: string;
  /** Cartucho onde a frase está, e o número dela lá (`n`). */
  cartridgeId: string | null;
  n: number | null;
}

export interface CartridgeRecord {
  /** `id` do cartridge.json, em snake_case; nunca muda (liga o progresso no jogo). */
  id: string;
  /** Nome mostrado no jogo (title e title_pt), até 20 caracteres; também é o nome da pasta. */
  title: string;
  description: string;
  /** Uma das 16 cores da paleta. */
  color: string;
  voiceId: string | null;
  /** Próximo `n` livre: as frases nunca são renumeradas. */
  nextN: number;
  createdAt: string;
}

export type WordStatus = 'needs_sentence' | 'needs_translation' | 'ready' | 'in_cartridge';
