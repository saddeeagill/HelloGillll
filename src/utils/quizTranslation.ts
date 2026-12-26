import { VOCABULARY } from '../data/vocabulary';
import { primarySpelling } from './spelling';
import { translateText } from './translate';
import { nounRequest } from './wordTranslation';

export async function translateQuizNoun(german: string, english: string, targetLang: string): Promise<string> {
  const entry = VOCABULARY.find(
    item => item.category === 'Nouns' && primarySpelling(item.word) === primarySpelling(german)
  ) as { article?: string; urdu?: string } | undefined;

  if (targetLang === 'ur' && entry?.urdu) return entry.urdu;

  // Quiz questions store no article, but without it Google reads "Laden (shop)" as "to shop".
  const { text, source } = nounRequest(german, english, entry?.article);
  return translateText(text, targetLang, source);
}
