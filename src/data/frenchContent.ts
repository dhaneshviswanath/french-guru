export interface PlacementQuestion {
  id: number;
  question: string;
  options: string[];
  answerIndex: number;
  level: 'A1' | 'A2' | 'B1';
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 1,
    question: 'Choose the polite way to greet a shopkeeper in the afternoon:',
    options: ['Salut !', 'Bonjour, madame.', 'À demain !', 'Merci beaucoup.'],
    answerIndex: 1,
    level: 'A1',
  },
  {
    id: 2,
    question: 'Complete: "Je _____ étudiant à Lyon."',
    options: ['es', 'est', 'suis', 'sommes'],
    answerIndex: 2,
    level: 'A1',
  },
  {
    id: 3,
    question: 'Which article matches the feminine noun "maison"?',
    options: ['le', 'un', 'la', 'les'],
    answerIndex: 2,
    level: 'A1',
  },
  {
    id: 4,
    question: 'Complete: "Nous _____ du café chaque matin."',
    options: ['buvons', 'boivent', 'bois', 'buvez'],
    answerIndex: 0,
    level: 'A2',
  },
  {
    id: 5,
    question: 'Select the correct past tense: "Hier, elle _____ au cinéma."',
    options: ['a allé', 'est allée', 'est allé', 'va'],
    answerIndex: 1,
    level: 'A2',
  },
  {
    id: 6,
    question: 'How do you ask "How much does this cost?"',
    options: ['Où est-ce ?', 'Comment allez-vous ?', 'Combien ça coûte ?', 'Quelle heure est-il ?'],
    answerIndex: 2,
    level: 'A1',
  },
  {
    id: 7,
    question: 'Choose the right pronoun: "Tu vois Marc ?" — "Oui, je _____ vois."',
    options: ['lui', 'le', 'la', 'leur'],
    answerIndex: 1,
    level: 'A2',
  },
  {
    id: 8,
    question: 'Complete: "Quand j\'étais enfant, il _____ souvent en hiver."',
    options: ['a neigé', 'neigera', 'neigeait', 'neige'],
    answerIndex: 2,
    level: 'B1',
  },
  {
    id: 9,
    question: 'Choose the subjunctive form: "Il faut que tu _____ prêt."',
    options: ['es', 'sois', 'seras', 'étais'],
    answerIndex: 1,
    level: 'B1',
  },
  {
    id: 10,
    question: 'Complete: "_____ qu\'il pleuve, le match continue."',
    options: ['Parce que', 'Alors', 'Bien', 'Donc'],
    answerIndex: 2,
    level: 'B1',
  },
];

export interface ConjugationRow {
  pronoun: string;
  present: string;
  passeCompose: string;
  imparfait: string;
}

