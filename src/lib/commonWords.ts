// Cerca de 300 palavras muito comuns do inglês, sempre tratadas como conhecidas
// (para o início, quando o known_words.json do jogo ainda está vazio). Já normalizadas:
// minúsculas, contrações expandidas ("don't" = "do" + "not"), números até 20 por extenso.

import { NUMBER_WORDS } from './normalize';

const WORDS = `
the be to of and a in that have i it for not on with he as you do at this but his by from they we
say her she or an will my one all would there their what so up out if about who get which go me when
make can like time no just him know take people into year your good some could them see other than
then now look only come its over think also back after use two how our work first well way even new
want because any these give day most us is are was were been am has had did does doing done said
says got gets getting going went gone made makes took taken came comes saw seen knew known thought
thinks told tell tells let lets yes yeah ok okay hi hello hey bye goodbye please thanks thank sorry
excuse here where why very really much many more less little big small great long short old young
right left wrong same different next last early late today tomorrow yesterday tonight morning
afternoon evening night week month always never sometimes often usually again still already maybe
something anything nothing everything someone anyone everyone somebody nobody thing things man woman
men women child children friend friends family home house room car way place world life hand eye
eyes head water food money name word words help need needs feel feels felt try tries tried call
called ask asked put keep kept start started stop stopped find found leave left show shows
play played run ran live lives lived love loved like liked mean means meant talk talked turn
turned move moved open closed close wait waited buy bought pay paid eat ate drink sleep walk read
write wrote sit stand hear heard watch watched learn learned speak spoke understand understood
meet met happen happened lot lots too off down before between through during under while each both own
such those every few another able sure fine nice happy sad hard easy best better bad worse
should must may might shall can't need these those mine yours ours theirs myself yourself
whose whom what's who's there's here's thing kind sort bit enough almost around away together
only just else ever quite rather soon once twice yet though although since until without within
upon against across along behind below above inside outside near far why how when who which
oh ah um wow cool awesome mr mrs ms dr st
`;

export const COMMON_WORDS: ReadonlySet<string> = new Set([
  ...WORDS.split(/\s+/).filter((word) => word.length > 0 && !word.includes("'")),
  ...NUMBER_WORDS,
]);
