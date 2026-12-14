# Phrase Miner

Site (PWA) para minerar palavras novas e transformá-las em cartuchos do **Phrase Quest**, com a
técnica de mineração de frases i+1: para cada palavra nova, uma frase em que só ela é desconhecida.

- **Minerar** (no telemóvel, offline): palavra, frase opcional, fonte e nota. +5 XP.
- **Caixa:** completar a frase, a tradução e a dica. O site marca o alvo e avisa as outras palavras
  novas (i+1, i+2, i+3 ou mais). Só avisa, nunca bloqueia.
- **Cartuchos:** pôr frases prontas num cartucho (numeração que nunca muda), gerar as vozes no
  ElevenLabs (mostra o custo antes) e descarregar o zip. Descompacte e arraste a pasta para a janela
  do Phrase Quest.
- **Mais:** importar o `known_words.json` do jogo, chave do ElevenLabs, cópia de segurança, troféus.

Os dados ficam no navegador (IndexedDB). Nada sai do aparelho, exceto os pedidos de voz ao ElevenLabs.
Formato do cartucho: `docs/CONTENT_CARTRIDGES.md` no repositório do jogo.

## Chave do ElevenLabs

Crie uma chave só para o Miner, com permissão de texto-para-voz e limite de créditos: ela fica
guardada no navegador. Nunca a ponha no código.

## Comandos

```bash
npm install
npm run dev        # servidor de desenvolvimento
npm test           # testes (Vitest)
npm run build      # verifica os tipos e gera dist/
npm run preview    # serve o dist/ (para testar o modo offline)
python3 tools/make_icons.py   # ícones da PWA a partir do Bit
```

Preact + TypeScript + Vite; JSZip para o zip. Fontes Press Start 2P e VT323 (SIL OFL, em
`public/fonts/`). Arte e sons vêm do Phrase Quest.

## Publicar

O site está em https://robsoncarlosdossantos.github.io/phrase-miner/ (GitHub Pages, branch `gh-pages`).
Para publicar uma versão nova:

```bash
npm test && npm run build && touch dist/.nojekyll
cd dist && git init -q -b gh-pages && git add -A && git commit -qm deploy \
  && git push -f https://github.com/robsonCarlosDosSantos/phrase-miner.git gh-pages; rm -rf .git
```

(Um workflow do GitHub Actions faria isto sozinho, mas o token do `gh` desta máquina não tem a
permissão `workflow`.)
