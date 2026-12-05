// Local lesson-plan + quiz generator.
// Topic-aware templates (not lorem ipsum): every sentence is built from the
// teacher's own subject / class / topic / board / language inputs, and the
// timed activities always sum exactly to the period length. When a Gemini key
// is configured, generatePlan() tries Gemini first for factual MCQs and falls
// back here on any error, so the demo never breaks.
import { geminiJson, hasGeminiKey } from './gemini.js'

export { hasGeminiKey }

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

// Small factual bank for the most common school topics. For any other topic
// the generic templates below still produce a coherent, topic-specific plan.
const BANK = {
  photosynthesis: {
    facts: [
      'Photosynthesis is the process by which green plants make food using sunlight, water and carbon dioxide.',
      'Chlorophyll, the green pigment in leaves, captures sunlight.',
      'Oxygen is released as a by-product of photosynthesis.',
      'Photosynthesis mainly takes place in the leaves, inside chloroplasts.',
    ],
    keywords: ['chlorophyll', 'sunlight', 'carbon dioxide', 'oxygen', 'chloroplast', 'glucose'],
  },
  fractions: {
    facts: [
      'A fraction represents a part of a whole, written as numerator over denominator.',
      'Equivalent fractions have the same value, e.g. 1/2 = 2/4.',
      'To add fractions with the same denominator, add the numerators.',
      'A proper fraction has a numerator smaller than its denominator.',
    ],
    keywords: ['numerator', 'denominator', 'equivalent', 'proper fraction', 'whole'],
  },
}

function bankFor(topic) {
  const t = topic.toLowerCase()
  return Object.keys(BANK).find((k) => t.includes(k)) ? BANK[Object.keys(BANK).find((k) => t.includes(k))] : null
}

// Split `total` minutes across segments whose weights sum to 1, so the
// activities always add up exactly to the period length.
function splitMinutes(total) {
  const segments = [
    ['Introduction & warm-up', 0.1],
    ['Concept explanation', 0.25],
    ['Guided practice', 0.25],
    ['Group activity', 0.2],
    ['Assessment & recap', 0.15],
    ['Homework & closing', 0.05],
  ]
  let used = 0
  return segments.map(([name, w], i) => {
    const mins = i === segments.length - 1 ? total - used : Math.max(2, Math.round(total * w))
    used += mins
    return { name, minutes: mins }
  })
}

