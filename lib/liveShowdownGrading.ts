import "server-only";
import {
  collapseWhitespace,
  damerauLevenshteinDistance,
  isStandaloneNumber,
  normalizeSpelledNumbersToDigits,
} from "@/lib/text/answerMatching";
import { getAnswerVariants } from "@/lib/triviaAnswerVariants";

// COUNTRY_ALIASES maps canonical country names to their known aliases.
// Format: "canonical name" → ["alias1", "alias2", ...]
// 
// The canonical name should be the modern/current official name.
// Aliases include: historical names, abbreviations, alternative spellings.
// 
// When adding new entries:
// 1. Choose a single canonical name (prefer modern/current name)
// 2. List all known abbreviations and historical names
// 3. Ensure no overlapping aliases across different countries
// 4. Add test cases for the new aliases
const COUNTRY_ALIASES = new Map<string, string[]>([
  ["great britain", ["uk", "u.k.", "u k", "united kingdom", "britain"]],
  ["united kingdom", ["uk", "u.k.", "u k", "great britain", "britain"]],
  ["united states", ["us", "u.s.", "u s", "usa", "u.s.a.", "u s a", "america", "united states of america"]],
  ["russia", ["ussr", "u.s.s.r.", "soviet union", "russian federation"]],
  ["iran", ["persia"]],
  ["thailand", ["siam"]],
  ["ireland", ["republic of ireland", "irish republic", "eire"]],
  ["france", ["french republic"]],
  ["germany", ["west germany", "east germany", "deutsch", "deutschland"]],
  ["netherlands", ["holland", "dutch"]],
  ["south korea", ["korea", "republic of korea"]],
  ["north korea", ["dprk", "democratic peoples republic of korea"]],
  ["vietnam", ["french indochina", "french indo china"]],
  ["laos", ["french indochina", "french indo china"]],
  ["cambodia", ["french indochina", "french indo china", "kampuchea"]],
  ["sri lanka", ["ceylon"]],
  ["israel", ["palestine"]],
  ["turkey", ["ottoman empire", "ottoman"]],
  ["greece", ["hellas"]],
  ["china", ["peoples republic of china", "prc", "peoples republic of china", "chinese peoples republic"]],
  ["egypt", ["united arab republic"]],
  ["zimbabwe", ["rhodesia", "southern rhodesia"]],
  ["benin", ["dahomey"]],
  ["burkina faso", ["upper volta"]],
  ["congo", ["belgian congo", "zaire", "democratic republic of congo"]],
  ["tajikistan", ["tajik soviet socialist republic"]],
  ["kyrgyzstan", ["kirghiz soviet socialist republic"]],
  ["uzbekistan", ["uzbek soviet socialist republic"]],
  ["turkmenistan", ["turkmen soviet socialist republic"]],
  ["kazakhstan", ["kazakh soviet socialist republic"]],
  ["georgia", ["georgian soviet socialist republic", "soviet georgia"]],
  ["armenia", ["armenian soviet socialist republic", "soviet armenia"]],
  ["azerbaijan", ["azerbaijani soviet socialist republic", "soviet azerbaijan"]],
  ["ukraine", ["ukrainian soviet socialist republic", "soviet ukraine"]],
  ["belarus", ["byelorussian soviet socialist republic", "soviet belarus"]],
  ["moldova", ["moldavian soviet socialist republic", "soviet moldova"]],
  ["estonia", ["estonian soviet socialist republic", "soviet estonia"]],
  ["latvia", ["latvian soviet socialist republic", "soviet latvia"]],
  ["lithuania", ["lithuanian soviet socialist republic", "soviet lithuania"]],
  ["pakistan", ["islamic republic of pakistan"]],
  ["bangladesh", ["east pakistan"]],
  ["myanmar", ["burma"]],
  ["laos", ["french indochina"]],
]);

// HISTORICAL_TERM_ALIASES maps historical/geographic regions to modern countries
const HISTORICAL_TERM_ALIASES = new Map<string, string[]>([
  ["mesopotamia", ["iraq"]],
  ["indus valley", ["pakistan", "india"]],
  ["fertile crescent", ["iraq", "syria", "israel", "palestine", "lebanon"]],
  ["golconda", ["india"]],
  ["phoenicia", ["lebanon", "syria"]],
]);

