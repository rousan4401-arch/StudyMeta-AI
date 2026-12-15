import type {
  DifficultyLevel,
  QuizQuestion,
  StudyWorkspaceState,
} from '../types/study';

export const STUDENT_AVATAR_URL =
  '/src/assets/images/avatar_student_profile_1797331859798.jpg';

export const INITIAL_WORKSPACE_STATE: StudyWorkspaceState = {
  profile: {
    name: 'Student',
    email: 'student@studymate.edu',
    academicLevel: 'Undergraduate · Year 2',
    major: 'Applied Sciences & Computing',
    dailyGoalMinutes: 120,
    dailyCompletedMinutes: 90,
    dailyFlashcardGoal: 20,
    dailyFlashcardsReviewed: 14,
    streakDays: 12,
    plan: 'Free',
    preferredLanguage: 'English',
    explanationDepth: 'Balanced',
    examReminders: true,
    dailyDigest: true,
    avatarUrl: STUDENT_AVATAR_URL,
  },
  weeklyStudy: [
    { day: 'Mon', hours: 2.4, goal: 2.0, quizScore: 82 },
    { day: 'Tue', hours: 1.8, goal: 2.0, quizScore: 85 },
    { day: 'Wed', hours: 3.1, goal: 2.0, quizScore: 88 },
    { day: 'Thu', hours: 2.6, goal: 2.0, quizScore: 84 },
    { day: 'Fri', hours: 3.4, goal: 2.0, quizScore: 91 },
    { day: 'Sat', hours: 4.2, goal: 2.5, quizScore: 89 },
    { day: 'Sun', hours: 2.5, goal: 2.0, quizScore: 93 },
  ],
  upcomingExams: [
    {
      id: 'exam-1',
      title: 'Thermodynamics & Statistical Mechanics',
      subject: 'Physics',
      date: 'Dec 21, 2026',
      daysLeft: 6,
      syllabusProgress: 78,
      priority: 'High',
    },
    {
      id: 'exam-2',
      title: 'Cellular Energetics & Genetics Midterm',
      subject: 'Biology',
      date: 'Dec 24, 2026',
      daysLeft: 9,
      syllabusProgress: 64,
      priority: 'High',
    },
    {
      id: 'exam-3',
      title: 'Multivariable Calculus Quiz 4',
      subject: 'Mathematics',
      date: 'Dec 29, 2026',
      daysLeft: 14,
      syllabusProgress: 52,
      priority: 'Medium',
    },
    {
      id: 'exam-4',
      title: 'Data Structures & Graph Algorithms',
      subject: 'Computer Science',
      date: 'Jan 04, 2027',
      daysLeft: 20,
      syllabusProgress: 86,
      priority: 'Low',
    },
  ],
  recommendedTopics: [
    {
      id: 'rec-1',
      topic: 'Carnot Cycle & Entropy Efficiency',
      subject: 'Physics',
      reason: 'High-weight exam topic in 6 days',
      estimatedMinutes: 25,
      masteryPercent: 62,
    },
    {
      id: 'rec-2',
      topic: 'Oxidative Phosphorylation & ATP Synthase',
      subject: 'Biology',
      reason: '2 missed questions in last practice quiz',
      estimatedMinutes: 20,
      masteryPercent: 58,
    },
    {
      id: 'rec-3',
      topic: 'Stokes Theorem & Curl Intuition',
      subject: 'Mathematics',
      reason: 'Scheduled for next week review',
      estimatedMinutes: 30,
      masteryPercent: 51,
    },
    {
      id: 'rec-4',
      topic: 'Dijkstra vs Bellman-Ford Shortest Paths',
      subject: 'Computer Science',
      reason: 'Quick refresher to reach 95% mastery',
      estimatedMinutes: 15,
      masteryPercent: 84,
    },
  ],
  recentActivity: [
    {
      id: 'act-1',
      title: 'Completed Electromagnetism Quiz',
      subject: 'Physics',
      type: 'quiz',
      meta: '90% score · 9/10 correct',
      timestamp: '42 mins ago',
    },
    {
      id: 'act-2',
      title: 'Reviewed 14 Cellular Respiration Flashcards',
      subject: 'Biology',
      type: 'flashcard',
      meta: '86% mastery',
      timestamp: '2 hours ago',
    },
    {
      id: 'act-3',
      title: 'Created Revision Sheet: Integration by Parts',
      subject: 'Mathematics',
      type: 'note',
      meta: 'Smart Notes · Revision mode',
      timestamp: 'Yesterday',
    },
    {
      id: 'act-4',
      title: 'Studied Newtonian Mechanics Chapter PDF',
      subject: 'Physics',
      type: 'pdf',
      meta: '4 questions answered',
      timestamp: 'Yesterday',
    },
  ],
  tutorThreads: [
    {
      id: 'thread-welcome',
      title: 'Understanding Entropy & Second Law',
      subject: 'Physics',
      language: 'English',
      updatedAt: 'Today',
      messages: [
        {
          id: 'm-1',
          role: 'assistant',
          content:
            'Hello! I am your **StudyMate AI Tutor**. Ask me to break down difficult concepts, solve math step by step, format code solutions, or explain topics in **English**, **Hindi (हिन्दी)**, **Hinglish**, or **Bengali (বাংলা)**.\n\nChoose a teaching mode above or ask your first question below.',
          language: 'English',
          timestamp: 'Just now',
          followUps: [
            'Explain entropy with a simple real-life example',
            'Show binary search in Python with O(log n) analysis',
            'Compare glycolysis and oxidative phosphorylation',
          ],
        },
      ],
    },
  ],
  documents: [
    {
      id: 'doc-bio-ch9',
      name: 'Chapter_09_Cellular_Respiration_ATP.pdf',
      subject: 'Biology',
      fileSize: '1.8 MB',
      pageCount: 4,
      uploadedAt: 'Dec 13, 2026',
      sourceType: 'sample',
      suggestedQuestions: [
        'How many net ATP molecules are produced in glycolysis versus oxidative phosphorylation?',
        'What is the exact role of oxygen at the end of the electron transport chain?',
        'How does chemiosmosis drive ATP synthase across the inner mitochondrial membrane?',
        'Compare lactic acid fermentation with aerobic respiration in terms of NAD+ regeneration.',
      ],
      messages: [
        {
          id: 'pdf-m1',
          role: 'assistant',
          content:
            'Document indexed: **Chapter 9 — Cellular Respiration & ATP Synthesis** (4 pages). Ask any question below and I will answer with exact page references (`[Page 1]`–`[Page 4]`).',
          timestamp: 'Ready',
          citedPages: [1, 4],
        },
      ],
      textContent: `--- PAGE 1 ---
CHAPTER 9: CELLULAR RESPIRATION AND ATP SYNTHESIS

Section 9.1 — Overview of Catabolic Pathways
Cells harvest chemical energy stored in organic molecules (primarily glucose, C6H12O6) to synthesize adenosine triphosphate (ATP). The balanced summary equation for aerobic cellular respiration is:
C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + Energy (ATP + heat).
Cellular respiration is a redox process: glucose is oxidized to CO2 while oxygen is reduced to H2O. Electron carriers NAD+ and FAD shuttle high-energy electrons (as NADH and FADH2) to the inner mitochondrial membrane.

--- PAGE 2 ---
Section 9.2 — Glycolysis (Cytosol)
Glycolysis splits one 6-carbon glucose molecule into two 3-carbon pyruvate molecules in the cytosol. It occurs with or without oxygen and consists of two phases:
1. Energy Investment Phase: Consumes 2 ATP to phosphorylate glucose into fructose-1,6-bisphosphate.
2. Energy Payoff Phase: Produces 4 ATP (via substrate-level phosphorylation) and 2 NADH.
Net yield per glucose: 2 pyruvate, 2 net ATP, and 2 NADH.

Section 9.3 — Pyruvate Oxidation and the Citric Acid Cycle (Mitochondrial Matrix)
Before entering the citric acid cycle, each pyruvate is converted into Acetyl-CoA, releasing 1 CO2 and generating 1 NADH (2 CO2 and 2 NADH per glucose). In the Citric Acid Cycle (Krebs Cycle), each Acetyl-CoA combines with 4-carbon oxaloacetate to form 6-carbon citrate. Net yield per glucose (two turns): 4 CO2, 2 ATP (or GTP), 6 NADH, and 2 FADH2.

--- PAGE 3 ---
Section 9.4 — Oxidative Phosphorylation: Electron Transport Chain & Chemiosmosis
Embedded in the inner mitochondrial membrane (cristae), Complexes I–IV transfer electrons from NADH and FADH2 to the final electron acceptor, molecular oxygen (O2), forming water.
As electrons pass down the chain, Complexes I, III, and IV pump protons (H+) from the mitochondrial matrix into the intermembrane space, creating an electrochemical proton-motive force.
Protons flow back down their gradient through ATP synthase, powering the rotation of its catalytic rotor to phosphorylate ADP into ATP (chemiosmosis). Oxidative phosphorylation yields approximately 26–28 ATP per glucose, bringing the total aerobic yield to roughly 30–32 ATP per glucose.

--- PAGE 4 ---
Section 9.5 — Fermentation (Anaerobic Energy Yield)
When O2 is unavailable, cells rely on glycolysis followed by fermentation to oxidize NADH back into NAD+ so glycolysis can continue:
- Alcohol Fermentation (yeast): Pyruvate -> Acetaldehyde + CO2 -> Ethanol.
- Lactic Acid Fermentation (muscle cells, bacteria): Pyruvate is reduced directly to lactate with no CO2 release.
Fermentation yields only 2 net ATP per glucose but enables rapid bursts of muscle ATP production under anaerobic conditions.`,
    },
    {
      id: 'doc-phys-ch4',
      name: 'Lecture_04_Newtonian_Mechanics_Conservation.pdf',
      subject: 'Physics',
      fileSize: '2.4 MB',
      pageCount: 3,
      uploadedAt: 'Dec 11, 2026',
      sourceType: 'sample',
      suggestedQuestions: [
        'Explain the difference between elastic and inelastic collisions using momentum and kinetic energy.',
        'When is mechanical energy conserved versus dissipated by non-conservative forces?',
        'Derive the work-energy theorem from Newton’s second law.',
        'How does impulse relate to average force during a rapid collision?',
      ],
      messages: [
        {
          id: 'pdf-m2',
          role: 'assistant',
          content:
            'Document indexed: **Lecture 4 — Newtonian Mechanics & Conservation Laws** (3 pages). Ask me to clarify theorems, compare elastic vs inelastic collisions, or jump directly to cited pages.',
          timestamp: 'Ready',
          citedPages: [1, 3],
        },
      ],
      textContent: `--- PAGE 1 ---
LECTURE 4: NEWTONIAN MECHANICS, WORK-ENERGY, AND MOMENTUM CONSERVATION

Section 4.1 — Newton's Laws and Inertial Reference Frames
1. First Law (Inertia): An object maintains constant velocity unless acted upon by a net external force.
2. Second Law: Net external force equals the time rate of change of linear momentum: F_net = dp/dt = m * a (for constant mass).
3. Third Law: Forces between two interacting bodies are equal in magnitude and opposite in direction (F_AB = -F_BA).

--- PAGE 2 ---
Section 4.2 — Work-Energy Theorem and Conservative Forces
Mechanical work done by a force over displacement dr is W = integral(F · dr).
The Work-Energy Theorem states that net work done on a particle equals its change in kinetic energy: W_net = Delta K = 1/2 m v_f^2 - 1/2 m v_i^2.
A force is conservative (gravity, ideal spring) if work done depends only on initial and final positions, allowing potential energy U to be defined via F = -dU/dx.
When only conservative forces perform work, total mechanical energy E = K + U remains constant. Non-conservative forces like kinetic friction convert mechanical energy into thermal energy: Delta E_mech = W_nc.

--- PAGE 3 ---
Section 4.3 — Linear Momentum, Impulse, and Collisions
Impulse J is the integral of force over contact time: J = integral(F dt) = Delta p. Increasing collision duration (e.g., airbags or crumple zones) reduces peak impact force for the same momentum change.
In an isolated system (F_ext = 0), total linear momentum P = sum(m_i v_i) is strictly conserved across all collisions:
- Elastic Collisions: Both momentum and total kinetic energy are conserved.
- Inelastic Collisions: Momentum is conserved, but kinetic energy is partially transformed into heat, sound, or deformation.`,
    },
  ],
  notes: [
    {
      id: 'note-1',
      title: 'Laws of Thermodynamics & Entropy',
      subject: 'Physics',
      mode: 'revision',
      summary:
        'Core principles governing energy conservation, heat flow direction, and maximum theoretical efficiency of heat engines.',
      highlightedConcepts: [
        'Delta U = Q - W',
        'Carnot Efficiency',
        'Entropy (Delta S >= 0)',
        'Adiabatic vs Isothermal',
      ],
      keyTakeaways: [
        'Zeroth Law defines thermal equilibrium and temperature measurement.',
        'First Law: ==Delta U = Q - W== (internal energy change equals heat added minus work done by the system).',
        'Second Law: Total ==entropy of an isolated system== never decreases (Delta S_universe >= 0).',
        '==Carnot engine efficiency== depends strictly on reservoir temperatures in Kelvin: eta = 1 - (T_cold / T_hot).',
      ],
      sections: [
        {
          heading: 'First Law Sign Convention',
          body: 'Heat Q entering the system is positive; work W done by the expanding gas is positive. In an ==isothermal process== for an ideal gas, Delta U = 0 so Q = W. In an ==adiabatic process==, Q = 0 so Delta U = -W.',
        },
        {
          heading: 'Entropy & Irreversibility',
          body: 'Entropy S measures the number of accessible microstates (==S = k_B ln W==). Spontaneous processes proceed toward higher multiplicity, explaining why heat flows naturally from hot to cold bodies.',
        },
      ],
      glossary: [
        { term: 'Adiabatic Process', definition: 'A thermodynamic transition with zero heat exchange (Q = 0).' },
        { term: 'Carnot Efficiency', definition: 'Maximum possible efficiency of a reversible heat engine operating between two temperatures.' },
        { term: 'Isochoric Process', definition: 'Constant-volume process where boundary work W = 0.' },
      ],
      createdAt: 'Dec 14, 2026',
      pinned: true,
    },
    {
      id: 'note-2',
      title: 'DNA Replication & Proofreading Mechanisms',
      subject: 'Biology',
      mode: 'simplify',
      summary:
        'How cells copy their genome semi-conservatively with fewer than one error per billion nucleotides.',
      highlightedConcepts: [
        'Semi-Conservative Replication',
        '5\' to 3\' Synthesis',
        'Okazaki Fragments',
        'Exonuclease Proofreading',
      ],
      keyTakeaways: [
        'DNA replication is ==semi-conservative==: each new helix keeps one original template strand.',
        'DNA Polymerase III synthesizes exclusively in the ==5\' to 3\' direction==.',
        'Leading strand grows continuously; lagging strand is built in ==Okazaki fragments== joined by DNA ligase.',
        '3\' to 5\' exonuclease proofreading catches ~99% of mismatched bases immediately.',
      ],
      sections: [
        {
          heading: 'Replication Fork Enzymes',
          body: '==Helicase== unwinds the double helix, single-strand binding proteins stabilize exposed bases, ==topoisomerase== relieves supercoiling tension ahead of the fork, and primase lays down short RNA primers.',
        },
      ],
      glossary: [
        { term: 'Okazaki Fragment', definition: 'Short newly synthesized DNA segment formed on the lagging template strand.' },
        { term: 'DNA Ligase', definition: 'Enzyme that seals phosphodiester nicks between adjacent DNA fragments.' },
      ],
      createdAt: 'Dec 12, 2026',
      pinned: false,
    },
    {
      id: 'note-3',
      title: 'Graph Traversal: BFS vs DFS & Shortest Paths',
      subject: 'Computer Science',
      mode: 'generate',
      summary:
        'Comparison of Breadth-First Search, Depth-First Search, and Dijkstra’s algorithm with time/space complexity guarantees.',
      highlightedConcepts: ['BFS Queue O(V+E)', 'DFS Stack/Recursion', 'Dijkstra Min-Heap', 'Bellman-Ford Negative Edges'],
      keyTakeaways: [
        'BFS uses a ==Queue (FIFO)== and guarantees the shortest path in unweighted graphs in O(V + E).',
        'DFS uses a ==Stack or recursion== and excels at cycle detection, topological sort, and connected components.',
        '==Dijkstra’s algorithm== uses a min-priority queue for non-negative edge weights in O((V + E) log V).',
        'Use ==Bellman-Ford== when negative edge weights exist (O(V · E)).',
      ],
      sections: [
        {
          heading: 'Choosing the Right Traversal',
          body: 'Reach for BFS whenever minimum hops or level-order exploration matters. Choose DFS for backtracking, path existence, and strongly connected components (Tarjan / Kosaraju).',
        },
      ],
      glossary: [
        { term: 'Relaxation', definition: 'Updating a vertex distance estimate if a shorter path via an adjacent edge is found.' },
        { term: 'Topological Sort', definition: 'Linear ordering of vertices in a Directed Acyclic Graph (DAG) respecting all edge directions.' },
      ],
      createdAt: 'Dec 10, 2026',
      pinned: true,
    },
    {
      id: 'note-4',
      title: 'Integration by Parts & LIATE Rule',
      subject: 'Mathematics',
      mode: 'summarize',
      summary:
        'Quick strategy for choosing u and dv when integrating products of functions.',
      highlightedConcepts: ['LIATE Priority', 'Tabular Integration', 'u·v - integral(v du)'],
      keyTakeaways: [
        'Formula: ==integral(u dv) = u·v - integral(v du)==.',
        '==LIATE priority== for choosing u: Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential.',
        'Tabular integration speeds up repeated integration by parts with polynomial u.',
      ],
      sections: [
        {
          heading: 'Worked Pattern',
          body: 'For integral(x · e^x dx), pick u = x (Algebraic) and dv = e^x dx (Exponential). Then du = dx and v = e^x, giving ==x·e^x - e^x + C==.',
        },
      ],
      glossary: [
        { term: 'LIATE', definition: 'Mnemonic ordering preferred choices for u in integration by parts.' },
      ],
      createdAt: 'Dec 09, 2026',
      pinned: false,
    },
  ],
  quizHistory: [
    {
      id: 'qh-1',
      title: 'Electromagnetism & Faraday Law',
      subject: 'Physics',
      topic: 'Electromagnetism',
      difficulty: 'Hard',
      score: 9,
      total: 10,
      percentage: 90,
      date: 'Dec 15, 2026',
      durationSeconds: 310,
    },
    {
      id: 'qh-2',
      title: 'Cellular Respiration & ATP',
      subject: 'Biology',
      topic: 'Cellular Respiration',
      difficulty: 'Medium',
      score: 8,
      total: 10,
      percentage: 80,
      date: 'Dec 14, 2026',
      durationSeconds: 265,
    },
    {
      id: 'qh-3',
      title: 'Graph Algorithms & Complexity',
      subject: 'Computer Science',
      topic: 'Graph Algorithms',
      difficulty: 'Medium',
      score: 5,
      total: 5,
      percentage: 100,
      date: 'Dec 12, 2026',
      durationSeconds: 170,
    },
    {
      id: 'qh-4',
      title: 'Partial Derivatives & Gradients',
      subject: 'Mathematics',
      topic: 'Multivariable Calculus',
      difficulty: 'Hard',
      score: 6,
      total: 8,
      percentage: 75,
      date: 'Dec 10, 2026',
      durationSeconds: 340,
    },
    {
      id: 'qh-5',
      title: 'Thermodynamics Foundations',
      subject: 'Physics',
      topic: 'Thermodynamics',
      difficulty: 'Easy',
      score: 9,
      total: 10,
      percentage: 90,
      date: 'Dec 08, 2026',
      durationSeconds: 220,
    },
  ],
  flashcardDecks: [
    {
      id: 'deck-phys',
      title: 'Thermodynamics & Heat Engines',
      subject: 'Physics',
      description: 'Essential laws, PV diagrams, entropy formulas, and Carnot efficiency limits.',
      updatedAt: 'Dec 14, 2026',
      cards: [
        {
          id: 'fc-1',
          question: 'What is the mathematical statement of the First Law of Thermodynamics?',
          answer: 'Delta U = Q - W, where Delta U is the change in internal energy, Q is heat added to the system, and W is work done by the system.',
          hint: 'Relates internal energy to heat transfer and mechanical work.',
          status: 'mastered',
        },
        {
          id: 'fc-2',
          question: 'How is the maximum efficiency of a Carnot heat engine calculated?',
          answer: 'eta = 1 - (T_cold / T_hot), where both temperatures must be expressed in Kelvin.',
          hint: 'Depends exclusively on absolute reservoir temperatures.',
          status: 'good',
        },
        {
          id: 'fc-3',
          question: 'What distinguishes an adiabatic process from an isothermal process?',
          answer: 'In an adiabatic process, zero heat enters or leaves the system (Q = 0). In an isothermal process, temperature remains constant (Delta T = 0, so Delta U = 0 for an ideal gas).',
          hint: 'Compare Q = 0 versus Delta T = 0.',
          status: 'review',
        },
        {
          id: 'fc-4',
          question: 'What does Boltzmann’s entropy formula S = k_B ln(W) describe?',
          answer: 'It links macroscopic entropy S to the natural logarithm of W, the number of microscopic configurations corresponding to a macroscopic state.',
          hint: 'Involves Boltzmann constant and microstate count W.',
          status: 'unseen',
        },
      ],
    },
    {
      id: 'deck-bio',
      title: 'Cellular Respiration Core Concepts',
      subject: 'Biology',
      description: 'Glycolysis, Krebs cycle, electron transport chain, and chemiosmosis.',
      updatedAt: 'Dec 13, 2026',
      cards: [
        {
          id: 'fc-5',
          question: 'Where in the cell does glycolysis occur, and does it require oxygen?',
          answer: 'Glycolysis occurs in the cytosol and is anaerobic — it does not require oxygen.',
          hint: 'Happens outside the mitochondria.',
          status: 'mastered',
        },
        {
          id: 'fc-6',
          question: 'What is the final electron acceptor of the mitochondrial electron transport chain?',
          answer: 'Molecular oxygen (O2), which combines with electrons and protons to form water (H2O).',
          hint: 'The gas you inhale every breath.',
          status: 'mastered',
        },
        {
          id: 'fc-7',
          question: 'What powers ATP synthase to phosphorylate ADP into ATP?',
          answer: 'The proton-motive force (electrochemical H+ gradient across the inner mitochondrial membrane) driving chemiosmosis.',
          hint: 'Think of protons flowing like water through a turbine.',
          status: 'good',
        },
      ],
    },
    {
      id: 'deck-cs',
      title: 'Big-O & Data Structures',
      subject: 'Computer Science',
      description: 'Time complexities, graph traversals, heaps, and hash tables.',
      updatedAt: 'Dec 11, 2026',
      cards: [
        {
          id: 'fc-8',
          question: 'What is the worst-case time complexity of Merge Sort and its space complexity?',
          answer: 'Time complexity is O(n log n) in all cases; auxiliary space complexity is O(n).',
          hint: 'Divide-and-conquer splitting in half with linear merging.',
          status: 'mastered',
        },
        {
          id: 'fc-9',
          question: 'Why does Dijkstra’s algorithm fail with negative edge weights?',
          answer: 'Dijkstra greedily finalizes the closest unvisited node assuming future edges cannot decrease an already-settled path cost.',
          hint: 'Think about the greedy invariant.',
          status: 'review',
        },
        {
          id: 'fc-10',
          question: 'What is the average time complexity for lookup, insert, and delete in a Hash Table?',
          answer: 'O(1) amortized average time, assuming a good hash function and controlled load factor.',
          hint: 'Constant time via direct bucket indexing.',
          status: 'unseen',
        },
      ],
    },
  ],
  tasks: [
    {
      id: 'task-1',
      title: 'Solve 12 Carnot Cycle & Entropy practice problems',
      subject: 'Physics',
      dueDate: 'Today',
      dayOfWeek: 'Tue',
      durationMinutes: 45,
      priority: 'High',
      completed: true,
    },
    {
      id: 'task-2',
      title: 'Summarize Chapter 9 Oxidative Phosphorylation notes',
      subject: 'Biology',
      dueDate: 'Today',
      dayOfWeek: 'Tue',
      durationMinutes: 35,
      priority: 'High',
      completed: false,
    },
    {
      id: 'task-3',
      title: 'Review 15 Calculus Integration by Parts exercises',
      subject: 'Mathematics',
      dueDate: 'Tomorrow',
      dayOfWeek: 'Wed',
      durationMinutes: 40,
      priority: 'Medium',
      completed: false,
    },
    {
      id: 'task-4',
      title: 'Implement Dijkstra shortest path in TypeScript',
      subject: 'Computer Science',
      dueDate: 'Thu, Dec 17',
      dayOfWeek: 'Thu',
      durationMinutes: 50,
      priority: 'Medium',
      completed: false,
    },
    {
      id: 'task-5',
      title: 'Take Thermodynamics Timed Mock Quiz',
      subject: 'Physics',
      dueDate: 'Fri, Dec 18',
      dayOfWeek: 'Fri',
      durationMinutes: 30,
      priority: 'High',
      completed: false,
    },
    {
      id: 'task-6',
      title: 'Active recall sprint: Biology ATP & Genetics deck',
      subject: 'Biology',
      dueDate: 'Sat, Dec 19',
      dayOfWeek: 'Sat',
      durationMinutes: 25,
      priority: 'Medium',
      completed: false,
    },
  ],
  notifications: [
    {
      id: 'notif-1',
      title: 'Physics Exam in 6 Days',
      detail: 'Thermodynamics & Statistical Mechanics is 78% revised. Complete 2 more practice quizzes to reach target readiness.',
      time: '15m ago',
      read: false,
      targetSection: 'quiz',
    },
    {
      id: 'notif-2',
      title: '12-Day Study Streak Active',
      detail: 'Only 30 minutes left to hit today’s 2-hour daily study goal.',
      time: '1h ago',
      read: false,
      targetSection: 'planner',
    },
    {
      id: 'notif-3',
      title: '2 Flashcards Due for Review',
      detail: 'Thermodynamics & Big-O decks have cards marked "Needs Review".',
      time: '3h ago',
      read: true,
      targetSection: 'flashcards',
    },
  ],
};

