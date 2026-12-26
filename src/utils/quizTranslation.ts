import { VOCABULARY } from '../data/vocabulary';
import { primarySpelling } from './spelling';
import { nounRequest, TranslationRequest } from './wordTranslation';

// Quiz questions store no article, but without it Google reads "Laden (shop)" as "to shop".
export function quizNounRequest(german: string, english: string): TranslationRequest {
  const entry = VOCABULARY.find(
    item => item.category === 'Nouns' && primarySpelling(item.word) === primarySpelling(german)
  );
  return nounRequest(german, english, (entry as { article?: string } | undefined)?.article);
}
