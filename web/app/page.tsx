'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useVoix } from '@/lib/voix';
import { Riche } from '@/lib/rendu';
import { PAGES_MAX, preparerPieces } from '@/lib/pieces';
import { DEBUT_DEVOIR, FIN_DEVOIR } from '@/lib/lecture';
import { MATIERES_DIAG, NB_QUESTIONS_DIAG, NOM_CYCLE, banquePour, cyclePour, tirerQuestions, type QuestionDiag, type ResultatDiag } from '@/lib/diagnostic';
import { avecSerie, leconsDuMois, leconsPour, libelleLecon, nomMois, SERIES, SOURCE_PROGRAMME } from '@/lib/programme';

type Section = 'home'|'diagnostic'|'tutor'|'progress'|'subjects'|'profile';
type Message = { role: 'assistant'|'user'; text: string };
type Saved = { name: string; level: string; subject: string; score: number|null; mastered: number; sessions: number; messages: Message[]; activity: Record<string,number>; voice: boolean; serie: string; lecons: Record<string,string>; diagnostics: Record<string,ResultatDiag> };
const initial: Saved = { name: 'Apprenant', level: '3e', subject: 'Mathématiques', score: null, mastered: 0, sessions: 0, messages: [{role:'assistant',text:'Bonjour ! Je suis ton professeur MON PROF. Que souhaites-tu comprendre aujourd’hui ?'}], activity: {}, voice: false, serie: 'C', lecons: {}, diagnostics: {} };
// Classes du système ivoirien, du primaire au supérieur.
const levels = ['CP1','CP2','CE1','CE2','CM1','CM2','6e','5e','4e','3e','2nde','1re','Tle','Université'];
const subjects = [
 {name:'Mathématiques',tag:'Calcul, algèbre, géométrie',icon:'∑',color:'violet'},
 {name:'Français',tag:'Lecture, grammaire, expression',icon:'Aa',color:'orange'},
 {name:'Sciences',tag:'SVT, physique-chimie',icon:'⚗',color:'green'},
 {name:'Anglais',tag:'Vocabulaire et communication',icon:'文',color:'blue'}
];