export interface SampleQuizPack {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  questions: QuizQuestion[];
}

export const SAMPLE_QUIZ_PACKS: SampleQuizPack[] = [
  {
    id: 'sample-phys-thermo',
    title: 'Thermodynamics & Heat Transfer',
    subject: 'Physics',
    topic: 'Thermodynamics',
    difficulty: 'Medium',
    questions: [
      {
        id: 'sq-1',
        question: 'In an isothermal expansion of an ideal gas, what happens to its internal energy U?',
        options: [
          'It increases proportionally to volume',
          'It remains constant (Delta U = 0)',
          'It decreases because work is done',
          'It drops to zero immediately',
        ],
        correctIndex: 1,
        explanation:
          'For an ideal gas, internal energy depends solely on absolute temperature. Because temperature is constant in an isothermal process, Delta U = 0.',
      },
      {
        id: 'sq-2',
        question: 'A Carnot engine operates between 600 K and 300 K. What is its maximum possible efficiency?',
        options: ['25%', '40%', '50%', '75%'],
        correctIndex: 2,
        explanation:
          'Carnot efficiency is eta = 1 - (T_cold / T_hot) = 1 - (300 / 600) = 0.50, or 50%.',
      },
      {
        id: 'sq-3',
        question: 'Which thermodynamic process involves zero heat transfer between the system and surroundings?',
        options: ['Isobaric', 'Isochoric', 'Isothermal', 'Adiabatic'],
        correctIndex: 3,
        explanation:
          'An adiabatic process is defined by Q = 0 — either the system is thermally insulated or the expansion happens too rapidly for heat flow.',
      },
      {
        id: 'sq-4',
        question: 'According to the Second Law of Thermodynamics, what is true about the total entropy of an isolated system during a spontaneous irreversible process?',
        options: [
          'It strictly decreases',
          'It remains zero',
          'It strictly increases',
          'It oscillates periodically',
        ],
        correctIndex: 2,
        explanation:
          'All real irreversible processes increase total universe entropy (Delta S_universe > 0).',
      },
    ],
  },
  {
    id: 'sample-bio-atp',
    title: 'Cellular Respiration & ATP Yield',
    subject: 'Biology',
    topic: 'Cellular Respiration',
    difficulty: 'Medium',
    questions: [
      {
        id: 'bq-1',
        question: 'How many net ATP molecules are produced directly by glycolysis per molecule of glucose?',
        options: ['1 ATP', '2 ATP', '4 ATP', '32 ATP'],
        correctIndex: 1,
        explanation:
          'Glycolysis invests 2 ATP and generates 4 ATP via substrate-level phosphorylation, yielding a net gain of 2 ATP.',
      },
      {
        id: 'bq-2',
        question: 'Which stage of cellular respiration produces the largest share of ATP?',
        options: [
          'Glycolysis',
          'Pyruvate oxidation',
          'Citric acid cycle',
          'Oxidative phosphorylation',
        ],
        correctIndex: 3,
        explanation:
          'Oxidative phosphorylation (electron transport chain + chemiosmosis) generates roughly 26–28 of the ~30–32 total ATP per glucose.',
      },
      {
        id: 'bq-3',
        question: 'What is the primary purpose of fermentation in anaerobic cells?',
        options: [
          'Generate oxygen inside mitochondria',
          'Regenerate NAD+ so glycolysis can continue',
          'Directly synthesize 28 ATP via ATP synthase',
          'Convert CO2 into glucose',
        ],
        correctIndex: 1,
        explanation:
          'Fermentation oxidizes NADH back to NAD+, replenishing the electron acceptor required for glycolysis to keep producing 2 net ATP.',
      },
      {
        id: 'bq-4',
        question: 'Where does the Citric Acid (Krebs) Cycle take place in eukaryotic cells?',
        options: [
          'Cytosol',
          'Mitochondrial matrix',
          'Intermembrane space',
          'Endoplasmic reticulum',
        ],
        correctIndex: 1,
        explanation:
          'Pyruvate is transported into the mitochondrial matrix, converted to Acetyl-CoA, and oxidized through the citric acid cycle.',
      },
    ],
  },
  {
    id: 'sample-cs-algo',
    title: 'Algorithms & Complexity Essentials',
    subject: 'Computer Science',
    topic: 'Algorithms',
    difficulty: 'Easy',
    questions: [
      {
        id: 'cq-1',
        question: 'Which data structure is used internally by Breadth-First Search (BFS)?',
        options: ['Stack (LIFO)', 'Queue (FIFO)', 'Binary Search Tree', 'Disjoint Set'],
        correctIndex: 1,
        explanation:
          'BFS explores vertices level by level using a First-In, First-Out (FIFO) Queue.',
      },
      {
        id: 'cq-2',
        question: 'What is the worst-case time complexity of binary search on a sorted array of n elements?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctIndex: 1,
        explanation:
          'Each comparison eliminates half of the remaining search interval, giving O(log n) worst-case runtime.',
      },
      {
        id: 'cq-3',
        question: 'Which shortest-path algorithm handles negative edge weights safely?',
        options: ['BFS', 'Dijkstra', 'Bellman-Ford', 'Prim'],
        correctIndex: 2,
        explanation:
          'Bellman-Ford relaxes all edges V - 1 times, correctly handling negative edge weights and even detecting negative cycles.',
      },
      {
        id: 'cq-4',
        question: 'Which traversal of a Binary Search Tree yields its keys in ascending sorted order?',
        options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
        correctIndex: 1,
        explanation:
          'In-order traversal visits Left subtree -> Root -> Right subtree, producing sorted keys for any valid BST.',
      },
    ],
  },
];
