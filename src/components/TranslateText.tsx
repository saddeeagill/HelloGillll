"use client";
import React, { useEffect, useState, useRef } from 'react';
import { translateText } from '@/utils/translate';
import { SourceLang } from '@/utils/wordTranslation';

interface TranslateTextProps {
  text: string;
  targetLang: string;
  source?: SourceLang;
}

export default function TranslateText({ text, targetLang, source = 'de' }: TranslateTextProps) {
  const [translated, setTranslated] = useState<string>("...");
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px' }
    );
    if (ref.current) {
      observer.observe(ref.current);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (isVisible) {
      setTranslated("...");
      translateText(text, targetLang, source).then((res) => {
        if (isMounted) setTranslated(res);
      });
    }
    return () => { isMounted = false; };
  }, [text, targetLang, source, isVisible]);

  return <span ref={ref} className="text-sm font-medium text-black mt-1 block animate-fade-in">{translated}</span>;
}