// PERSON_NAME_ALIASES maps full names to common abbreviations and nicknames
const PERSON_NAME_ALIASES = new Map<string, string[]>([
  ["john f. kennedy", ["jfk", "j.f.k.", "john fitzgerald kennedy"]],
  ["franklin d. roosevelt", ["fdr", "f.d.r.", "franklin delano roosevelt"]],
  ["martin luther king", ["mlk", "m.l.k.", "martin luther king jr", "martin luther king junior"]],
  ["theodore roosevelt", ["teddy roosevelt", "ted roosevelt"]],
  ["thomas jefferson", ["t.j.", "tom jefferson"]],
  ["benjamin franklin", ["ben franklin"]],
  ["stephen curry", ["steph curry"]],
  ["alexander hamilton", ["hamilton"]],
  ["george washington", ["washington"]],
  ["abraham lincoln", ["lincoln", "abe lincoln"]],
  ["william shakespeare", ["shakespeare", "bard"]],
]);

// EVENT_ALIASES maps full event names to abbreviations
const EVENT_ALIASES = new Map<string, string[]>([
  ["world war ii", ["world war 2", "ww2", "wwii", "second world war"]],
  ["world war i", ["world war 1", "ww1", "wwi", "first world war"]],
  ["north atlantic treaty organization", ["nato"]],
  ["united nations", ["un", "u.n."]],
]);

function normalizeCaseAndWhitespace(value: string): string {
  return collapseWhitespace(String(value ?? "").toLowerCase().trim());
}

