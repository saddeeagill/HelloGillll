"use client";
import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import VocabularyView from '@/components/VocabularyView';
import ExamView from '@/components/ExamView';
import LessonView from '@/components/lessons/LessonView';
import HabenSeinView from '@/components/HabenSeinView';
import GeneralVocabQuizView from '@/components/GeneralVocabQuizView';
import Logo from '@/components/Logo';

import { SUPPORTED_LANGUAGES } from '@/data/languages';
import { VOCABULARY } from '@/data/vocabulary';
import { vocabRequest } from '@/utils/wordTranslation';
import { translateBatch } from '@/utils/translate';

const CATEGORY_LABELS: Record<string, string> = {
  "Nouns": "Nomen",
  "Adjectives": "Adjektive",
  "Adverbs": "Adverbien",
  "Regular Verbs": "Regelmäßige Verben",
  "Irregular Verbs": "Unregelmäßige Verben",
  "Modal Verbs": "Modalverben",
};

// Ready-made tests on the client's site. Without a test1 link the built-in quiz is used; without a test2 link Test 2 is hidden.
const TEST_SITE = 'https://a1-vocabulary-test-1-7g4m.adaptablefrost5.chatgpt.site';
const TEST_LINKS: Record<string, { test1?: string; test2?: string }> = {
  A1: { test2: `${TEST_SITE}/test-2.html` },
  A2: { test1: `${TEST_SITE}/a2-test-1.html`, test2: `${TEST_SITE}/a2-test-2.html` },
  B1: { test1: `${TEST_SITE}/b1-test-1.html`, test2: `${TEST_SITE}/b1-test-2.html` },
};