export function localPlan({ subject, classLevel, topic, period, board, language }) {
  const T = cap(topic.trim())
  const bank = bankFor(topic)
  const factLine = bank ? bank.facts[0] : `${T} is an important topic in ${subject} for Class ${classLevel}.`
  const activities = splitMinutes(Number(period) || 40)
  const activityText = {
    'Introduction & warm-up': `Greet the class and ask 2–3 quick questions about ${T} to find out what students already know. Write the topic and today's learning goals on the board.`,
    'Concept explanation': `Explain ${T} step by step on the board with a simple diagram or example. ${factLine} Check understanding with short questions after each point.`,
    'Guided practice': `Solve 3–4 examples of ${T} together on the board. Ask individual students to explain each step in their own words.`,
    'Group activity': `Students work in pairs or small groups on a short task about ${T} — for example, sorting examples, matching terms, or solving two problems and presenting the answers.`,
    'Assessment & recap': `Quick oral quiz of 5 questions on ${T}. Summarise the key points with the class and correct any misunderstanding on the spot.`,
    'Homework & closing': `Assign the homework below, remind students of the next lesson, and close the class.`,
  }
  const activitiesOut = activities.map((a) => ({ ...a, description: activityText[a.name] }))

  const mcqStems = [
    { q: `Which of the following best describes ${T}?`, a: factLine, wrong: [`${T} is unrelated to ${subject}.`, `${T} has no use in daily life.`, `${T} is only a theory with no examples.`], why: `This is the core definition of ${T} taught in this lesson.` },
    { q: `Why is ${T} important to learn in ${subject}?`, a: `It builds the foundation for later topics and is used in everyday life.`, wrong: ['It is only for exams.', 'It is not used anywhere.', 'It is only for older classes.'], why: `${T} connects classroom learning to real life.` },
    { q: `A student is asked to explain ${T} to a friend. What should they start with?`, a: 'A simple definition in their own words, then one clear example.', wrong: ['The hardest example first.', 'Only the spelling of the topic.', 'A long list of dates.'], why: 'A clear definition plus one example shows real understanding.' },
    { q: `Which activity best helps a student practise ${T}?`, a: 'Solving examples and explaining the steps to a partner.', wrong: ['Copying the heading only.', 'Memorising without examples.', 'Skipping the practice questions.'], why: 'Active practice and explaining to others fixes the concept.' },
    { q: `What is the first thing a teacher should check before teaching ${T}?`, a: 'What students already know about the topic.', wrong: ['How long the chapter is.', 'The colour of the textbook.', 'The number of pages only.'], why: 'Starting from what students already know makes the new lesson easier.' },
    { q: `Which of these is a common mistake students make with ${T}?`, a: 'Rushing through the steps without checking the meaning.', wrong: ['Reading the question carefully.', 'Asking the teacher for help.', 'Revising the key points.'], why: 'Careless steps are the most common source of errors.' },
    { q: `How can a student revise ${T} at home?`, a: 'By re-reading the key points and solving 2–3 practice questions.', wrong: ['By reading it once the night before only.', 'By copying the whole chapter.', 'By not revising at all.'], why: 'Short, regular revision works better than last-minute cramming.' },
    { q: `In the lesson on ${T}, why did the teacher use a real-life example?`, a: 'To connect the concept with something students already understand.', wrong: ['To make the lesson longer.', 'To avoid explaining the concept.', 'To test the students.'], why: 'Real-life examples make abstract ideas concrete.' },
    { q: `What shows that a student has understood ${T}?`, a: 'They can explain it in their own words and solve a new example.', wrong: ['They can spell the topic name.', 'They copied the notes neatly.', 'They finished first.'], why: 'Explaining and applying are the real tests of understanding.' },
    { q: `Which question would best test understanding of ${T}?`, a: '“Explain why this answer is correct, with an example.”', wrong: ['“What is the page number?”', '“What colour is the book?”', '“Who wrote the chapter?”'], why: '“Why” questions test understanding, not memory.' },
  ]
  // Deterministic shuffle of options so the correct answer is not always first.
  const mcqs = mcqStems.map((s, i) => {
    const options = [s.a, ...s.wrong]
    const rot = (i % 3) + 1
    const shuffled = [...options.slice(rot), ...options.slice(0, rot)]
    return {
      question: s.q,
      options: shuffled,
      answer: shuffled.indexOf(s.a),
      explanation: s.why,
    }
  })

  const shortQs = [
    { q: `Define ${T} in your own words.`, a: `${factLine} (Answer in 2–3 sentences, in the student's own words.)` },
    { q: `Give two examples of ${T} from daily life.`, a: 'Any two correct, relevant examples with a one-line reason each.' },
    { q: `Why is ${T} important in ${subject}?`, a: `Because it is a foundation topic for Class ${classLevel} and is used in everyday situations.` },
    { q: `Write two key points you learned about ${T} today.`, a: 'Any two correct key points from the lesson.' },
    { q: `What is one thing you still find difficult about ${T}, and what will you do about it?`, a: 'An honest answer plus one concrete step, e.g. revise the notes or ask the teacher.' },
  ]

  return {
    meta: { subject, classLevel, topic: T, period: Number(period) || 40, board, language, createdAt: new Date().toISOString() },
    objectives: [
      `Students will be able to define ${T} in their own words.`,
      `Students will be able to explain the key ideas of ${T} with at least one example.`,
      `Students will be able to solve simple problems related to ${T}.`,
      `Students will be able to apply ${T} to a real-life situation.`,
    ],
    introduction: `Today's lesson is about ${T} (${subject}, Class ${classLevel}, ${board} board). ${factLine} By the end of the period, students will be able to define it, explain it with an example, and solve simple problems on it.`,
    activities: activitiesOut,
    materials: [
      'Whiteboard / blackboard and markers or chalk',
      `${subject} textbook, Class ${classLevel}`,
      'Printed worksheet on ' + T,
      'One simple diagram or chart for ' + T,
      'Notebooks and pens for every student',
      'Flashcards or word cards for key terms',
      'Attendance register and the test-paper printout',
    ],
    assessment: `Oral quiz of 5 questions during the recap, plus the 10 MCQs and 5 short questions in this plan. A student who answers at least 7 MCQs correctly and explains ${T} in their own words has met the lesson objectives.`,
    homework: `Revise the key points of ${T} from the notebook, solve the 5 short questions again without looking, and write two of your own examples of ${T} from daily life.`,
    mcqs,
    shortQs,
    source: 'local',
  }
}

const GEMINI_PROMPT = (f) => `You are a teacher in Pakistan. Create a lesson plan as JSON only, no markdown.
Fields: objectives (array of 4 strings), introduction (string), activities (array of 6 objects {name, minutes, description} — minutes must sum EXACTLY to ${f.period}), materials (array of 7 strings), assessment (string), homework (string), mcqs (array of EXACTLY 10 objects {question, options (array of 4 strings), answer (0-3 index of correct option), explanation}), shortQs (array of EXACTLY 5 objects {question, answer}).
Subject: ${f.subject}. Class: ${f.classLevel}. Topic: ${f.topic}. Period: ${f.period} minutes. Board: ${f.board}. Language: ${f.language}. Write all content in ${f.language === 'Urdu' ? 'Urdu' : 'English'} and make the MCQs factually correct for this exact topic.`

export async function generatePlan(form) {
  if (hasGeminiKey) {
    try {
      const ai = await geminiJson(GEMINI_PROMPT(form))
      if (ai && Array.isArray(ai.mcqs) && ai.mcqs.length === 10) {
        return { ...localPlan(form), ...ai, meta: { ...localPlan(form).meta }, source: 'gemini' }
      }
    } catch (e) {
      console.warn('Gemini failed, using local generator:', e.message)
    }
  }
  return { ...localPlan(form), source: hasGeminiKey ? 'local-fallback' : 'local' }
}