function flattenDiacritics(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Collapse commas inside numbers before punctuation stripping so "4,000" → "4000" not "4 000".
function collapseNumericCommas(value: string): string {
  return value.replace(/(\d),(\d)/g, "$1$2");
}

function stripPunctuationPossessivesAndHyphens(value: string): string {
  let normalized = value.replace(/[-_]+/g, " ");
  normalized = normalized.replace(/[''`]/g, "");
  normalized = normalized.replace(/[^a-z0-9\s]/g, " ");
  return collapseWhitespace(normalized);
}

function normalizeCommonAbbreviations(value: string): string {
  let normalized = ` ${value} `;
  // Keep legacy US/UK normalization for backwards compatibility
  normalized = normalized.replace(/\b(u s a|usa|u s|us|united states of america|united states)\b/g, " united states ");
  normalized = normalized.replace(/\b(u k|uk|united kingdom)\b/g, " united kingdom ");
  normalized = normalized.replace(/\btv\b/g, " television ");
  return collapseWhitespace(normalized);
}

/**
 * F-D5 (CR-D.2): a country alias is rewritten to its canonical only when it is the WHOLE answer ("Holland" →
 * "netherlands"). The old rewrite changed it anywhere in the text, so "korea" inside "North Korea" became "north south
 * korea" and different countries normalized alike. The first entry holding a form wins ("united kingdom" → "great
 * britain"), the same as before.
 */
const COUNTRY_FORM_TO_CANONICAL: ReadonlyMap<string, string> = (() => {
  const forms = new Map<string, string>();
  for (const [canonical, aliases] of COUNTRY_ALIASES) {
    for (const variant of [canonical, ...aliases]) {
      const form = aliasForm(variant);
      if (form && !forms.has(form)) forms.set(form, aliasForm(canonical));
    }
  }
  return forms;
})();

const normalizeCountryNames = (value: string): string => COUNTRY_FORM_TO_CANONICAL.get(aliasForm(value)) ?? value;

// F-D5 (CR-D.2): person aliases are no longer rewritten inside the text. A bare surname alias ("hamilton") rewritten to
// one person stopped "Hamilton" from even partly matching *Lewis Hamilton*; isPersonNameMatch credits whole aliases.

/**
 * Normalize historical event names to include common abbreviations.
 * E.g., "WW2" → "world war ii", "NATO" → "north atlantic treaty organization"
 */
function normalizeEventNames(value: string): string {
  let normalized = ` ${value} `;
  
  for (const [canonical, aliases] of EVENT_ALIASES) {
    for (const alias of aliases) {
      const pattern = alias.replace(/\s+/g, "\\s+");
      const regex = new RegExp(`\\b${pattern}\\b`, "gi");
      normalized = normalized.replace(regex, ` ${canonical} `);
    }
  }
  
  return collapseWhitespace(normalized);
}

/**
 * Get the canonical country name for a given input.
 * Returns null if the input is not a recognized country or alias.
 * E.g., "uk" → "great britain", "ussr" → "russia"
 */
function getCanonicalCountryName(value: string): string | null {
  const lower = value.toLowerCase().trim();
  
  // Check if it's a primary key
  if (COUNTRY_ALIASES.has(lower)) {
    return lower;
  }
  
  // Check if it's an alias of any primary key
  for (const [primary, aliases] of COUNTRY_ALIASES) {
    if (aliases.includes(lower)) {
      return primary;
    }
  }
  
  return null;
}

/**
 * Check if two values represent the same country using alias mapping.
 * E.g., "uk" matches "great britain", "ussr" matches "russia"
 */
function isCountryMatch(userAnswer: string, correctAnswer: string): boolean {
  const userCanonical = getCanonicalCountryName(userAnswer);
  const correctCanonical = getCanonicalCountryName(correctAnswer);
  
  // If both normalize to the same canonical country, it's a match
  if (userCanonical && correctCanonical && userCanonical === correctCanonical) {
    return true;
  }
  
  return false;
}

/**
 * F-D3 (admin-simplification Phase 11.1): the alias rules compare WHOLE answers. They used to test for the alias
 * anywhere in the text, so "un" (United Nations) matched "Hungary" and "Mount Etna", "india" matched "Indiana",
 * and "washington" matched "Denzel Washington".
 */
function aliasForm(value: string): string {
  return stripLeadingArticle(
    stripPunctuationPossessivesAndHyphens(flattenDiacritics(normalizeCaseAndWhitespace(value)))
  );
}

function isWholeAlias(
  aliasMap: Map<string, string[]>,
  userAnswer: string,
  correctAnswer: string,
  correctMayBeAlias: boolean
): boolean {
  const user = aliasForm(userAnswer);
  const correct = aliasForm(correctAnswer);
  if (!user || !correct) return false;
  for (const [canonical, aliases] of aliasMap) {
    const forms = aliases.map(aliasForm);
    const target = aliasForm(canonical);
    const userIn = user === target || forms.includes(user);
    const correctIn = correct === target || (correctMayBeAlias && forms.includes(correct));
    if (userIn && correctIn) return true;
  }
  return false;
}

/**
 * Check if two values represent the same historical region: a modern country for the region ("Iraq" for
 * "Mesopotamia"). Two modern countries of one region are different answers ("Iraq" is not "Syria").
 */
function isHistoricalTermMatch(userAnswer: string, correctAnswer: string): boolean {
  return isWholeAlias(HISTORICAL_TERM_ALIASES, userAnswer, correctAnswer, false);
}

/**
 * Check if two values represent the same person using alias mapping.
 * E.g., "jfk" matches "john f. kennedy"
 */
function isPersonNameMatch(userAnswer: string, correctAnswer: string): boolean {
  return isWholeAlias(PERSON_NAME_ALIASES, userAnswer, correctAnswer, true);
}

/**
 * Check if two values represent the same historical event using alias mapping.
 * E.g., "ww2" matches "world war ii"
 */
function isEventMatch(userAnswer: string, correctAnswer: string): boolean {
  return isWholeAlias(EVENT_ALIASES, userAnswer, correctAnswer, true);
}

/** For each whole form, the alias-map entries (by canonical) that hold it as the canonical or an alias. */
const entriesByForm = (aliasMap: Map<string, string[]>): ReadonlyMap<string, ReadonlySet<string>> => {
  const byForm = new Map<string, Set<string>>();
  for (const [canonical, aliases] of aliasMap) {
    for (const variant of [canonical, ...aliases]) {
      const form = aliasForm(variant);
      if (!form) continue;
      const entries = byForm.get(form) ?? new Set<string>();
      entries.add(canonical);
      byForm.set(form, entries);
    }
  }
  return byForm;
};

const KNOWN_NAME_ENTRIES = [COUNTRY_ALIASES, PERSON_NAME_ALIASES, EVENT_ALIASES].map(entriesByForm);

/**
 * F-D5 (CR-D.2): both answers are whole names from one alias list and no entry holds both, so they name different
 * things ("South Korea" / "North Korea", "WW1" / "World War II"). The typo and part-of-answer rules must not pay them.
 */
function areDifferentKnownNames(userAnswer: string, correctAnswer: string): boolean {
  const user = aliasForm(userAnswer);
  const correct = aliasForm(correctAnswer);
  return KNOWN_NAME_ENTRIES.some((byForm) => {
    const userEntries = byForm.get(user);
    const correctEntries = byForm.get(correct);
    if (!userEntries || !correctEntries) return false;
    return ![...userEntries].some((entry) => correctEntries.has(entry));
  });
}

function stripLeadingArticle(value: string): string {
  return value.replace(/^(the|a|an)\s+/, "").trim();
}

function normalizeForTriviaComparison(value: string): string {
  let normalized = normalizeCaseAndWhitespace(value);
  normalized = flattenDiacritics(normalized);
  normalized = collapseNumericCommas(normalized);
  normalized = stripPunctuationPossessivesAndHyphens(normalized);
  normalized = normalizeCommonAbbreviations(normalized);
  // NEW: Normalize countries, historical terms, people, and events
  normalized = normalizeCountryNames(normalized);
  // F-D3: no normalizeHistoricalTerms here. It rewrote each modern country to its region on BOTH sides, so "Lebanon"
  // equalled "Israel" (both "fertile crescent"). isHistoricalTermMatch (rule 4) accepts a country for its region.
  normalized = normalizeEventNames(normalized);
  normalized = stripLeadingArticle(normalized);
  normalized = normalizeSpelledNumbersToDigits(normalized);
  return collapseWhitespace(normalized);
}

function singularizeWord(value: string): string {
  if (value.length <= 3) return value;
  if (value.endsWith("ies") && value.length > 4) return `${value.slice(0, -3)}y`;
  if (value.endsWith("es") && value.length > 4) return value.slice(0, -2);
  if (value.endsWith("s") && !value.endsWith("ss")) return value.slice(0, -1);
  return value;
}

function arePluralizationVariants(left: string, right: string): boolean {
  if (!left || !right) return false;
  const leftTokens = left.split(" ").filter(Boolean);
  const rightTokens = right.split(" ").filter(Boolean);
  if (leftTokens.length !== rightTokens.length) return false;
  for (let i = 0; i < leftTokens.length; i += 1) {
    const l = leftTokens[i]!;
    const r = rightTokens[i]!;
    if (l === r) continue;
    if (singularizeWord(l) !== singularizeWord(r)) return false;
  }
  return true;
}

// Extract the first standalone integer from a normalized answer (e.g. "4000 feet" → "4000").
function extractNumericPart(normalized: string): string | null {
  const match = normalized.match(/\b(\d+)\b/);
  return match ? (match[1] ?? null) : null;
}

// Two numbers agree when equal, or when one is a four-digit year and the other its two-digit shorthand ("72" ↔ "1972").
function numbersAgree(left: string, right: string): boolean {
  if (left === right) return true;
  if (left.length === 4 && right.length === 2) return left.slice(-2) === right;
  if (right.length === 4 && left.length === 2) return right.slice(-2) === left;
  return false;
}

// Checks whether two words represent the same root. Tries exact match, singularization,
// and plain -s stripping. The plain -s strip handles cases like "noses" → "nose" where
// singularize() would incorrectly give "nos" due to its -es rule.
function wordMatchesVariant(userWord: string, correctWord: string): boolean {
  if (userWord === correctWord) return true;
  if (singularizeWord(userWord) === singularizeWord(correctWord)) return true;
  const uBase = userWord.endsWith("s") ? userWord.slice(0, -1) : userWord;
  const cBase = correctWord.endsWith("s") ? correctWord.slice(0, -1) : correctWord;
  if (uBase === correctWord || userWord === cBase || uBase === cBase) return true;
  return false;
}

// Returns true when every word in the user's answer (fewer words than correct) matches
// a word in the correct answer by exact text or singularization. Uses strict word-level
// matching only — no Levenshtein — so "lion" cannot slide into "lionel".
function userWordsSubsetOfCorrect(userNorm: string, correctNorm: string): boolean {
  const userWords = userNorm.split(" ").filter(Boolean);
  const correctWords = correctNorm.split(" ").filter(Boolean);
  if (userWords.length === 0 || userWords.length >= correctWords.length) return false;
  // F-D2 (Phase 11.1): generic words alone ("New" for New York, "Mount" for Mount Vesuvius) name nothing.
  if (userWords.every(isGenericToken)) return false;
  for (const userWord of userWords) {
    if (!correctWords.some((cw) => wordMatchesVariant(userWord, cw))) return false;
  }
  return true;
}

function parseLeadingYearAnswer(normalized: string): { year: string; shortYear: string } | null {
  const match = normalized.match(/^(\d{4})\s+.+$/);
  if (!match) return null;
  const year = match[1]!;
  return { year, shortYear: year.slice(-2) };
}

function submittedContainsRequiredYear(userNorm: string, correctNorm: string): boolean {
  const parsed = parseLeadingYearAnswer(correctNorm);
  if (!parsed) return true;
  const { year, shortYear } = parsed;
  return new RegExp(`\\b(?:${year}|${shortYear})\\b`).test(userNorm);
}

// Words that are too generic to count as an identifying match on their own.
// If a user submits only generic tokens (e.g. "New" for "New York") it should
// not pass — the substantive identifying word (e.g. "York") must also match.
const GENERIC_TOKENS = new Set([
  "the", "a", "an", "of", "in", "at", "by", "on", "to", "or", "and",
  "for", "from", "with", "as", "is", "are", "was", "be", "do",
  "new", "old", "big", "little", "great", "good", "bad", "long", "short",
  "mr", "mrs", "ms", "dr", "sir", "st", "mt",
  // F-D2 (Phase 11.1): these alone name nothing either ("Mount" for Mount Vesuvius, "Party" for Republican Party).
  "mount", "saint", "fort", "cape", "bay", "ocean", "mountain", "desert", "party", "team", "house",
  "city", "town", "state", "country", "island", "river", "lake", "sea",
  "north", "south", "east", "west",
]);

function isGenericToken(word: string): boolean {
  if (word.length <= 2) return true;
  return GENERIC_TOKENS.has(word);
}

// Stricter per-token fuzzy match used only inside tokenFuzzySubsetMatch.
// Short tokens (≤4 chars) must match exactly via wordMatchesVariant (already
// tried before this is called), so we return false here for them — prevents
// "yore" from fuzzy-sliding into "york". For longer tokens we require both
// a tight edit distance AND ≥0.85 similarity.
function tokenSimilarMatch(userToken: string, correctToken: string): boolean {
  if (userToken === correctToken) return true;
  if (arePluralizationVariants(userToken, correctToken)) return true;
  const maxLen = Math.max(userToken.length, correctToken.length);
  if (maxLen <= 4) return false;
  const distance = damerauLevenshteinDistance(userToken, correctToken);
  const similarity = 1 - distance / maxLen;
  if (maxLen <= 8) return distance <= 1 && similarity >= 0.80;
  return distance <= 2 && similarity >= 0.80;
}

// Token-level fuzzy subset match: every user token fuzzy-matches a distinct
// correct token, AND at least one matched correct token is substantive (4+ chars,
// non-generic). This catches "lanister" → "house lannister" while blocking
// a standalone "new" from matching "new york".
function tokenFuzzySubsetMatch(userNorm: string, correctNorm: string): boolean {
  const userTokens = userNorm.split(" ").filter(Boolean);
  const correctTokens = correctNorm.split(" ").filter(Boolean);

  // Only runs when user gave fewer words than the correct answer.
  if (userTokens.length === 0 || userTokens.length >= correctTokens.length) return false;

  const usedCorrectIndices = new Set<number>();
  let hasSubstantiveMatch = false;

  for (const userToken of userTokens) {
    let bestIdx = -1;

    // Prefer exact/singularization match first for stability.
    for (let i = 0; i < correctTokens.length; i++) {
      if (!usedCorrectIndices.has(i) && wordMatchesVariant(userToken, correctTokens[i]!)) {
        bestIdx = i;
        break;
      }
    }

    // Fall back to stricter token-level fuzzy match if no exact hit.
    if (bestIdx === -1) {
      for (let i = 0; i < correctTokens.length; i++) {
        if (!usedCorrectIndices.has(i) && tokenSimilarMatch(userToken, correctTokens[i]!)) {
          bestIdx = i;
          break;
        }
      }
    }

    // This user token matched nothing — the answer doesn't fit.
    if (bestIdx === -1) return false;

    usedCorrectIndices.add(bestIdx);
    const matchedCorrectToken = correctTokens[bestIdx]!;
    if (matchedCorrectToken.length >= 4 && !isGenericToken(matchedCorrectToken)) {
      hasSubstantiveMatch = true;
    }
  }

  // Require at least one substantive identifying token to have matched, so
  // purely generic submissions ("new", "the") never accidentally pass.
  return hasSubstantiveMatch;
}

function isSimilarShortAnswer(left: string, right: string): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  if (arePluralizationVariants(left, right)) return true;

  const maxLen = Math.max(left.length, right.length);
  // F-D1: a 1–2 character answer (chemical symbols, initials) is a different answer when one letter is off.
  if (maxLen <= 2) return false;
  const distance = damerauLevenshteinDistance(left, right);
  const similarity = 1 - distance / maxLen;

  if (maxLen <= 4) {
    return distance <= 1;
  }
  if (maxLen <= 8) {
    // Require both distance AND similarity so that "lion" (4) does not match "lionel" (6)
    // where similarity would be 0.67 — well below 0.75.
    return distance <= 2 && similarity >= 0.75;
  }
  return distance <= 3 && similarity >= 0.80;
}

export type WriteInAnswerMatchRule =
  | "exact"
  | "pluralization"
  | "country_alias"
  | "historical_alias"
  | "person_alias"
  | "event_alias"
  | "numeric_measurement"
  | "word_subset"
  | "token_fuzzy_subset"
  | "fuzzy_similarity"
  | "stored_variant_exact";

/**
 * Rules that guess (Phase 12): a typo-distance match or a part of the answer. Since F-D1/F-D2 they paid "5 minutes" for
 * "10 minutes" and "Pablo" for Pablo Picasso, so the grading ladder (lib/liveTriviaGradingLadder.ts) sends an answer
 * matched only by these to a saved verdict or the AI judge.
 */
const WEAK_MATCH_RULES: ReadonlySet<WriteInAnswerMatchRule> = new Set<WriteInAnswerMatchRule>([
  "word_subset",
  "token_fuzzy_subset",
  "fuzzy_similarity",
]);

export const isWeakMatchRule = (rule: WriteInAnswerMatchRule | null): boolean =>
  rule !== null && WEAK_MATCH_RULES.has(rule);

/** A match that came only from a guessing rule: no answer of the key or stored variant matched any other way. */
export const isWeakOnlyMatch = (evaluation: Pick<WriteInAnswerEvaluation, "matched" | "matchedBy">): boolean =>
  evaluation.matched && isWeakMatchRule(evaluation.matchedBy);

export type WriteInAnswerMatchSource = "canonical" | "acceptable" | "stored_variant";

export type WriteInAnswerTargetTrace = {
  source: Exclude<WriteInAnswerMatchSource, "stored_variant">;
  target: string;
  normalizedTarget: string;
  matched: boolean;
  matchedBy: Exclude<WriteInAnswerMatchRule, "stored_variant_exact"> | null;
};

export type WriteInAnswerStoredVariantTrace = {
  index: number;
  variant: string;
  normalizedVariant: string;
  matched: boolean;
};

export type WriteInAnswerEvaluation = {
  submitted: string;
  normalizedSubmitted: string;
  matched: boolean;
  matchedBy: WriteInAnswerMatchRule | null;
  matchedSource: WriteInAnswerMatchSource | null;
  matchedTarget: string | null;
  normalizedMatchedTarget: string | null;
  checkedTargets: WriteInAnswerTargetTrace[];
  checkedVariantIndexes: number[];
  checkedVariants: WriteInAnswerStoredVariantTrace[];
  variantLookupAttempted: boolean;
  variantLookupError: string | null;
};

type SingleTargetEvaluation = {
  submitted: string;
  target: string;
  normalizedSubmitted: string;
  normalizedTarget: string;
  matched: boolean;
  matchedBy: Exclude<WriteInAnswerMatchRule, "stored_variant_exact"> | null;
};

function evaluateWriteInAnswerAgainstTarget(userSubmitted: string, correctTarget: string): SingleTargetEvaluation {
  const targetRaw = String(correctTarget ?? "");
  const submittedRaw = String(userSubmitted ?? "");
  const normalizedTarget = normalizeForTriviaComparison(targetRaw);
  const normalizedSubmitted = normalizeForTriviaComparison(submittedRaw);

  const fail = (): SingleTargetEvaluation => ({
    submitted: submittedRaw,
    target: targetRaw,
    normalizedSubmitted,
    normalizedTarget,
    matched: false,
    matchedBy: null,
  });

  const pass = (
    matchedBy: Exclude<WriteInAnswerMatchRule, "stored_variant_exact">
  ): SingleTargetEvaluation => ({
    submitted: submittedRaw,
    target: targetRaw,
    normalizedSubmitted,
    normalizedTarget,
    matched: true,
    matchedBy,
  });

  if (!targetRaw || !submittedRaw) return fail();
  if (!normalizedTarget || !normalizedSubmitted) return fail();

  // 1. Exact match.
  if (normalizedSubmitted === normalizedTarget) return pass("exact");

  // 2. Pluralization variants ("noses" ↔ "nose", "countries" ↔ "country").
  if (arePluralizationVariants(normalizedSubmitted, normalizedTarget)) return pass("pluralization");

  // 3. NEW: Country/region matching (UK ↔ Great Britain, USSR ↔ Russia, etc.)
  if (isCountryMatch(submittedRaw, targetRaw)) return pass("country_alias");

  // 4. NEW: Historical region matching (Mesopotamia ↔ Iraq, Persia ↔ Iran)
  if (isHistoricalTermMatch(submittedRaw, targetRaw)) return pass("historical_alias");

  // 5. NEW: Person name matching (JFK ↔ John F. Kennedy, FDR ↔ Franklin D. Roosevelt)
  if (isPersonNameMatch(submittedRaw, targetRaw)) return pass("person_alias");

  // 6. NEW: Historical event matching (WW2 ↔ World War II, NATO ↔ North Atlantic Treaty Organization)
  if (isEventMatch(submittedRaw, targetRaw)) return pass("event_alias");

  // 6b. F-D5: two different known countries, people or events never match by a typo or a shared word.
  if (areDifferentKnownNames(submittedRaw, targetRaw)) return fail();

  // 7. Numeric + measurement: when the correct answer is a number paired with a unit
  //    (e.g. "4000 feet", "206 mph"), accept a submission that supplies just the
  //    numeric part ("4000", "206") or the same number with the same words ("4000 feet").
  //    Rejects if the user substitutes a different unit ("4000 meters" ≠ "4000 feet").
  const targetNumeric = extractNumericPart(normalizedTarget);
  if (targetNumeric !== null && !isStandaloneNumber(normalizedTarget)) {
    const submittedNumeric = extractNumericPart(normalizedSubmitted);
    if (submittedNumeric === targetNumeric) {
      if (isStandaloneNumber(normalizedSubmitted)) return pass("numeric_measurement");
      // Submitted has extra words — accept only if every submitted word appears in the target.
      const submittedWords = normalizedSubmitted.split(" ").filter(Boolean);
      const targetWords = normalizedTarget.split(" ").filter(Boolean);
      if (submittedWords.every((w) => targetWords.includes(w))) return pass("numeric_measurement");
    }
  }

  // 8. Pure standalone numbers require exact equality; mixed cases rejected here.
  if (isStandaloneNumber(normalizedTarget) || isStandaloneNumber(normalizedSubmitted)) {
    return fail();
  }

  // 8b. If the canonical answer starts with a specific four-digit year, require
  // the submission to preserve that year information using either the full year
  // or an approved two-digit shorthand. This prevents "Dolphins" from passing
  // for "1972 Dolphins" while still allowing exact stored variants like
  // "72 Dolphins" or subset matches such as "2016 Warriors".
  if (!submittedContainsRequiredYear(normalizedSubmitted, normalizedTarget)) {
    return fail();
  }

  // 8c. F-D1: when both sides hold a number, the numbers must agree. Without this the fuzzy rules
  //     below paid "5 minutes" for "10 minutes" and "1973 Dolphins" for "1972 Dolphins".
  const submittedNumber = extractNumericPart(normalizedSubmitted);
  if (targetNumeric !== null && submittedNumber !== null && !numbersAgree(submittedNumber, targetNumeric)) {
    return fail();
  }

  // 9. Partial word match: user's answer is a meaningful subset of the correct answer
  //    ("Noses" → "Nose Prints", "Nose" → "Nose Prints", "Prints" → "Nose Prints").
  if (userWordsSubsetOfCorrect(normalizedSubmitted, normalizedTarget)) return pass("word_subset");

  // 9b. Token-level fuzzy subset: user gave fewer words than the correct answer and each
  //     of their tokens fuzzy-matches a distinct correct token, with at least one
  //     substantive (4+ char, non-generic) token matching. This handles cases like
  //     "Lanister" → "House Lannister" (typo + prefix word) and "Lannister" → "House
  //     Lannister" (omitted prefix). The substantive-token guard prevents a bare "New"
  //     from sliding through as a match for "New York".
  if (tokenFuzzySubsetMatch(normalizedSubmitted, normalizedTarget)) return pass("token_fuzzy_subset");

  // 10. Fuzzy string similarity (typos, transpositions).
  if (isSimilarShortAnswer(normalizedSubmitted, normalizedTarget)) return pass("fuzzy_similarity");

  return fail();
}

export function gradeWriteInAnswer(userSubmitted: string, correctTarget: string): boolean {
  return evaluateWriteInAnswerAgainstTarget(userSubmitted, correctTarget).matched;
}

function uniqueAnswerTargets(targets: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const target of targets) {
    const answer = String(target ?? "").trim();
    const key = normalizeForTriviaComparison(answer);
    if (!answer || !key || seen.has(key)) continue;
    seen.add(key);
    unique.push(answer);
  }
  return unique;
}

export async function gradeWriteInAnswerWithVariants(
  userSubmitted: string,
  correctTarget: string,
  questionId?: string,
  answerIndex?: number,
  acceptableTargets: string[] = [],
  answerVariantIndexes: number[] = []
): Promise<boolean> {
  const evaluation = await explainWriteInAnswerMatchWithVariants(
    userSubmitted,
    correctTarget,
    questionId,
    answerIndex,
    acceptableTargets,
    answerVariantIndexes
  );
  return evaluation.matched;
}

export async function explainWriteInAnswerMatchWithVariants(
  userSubmitted: string,
  correctTarget: string,
  questionId?: string,
  answerIndex?: number,
  acceptableTargets: string[] = [],
  answerVariantIndexes: number[] = []
): Promise<WriteInAnswerEvaluation> {
  const submitted = String(userSubmitted ?? "");
  const normalizedSubmitted = normalizeForTriviaComparison(submitted);
  const checkedTargets = uniqueAnswerTargets([correctTarget, ...acceptableTargets]).map((target, index) => {
    const evaluation = evaluateWriteInAnswerAgainstTarget(submitted, target);
    return {
      source: index === 0 ? "canonical" : "acceptable",
      target,
      normalizedTarget: evaluation.normalizedTarget,
      matched: evaluation.matched,
      matchedBy: evaluation.matchedBy,
    } satisfies WriteInAnswerTargetTrace;
  });

  // Phase 12: a strong match on any answer of the key wins over a weak one on an earlier answer, and a weak-only match
  // still looks for an exact stored variant, so the ladder judges only answers that truly matched weakly.
  const targetMatch = (target: WriteInAnswerTargetTrace, variantLookup: boolean): WriteInAnswerEvaluation => ({
    submitted,
    normalizedSubmitted,
    matched: true,
    matchedBy: target.matchedBy,
    matchedSource: target.source,
    matchedTarget: target.target,
    normalizedMatchedTarget: target.normalizedTarget,
    checkedTargets,
    checkedVariantIndexes: [],
    checkedVariants: [],
    variantLookupAttempted: variantLookup,
    variantLookupError: null,
  });
  const strongTarget = checkedTargets.find((target) => target.matched && !isWeakMatchRule(target.matchedBy));
  if (strongTarget) return targetMatch(strongTarget, false);
  const weakTarget = checkedTargets.find((target) => target.matched);

  if (!normalizedSubmitted) {
    return {
      submitted,
      normalizedSubmitted,
      matched: false,
      matchedBy: null,
      matchedSource: null,
      matchedTarget: null,
      normalizedMatchedTarget: null,
      checkedTargets,
      checkedVariantIndexes: [],
      checkedVariants: [],
      variantLookupAttempted: false,
      variantLookupError: null,
    };
  }

  const checkedVariantIndexes = Array.from(
    new Set(
      [answerIndex, ...answerVariantIndexes]
        .map((index) => Number(index))
        .filter((index) => Number.isInteger(index) && index >= 0)
    )
  );

  if (!questionId || checkedVariantIndexes.length === 0) {
    if (weakTarget) return targetMatch(weakTarget, false);
    return {
      submitted,
      normalizedSubmitted,
      matched: false,
      matchedBy: null,
      matchedSource: null,
      matchedTarget: null,
      normalizedMatchedTarget: null,
      checkedTargets,
      checkedVariantIndexes,
      checkedVariants: [],
      variantLookupAttempted: false,
      variantLookupError: null,
    };
  }

  const checkedVariants: WriteInAnswerStoredVariantTrace[] = [];
  let variantLookupError: string | null = null;

  try {
    for (const index of checkedVariantIndexes) {
      const variants = await getAnswerVariants(questionId, index);
      for (const variant of variants) {
        const normalizedVariant = normalizeForTriviaComparison(variant);
        const matched = Boolean(normalizedVariant) && normalizedSubmitted === normalizedVariant;
        checkedVariants.push({
          index,
          variant,
          normalizedVariant,
          matched,
        });
        if (matched) {
          return {
            submitted,
            normalizedSubmitted,
            matched: true,
            matchedBy: "stored_variant_exact",
            matchedSource: "stored_variant",
            matchedTarget: variant,
            normalizedMatchedTarget: normalizedVariant,
            checkedTargets,
            checkedVariantIndexes,
            checkedVariants,
            variantLookupAttempted: true,
            variantLookupError: null,
          };
        }
      }
    }
  } catch (error) {
    variantLookupError = error instanceof Error ? error.message : "Error checking answer variants.";
    console.error("Error checking answer variants:", error);
  }

  if (weakTarget) {
    return { ...targetMatch(weakTarget, true), checkedVariantIndexes, checkedVariants, variantLookupError };
  }

  return {
    submitted,
    normalizedSubmitted,
    matched: false,
    matchedBy: null,
    matchedSource: null,
    matchedTarget: null,
    normalizedMatchedTarget: null,
    checkedTargets,
    checkedVariantIndexes,
    checkedVariants,
    variantLookupAttempted: true,
    variantLookupError,
  };
}

export function normalizeWriteInForStorage(value: string): string {
  return normalizeForTriviaComparison(String(value ?? ""));
}

/**
 * The answer as typed, lightly cleaned (case, accents, punctuation, whitespace, a leading article), for keying and
 * folding saved Live rulings (CR-D.1, F-D4). No alias rewrites, so "Hamilton" stays "hamilton", "Holland" and
 * "Dutch" stay apart, running it twice changes nothing, and a grader change can't orphan a saved ruling.
 */
export const normalizeWriteInForVerdict = (value: string): string => aliasForm(String(value ?? ""));

/**
 * True when grading can ever match this answer: it doesn't normalize to nothing ("$", "-", "%"). The grader drops an
 * empty target (uniqueAnswerTargets), so Quick Review's edit refuses one (Phase 4c.9 #6).
 */
export function isMatchableAnswer(value: unknown): boolean {
  return typeof value === "string" && normalizeForTriviaComparison(value).length > 0;
}
