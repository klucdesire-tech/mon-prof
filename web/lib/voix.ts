'use client';
// Voix de Mon Prof dans le navigateur, sans serveur ni coût :
// - dictée : reconnaissance vocale du navigateur (Chrome, Edge, Safari, Android) en français ;
// - lecture : synthèse vocale du navigateur, avec la meilleure voix française disponible.
import { useCallback, useEffect, useRef, useState } from 'react';

type Reco = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};

function fabriqueReco(): (new () => Reco) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** Choisit une voix française, en préférant les voix « naturelles » ou en ligne, plus agréables. */
function voixFrancaise(): SpeechSynthesisVoice | null {
  const voix = window.speechSynthesis.getVoices().filter(v => v.lang?.toLowerCase().startsWith('fr'));
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|online/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) +
    (v.lang === 'fr-FR' ? 2 : 0) + (v.localService ? 0 : 1);
  return voix.sort((a, b) => score(b) - score(a))[0] || null;
}

/** Rend un texte écrit agréable à entendre : sans symboles de mise en forme, calculs lisibles. */
export function texteAEcouter(t: string): string {
  return t
    .replace(/[*_#`>|]/g, ' ')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 sur $2') // sinon « 1/6 » peut être lu comme une date
    .replace(/\s*=\s*/g, ' égale ')
    .replace(/(\d)\s*×\s*(\d)/g, '$1 fois $2')
    .replace(/(\d)\s*÷\s*(\d)/g, '$1 divisé par $2')
    .replace(/²/g, ' au carré').replace(/³/g, ' au cube')
    .replace(/√/g, ' racine de ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Découpe en phrases : Chrome coupe les lectures trop longues d'un seul bloc. */
function phrases(t: string): string[] {
  const morceaux = t.match(/[^.!?…;:\n]+[.!?…;:]*/g) || [t];
  return morceaux.map(m => m.trim()).filter(Boolean);
}

export function useVoix() {
  const [dicteePossible, setDicteePossible] = useState(false);
  const [lecturePossible, setLecturePossible] = useState(false);
  const [ecoute, setEcoute] = useState(false);
  const [parle, setParle] = useState(false);
  const [erreurVoix, setErreurVoix] = useState<string | null>(null);
  const recoRef = useRef<Reco | null>(null);
  const tourLecture = useRef(0);

  useEffect(() => {
    setDicteePossible(!!fabriqueReco());
    const lecture = typeof window !== 'undefined' && 'speechSynthesis' in window;
    setLecturePossible(lecture);
    if (lecture) {
      window.speechSynthesis.getVoices(); // déclenche le chargement des voix
      return () => window.speechSynthesis.cancel();
    }
  }, []);

  const arreterEcoute = useCallback(() => {
    recoRef.current?.abort();
    recoRef.current = null;
    setEcoute(false);
  }, []);

  /** Écoute une phrase. `surPartiel` reçoit le texte en cours, `surFinal` la phrase complète. */
  const ecouter = useCallback((surPartiel: (t: string) => void, surFinal: (t: string) => void) => {
    const Fab = fabriqueReco();
    if (!Fab) return;
    window.speechSynthesis?.cancel();
    recoRef.current?.abort();
    setErreurVoix(null);
    const reco = new Fab();
    reco.lang = 'fr-FR';
    reco.interimResults = true;
    reco.continuous = false;
    reco.maxAlternatives = 1;
    let final = '';
    reco.onresult = (e: any) => {
      let partiel = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript; else partiel += r[0].transcript;
      }
      surPartiel((final + partiel).trim());
    };
    reco.onerror = (e: any) => {
      const code = e?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') setErreurVoix('Autorise le micro dans ton navigateur pour parler à ton professeur.');
      else if (code === 'no-speech') setErreurVoix('Je ne t’ai pas entendu. Appuie sur le micro et parle un peu plus fort.');
      else if (code !== 'aborted') setErreurVoix('Le micro ne fonctionne pas pour le moment. Tu peux écrire ta question.');
    };
    reco.onend = () => {
      setEcoute(false);
      recoRef.current = null;
      if (final.trim()) surFinal(final.trim());
    };
    recoRef.current = reco;
    setEcoute(true);
    try { reco.start(); } catch { setEcoute(false); }
  }, []);

  const taire = useCallback(() => {
    tourLecture.current++;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setParle(false);
  }, []);

  /** Lit un texte phrase par phrase ; `ensuite` est appelé à la fin si la lecture n'a pas été interrompue. */
  const lire = useCallback((texte: string, ensuite?: () => void) => {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const tour = ++tourLecture.current;
    const voix = voixFrancaise();
    const liste = phrases(texteAEcouter(texte));
    if (!liste.length) return;
    setParle(true);
    liste.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = voix?.lang || 'fr-FR';
      if (voix) u.voice = voix;
      u.rate = 0.98;
      if (i === liste.length - 1) {
        u.onend = () => { if (tour === tourLecture.current) { setParle(false); ensuite?.(); } };
        u.onerror = () => { if (tour === tourLecture.current) setParle(false); };
      }
      synth.speak(u);
    });
  }, []);

  return { dicteePossible, lecturePossible, ecoute, parle, erreurVoix, setErreurVoix, ecouter, arreterEcoute, lire, taire };
}