export default function Home() {
 const [section,setSection] = useState<Section>('home');
 const [profile,setProfile] = useState<Saved>(initial);
 const [loaded,setLoaded] = useState(false);
 const [answer,setAnswer] = useState<number|null>(null);
 const [qIndex,setQIndex] = useState(0);
 const [diagnosticDone,setDiagnosticDone] = useState(false);
 const [diagSubject,setDiagSubject] = useState<string>('Mathématiques');
 const [missed,setMissed] = useState<number[]>([]);
 const [correctCount,setCorrectCount] = useState(0);
 const [draft,setDraft] = useState({name:'',level:'',serie:'C'});
 const [savedNote,setSavedNote] = useState(false);
 const [input,setInput] = useState('');
 const [pieces,setPieces] = useState<string[]>([]);
 const [preparation,setPreparation] = useState<string|null>(null);
 const fichierRef = useRef<HTMLInputElement>(null);
 const [installPrompt,setInstallPrompt] = useState<any>(null);
 const [thinking,setThinking] = useState(false);
 const [tutorError,setTutorError] = useState<string|null>(null);
 const chatRef = useRef<HTMLDivElement>(null);
 const voix = useVoix();
 // Références vers l'état le plus récent : la dictée renvoie la phrase après la lecture, hors du rendu en cours.
 const latest = useRef(profile); latest.current = profile;
 const busy = useRef(false);
 // Code d'accès au tuteur (version bêta) : gardé dans ce navigateur, envoyé à chaque question.
 const [accessCode,setAccessCode] = useState('');
 const codeRef = useRef(''); codeRef.current = accessCode;
 const [needCode,setNeedCode] = useState(false);
 const [codeInput,setCodeInput] = useState('');
 const [codeError,setCodeError] = useState<string|null>(null);
 const [codeChecking,setCodeChecking] = useState(false);
 const pendingText = useRef('');
 useEffect(()=>{ try{ const c=localStorage.getItem('mon-prof-code'); if(c) setAccessCode(c); }catch{} },[]);
 const codePanelRef = useRef<HTMLFormElement>(null);
 useEffect(()=>{ if(needCode) codePanelRef.current?.scrollIntoView({behavior:'smooth',block:'center'}); },[needCode]);
 useEffect(()=>{ try { const raw=localStorage.getItem('mon-prof-profile'); if(raw){ const s=JSON.parse(raw); const msgs=(Array.isArray(s.messages)?s.messages:initial.messages).filter((m:Message)=>m&&m.text); setProfile({...initial,...s,messages:msgs.length?msgs:initial.messages}); if((MATIERES_DIAG as readonly string[]).includes(s.subject)) setDiagSubject(s.subject); } } catch {} setLoaded(true); if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{}); const handler=(e:Event)=>{e.preventDefault();setInstallPrompt(e)}; window.addEventListener('beforeinstallprompt',handler); return ()=>window.removeEventListener('beforeinstallprompt',handler); },[]);
 useEffect(()=>{if(loaded) localStorage.setItem('mon-prof-profile',JSON.stringify(profile));},[profile,loaded]);
 const [questions,setQuestions] = useState<QuestionDiag[]>([]);
 const [tirage,setTirage] = useState(0);
 const dejaVues = useRef<Record<string,string[]>>({});
 // Tirage au hasard côté navigateur uniquement (pas pendant le rendu serveur).
 useEffect(()=>{ if(!loaded) return; const cle=`${diagSubject}|${profile.level}`; const q=tirerQuestions(diagSubject,profile.level,NB_QUESTIONS_DIAG,dejaVues.current[cle]||[]); dejaVues.current[cle]=q.map(x=>x.q); setQuestions(q); },[diagSubject,profile.level,tirage,loaded]);
 const nbBanque=useMemo(()=>banquePour(diagSubject,profile.level).length,[diagSubject,profile.level]);
 const currentQuestion=questions[Math.min(qIndex,Math.max(0,questions.length-1))];
 const cleLecon=`${profile.level}|${profile.serie}|${profile.subject}`;
 const lecons=useMemo(()=>leconsPour(profile.level,profile.serie,profile.subject),[profile.level,profile.serie,profile.subject]);
 const leconsMois=useMemo(()=>leconsDuMois(lecons),[lecons]);
 const leconChoisie=lecons.some(l=>libelleLecon(l)===profile.lecons?.[cleLecon])?profile.lecons[cleLecon]:'';
 function choisirLecon(v:string){setProfile(p=>({...p,lecons:{...p.lecons,[cleLecon]:v}}));}
 const mastery = useMemo(()=>Math.min(100,profile.mastered*20 + (profile.score||0)),[profile]);
 useEffect(()=>{const el=chatRef.current; if(el) el.scrollTop=el.scrollHeight;},[profile.messages,section]);
 function listen(){ if(!voix.dicteePossible||busy.current) return; voix.ecouter(t=>setInput(t),t=>{setInput('');sendMessage(t);}); }
 async function sendMessage(text:string){
  text=text.trim(); if(!text||busy.current) return;
  voix.taire(); voix.arreterEcoute(); voix.setErreurVoix(null);
  const p0=latest.current; const oral=p0.voice&&voix.lecturePossible;
  const history=[...p0.messages,{role:'user',text} as Message];
  busy.current=true;
  setProfile(p=>({...p,messages:[...history,{role:'assistant',text:''}],activity:{...p.activity,[p.subject]:(p.activity?.[p.subject]||0)+1}})); setInput(''); setTutorError(null); setThinking(true);
  const setReply=(reply:string)=>setProfile(p=>{const m=[...p.messages]; m[m.length-1]={role:'assistant',text:reply}; return {...p,messages:m};});
  let reply='';
  try {
   const res=await fetch('/api/tuteur',{method:'POST',headers:{'Content-Type':'application/json',...(codeRef.current?{'x-code-acces':codeRef.current}:{})},body:JSON.stringify({prenom:p0.name,classe:p0.level,serie:avecSerie(p0.level)?p0.serie:'',matiere:p0.subject,lecon:p0.lecons?.[`${p0.level}|${p0.serie}|${p0.subject}`]||'',diagnostic:p0.diagnostics?.[p0.subject]?.classe===p0.level?{score:p0.diagnostics[p0.subject].score,aRevoir:p0.diagnostics[p0.subject].aRevoir}:null,mode:oral?'oral':'ecrit',messages:history.map(m=>({role:m.role,content:m.text}))})});
   if(!res.ok||!res.body){ let msg='Le professeur est momentanément indisponible.'; let code=''; try{const j=await res.json(); msg=j.erreur||msg; code=j.code||'';}catch{}
    if(code==='code_requis'){ // on garde la question de côté : elle repart dès que le code est validé
     pendingText.current=text; setProfile(p=>({...p,messages:p.messages.slice(0,-2)})); setInput(text);
     if(codeRef.current){ setCodeError('Ton code d’accès n’est plus valide. Demande-en un nouveau.'); setAccessCode(''); try{localStorage.removeItem('mon-prof-code')}catch{} }
     setNeedCode(true); return; }
    throw new Error(msg); }
   const reader=res.body.getReader(); const dec=new TextDecoder();
   for(;;){ const {done,value}=await reader.read(); if(done) break; reply+=dec.decode(value,{stream:true}); setReply(reply); }
   if(!reply.trim()) throw new Error('Le professeur n’a pas pu formuler de réponse. Reformule ta question ou réessaie.');
  } catch(e) {
   reply='';
   setProfile(p=>({...p,messages:p.messages[p.messages.length-1]?.text?p.messages:p.messages.slice(0,-1)}));
   setTutorError(e instanceof Error&&e.message&&e.message!=='Failed to fetch'?e.message:'Connexion impossible. Vérifie ta connexion internet puis réessaie.');
  } finally { busy.current=false; setThinking(false); }
  // Mode vocal : le professeur lit sa réponse, puis réécoute l'élève (conversation à la voix).
  if(reply&&oral) voix.lire(reply,()=>{ if(latest.current.voice) listen(); });
 }
 async function choisirFichiers(liste:FileList|null){
  const f=Array.from(liste||[]); if(fichierRef.current) fichierRef.current.value='';
  if(!f.length) return;
  setTutorError(null); setPreparation('Préparation de ton devoir…');
  const r=await preparerPieces(f,pieces.length);
  setPreparation(null);
  if(r.images.length) setPieces(p=>[...p,...r.images].slice(0,PAGES_MAX));
  if(r.erreur) setTutorError(r.erreur);
 }
 async function envoyerDevoir(){
  if(!pieces.length||busy.current||preparation) return;
  setTutorError(null); setPreparation(`Le professeur lit ton devoir (${pieces.length} page${pieces.length>1?'s':''})…`);
  try {
   const res=await fetch('/api/lecture',{method:'POST',headers:{'Content-Type':'application/json',...(codeRef.current?{'x-code-acces':codeRef.current}:{})},body:JSON.stringify({images:pieces,matiere:latest.current.subject})});
   const j=await res.json().catch(()=>({}));
   if(!res.ok){ if(j.code==='code_requis'){ setNeedCode(true); setCodeError(codeRef.current?'Ton code d’accès n’est plus valide.':null); return; } throw new Error(j.erreur||'Je n’ai pas pu lire ton devoir.'); }
   const question=input.trim()||'Voici mon devoir. Aide-moi à comprendre l’exercice et corrige-le étape par étape.';
   setPieces([]);
   setPreparation(null);
   await sendMessage(`${question}\n\n${DEBUT_DEVOIR}\n${String(j.texte||'').trim()}\n${FIN_DEVOIR}`);
  } catch(e) {
   setTutorError(e instanceof Error&&e.message&&e.message!=='Failed to fetch'?e.message:'Connexion impossible. Vérifie ta connexion internet puis réessaie.');
  } finally { setPreparation(null); }
 }
 async function submitCode(){
  const c=codeInput.trim(); if(!c||codeChecking) return;
  setCodeChecking(true); setCodeError(null);
  try {
   const res=await fetch('/api/acces',{method:'POST',headers:{'x-code-acces':c}});
   if(!res.ok){ let msg='Ce code d’accès n’est pas valide.'; try{msg=(await res.json()).erreur||msg}catch{} setCodeError(msg); return; }
   setAccessCode(c); codeRef.current=c; try{localStorage.setItem('mon-prof-code',c)}catch{}
   setNeedCode(false); setCodeInput('');
   const again=pendingText.current; pendingText.current=''; if(again){ setInput(''); sendMessage(again); }
  } catch { setCodeError('Connexion impossible. Vérifie ta connexion internet puis réessaie.'); }
  finally { setCodeChecking(false); }
 }
 function toggleVoice(){ const on=!profile.voice; if(!on){voix.taire();voix.arreterEcoute();} setProfile(p=>({...p,voice:on})); }
 function newSession(){ voix.taire(); voix.arreterEcoute(); setTutorError(null); setProfile(p=>({...p,sessions:p.sessions+1,messages:[{role:'assistant',text:p.lecons?.[`${p.level}|${p.serie}|${p.subject}`]?`Nouvelle séance en ${p.subject} : « ${p.lecons[`${p.level}|${p.serie}|${p.subject}`]} ». Qu’est-ce que tu veux revoir dans cette leçon ?`:`Nouvelle séance en ${p.subject}. Quelle notion veux-tu travailler aujourd’hui ?`}]})); }
 function finishDiagnostic(){ const juste=answer===currentQuestion.correct; const correct=correctCount+(juste?1:0); const manques=juste?missed:[...missed,qIndex]; setMissed(manques); const score=Math.round(correct/questions.length*100);
  if(qIndex<questions.length-1){setCorrectCount(correct);setQIndex(qIndex+1);setAnswer(null);}
  else {setCorrectCount(correct);const aRevoir=manques.map(i=>questions[i].notion);setProfile(p=>({...p,score,sessions:p.sessions+1,diagnostics:{...p.diagnostics,[diagSubject]:{score,aRevoir,classe:p.level,date:new Date().toISOString()}}}));setDiagnosticDone(true);} }
 function resetDiagnostic(){setQIndex(0);setAnswer(null);setCorrectCount(0);setMissed([]);setDiagnosticDone(false);setTirage(n=>n+1);}
 function chooseDiagSubject(m:string){resetDiagnostic();setDiagSubject(m);}
 function openProfile(){setDraft({name:profile.name==='Apprenant'?'':profile.name,level:profile.level,serie:profile.serie||'C'});setSavedNote(false);setSection('profile');}
 function saveProfile(){const name=draft.name.trim().slice(0,40)||'Apprenant';setProfile(p=>({...p,name,level:draft.level||p.level,serie:draft.serie||'C'}));setSavedNote(true);}
 const maxActivity=Math.max(1,...subjects.map(s=>profile.activity?.[s.name]||0));
 const nav=[['home','Vue d’ensemble'],['subjects','Mes matières'],['diagnostic','Diagnostic'],['tutor','Mon professeur'],['progress','Ma progression']] as const;
 return <main className="app-shell">
  <aside className="sidebar"><div className="brand"><div className="brand-mark">M</div><div><strong>MON PROF</strong><small>APPRENDS À TON RYTHME</small></div></div><div className="side-label">ESPACE APPRENANT</div><nav>{nav.map(([id,label])=><button key={id} className={section===id?'nav-item active':'nav-item'} onClick={()=>setSection(id)}><span className="nav-dot">{id==='home'?'⌂':id==='subjects'?'▤':id==='diagnostic'?'◉':id==='tutor'?'✦':'▥'}</span>{label}</button>)}</nav><div className="sidebar-bottom"><div className="mini-card"><span className="sparkle">✦</span><b>Chaque progrès compte.</b><p>Avance étape par étape. Tu peux y arriver !</p></div><div className="profile-mini"><div className="avatar">{profile.name.slice(0,1).toUpperCase()}</div><div><b>{profile.name}</b><small>Élève · {profile.level}</small></div><button aria-label="Modifier mon profil" onClick={openProfile}>⋯</button></div></div></aside>
  <section className="main-area"><header className="topbar"><div className="breadcrumb"><span className="crumb-root">Mon espace <span>/</span> </span>{section==='profile'?'Mon profil':nav.find(n=>n[0]===section)?.[1]}</div><div className="top-actions"><span className="status"><i/> Version bêta</span>{installPrompt&&<button className="install-btn" onClick={async()=>{await installPrompt.prompt();setInstallPrompt(null)}}>Installer l’application</button>}<button className="help-btn" onClick={()=>setSection('tutor')}>Besoin d’aide ? <b>↗</b></button><button className="top-avatar" aria-label="Mon profil" onClick={openProfile}>{profile.name.slice(0,1).toUpperCase()}</button></div></header>
   <div className="content">
    {section==='home'&&<>
      <div className="welcome-row"><div><div className="eyebrow">TON ESPACE D’APPRENTISSAGE</div><h1>Bonjour {profile.name} <span className="wave">✦</span></h1><p className="subhead">Prêt à apprendre quelque chose de nouveau aujourd’hui ?</p>{profile.name==='Apprenant'&&<button className="profile-link" onClick={openProfile}>Dis-moi ton prénom et ta classe →</button>}</div><div className="date-chip"><span className="flag-ci" aria-hidden="true"><i/><i/><i/></span> Programme ivoirien <span>•</span> {profile.level}</div></div>
      <div className="hero-card"><div className="hero-copy"><div className="hero-pill"><span>✦</span> TON PROFESSEUR PARTICULIER</div><h2>Comprendre, pratiquer,<br/><em>progresser.</em></h2><p>Je suis là pour t’expliquer les notions, t’aider à surmonter tes difficultés et avancer à ton rythme.</p><button className="primary-btn" onClick={()=>setSection('tutor')}>Commencer à apprendre <span>→</span></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="book-emoji">📚</div><div className="floating-note note-one">✦ Bien joué !</div><div className="floating-note note-two">+1 notion comprise</div></div></div>
      <div className="section-heading"><div><h3>Ton tableau de bord</h3><p>Un aperçu de ton parcours d’apprentissage.</p></div><button className="text-link" onClick={()=>setSection('progress')}>Voir ma progression →</button></div>
      <div className="stats-grid"><div className="stat-card"><div className="stat-top"><span>Diagnostic</span><span className="stat-icon purple">◎</span></div><strong>{profile.score===null?'À faire':`${profile.score}%`}</strong><small>{profile.score===null?'Découvre ton niveau actuel':'Dernier résultat enregistré'}</small></div><div className="stat-card"><div className="stat-top"><span>Notions consolidées</span><span className="stat-icon green">✓</span></div><strong>{profile.mastered}</strong><small>Compétences validées</small></div><div className="stat-card"><div className="stat-top"><span>Séances réalisées</span><span className="stat-icon orange">◷</span></div><strong>{profile.sessions}</strong><small>Continue sur ta lancée</small></div><div className="stat-card"><div className="stat-top"><span>Ton parcours</span><span className="stat-icon blue">↗</span></div><strong>{profile.level}</strong><small>Niveau scolaire sélectionné</small></div></div>
      <div className="lower-grid"><div className="panel subjects-panel"><div className="panel-title"><div><h3>Mes matières</h3><p>Choisis une matière pour commencer.</p></div><button className="text-link" onClick={()=>setSection('subjects')}>Tout voir →</button></div><div className="subject-list">{subjects.slice(0,3).map(s=><button className="subject-row" key={s.name} onClick={()=>{setProfile(p=>({...p,subject:s.name}));setSection('tutor')}}><span className={`subject-icon ${s.color}`}>{s.icon}</span><span className="subject-info"><b>{s.name}</b><small>{s.tag}</small></span><span className="subject-arrow">→</span></button>)}</div></div><div className="panel next-panel"><div className="next-icon">✦</div><div className="eyebrow">PROCHAINE ÉTAPE</div><h3>{profile.score===null?'Découvre ton niveau':'Poursuis ton apprentissage'}</h3><p>{profile.score===null?'Commence par un petit diagnostic pour identifier tes points forts et les notions à travailler.':'Pose une question à ton professeur ou entraîne-toi sur une notion.'}</p><button className="outline-btn" onClick={()=>setSection(profile.score===null?'diagnostic':'tutor')}>{profile.score===null?'Faire mon diagnostic':'Continuer' } <span>→</span></button></div></div>
    </>}
    {section==='subjects'&&<><div className="page-heading"><div className="eyebrow">TON PROGRAMME</div><h1>Mes matières</h1><p className="subhead">Choisis une matière pour poser tes questions et t’entraîner.</p></div><div className="subject-cards">{subjects.map(s=><button className="subject-large" key={s.name} onClick={()=>{setProfile(p=>({...p,subject:s.name}));setSection('tutor')}}><span className={`subject-icon big ${s.color}`}>{s.icon}</span><h3>{s.name}</h3><p>{s.tag}</p><div className="subject-card-bottom"><span>Ouvrir la matière</span><b>→</b></div></button>)}</div></>}
    {section==='diagnostic'&&<><div className="page-heading"><div className="eyebrow">ÉVALUATION DE DÉPART</div><h1>Faisons connaissance avec ton niveau.</h1><p className="subhead">Quelques questions pour repérer ce que tu maîtrises déjà. Ce n’est pas un examen : c’est un point de départ.</p></div><div className="diag-subjects" role="tablist" aria-label="Matière du diagnostic">{MATIERES_DIAG.map(m=>{const r=profile.diagnostics?.[m];return <button key={m} role="tab" aria-selected={diagSubject===m} className={diagSubject===m?'diag-chip on':'diag-chip'} onClick={()=>chooseDiagSubject(m)}>{m}{r&&r.classe===profile.level&&<b>{r.score}%</b>}</button>})}</div><div className="diagnostic-layout"><div className="panel quiz-panel">{!diagnosticDone&&!currentQuestion?<div className="result-state"><p>Préparation des questions…</p></div>:!diagnosticDone?<><div className="quiz-meta"><span>{diagSubject} · {profile.level} ({NOM_CYCLE[cyclePour(profile.level)]})</span><span>Question {qIndex+1} sur {questions.length}</span></div><div className="progress-track"><div style={{width:`${((qIndex+1)/questions.length)*100}%`}}/></div><div className="question-label">QUESTION</div><h2 lang={diagSubject==='Anglais'&&cyclePour(profile.level)!=='debut'&&cyclePour(profile.level)!=='milieu'?'en':undefined}>{currentQuestion.q}</h2><div className="answer-list">{currentQuestion.a.map((a,i)=><button key={a} className={answer===i?'answer-option chosen':'answer-option'} onClick={()=>setAnswer(i)}><span className="answer-letter">{String.fromCharCode(65+i)}</span>{a}{answer===i&&<b>✓</b>}</button>)}</div><div className="quiz-footer"><span>Prends ton temps pour réfléchir.</span><button className="primary-btn" disabled={answer===null} onClick={finishDiagnostic}>{qIndex===questions.length-1?'Terminer le diagnostic':'Valider ma réponse'} <span>→</span></button></div></>:<div className="result-state"><div className="result-check">✓</div><div className="eyebrow">DIAGNOSTIC TERMINÉ · {diagSubject.toUpperCase()}</div><h2>Bravo pour tes efforts !</h2><p>Ton résultat indicatif est de <b>{profile.score??0}%</b> ({correctCount} sur {questions.length}). Ce diagnostic court ne suffit pas à mesurer toutes tes compétences : nous allons continuer à les explorer ensemble.</p>{missed.length>0?<div className="diag-review"><b>Notions à revoir</b><ul>{missed.map(i=><li key={i}><span>{questions[i].notion}</span><small>{questions[i].explain}</small></li>)}</ul><p>Ton professeur en tiendra compte pendant tes séances.</p></div>:<p className="diag-perfect">Aucune erreur : tu maîtrises les bases de ce diagnostic. ✨</p>}<button className="primary-btn" onClick={()=>{resetDiagnostic();setProfile(p=>({...p,subject:diagSubject}));setSection('tutor')}}>Travailler {diagSubject==='Anglais'?'l’anglais':diagSubject==='Sciences'?'les sciences':diagSubject==='Français'?'le français':'les maths'} avec mon professeur →</button><button className="text-link" onClick={resetDiagnostic}>Recommencer le diagnostic</button></div>}</div><div className="diagnostic-aside"><div className="aside-illustration">🧠</div><h3>Pourquoi un diagnostic ?</h3><p>Pour adapter les explications à ce que tu sais déjà et éviter de te proposer des exercices trop faciles ou trop difficiles.</p><ul><li>Identifier tes acquis</li><li>Repérer les notions à revoir</li><li>Construire ton parcours</li></ul><div className="privacy-note">{NB_QUESTIONS_DIAG} questions tirées au hasard parmi {nbBanque} pour ta classe. Refais le diagnostic : tu auras d’autres questions.</div></div></div></>}
    {section==='profile'&&<><div className="page-heading"><div className="eyebrow">MON PROFIL</div><h1>Faisons connaissance.</h1><p className="subhead">Ton prénom et ta classe aident ton professeur à adapter ses explications.</p></div><form className="panel profile-form" onSubmit={e=>{e.preventDefault();saveProfile()}}><label>Comment veux-tu que je t’appelle ?<input value={draft.name} maxLength={40} autoComplete="given-name" placeholder="Ton prénom" onChange={e=>{setDraft(d=>({...d,name:e.target.value}));setSavedNote(false)}}/></label><label>Ta classe<select value={draft.level} onChange={e=>{setDraft(d=>({...d,level:e.target.value}));setSavedNote(false)}}>{levels.map(l=><option key={l}>{l}</option>)}</select><small>Programme ivoirien. Tu pourras la changer à tout moment.</small></label>{avecSerie(draft.level)&&<label>Ta série<select value={draft.serie} onChange={e=>{setDraft(d=>({...d,serie:e.target.value}));setSavedNote(false)}}>{SERIES.map(s=><option key={s} value={s}>Série {s}</option>)}</select><small>Elle permet de suivre la bonne progression officielle.</small></label>}<div className="profile-actions"><button className="primary-btn" type="submit">Enregistrer <span>→</span></button>{savedNote&&<span className="saved-note" role="status">✓ Profil enregistré</span>}</div></form></>}
    {section==='tutor'&&<><div className="page-heading tutor-heading"><div><div className="eyebrow">APPRENTISSAGE PERSONNALISÉ</div><h1>Ton professeur est là.</h1><p className="subhead">Pose une question. On avance ensemble, étape par étape.</p></div><select aria-label="Matière" value={profile.subject} onChange={e=>setProfile(p=>({...p,subject:e.target.value}))}>{subjects.map(s=><option key={s.name}>{s.name}</option>)}</select></div>{lecons.length>0&&<div className="lesson-bar"><label htmlFor="lecon">Ma leçon du jour</label><select id="lecon" value={leconChoisie} onChange={e=>choisirLecon(e.target.value)}><option value="">Je choisis plus tard / autre question</option>{leconsMois.length>0&&<optgroup label={`Prévu en ${nomMois(new Date().getMonth()+1)}`}>{leconsMois.map(l=><option key={'m'+libelleLecon(l)} value={libelleLecon(l)}>{libelleLecon(l)}</option>)}</optgroup>}<optgroup label={`Toute l’année · ${profile.level}${avecSerie(profile.level)?' '+profile.serie:''}`}>{lecons.map(l=><option key={libelleLecon(l)} value={libelleLecon(l)}>{libelleLecon(l)}{l.m?` (${nomMois(l.m)})`:''}</option>)}</optgroup></select><small>{SOURCE_PROGRAMME}</small></div>}<div className="chat-panel"><div className="chat-top"><div className="tutor-avatar">✦</div><div><b>MON PROF</b><small><i/> Professeur pédagogique · {profile.subject}</small></div>{voix.lecturePossible&&<button className={profile.voice?'voice-toggle on':'voice-toggle'} aria-pressed={profile.voice} onClick={toggleVoice} title="Le professeur lit ses réponses et t’écoute">{profile.voice?'🔊 Voix activée':'🔈 Activer la voix'}</button>}<button className="new-session-btn" onClick={newSession} disabled={thinking}>Nouvelle séance</button></div><div className="chat-messages" ref={chatRef} aria-live="polite">{profile.messages.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role==='assistant'?'✦':profile.name.slice(0,1).toUpperCase()}</div><div className="message-bubble">{m.text?(m.role==='assistant'?<Riche texte={m.text}/>:<BulleEleve texte={m.text}/>):<span className="typing" aria-label="Le professeur réfléchit"><i/><i/><i/></span>}{m.role==='assistant'&&m.text&&voix.lecturePossible&&!(thinking&&i===profile.messages.length-1)&&<button className="listen-btn" onClick={()=>voix.parle?voix.taire():voix.lire(m.text)} aria-label="Écouter cette réponse">{voix.parle?'■ Arrêter':'▶ Écouter'}</button>}</div></div>)}</div>{needCode&&<form ref={codePanelRef} className="code-panel" onSubmit={e=>{e.preventDefault();submitCode()}}><div><b>🔒 Code d’accès</b><p>Mon Prof est en version bêta : entre le code que l’on t’a donné pour parler à ton professeur.</p></div><div className="code-row"><input value={codeInput} onChange={e=>{setCodeInput(e.target.value);setCodeError(null)}} placeholder="Ex. MP-7K4Q-9XZ2" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40} aria-label="Code d’accès" autoFocus/><button type="submit" className="primary-btn" disabled={!codeInput.trim()||codeChecking}>{codeChecking?'Vérification…':'Valider'}</button></div>{codeError&&<div className="code-error" role="alert">{codeError}</div>}</form>}
     {(tutorError||voix.erreurVoix)&&<div className="tutor-error" role="alert">{tutorError||voix.erreurVoix}</div>}{profile.voice&&!voix.dicteePossible&&<div className="voice-hint">Ton professeur lit ses réponses à voix haute. Pour lui parler au micro, ouvre Mon Prof dans Chrome, Edge ou Safari.</div>}{!profile.messages.some(m=>m.role==='user')&&<div className="suggestions"><span>Essaie par exemple :</span>{(leconChoisie?[`Explique-moi la leçon « ${leconChoisie} »`,`Donne-moi un exercice sur « ${leconChoisie} »`,'Vérifie si j’ai compris']:leconsMois.length?leconsMois.slice(0,3).map(l=>`Aide-moi sur « ${l.t} »`):['Explique-moi les fractions','Comment résoudre une équation ?','Comment calculer une aire ?']).map(s=><button key={s} disabled={thinking} onClick={()=>sendMessage(s)}>{s}</button>)}</div>}{!needCode&&<>{(pieces.length>0||preparation)&&<div className="pieces-bar">{pieces.map((src,i)=><div className="piece" key={i}><img src={src} alt={`Page ${i+1} du devoir`}/><button type="button" aria-label={`Retirer la page ${i+1}`} onClick={()=>setPieces(p=>p.filter((_,k)=>k!==i))} disabled={!!preparation}>✕</button></div>)}{preparation?<span className="pieces-etat">⏳ {preparation}</span>:<span className="pieces-etat">Ajoute une question si tu veux, puis appuie sur <b>Envoyer</b>.</span>}</div>}<form className="chat-input" onSubmit={e=>{e.preventDefault();pieces.length?envoyerDevoir():sendMessage(input)}}><input ref={fichierRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={e=>choisirFichiers(e.target.files)}/><button type="button" className="clip-btn" aria-label="Envoyer mon devoir (photo ou PDF)" title="Envoyer mon devoir (photo ou PDF)" disabled={thinking||!!preparation||pieces.length>=PAGES_MAX} onClick={()=>fichierRef.current?.click()}>📎</button>{voix.dicteePossible&&<button type="button" className={voix.ecoute?'mic-btn on':'mic-btn'} aria-pressed={voix.ecoute} aria-label={voix.ecoute?'Arrêter l’écoute':'Parler au professeur'} disabled={thinking} onClick={()=>voix.ecoute?voix.arreterEcoute():listen()}>🎤</button>}<input value={input} onChange={e=>{setInput(e.target.value);if(voix.parle)voix.taire();}} maxLength={4000} placeholder={pieces.length?'Ta question sur ce devoir (facultatif)…':voix.ecoute?'Je t’écoute… parle maintenant':thinking?'Le professeur répond…':voix.dicteePossible?'Écris ou appuie sur 🎤 pour parler':'Écris ta question ici…'}/><button type="submit" disabled={(!input.trim()&&!pieces.length)||thinking||!!preparation}>Envoyer <span>↑</span></button></form></>}<div className="chat-disclaimer">Mon Prof est une IA : il peut se tromper. Vérifie avec ton cours ou ton enseignant en cas de doute.</div></div></>}
    {section==='progress'&&<><div className="page-heading"><div className="eyebrow">TON ÉVOLUTION</div><h1>Ma progression</h1><p className="subhead">Chaque notion comprise est une victoire.</p></div><div className="progress-overview"><div className="panel overall-card"><div className="eyebrow">INDICE DE PROGRESSION INDICATIF</div><div className="big-progress">{mastery}<small>/100</small></div><div className="progress-track"><div style={{width:`${mastery}%`}}/></div><p>Ton parcours se construit à partir des diagnostics et des activités réalisées.</p></div><div className="panel progress-facts"><div><span>Sessions réalisées</span><b>{profile.sessions}</b></div><div><span>Notions consolidées</span><b>{profile.mastered}</b></div><div><span>Dernier diagnostic</span><b>{profile.score===null?'Non réalisé':`${profile.score}%`}</b></div></div></div><div className="panel progress-subjects"><h3>Questions posées par matière</h3>{subjects.map(s=>{const n=profile.activity?.[s.name]||0;return <div className="progress-subject" key={s.name}><span>{s.name}</span><div className="progress-track"><div style={{width:`${Math.round(n/maxActivity*100)}%`}}/></div><b>{n}</b></div>})}</div><div className="panel progress-subjects"><h3>Diagnostics par matière</h3>{MATIERES_DIAG.map(m=>{const r=profile.diagnostics?.[m];return <div className="progress-subject" key={m}><span>{m}</span><div className="progress-track"><div style={{width:`${r?r.score:0}%`}}/></div><b>{r?`${r.score}%`:'—'}</b>{r&&r.aRevoir.length>0&&<small className="diag-todo">À revoir : {r.aRevoir.join(', ')}{r.classe!==profile.level?` (fait en ${r.classe})`:''}</small>}</div>})}</div><button className="outline-btn" onClick={()=>setSection('diagnostic')}>Faire un nouveau diagnostic →</button></>}
   </div><footer className="footer">MON PROF <span>•</span> Apprendre avec confiance, progresser avec méthode. <span className="footer-right">Version bêta · v0.2</span></footer>
  </section>
 </main>
}

/** Message de l'élève : texte simple, ou devoir envoyé en photo avec ce que le professeur y a lu. */
function BulleEleve({ texte }: { texte: string }) {
  const i = texte.indexOf(DEBUT_DEVOIR);
  if (i < 0) return <>{texte}</>;
  const question = texte.slice(0, i).trim();
  const lu = texte.slice(i + DEBUT_DEVOIR.length).replace(FIN_DEVOIR, '').trim();
  return (
    <div className="devoir-envoye">
      <div className="devoir-titre">📎 Devoir envoyé</div>
      {question && <div>{question}</div>}
      <details><summary>Ce que le professeur a lu</summary><div className="devoir-lu"><Riche texte={lu} /></div><small>Un mot mal lu ? Dis-le au professeur.</small></details>
    </div>
  );
}
