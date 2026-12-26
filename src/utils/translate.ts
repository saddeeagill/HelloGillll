import { cleanTranslation, SourceLang } from './wordTranslation';

export const CACHE: Record<string, string> = {};
const queueMap: Record<string, { text: string; resolve: (val: string) => void }[]> = {};
const timeoutMap: Record<string, any> = {};

export function translateText(text: string, targetLang: string, source: SourceLang = 'de'): Promise<string> {
  if (targetLang === 'en' || targetLang === 'de') return Promise.resolve(text);
  
  const cacheKey = `${source}:${targetLang}:${text}`;
  if (CACHE[cacheKey]) return Promise.resolve(CACHE[cacheKey]);

  return new Promise((resolve) => {
    const queueKey = `${source}:${targetLang}`;
    if (!queueMap[queueKey]) queueMap[queueKey] = [];
    queueMap[queueKey].push({ text, resolve });
    
    if (!timeoutMap[queueKey]) {
      timeoutMap[queueKey] = setTimeout(() => {
        processQueue(targetLang, source);
      }, 100);
    }
  });
}

async function processQueue(targetLang: string, source: SourceLang) {
  const queueKey = `${source}:${targetLang}`;
  timeoutMap[queueKey] = null;
  const currentQueue = [...queueMap[queueKey]];
  queueMap[queueKey] = [];
  
  if (currentQueue.length === 0) return;

  // Google Translate API has a ~2000 char limit for GET requests.
  // We chunk by 10 items to prevent URI Too Long or Rate Limit errors.
  const CHUNK_SIZE = 10;
  for (let i = 0; i < currentQueue.length; i += CHUNK_SIZE) {
    const chunk = currentQueue.slice(i, i + CHUNK_SIZE);
    
    // We use newline to separate words. Google preserves newlines.
    const combinedWithNewlines = chunk.map(q => q.text).join('\n');
    
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: combinedWithNewlines, targetLang, sourceLang: source }),
      });
      
      if (!res.ok) throw new Error("Network response was not ok");
      
      const data = await res.json();
      const translatedLines: (string | null)[] = data.translatedLines;
      
      chunk.forEach((item, index) => {
        const translated = cleanTranslation(translatedLines[index] || item.text, { text: item.text, source });
        if (translatedLines[index]) CACHE[`${source}:${targetLang}:${item.text}`] = translated;
        item.resolve(translated);
      });
    } catch (error) {
      console.error("Translation error", error);
      // Fallback to original text on error
      chunk.forEach(item => item.resolve(cleanTranslation(item.text, { text: item.text, source })));
    }

    // Add a small delay between requests to avoid rate limits
    if (i + CHUNK_SIZE < currentQueue.length) {
      await new Promise(r => setTimeout(r, 500));
    }
  }
}

/**
 * Bulk-translate an array of strings for print/export.
 * Uses the shared CACHE first (words already shown on screen are instantly resolved),
 * then fetches all remaining misses in large parallel chunks with no inter-chunk delay.
 */
export async function translateBatch(texts: string[], targetLang: string, source: SourceLang = 'de'): Promise<string[]> {
  if (targetLang === 'en' || targetLang === 'de') return texts;

  const results: string[] = new Array(texts.length);
  const uncachedIndices: number[] = [];

  // Step 1: resolve from cache synchronously — instant for already-viewed words
  texts.forEach((text, i) => {
    const cacheKey = `${source}:${targetLang}:${text}`;
    if (CACHE[cacheKey]) {
      results[i] = CACHE[cacheKey];
    } else {
      uncachedIndices.push(i);
    }
  });

  if (uncachedIndices.length === 0) return results;

  // Step 2: fetch cache-misses in 40-word chunks with controlled pacing to avoid rate limits
  const PRINT_CHUNK_SIZE = 40;
  for (let i = 0; i < uncachedIndices.length; i += PRINT_CHUNK_SIZE * 2) {
    const chunkPromises: Promise<void>[] = [];
    for (let c = 0; c < 2; c++) {
      const start = i + c * PRINT_CHUNK_SIZE;
      if (start >= uncachedIndices.length) break;
      const chunkIndices = uncachedIndices.slice(start, start + PRINT_CHUNK_SIZE);
      const chunkTexts = chunkIndices.map((idx) => texts[idx]);

      chunkPromises.push((async () => {
        try {
          const res = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: chunkTexts.join('\n'), targetLang, sourceLang: source }),
          });

          if (!res.ok) throw new Error('Network response was not ok');

          const data = await res.json();
          const translatedLines: (string | null)[] = data.translatedLines || [];

          chunkIndices.forEach((originalIdx, chunkPos) => {
            const translated = cleanTranslation(translatedLines[chunkPos] || texts[originalIdx], { text: texts[originalIdx], source });
            if (translatedLines[chunkPos]) CACHE[`${source}:${targetLang}:${texts[originalIdx]}`] = translated;
            results[originalIdx] = translated;
          });
        } catch {
          chunkIndices.forEach((idx) => {
            results[idx] = cleanTranslation(texts[idx], { text: texts[idx], source });
          });
        }
      })());
    }

    await Promise.all(chunkPromises);
    if (i + PRINT_CHUNK_SIZE * 2 < uncachedIndices.length) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  return results;
}