export const CONJUGATION_VERBS: Array<{
  infinitive: string;
  meaning: string;
  group: string;
  rows: ConjugationRow[];
}> = [
  {
    infinitive: 'être',
    meaning: 'to be',
    group: 'Irregular',
    rows: [
      { pronoun: 'je', present: 'suis', passeCompose: 'ai été', imparfait: 'étais' },
      { pronoun: 'tu', present: 'es', passeCompose: 'as été', imparfait: 'étais' },
      { pronoun: 'il / elle', present: 'est', passeCompose: 'a été', imparfait: 'était' },
      { pronoun: 'nous', present: 'sommes', passeCompose: 'avons été', imparfait: 'étions' },
      { pronoun: 'vous', present: 'êtes', passeCompose: 'avez été', imparfait: 'étiez' },
      { pronoun: 'ils / elles', present: 'sont', passeCompose: 'ont été', imparfait: 'étaient' },
    ],
  },
  {
    infinitive: 'avoir',
    meaning: 'to have',
    group: 'Irregular',
    rows: [
      { pronoun: "j'", present: 'ai', passeCompose: 'ai eu', imparfait: 'avais' },
      { pronoun: 'tu', present: 'as', passeCompose: 'as eu', imparfait: 'avais' },
      { pronoun: 'il / elle', present: 'a', passeCompose: 'a eu', imparfait: 'avait' },
      { pronoun: 'nous', present: 'avons', passeCompose: 'avons eu', imparfait: 'avions' },
      { pronoun: 'vous', present: 'avez', passeCompose: 'avez eu', imparfait: 'aviez' },
      { pronoun: 'ils / elles', present: 'ont', passeCompose: 'ont eu', imparfait: 'avaient' },
    ],
  },
  {
    infinitive: 'aller',
    meaning: 'to go',
    group: 'Irregular (être)',
    rows: [
      { pronoun: 'je', present: 'vais', passeCompose: 'suis allé(e)', imparfait: 'allais' },
      { pronoun: 'tu', present: 'vas', passeCompose: 'es allé(e)', imparfait: 'allais' },
      { pronoun: 'il / elle', present: 'va', passeCompose: 'est allé(e)', imparfait: 'allait' },
      { pronoun: 'nous', present: 'allons', passeCompose: 'sommes allé(e)s', imparfait: 'allions' },
      { pronoun: 'vous', present: 'allez', passeCompose: 'êtes allé(e)(s)', imparfait: 'alliez' },
      { pronoun: 'ils / elles', present: 'vont', passeCompose: 'sont allé(e)s', imparfait: 'allaient' },
    ],
  },
  {
    infinitive: 'parler',
    meaning: 'to speak',
    group: 'Regular -ER',
    rows: [
      { pronoun: 'je', present: 'parle', passeCompose: 'ai parlé', imparfait: 'parlais' },
      { pronoun: 'tu', present: 'parles', passeCompose: 'as parlé', imparfait: 'parlais' },
      { pronoun: 'il / elle', present: 'parle', passeCompose: 'a parlé', imparfait: 'parlait' },
      { pronoun: 'nous', present: 'parlons', passeCompose: 'avons parlé', imparfait: 'parlions' },
      { pronoun: 'vous', present: 'parlez', passeCompose: 'avez parlé', imparfait: 'parliez' },
      { pronoun: 'ils / elles', present: 'parlent', passeCompose: 'ont parlé', imparfait: 'parlaient' },
    ],
  },
  {
    infinitive: 'faire',
    meaning: 'to do / make',
    group: 'Irregular',
    rows: [
      { pronoun: 'je', present: 'fais', passeCompose: 'ai fait', imparfait: 'faisais' },
      { pronoun: 'tu', present: 'fais', passeCompose: 'as fait', imparfait: 'faisais' },
      { pronoun: 'il / elle', present: 'fait', passeCompose: 'a fait', imparfait: 'faisait' },
      { pronoun: 'nous', present: 'faisons', passeCompose: 'avons fait', imparfait: 'faisions' },
      { pronoun: 'vous', present: 'faites', passeCompose: 'avez fait', imparfait: 'faisiez' },
      { pronoun: 'ils / elles', present: 'font', passeCompose: 'ont fait', imparfait: 'faisaient' },
    ],
  },
];

export const TESTIMONIALS = [
  {
    name: 'Ananya Sharma',
    role: 'Product Designer',
    location: 'Mumbai',
    track: 'DELF A2 — Passed with 88/100',
    quote: 'Before French Guru I struggled to string together a sentence aloud. After twelve weeks of small-batch cafés and daily 5-minute drills, I passed A2 comfortably on my first sitting.',
  },
  {
    name: 'Lucas Bennett',
    role: 'Software Architect',
    location: 'London',
    track: 'Intermediate B1/B2 Cohort',
    quote: 'The contrast between imparfait and passé composé finally clicked during Claire\'s live storytelling clinics. Having every PDF, recording, and graded essay in one workspace saved hours.',
  },
  {
    name: 'Priya Nair',
    role: 'Hospitality Manager',
    location: 'Bengaluru',
    track: 'DELF B2 — Passed with 82/100',
    quote: 'The timed mock papers and line-by-line examiner remarks were identical to the real test day. My oral score jumped from 13/25 to 21/25 in six weeks.',
  },
];

export const FAQS = [
  {
    q: 'How are live classes structured?',
    a: 'Every cohort meets in small live groups of 6–10 learners over Zoom or Google Meet. Sessions blend focused grammar explanation with 60% active speaking practice and real-time pronunciation coaching.',
  },
  {
    q: 'What if I miss a live session?',
    a: 'Every lecture recording, annotated PDF note sheet, and audio clip is uploaded directly to your Student Learning Hub so you can review asynchronously at any time.',
  },
  {
    q: 'How do I know whether to join A1, A2, or B1?',
    a: 'Take our free 10-question CEFR Placement Test right from the homepage for an instant level recommendation, or book a short trial call with an instructor.',
  },
  {
    q: 'Can I pay monthly or unlock the complete course?',
    a: 'Yes. Every track supports flexible monthly billing as well as a discounted one-time full-course enrollment via Credit/Debit Card or UPI. An itemized PDF invoice is generated instantly upon payment.',
  },
  {
    q: 'How do teacher sign-ups work?',
    a: 'Educators can register under the Teacher role. For quality assurance, new teacher accounts default to Pending Approval until verified by the Primary Administrator.',
  },
];
