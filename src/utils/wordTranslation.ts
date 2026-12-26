import { nounForTranslation, primarySpelling } from './spelling';

export type SourceLang = 'de' | 'en';

export interface TranslationRequest {
  text: string;
  source: SourceLang;
}

// Nouns whose English meaning is itself ambiguous ("tip" of a pen, "means" as average).
// Only used as the hint sent to Google; the English shown in the app is unchanged.
const CLEARER_HINTS: Record<string, string> = {
  Tipp: 'piece of advice',
  Post: 'post office',
  Mittel: 'means, resource',
  Geldbörse: 'wallet for money',
  Atmung: 'respiration',
  EDV: 'electronic data processing',
  Schimpfen: 'scolding',
};

// A bare word is ambiguous for Google ("der Rausch" -> "rush"), so nouns are sent as
// "der Rausch (intoxication)". The bracketed hint is removed again by cleanTranslation.
export function nounRequest(german: string, english: string, article?: string): TranslationRequest {
  const noun = nounForTranslation(german, article);
  // Only the first meaning: with "bank / bench" Google picks "bench" in many languages.
  const hint = CLEARER_HINTS[german] ?? english.split(' / ')[0];
  return { text: hint ? `${noun} (${hint})` : noun, source: 'de' };
}

// Other word types translate best from their English meaning.
export function vocabRequest(item: {
  word: string;
  translation: string;
  category: string;
  article?: string;
}): TranslationRequest {
  if (item.category === 'Nouns') return nounRequest(item.word, item.translation, item.article);
  if (!item.translation) return { text: primarySpelling(item.word), source: 'de' };

  const needsTo = /^(Regular|Irregular) Verbs$/.test(item.category) && !item.translation.startsWith('to ');
  return { text: needsTo ? `to ${item.translation}` : item.translation, source: 'en' };
}

export function cleanTranslation(translated: string, { text, source }: TranslationRequest): string {
  let result = translated.trim();

  if (source === 'de' && text.includes(' (')) {
    const hint = result.search(/\s*[(（]/);
    if (hint > 0) result = result.slice(0, hint).trim();
  }

  // Two English synonyms often become the same word: "usado / usado" -> "usado".
  if (result.includes('/')) {
    const parts = result.split('/').map(part => part.trim()).filter(Boolean);
    result = parts
      .filter((part, i) => parts.findIndex(p => p.toLowerCase() === part.toLowerCase()) === i)
      .join(' / ');
  }

  return result;
}
