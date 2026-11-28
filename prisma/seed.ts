import { existsSync, readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const inDays = (n: number, hour = 9) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

type SeedCourse = {
  code: string;
  title: string;
  exam: Date;
  venue: string;
  notes: string;
  scheme?: string;
  topics: [string, number, string][];
};

const COURSES: SeedCourse[] = [
  {
    code: "CSC 201",
    title: "Introduction to Data Structures",
    exam: inDays(10),
    venue: "Main Auditorium",
    scheme: `CSC 201 SCHEME OF WORK
Week 1: Introduction to data structures and complexity
Week 2: Arrays and strings
Week 3: Linked lists
Week 4: Stacks
Week 5: Queues
Week 6: Recursion
Week 7: Mid-semester test
Week 8: Trees and binary search trees
Week 9: Heaps and priority queues
Week 10: Hashing
Week 11: Graphs and traversal
Week 12: Sorting algorithms
Week 13: Revision`,
    notes: `CSC 201 LECTURE NOTES
1. Introduction and Big-O
A data structure is a way of organising data so it can be used efficiently. Big-O notation describes how running time grows with input size n. O(1) is constant, O(n) linear, O(n log n) is typical of good sorting, O(n^2) is quadratic.
2. Arrays
An array stores elements in contiguous memory. Access by index is O(1); inserting in the middle is O(n) because elements must shift.
3. Linked Lists
A singly linked list is a chain of nodes, each holding data and a pointer to the next node. Insertion at the head is O(1); search is O(n).
4. Stacks
A stack is Last-In-First-Out (LIFO). Operations: push, pop, peek. Used for function calls, undo, and expression evaluation.
5. Queues
A queue is First-In-First-Out (FIFO). Operations: enqueue, dequeue. Circular queues reuse space in an array.
6. Recursion
A recursive function calls itself with a smaller input and must have a base case. Example: factorial(n) = n * factorial(n-1), factorial(0) = 1.
7. Binary Search Trees
In a BST every left child is smaller and every right child larger than the parent. Search, insert and delete are O(log n) on a balanced tree, O(n) in the worst case.
8. Hashing
A hash table maps keys to array slots with a hash function. Collisions are handled by chaining or open addressing. Average lookup is O(1).
9. Graphs
A graph is a set of vertices joined by edges. BFS uses a queue; DFS uses a stack or recursion.
10. Sorting
Bubble sort and insertion sort are O(n^2). Merge sort and heap sort are O(n log n). Quick sort is O(n log n) on average.`,
    topics: [
      ["Introduction & Big-O Complexity", 1, "How running time grows with input size."],
      ["Arrays and Strings", 2, "Contiguous storage, O(1) index access, costly inserts."],
      ["Linked Lists", 3, "Nodes and pointers; cheap head insertion, linear search."],
      ["Stacks (LIFO)", 4, "Push, pop, peek; call stack and expression evaluation."],
      ["Queues (FIFO)", 5, "Enqueue, dequeue and circular queues."],
      ["Recursion", 6, "Base case plus smaller sub-problem."],
      ["Binary Search Trees", 8, "Ordered trees with O(log n) operations when balanced."],
      ["Hashing & Hash Tables", 10, "Hash functions, collisions, chaining."],
      ["Graphs: BFS and DFS", 11, "Vertices, edges and traversal strategies."],
      ["Sorting Algorithms", 12, "Bubble, insertion, merge, heap and quick sort."],
    ],
  },
  {
    code: "MTH 201",
    title: "Mathematical Methods I",
    exam: inDays(18),
    venue: "LT 2",
    notes: `MTH 201 LECTURE NOTES
1. Limits and Continuity
The limit of f(x) as x approaches a is the value f(x) gets close to. f is continuous at a if the limit equals f(a).
2. Differentiation
The derivative measures rate of change. Rules: power rule d/dx x^n = n x^(n-1), product rule, quotient rule, chain rule.
3. Applications of Derivatives
Stationary points occur where f'(x) = 0. Use the second derivative to classify maxima and minima.
4. Integration
Integration reverses differentiation. Methods: substitution, integration by parts, partial fractions.
5. Definite Integrals and Area
The definite integral from a to b gives the signed area under the curve.
6. Ordinary Differential Equations
First-order separable and linear ODEs. Use an integrating factor for linear equations.
7. Matrices and Determinants
Matrix addition, multiplication, determinant of 2x2 and 3x3 matrices, inverse of a matrix.`,
    topics: [
      ["Limits and Continuity", 1, "What f(x) approaches, and when a function is continuous."],
      ["Differentiation Rules", 3, "Power, product, quotient and chain rules."],
      ["Applications of Derivatives", 5, "Stationary points, maxima and minima."],
      ["Techniques of Integration", 7, "Substitution, by parts, partial fractions."],
      ["Definite Integrals & Area", 9, "Area under a curve between limits."],
      ["First-order ODEs", 10, "Separable and linear equations, integrating factor."],
      ["Matrices and Determinants", 12, "Operations, determinants and inverses."],
    ],
  },
  {
    code: "GST 201",
    title: "Nigerian Peoples and Culture",
    exam: inDays(31, 13),
    venue: "Exam Hall B",
    notes: `GST 201 LECTURE NOTES
1. Concept of Culture
Culture is the total way of life of a people: beliefs, values, language, food, dress and institutions. Culture is learned, shared and dynamic.
2. Major Ethnic Groups in Nigeria
Nigeria has over 250 ethnic groups. The three largest are Hausa-Fulani in the north, Yoruba in the south-west and Igbo in the south-east.
3. Pre-colonial Political Systems
The Hausa emirate system was centralised; the Yoruba Oyo empire had the Alaafin checked by the Oyo Mesi; Igbo society was largely acephalous and republican.
4. Colonialism and Amalgamation
Britain amalgamated the Northern and Southern Protectorates in 1914 under Lord Lugard, and ruled through indirect rule.
5. Nationalism and Independence
Nationalist movements led to independence on 1 October 1960.
6. Culture and National Development
Shared values, inter-ethnic marriage and national institutions promote unity.`,
    topics: [
      ["Concept and Features of Culture", 1, "Culture as a learned, shared, dynamic way of life."],
      ["Major Ethnic Groups in Nigeria", 2, "Hausa-Fulani, Yoruba, Igbo and minority groups."],
      ["Pre-colonial Political Systems", 4, "Emirates, Oyo empire and Igbo republicanism."],
      ["Colonialism and the 1914 Amalgamation", 6, "Lugard, indirect rule and its effects."],
      ["Nationalism and Independence", 8, "The road to 1 October 1960."],
      ["Culture and National Development", 10, "Building unity across ethnic lines."],
    ],
  },
];

type PastQ = { topic: string; text: string; options?: string[]; answer: string; keyPoints?: string[]; explanation: string };

const PAST: Record<string, PastQ[]> = {
  "CSC 201": [
    { topic: "Stacks (LIFO)", text: "Which data structure follows the Last-In-First-Out principle?", options: ["Queue", "Stack", "Linked list", "Hash table"], answer: "1", explanation: "A stack removes the most recently added item first (LIFO)." },
    { topic: "Introduction & Big-O Complexity", text: "What is the time complexity of accessing an array element by its index?", options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"], answer: "2", explanation: "Arrays use contiguous memory, so the address of any index is computed directly." },
    { topic: "Queues (FIFO)", text: "Which structure does breadth-first search (BFS) use to track vertices?", options: ["Stack", "Queue", "Heap", "Binary tree"], answer: "1", explanation: "BFS visits vertices level by level using a FIFO queue." },
    { topic: "Sorting Algorithms", text: "Which of these sorting algorithms has O(n log n) worst-case time?", options: ["Bubble sort", "Insertion sort", "Quick sort", "Merge sort"], answer: "3", explanation: "Merge sort is O(n log n) in all cases; quick sort is O(n²) in the worst case." },
    { topic: "Binary Search Trees", text: "In a binary search tree, where is a value smaller than the root stored?", options: ["In the right subtree", "In the left subtree", "At the root", "In a separate list"], answer: "1", explanation: "Every left descendant is smaller than its parent in a BST." },
    { topic: "Recursion", text: "Explain what recursion is and state the two parts every recursive function must have.", answer: "Recursion is when a function calls itself on a smaller version of the problem. It needs a base case that stops the recursion and a recursive case that moves toward the base case.", keyPoints: ["A function that calls itself", "Base case that stops recursion", "Recursive case on a smaller input"], explanation: "Without a base case the function never stops and overflows the call stack." },
  ],
  "MTH 201": [
    { topic: "Differentiation Rules", text: "What is the derivative of x³?", options: ["x²", "3x²", "3x", "x⁴/4"], answer: "1", explanation: "Power rule: d/dx xⁿ = n·xⁿ⁻¹, so 3x²." },
    { topic: "Applications of Derivatives", text: "At a stationary point of f(x), which of these is true?", options: ["f(x) = 0", "f'(x) = 0", "f''(x) = 0", "f'(x) = 1"], answer: "1", explanation: "Stationary points occur where the first derivative is zero." },
    { topic: "Techniques of Integration", text: "Which technique is best suited for ∫ x·eˣ dx?", options: ["Partial fractions", "Substitution", "Integration by parts", "Trigonometric identity"], answer: "2", explanation: "A product of a polynomial and an exponential is integrated by parts." },
    { topic: "Matrices and Determinants", text: "What is the determinant of the matrix [[2, 1], [4, 3]]?", options: ["2", "10", "-2", "6"], answer: "0", explanation: "det = (2×3) − (1×4) = 6 − 4 = 2." },
    { topic: "First-order ODEs", text: "Describe how to solve a first-order linear ODE dy/dx + P(x)y = Q(x).", answer: "Multiply through by the integrating factor e^(∫P dx). The left side becomes the derivative of (integrating factor × y). Integrate both sides and solve for y.", keyPoints: ["Integrating factor e^(∫P dx)", "Left side becomes derivative of product", "Integrate both sides and solve for y"], explanation: "The integrating factor turns the left side into an exact derivative." },
  ],
  "GST 201": [
    { topic: "Colonialism and the 1914 Amalgamation", text: "In which year were the Northern and Southern Protectorates of Nigeria amalgamated?", options: ["1900", "1914", "1960", "1963"], answer: "1", explanation: "Lord Lugard amalgamated them in 1914." },
    { topic: "Major Ethnic Groups in Nigeria", text: "Which ethnic group is predominant in south-west Nigeria?", options: ["Igbo", "Hausa-Fulani", "Yoruba", "Ijaw"], answer: "2", explanation: "The Yoruba are the largest group in the south-west." },
    { topic: "Pre-colonial Political Systems", text: "Pre-colonial Igbo society is best described as:", options: ["A centralised empire", "Largely acephalous and republican", "An emirate system", "A military dictatorship"], answer: "1", explanation: "Igbo communities were mostly decentralised and governed by councils of elders." },
    { topic: "Nationalism and Independence", text: "Nigeria gained independence on:", options: ["1 October 1960", "1 January 1914", "29 May 1999", "12 June 1993"], answer: "0", explanation: "Independence day is 1 October 1960." },
    { topic: "Concept and Features of Culture", text: "Define culture and give three of its features.", answer: "Culture is the total way of life of a people, including beliefs, values, language, food and dress. It is learned, shared and dynamic.", keyPoints: ["Total way of life of a people", "Culture is learned", "Culture is shared", "Culture is dynamic"], explanation: "These features appear in almost every GST 201 exam." },
  ],
};

async function main() {
  await db.user.deleteMany({ where: { email: "demo@aeon.app" } });
  const user = await db.user.create({
    data: {
      email: "demo@aeon.app",
      name: "Adaeze Okafor",
      passwordHash: await bcrypt.hash("demo1234", 10),
      institution: "University of Lagos (UNILAG)",
      faculty: "Science",
      department: "Computer Science",
      level: "200 Level",
      session: "2026/2027",
      onboarded: true,
    },
  });

  const pastSets: Record<string, { courseId: string; setId: string; questions: { id: string; answer: string; options: string | null; keyPoints: string }[] }> = {};
  for (const c of COURSES) {
    const course = await db.course.create({
      data: { userId: user.id, code: c.code, title: c.title, examDate: c.exam, examVenue: c.venue },
    });
    await db.document.create({
      data: {
        courseId: course.id,
        filename: `${c.code.replace(" ", "")}_lecture_notes.pdf`,
        kind: "notes",
        mimeType: "application/pdf",
        status: "extracted",
        text: c.notes,
        charCount: c.notes.length,
      },
    });
    if (c.scheme) {
      await db.document.create({
        data: {
          courseId: course.id,
          filename: `${c.code.replace(" ", "")}_scheme_of_work.docx`,
          kind: "scheme",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          status: "extracted",
          text: c.scheme,
          charCount: c.scheme.length,
        },
      });
    }
    await db.topic.createMany({
      data: c.topics.map(([title, week, summary], order) => ({ courseId: course.id, title, week, summary, order })),
    });
    const past = PAST[c.code];
    if (past) {
      const pastSet = await db.questionSet.create({
        include: { questions: { orderBy: { order: "asc" } } },
        data: {
          userId: user.id,
          courseId: course.id,
          title: `${c.code} Past Questions · 2024/2025 Exam`,
          mode: past.some((q) => !q.options) ? "mixed" : "mcq",
          difficulty: "medium",
          source: "past",
          timeLimit: 10,
          questions: {
            create: past.map((q, i) => ({
              order: i,
              topic: q.topic,
              text: q.text,
              options: q.options ? JSON.stringify(q.options) : null,
              answer: q.answer,
              keyPoints: JSON.stringify(q.keyPoints ?? []),
              explanation: q.explanation,
            })),
          },
        },
      });
      pastSets[c.code] = { courseId: course.id, setId: pastSet.id, questions: pastSet.questions };
    }
  }

  // --- exam history so weak topics & analytics look alive (scores improve over two weeks) ---
  // pattern: 1 = correct, 0 = wrong; for Q&A items the number is the score 0..1
  const HISTORY: [string, number, number[]][] = [
    ["CSC 201", 13, [0, 1, 0, 0, 1, 0.3]],
    ["MTH 201", 11, [1, 0, 0, 1, 0.2]],
    ["GST 201", 10, [1, 1, 0, 1, 0.5]],
    ["CSC 201", 7, [1, 1, 0, 0, 1, 0.6]],
    ["MTH 201", 5, [1, 1, 0, 1, 0.4]],
    ["GST 201", 4, [1, 1, 1, 1, 0.75]],
    ["CSC 201", 2, [1, 1, 1, 0, 1, 1]],
    ["MTH 201", 1, [1, 1, 0, 1, 0.5]],
  ];
  for (const [code, daysAgo, pattern] of HISTORY) {
    const p = pastSets[code];
    if (!p) continue;
    const submittedAt = new Date(Date.now() - daysAgo * 864e5 + 18 * 3600e3);
    let points = 0;
    let correct = 0;
    const answers = p.questions.map((q, i) => {
      const s = pattern[i] ?? 0;
      points += s;
      if (s >= 0.6) correct += 1;
      if (q.options) {
        return { questionId: q.id, response: s ? q.answer : String((Number(q.answer) + 1) % 4), correct: s === 1, score: s };
      }
      const kps: string[] = JSON.parse(q.keyPoints);
      const nHit = Math.round(kps.length * s);
      return {
        questionId: q.id,
        response: s ? `${kps.slice(0, nHit).join(". ")}.` : "",
        correct: s >= 0.6,
        score: s,
        hits: JSON.stringify(kps.slice(0, nHit)),
        misses: JSON.stringify(kps.slice(nHit)),
        feedback: s >= 0.6 ? "Good answer — you covered the main points." : "Add the missing key points for full marks.",
      };
    });
    await db.attempt.create({
      data: {
        userId: user.id,
        setId: p.setId,
        startedAt: new Date(submittedAt.getTime() - 8 * 60e3),
        deadline: new Date(submittedAt.getTime() + 2 * 60e3),
        submittedAt,
        total: p.questions.length,
        correct,
        score: Math.round((points / p.questions.length) * 1000) / 10,
        answers: { create: answers },
      },
    });
  }

  // topic mastery (same recency-weighted formula as lib/mastery.ts)
  const attempts = await db.attempt.findMany({
    where: { userId: user.id, submittedAt: { not: null } },
    orderBy: { submittedAt: "asc" },
    include: { set: true, answers: { include: { question: true } } },
  });
  const state = new Map<string, { courseKey: string; topic: string; mastery: number; attempts: number; lastScore: number }>();
  for (const a of attempts) {
    const per = new Map<string, { got: number; total: number }>();
    for (const ans of a.answers) {
      const t = per.get(ans.question.topic) ?? { got: 0, total: 0 };
      t.got += ans.score;
      t.total += 1;
      per.set(ans.question.topic, t);
    }
    for (const [topic, s] of per) {
      const score = (s.got / s.total) * 100;
      const courseKey = a.set.courseId ?? "none";
      const k = `${courseKey}::${topic}`;
      const prev = state.get(k);
      state.set(k, { courseKey, topic, mastery: prev ? 0.6 * score + 0.4 * prev.mastery : score, attempts: (prev?.attempts ?? 0) + 1, lastScore: score });
    }
  }
  await db.topicMastery.createMany({ data: [...state.values()].map((s) => ({ userId: user.id, ...s })) });

  // pre-generated lesson questions (scripts/gen-lessons.mjs) so lessons open instantly
  type LessonQ = { question: string; options: string[]; answerIndex: number; explanation: string };
  const lessons: Record<string, Record<string, LessonQ[]>> = existsSync("prisma/lessons.json")
    ? JSON.parse(readFileSync("prisma/lessons.json", "utf8"))
    : {};
  const courseRows = await db.course.findMany({ where: { userId: user.id } });
  let lessonSets = 0;
  for (const c of courseRows) {
    for (const [topic, qs] of Object.entries(lessons[c.code] ?? {})) {
      await db.questionSet.create({
        data: {
          userId: user.id,
          courseId: c.id,
          title: `${c.code} · ${topic}`,
          mode: "mcq",
          difficulty: "easy",
          source: "lesson",
          scope: topic,
          timeLimit: 30,
          questions: {
            create: qs.map((q, i) => ({
              order: i,
              topic,
              text: q.question,
              options: JSON.stringify(q.options),
              answer: String(q.answerIndex),
              keyPoints: "[]",
              explanation: q.explanation ?? "",
            })),
          },
        },
      });
      lessonSets++;
    }
  }

  // study activity: 5-day streak ending yesterday (today is empty so the demo can extend it live)
  const dk = (n: number) => {
    const d = new Date(Date.now() - n * 864e5);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const ACTIVITY: [number, number, number][] = [[13, 40, 1], [11, 35, 1], [10, 50, 2], [7, 45, 1], [5, 60, 2], [4, 55, 2], [3, 30, 1], [2, 70, 2], [1, 45, 1]];
  await db.dailyActivity.createMany({ data: ACTIVITY.map(([n, xp, lessonsDone]) => ({ userId: user.id, day: dk(n), xp, lessons: lessonsDone })) });
  console.log(`Seeded ${lessonSets} lesson sets and ${ACTIVITY.length} activity days`);

  // reminders (study, assignment, reading, exam)
  const at = (daysAhead: number, h: number, m = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const csc = courseRows.find((c) => c.code === "CSC 201");
  const mth = courseRows.find((c) => c.code === "MTH 201");
  const gst = courseRows.find((c) => c.code === "GST 201");
  await db.reminder.createMany({
    data: [
      { userId: user.id, courseId: csc?.id, title: "Submit CSC 201 linked list assignment", type: "assignment", dueAt: at(1, 12) },
      { userId: user.id, courseId: mth?.id, title: "Evening study: integration practice", type: "study", dueAt: at(0, 20), recurring: "daily" },
      { userId: user.id, courseId: gst?.id, title: "Read GST 201 chapter 4 (colonialism)", type: "reading", dueAt: at(2, 18), recurring: "weekly" },
      { userId: user.id, courseId: mth?.id, title: "MTH 201 mid-semester test", type: "exam", dueAt: at(5, 10) },
    ],
  });
  console.log(`Seeded ${HISTORY.length} past exams and ${state.size} topic mastery rows`);
  console.log("Seeded demo student: demo@aeon.app / demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
