/* Topic matching for "Too much of this" (docs/question-topic-stop-plan.md Phase 1). Pure functions: no I/O.
 *
 * The one place that decides whether a question is about a stopped topic. Used by the site (which waiting questions a
 * stop rejects) and by the nightly (which new questions it throws out). Question text is DATA: compared, never obeyed.
 *
 * It only sees names. "moon landing" matches a question that says "moon landing", not one about Neil Armstrong; the
 * writer is told about the rest in its brief.
 */
const map = require('./map.cjs');

const MIN_TERM_CHARS = 2;
const MAX_TERM_CHARS = 80;
const MAX_KEY_CHARS = 120;

// Words that are capitalised only because they open a sentence or a title: never part of the name beside them.
// "RMS" and "HMS" too: the RMS Titanic is the Titanic.
const OPENERS = new Set(('a an and are as at by can complete did do does during finish for from had has have how if in into is it name '
  + 'of on or since the these this to true under until was were what when where which while who whom whose why with hms rms').split(' '));

const topicKey = term => map.subjectKey(term);

/** What Andrew typed or tapped, cleaned: { term, key }, or null when it can't be a topic. */
const cleanTopic = value => {
  if (typeof value !== 'string') return null;
  const term = value.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const key = topicKey(term);
  return term.length >= MIN_TERM_CHARS && term.length <= MAX_TERM_CHARS
    && key.length >= MIN_TERM_CHARS && key.length <= MAX_KEY_CHARS ? { term, key } : null;
};

const text = value => (typeof value === 'string' ? value.normalize('NFKC').replace(/[‘’ʼ]/g, "'") : '');
/** "Taylor Swift's" -> "Taylor Swift". */
const dropPossessives = value => value.replace(/'s(?![\p{L}\p{N}])/giu, '');
const hasWords = (value, key) => ` ${topicKey(value)} `.includes(` ${key} `);
/** The key's words appear in order as whole words, with possessives read either way ("Schindler's List", "Dune's"). */
const containsWords = (value, key) => hasWords(value, key) || hasWords(dropPossessives(value), key);

/** The words of a text with what sits between them: [{ raw, key, possessive, capital, before }]. */
const wordsOf = value => {
  const out = [];
  let end = 0;
  for (const m of value.matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}'.]*[\p{L}\p{N}\p{M}])?/gu)) {
    const possessive = /'s$/i.test(m[0]);
    out.push({ key: topicKey(possessive ? m[0].slice(0, -2) : m[0]), fullKey: topicKey(m[0]), possessive,
      capital: /\p{Lu}/u.test(m[0]), before: value.slice(end, m.index) });
    end = m.index + m[0].length;
  }
  return out;
};

/**
 * A one-word topic standing as a name of its own: "The Beatles" and "Queen's drummer", not "Queen Elizabeth",
 * "Michael B. Jordan", "Prince of Wales" or "which queen".
 *   isSentence  the first word of a sentence or quotation is always capitalised, so it proves nothing there; a subject's
 *               first word counts
 */
const standsAlone = (value, key, { isSentence }) => {
  const words = wordsOf(value);
  // Is word i part of the same run as the one before it? Only a space or hyphen between ("Dune, Titanic" is two names),
  // or the full stop of an initial or short title ("B. Jordan", "Dr. Dre").
  const joined = i => i > 0 && i < words.length
    && (/^[\s-]+$/.test(words[i].before) || (words[i - 1].key.length <= 2 && /^\.\s+$/.test(words[i].before)));
  const isName = i => words[i].capital && !OPENERS.has(words[i].key);
  // "Queen of Jazz", "Prince of the Netherlands": a title, not the band or the singer.
  const isTitle = i => {
    if (!joined(i + 1) || words[i + 1].key !== 'of') return false;
    const n = joined(i + 2) && words[i + 2].key === 'the' ? i + 3 : i + 2;
    return joined(n) && words[n].capital;
  };
  // A word that opens a later sentence, or a quotation of several words, is capitalised whatever it means:
  // "Who is he?", 'It was the best of times'. A quoted single word is a title: 'It'.
  // After a colon only an ordinary word opens a sentence ("Hint: It was a kicker"); "larger: Turkey or Pakistan" is names.
  const opensSentence = i => i === 0 || (/[.?!]["'”)]*\s+["'“(]*$/.test(words[i].before) && !joined(i))
    || (/:\s+["'“(]*$/.test(words[i].before) && OPENERS.has(words[i].key))
    || (/["'“]$/.test(words[i].before) && i + 1 < words.length && /^[\s-]+$/.test(words[i + 1].before));
  return words.some((word, i) => {
    if (word.key !== key && word.fullKey !== key) return false;
    if (isSentence && (opensSentence(i) || !word.capital)) return false;
    // In a subject, a lower-case word is a plain noun, never part of a name: "Sphynx cat" is about cats.
    if (!word.capital) return true;
    // "Pixar's Up" names Up; "Prince Harry" doesn't name Harry.
    if (joined(i) && isName(i - 1) && !words[i - 1].possessive) return false;
    return !(joined(i + 1) && isName(i + 1)) && !isTitle(i);
  });
};

/**
 * Is this question about the topic? `answer` is the correct answer only (for Speed, not the other options).
 *   - the subject is the topic, or contains it as whole words (a number must be the whole subject: "1984" isn't the
 *     1984 Summer Olympics);
 *   - the answer is the topic (a number is skipped: "1984" the novel isn't every question whose answer is 1984);
 *   - two or more words: the question or answer contains them as whole words;
 *   - one word: the question has it as a name of its own (standsAlone), and so must a longer subject.
 */
const matchesTopic = (topic, { subject, answer, question } = {}) => {
  const key = topicKey(topic);
  if (!key) return false;
  const [s, a, q] = [text(subject), text(answer), text(question)];
  if (topicKey(s) === key) return true;
  if (topicKey(a) === key && !/^[\d ]+$/.test(key)) return true;
  if (key.includes(' ')) return [s, a, q].some(value => containsWords(value, key));
  if (/^\d+$/.test(key)) return false;
  return standsAlone(s, key, { isSentence: false }) || standsAlone(q, key, { isSentence: true });
};

module.exports = { MIN_TERM_CHARS, MAX_TERM_CHARS, MAX_KEY_CHARS, topicKey, cleanTopic, matchesTopic };
