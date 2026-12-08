# Spec — Mandarin A1 units (shared by both authoring methods)

Used as is by the hand-written unit 01 and as the prompt of `scripts/unit-generate.mts` (unit 02 and, from J2,
the following units). See `docs/plans/parcours-complet.md` §3.

## Learner and format

- A true beginner whose UI language is French, after the pinyin-and-tones module. Explanations (`fr`) are short,
  friendly, tutoiement, French typography (espace avant « ? ! : ; », apostrophe ’). `en` is the same in English.
- The unit is a TypeScript file exporting one object `satisfies UnitSource` (schema `src/lib/schemas/unit.ts`):
  dialogue of 6 to 10 lines between two speakers, 6 to 10 key phrases, a grammar summary with 2+ items,
  22 items (i01–i22) split as in unit 01 (comprehension 2, key phrases 2 match, grammar 3, exercises 12,
  conversation 3), three lessons, a test of 10 item ids, a conversation where the learner plays one speaker.
- Voices: `zh-CN-XiaoxiaoNeural` (woman) and `zh-CN-YunxiNeural` (man). Every `audio` is `null` except
  `listen_mcq` items: `/unit-audio/zh/<unit id>/<item id>.mp3`. `aiReview: null`, `status: "draft"`.

## Chinese rules

- Simplified characters, mainland usage, natural spoken Mandarin. Full-width punctuation （，。？！）.
- Only the characters of the allowed vocabulary below (and those of previous units). Every new word gets a gloss;
  a gloss `note` may break a character into components when it helps memory (好 = 女 + 子).
- `transliteration`: Hanyu Pinyin with tone marks, standard word spacing, capital at sentence start and on
  names. 不 and 一 are written with their changed tone (bú shì, yì bēi); the 3rd-tone change is not written
  (nǐ hǎo).
- No item asks to type characters or pinyin (no `type`, no `cloze`): use `mcq`, `listen_mcq`, `order`, `match`.
  `order`: `answer` is the tokens joined by single spaces, no end punctuation; `accept` lists other correct
  orders if any. Options of a `mcq` are Chinese text, except pinyin-reading questions (options in pinyin, with
  tone marks) that target confusable sounds (zh/ch/z, j/q/x, tones).
- At least two items train tones or sounds by reading pinyin, two by listening.

## Unit 02 — « Au café » (`zh-a1-02-cafe`, order 2)

- Situation: Martin (马丁, the learner) orders at a café in Beijing; the waiter is a young woman (服务员).
  Martin orders a coffee for himself and a tea for Wang Li (王丽, from unit 01, may be mentioned), asks the price,
  pays, thanks.
- Can-do: order a drink; ask the price and understand a simple price; thank and answer thanks.
- Grammar point id: `zh-a1-measure-words` — number + 杯 + drink (一杯咖啡, 两杯茶); 两 not 二 before a measure word;
  questions with 还是 (A or B) and 吗.
- Allowed new vocabulary (hanzi — pinyin — sens): 欢迎光临 huānyíng guānglín — bienvenue (accueil d’un commerce);
  请问 qǐngwèn — excusez-moi, s’il vous plaît (pour demander); 要 yào — vouloir, prendre; 杯 bēi — tasse, verre
  (classificateur); 一杯 yì bēi; 两 liǎng — deux (devant un classificateur); 咖啡 kāfēi — café; 茶 chá — thé;
  水 shuǐ — eau; 还是 háishi — ou (dans une question); 好的 hǎo de — d’accord; 谢谢 xièxie — merci;
  不客气 bú kèqi — de rien; 多少钱 duōshao qián — combien ça coûte ; 块 kuài — yuan (à l’oral); 十 shí — dix;
  五 wǔ — cinq; 二十 èrshí — vingt; 服务员 fúwùyuán — serveur, serveuse; 喝 hē — boire; 什么 shénme — quoi
  (already known); 我们 wǒmen — nous; 的 de (only in 好的).
- Already known from unit 01: 你 我 好 你好 是 不是 吗 呢 很 也 叫 马丁 王丽 什么 再见 对 人 中国 法国 老师 学生.