export default function LevelPage() {
  const params = useParams();
  const level = typeof params?.level === 'string' ? params.level : 'A1';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState('vocabulary');
  const [vocabCategory, setVocabCategory] = useState('Nouns');
  const [vocabExpanded, setVocabExpanded] = useState(true);
  const [lessonsExpanded, setLessonsExpanded] = useState(false);

  // Hoisted Vocabulary State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLangCode, setSelectedLangCode] = useState("pt");
  const [showNomenQuiz, setShowNomenQuiz] = useState(false);
  const [showGeneralVocabQuiz, setShowGeneralVocabQuiz] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const levelUpper = level.toUpperCase();
  const test1Link = TEST_LINKS[levelUpper]?.test1;
  const test2Link = TEST_LINKS[levelUpper]?.test2;
  
  const a1Lektionen = Array.from({ length: 16 }, (_, i) => i + 1);
  // We'll prepare an array for A2 lessons as well (currently empty or placeholder)
  const a2Lektionen = [1];

  const handleVocabPrint = async () => {
    if (isPrinting) return;
    setIsPrinting(true);

    // Open window immediately on user click to prevent popup blockers
    let printWindow: Window | null = null;
    try {
      printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>PDF / Druck vorbereiten...</title><style>body{font-family:Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;background:#f9fafb;color:#333;}.loader{width:36px;height:36px;border:4px solid #e5e7eb;border-top-color:#000;border-radius:50%;animation:spin 0.8s linear infinite;margin-bottom:14px;}@keyframes spin{to{transform:rotate(360deg);}}h2{font-size:16px;margin:0 0 6px 0;}p{font-size:13px;color:#6b7280;margin:0;}</style></head><body><div class="loader"></div><h2>PDF / Druck wird vorbereitet…</h2><p>Übersetzungen werden geladen, bitte einen kurzen Moment warten.</p></body></html>`);
        printWindow.document.close();
      }
    } catch {
      printWindow = null;
    }

    try {
      const filteredWords = VOCABULARY.filter(
        (item) => item.level === levelUpper && item.category === vocabCategory
      );
      const langLabel = SUPPORTED_LANGUAGES.find(l => l.code === selectedLangCode)?.nativeName || 'Translation';
      const categoryLabel = CATEGORY_LABELS[vocabCategory] || vocabCategory;

      const isNoun = vocabCategory === 'Nouns';
      const isVerb = vocabCategory === 'Regular Verbs' || vocabCategory === 'Irregular Verbs' || vocabCategory === 'Modal Verbs';
      const isAdjective = vocabCategory === 'Adjectives';
      const isAdverb = vocabCategory === 'Adverbs';

      const headerCols = isNoun
        ? `<th>Nr.</th><th>Singular</th><th>Plural</th><th>English</th><th>${langLabel}</th>`
        : isVerb
        ? `<th>Nr.</th><th>Verb</th><th>Konjugationen</th><th>English</th><th>${langLabel}</th>`
        : isAdjective
        ? `<th>Nr.</th><th>Adjektive</th><th>English</th><th>${langLabel}</th>`
        : isAdverb
        ? `<th>Nr.</th><th>Adverbien</th><th>English</th><th>${langLabel}</th>`
        : `<th>Nr.</th><th>Wort</th><th>English</th><th>${langLabel}</th>`;

      let nativeTranslations: string[];
      if (selectedLangCode === 'en') {
        nativeTranslations = filteredWords.map((item: any) => item.translation);
      } else if (selectedLangCode === 'ur') {
        nativeTranslations = filteredWords.map((item: any) => item.urdu || item.translation);
      } else {
        const textsToTranslate = filteredWords.map((item: any) => vocabRequest(item).text);
        nativeTranslations = await translateBatch(textsToTranslate, selectedLangCode, isNoun ? 'de' : 'en');
      }

      const rows = filteredWords.map((item: any, i) => {
        const nativeTranslation = nativeTranslations[i];

        if (isNoun) {
          return `<tr>
          <td>${i + 1}</td>
          <td><strong>${item.word}</strong></td>
          <td>${item.plural || '-'}</td>
          <td>${item.translation}</td>
          <td>${nativeTranslation}</td>
        </tr>`;
        }

        if (isVerb) {
          let conjText = '-';
          if (item.conjugation) {
            const formattedConj = item.conjugation.split(/\\n|\n/).join('<br/>');
            conjText = `<div style="border: 1px solid #e5e7eb; padding: 8px; border-radius: 8px; background-color: #f9fafb; line-height: 1.5; font-size: 9pt;">${formattedConj}</div>`;
          } else if (item.ich) {
            const formattedConj = [
              `ich ${item.ich}`,
              `du ${item.du}`,
              `er/sie/es ${item.er_sie_es}`,
              `wir ${item.wir}`,
              `ihr ${item.ihr}`,
              `sie/Sie ${item.sie_Sie}`
            ].join('<br/>');
            conjText = `<div style="border: 1px solid #e5e7eb; padding: 8px; border-radius: 8px; background-color: #f9fafb; line-height: 1.5; font-size: 9pt;">${formattedConj}</div>`;
          }

          const rawForms = item.principalParts || item.konjugationen || '';
          const otherForms = rawForms
            ? rawForms.split(/\s*-\s*|\s*,\s*/)
                .map((p: any) => p.trim())
                .filter((p: any, i: number) => i !== 0 && p)
            : [];
          
          let wortHtml = `<strong>${item.word}</strong>`;
          if (otherForms.length > 0) {
            wortHtml += `<div style="font-size: 8.5pt; font-weight: normal; color: #555; margin-top: 4px; padding-left: 10px;">${otherForms.join('<br/>')}</div>`;
          }

          return `<tr>
          <td>${i + 1}</td>
          <td>${wortHtml}</td>
          <td style="white-space: nowrap; line-height: 1.4;">${conjText}</td>
          <td>${item.translation}</td>
          <td>${nativeTranslation}</td>
        </tr>`;
        }

        return `<tr>
        <td>${i + 1}</td>
        <td><strong>${item.word}</strong></td>
        <td>${item.translation}</td>
        <td>${nativeTranslation}</td>
      </tr>`;
      }).join('');

      const printHtml = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <title>&#8203;</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 15mm 12mm 18mm 12mm;
      @top-left { content: ""; }
      @top-center { content: ""; }
      @top-right { content: ""; }
      @bottom-left { content: ""; }
      @bottom-center { content: ""; }
      @bottom-right {
        content: "Seite " counter(page) " von " counter(pages);
        font-size: 9pt;
        font-family: Arial, Helvetica, sans-serif;
        color: #555;
      }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 12pt; color: #000; background: #fff; }
    h1 { font-size: 20pt; font-weight: bold; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 10pt; }
    thead { display: table-header-group; }
    thead tr { background: #f0f0f0; border-bottom: 2px solid #ccc; }
    th { padding: 6px 8px; font-weight: bold; text-align: left; }
    td { padding: 5px 8px; border-bottom: 1px solid #eee; text-align: left; }
    tr { page-break-inside: avoid; }
  </style>
</head>
<body>
  <h1>${levelUpper} ${categoryLabel}</h1>
  <table>
    <thead><tr>${headerCols}</tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <script>
    window.onload = function(){
      document.title = '\\u200B';
      setTimeout(function(){
        window.print();
      }, 200);
    };
  <\/script>
</body>
</html>`;

      if (printWindow && !printWindow.closed) {
        printWindow.document.open();
        printWindow.document.write(printHtml);
        printWindow.document.close();
      } else {
        // Fallback: print via hidden iframe if popup was blocked or closed
        let iframe = document.getElementById('print-fallback-iframe') as HTMLIFrameElement;
        if (!iframe) {
          iframe = document.createElement('iframe');
          iframe.id = 'print-fallback-iframe';
          iframe.style.position = 'fixed';
          iframe.style.right = '0';
          iframe.style.bottom = '0';
          iframe.style.width = '0';
          iframe.style.height = '0';
          iframe.style.border = '0';
          document.body.appendChild(iframe);
        }
        const doc = iframe.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(printHtml);
          doc.close();
        }
      }
    } finally {
      setIsPrinting(false);
    }
  };


  return (
    <div className="min-h-screen bg-white font-sans flex flex-col md:pl-48 print:block print:min-h-0 print:pl-0">
      {/* Header Container */}
      <div className="w-full bg-white flex flex-col z-20 shadow-sm relative print:hidden">
        <div className="relative w-full flex items-center justify-center">
          <div className="w-full">
            <Logo showBack={true} />
          </div>
          
          {/* Mobile Level Title (Removed from here, moved to main content) */}

          {/* Mobile Sidebar Toggle Button */}
          <button 
            className="md:hidden absolute right-4 top-1/2 -translate-y-1/2 text-gray-800 hover:text-black transition-colors z-30 flex items-center gap-1.5 bg-gray-50/80 px-2.5 py-1.5 rounded-lg border border-gray-200"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <span className="font-semibold text-sm">Menü</span>
          </button>
        </div>

      </div>
      
      <div className="w-full h-[3px] bg-[#e5e7eb] relative z-10 print:hidden"></div>

      <div className="flex flex-1 relative">
        {/* Sidebar Overlay for Mobile */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden print:hidden" 
            onClick={() => setSidebarOpen(false)}
          ></div>
        )}

        {/* Sidebar */}
        <aside className={`
          fixed top-0 left-0 h-screen w-48 bg-gray-50 border-r border-gray-200 z-50
          transform transition-transform duration-300 ease-in-out overflow-y-auto print:hidden
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}>
          <div className="p-4">
            <h2 className="text-2xl font-bold mb-6 text-[#000000]">{levelUpper}</h2>
            <ul className="space-y-3">
              <li>
                <button 
                  onClick={() => { 
                    if (activeView === 'vocabulary') {
                      setVocabExpanded(!vocabExpanded);
                    } else {
                      setActiveView('vocabulary');
                      setVocabExpanded(true);
                    }
                  }}
                  className={`w-full text-left px-3 py-3 border-2 rounded-xl font-bold flex justify-between items-center transition-all text-sm ${
                    activeView === 'vocabulary' 
                      ? 'bg-[#e5e7eb] border-[#e5e7eb] text-black shadow-md' 
                      : 'bg-white border-gray-200 text-black hover:border-gray-400 hover:shadow-md'
                  }`}
                >
                  <span>Vokabular</span>
                  <svg className={`w-4 h-4 transition-transform flex-shrink-0 ${vocabExpanded && activeView === 'vocabulary' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </button>
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${vocabExpanded && activeView === 'vocabulary' ? 'max-h-[1500px] opacity-100 mt-2' : 'max-h-0 opacity-0'}`}>
                  <ul className="pl-1 border-l-2 border-gray-200 ml-2 space-y-1 py-1">
                    {["Nouns", "Adjectives", "Adverbs", "Regular Verbs", "Irregular Verbs", "Modal Verbs"].map(cat => {
                      const CATEGORY_MAP: Record<string, string> = { "Nouns": "Nomen", "Adjectives": "Adjektive", "Adverbs": "Adverbien", "Regular Verbs": "Regelmäßige Verben", "Irregular Verbs": "Unregelmäßige Verben", "Modal Verbs": "Modalverben" };
                      return (
                      <li key={cat}>
                        <button
                          onClick={() => {
                            setVocabCategory(cat);
                            setSidebarOpen(false);
                            setShowNomenQuiz(false); // Reset nomen quiz view when changing category
                            setShowGeneralVocabQuiz(false);
                          }}
                          className={`w-full text-left px-2 py-2 rounded-lg font-medium transition-colors text-xs ${
                            vocabCategory === cat && !showNomenQuiz
                              ? 'bg-gray-200 text-black shadow-sm'
                              : 'text-gray-600 hover:text-black hover:bg-gray-100'
                          }`}
                        >
                          {CATEGORY_MAP[cat]}
                        </button>
                      </li>
                      );
                    })}
                  </ul>

                  {/* Vokabular Extra Controls (Sidebar Injection) */}
                  <div className="mt-4 px-2 flex flex-col gap-3">
                    <button 
                      onClick={() => {
                        setShowNomenQuiz(true);
                        setShowGeneralVocabQuiz(false);
                        setSidebarOpen(false);
                      }}
                      className={`w-full py-2 font-bold rounded-xl transition-all text-xs shadow-sm ${showNomenQuiz ? 'bg-black text-white' : 'bg-white border-2 border-gray-200 text-black hover:border-black'}`}
                    >
                      Nomen Quiz
                    </button>
                    {test1Link ? (
                      <a
                        href={test1Link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 font-bold rounded-xl transition-all text-xs shadow-sm bg-white border-2 border-gray-200 text-black hover:border-black text-center block"
                      >
                        Test 1
                      </a>
                    ) : (
                      <button 
                        onClick={() => {
                          setShowGeneralVocabQuiz(true);
                          setShowNomenQuiz(false);
                          setSidebarOpen(false);
                        }}
                        className={`w-full py-2 font-bold rounded-xl transition-all text-xs shadow-sm ${showGeneralVocabQuiz ? 'bg-black text-white' : 'bg-white border-2 border-gray-200 text-black hover:border-black'}`}
                      >
                        Test 1
                      </button>
                    )}
                    {test2Link && (
                      <a
                        href={test2Link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 font-bold rounded-xl transition-all text-xs shadow-sm bg-white border-2 border-gray-200 text-black hover:border-black text-center block"
                      >
                        Test 2
                      </a>
                    )}
                    <button
                      onClick={handleVocabPrint}
                      disabled={isPrinting}
                      className={`w-full py-2 text-black border border-gray-200 font-bold rounded-xl shadow-sm transition-all text-xs flex justify-center items-center gap-2 ${isPrinting ? 'bg-gray-200 opacity-70 cursor-not-allowed' : 'bg-gray-100 hover:bg-gray-200'}`}
                    >
                      {isPrinting ? (
                        <>
                          <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                          </svg>
                          Bitte warten…
                        </>
                      ) : (
                        <>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                          PDF / Drucken
                        </>
                      )}
                    </button>
                    <hr className="border-gray-200 my-1" />
                    
                    <div className="flex flex-col gap-1 w-full">
                      <label className="text-xs font-bold text-gray-500">Suchen</label>
                      <input
                        type="text"
                        placeholder="Wort suchen..."
                        className="w-full px-2 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-black placeholder-gray-400 focus:outline-none focus:border-black transition-all shadow-sm"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    
                    <div className="flex flex-col gap-1 w-full">
                      <label className="text-xs font-bold text-gray-500">Sprache</label>
                      <select 
                        value={selectedLangCode}
                        onChange={(e) => setSelectedLangCode(e.target.value)}
                        className="bg-white border border-gray-200 text-black text-xs rounded-lg block w-full p-1.5 cursor-pointer shadow-sm focus:outline-none focus:border-black"
                      >
                        {SUPPORTED_LANGUAGES.map(lang => (
                          <option key={lang.code} value={lang.code}>
                            {lang.name === 'English' ? 'Englisch' : lang.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </li>
              {levelUpper === 'A1' && (
                <li>
                  <button 
                    onClick={() => { setActiveView('haben_sein'); setSidebarOpen(false); }}
                    className={`w-full text-left px-3 py-3 border-2 rounded-xl font-bold transition-all text-sm ${
                      activeView === 'haben_sein' 
                        ? 'bg-[#e5e7eb] border-[#e5e7eb] text-black shadow-md' 
                        : 'bg-white border-gray-200 text-black hover:border-gray-400 hover:shadow-md'
                    }`}
                  >
                    haben & sein
                  </button>
                </li>
              )}
            </ul>

            {levelUpper === 'A1' && (
              <div className="mt-8">
                <button 
                  onClick={() => setLessonsExpanded(!lessonsExpanded)}
                  className="w-full text-left px-3 py-3 border-2 border-gray-200 bg-white rounded-xl font-bold flex justify-between items-center hover:border-gray-400 transition-all text-[#000000] text-sm"
                >
                  <span>Lektionen</span>
                  <svg className={`w-4 h-4 transition-transform flex-shrink-0 ${lessonsExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </button>
                
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${lessonsExpanded ? 'max-h-[1000px] opacity-100 mt-3' : 'max-h-0 opacity-0'}`}>
                  <ul className="space-y-1 pl-1 border-l-2 border-gray-200 ml-2 py-1">
                    {a1Lektionen.map(num => (
                      <li key={`a1_lektion_${num}`}>
                        <button 
                          onClick={() => { setActiveView(`lektion_${num}`); setSidebarOpen(false); }}
                          className={`w-full text-left px-2 py-2 font-semibold rounded-lg transition-all text-xs ${
                            activeView === `lektion_${num}`
                              ? 'bg-[#e5e7eb] text-black shadow-sm'
                              : 'text-gray-600 hover:text-black hover:bg-gray-100'
                          }`}
                        >
                          Lektion {num}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Removed A2 Lektionen explicitly for levels > A1 per request */}
            {levelUpper === 'A1' && (
              <div className="mt-8">
                <button 
                  onClick={() => { setActiveView('exam'); setSidebarOpen(false); }}
                  className={`w-full text-left px-3 py-3 border-2 rounded-xl font-bold transition-all text-sm ${
                    activeView === 'exam' 
                      ? 'bg-[#e5e7eb] border-[#e5e7eb] text-black shadow-md' 
                      : 'bg-white border-gray-200 text-black hover:border-gray-400 hover:shadow-md'
                  }`}
                >
                  Prüfung {levelUpper}
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-grow p-4 md:p-8 lg:p-12 text-black overflow-y-auto w-full bg-gray-50/30">
          <div className="w-full max-w-5xl mx-auto h-full">
            {/* Mobile Level Title placed above the active view */}
            <h2 className="md:hidden text-2xl font-bold mb-4 text-[#000000]">{levelUpper}</h2>
            
            {activeView === 'vocabulary' && !showGeneralVocabQuiz && (
              <VocabularyView 
                level={levelUpper} 
                activeCategory={vocabCategory}
                searchQuery={searchQuery}
                selectedLangCode={selectedLangCode}
                showNomenQuiz={showNomenQuiz}
                setShowNomenQuiz={setShowNomenQuiz}
              />
            )}
            {activeView === 'vocabulary' && showGeneralVocabQuiz && (
              <GeneralVocabQuizView
                level={levelUpper}
                selectedLangCode={selectedLangCode}
                onBack={() => setShowGeneralVocabQuiz(false)}
              />
            )}
            {activeView === 'exam' && <ExamView />}
            
            {/* A1 Lessons */}
            {levelUpper === 'A1' && a1Lektionen.map(num => (
              activeView === `lektion_${num}` && <LessonView key={`a1_${num}`} lessonId={`lektion_${num}`} />
            ))}

            {/* A2 Lessons */}
            {levelUpper === 'A2' && a2Lektionen.map(num => (
              activeView === `a2_lektion_${num}` && <LessonView key={`a2_${num}`} lessonId={`a2_lektion_${num}`} />
            ))}

            {activeView === 'haben_sein' && <HabenSeinView />}
          </div>
        </main>
      </div>
    </div>
  );
}
