const toSwiss = (text: string) => text.replace(/ß/g, 'ss');

// "Straße / Strasse" -> "Straße"; real alternatives such as "Banken / Bänke" are kept.
export function primarySpelling(text: string): string {
  const parts = text.split(' / ');
  return parts
    .filter((part, i) => !parts.slice(0, i).some(prev => prev.includes('ß') && toSwiss(prev).endsWith(part)))
    .join(' / ');
}

export function nounForTranslation(word: string, article?: string): string {
  const spelling = primarySpelling(word);
  return article && !spelling.includes(' / ') ? `${article} ${spelling}` : spelling;
}
