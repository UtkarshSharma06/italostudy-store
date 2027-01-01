// What is inside each book and how it matches the exam. Used by the React pages and by
// api/store-ssr.js, so both show the same facts.
// Prices, titles, stock and availability are never written here: they come from the database.
// A product that is not in this list still shows up, only without page and question numbers.

const P = '/images/store/pages/';
const C = '/images/store/covers/';

export const BOOKS = {
  'imat-2027-biology-book-pdf': { exam: 'imat', name: 'Biology', inTest: 23, pages: 141, practice: 320, color: '#0d6b45', page: `${P}imat-biology.webp` },
  'imat-2027-chemistry-book-pdf': { exam: 'imat', name: 'Chemistry', inTest: 15, pages: 114, practice: 287, color: '#c8441a', page: `${P}imat-chemistry.webp` },
  'imat-2027-physics-mathematics-book-pdf': { exam: 'imat', name: 'Physics and maths', inTest: 13, pages: 100, practice: 232, color: '#1f4fd1', page: `${P}imat-physics-maths.webp` },
  'imat-2027-logical-reasoning-problem-solving-book-pdf': { exam: 'imat', name: 'Logical reasoning', inTest: 5, pages: 86, practice: 97, color: '#0f7a80', page: `${P}imat-logic.webp` },
  'imat-2027-reading-skills-general-knowledge-book-pdf': { exam: 'imat', name: 'Reading and general knowledge', inTest: 4, pages: 102, practice: 80, color: '#5b2aa8', page: `${P}imat-reading.webp` },

  'ItaloStudy-CEnT-S-2027-Reading-and-Comprehension-Theory-Textbook': { exam: 'cent-s', name: 'Reading and comprehension', inTest: 10, pages: 96, practice: 40, more: true, color: '#c9402a', cover: `${C}cents-reading.webp`, page: `${P}cents-reading.webp` },
  'ItaloStudy-CEnT-S-Mathematics-Theory-Textbook': { exam: 'cent-s', name: 'Mathematics', inTest: 15, pages: 115, practice: 100, color: '#1f4fd1', cover: `${C}cents-maths.webp`, page: `${P}cents-maths.webp` },
  'ItaloStudy-CEnT-S-Reasoning-on-Texts-and-Data-Theory-Textbook': { exam: 'cent-s', name: 'Reasoning on texts and data', inTest: 15, pages: 76, practice: 75, color: '#0f7a80', cover: `${C}cents-reasoning.webp`, page: `${P}cents-reasoning.webp` },
  'ItaloStudy-CEnT-S-Biology-Theory-Textbook': { exam: 'cent-s', name: 'Biology', inTest: 10, pages: 169, practice: 80, color: '#1f7a45', cover: `${C}cents-biology.webp`, page: `${P}cents-biology.webp` },
  'ItaloStudy-CEnT-S-Chemistry-Theory-Textbook': { exam: 'cent-s', name: 'Chemistry', inTest: 10, pages: 137, practice: 100, color: '#a85608', cover: `${C}cents-chemistry.webp`, page: `${P}cents-chemistry.webp` },
  'ItaloStudy-CEnT-S-Physics-Theory-Textbook': { exam: 'cent-s', name: 'Physics', inTest: 5, pages: 114, practice: 70, color: '#34359a', cover: `${C}cents-physics.webp`, page: `${P}cents-physics.webp` },

  'bocconi-online-test-2027-mathematics': { exam: 'bocconi', name: 'Mathematics', inTest: 24, pages: 115, practice: 178, color: '#c4102f', page: `${P}bocconi-maths.webp` },
  'bocconi-online-test-2027-reading-comprehension': { exam: 'bocconi', name: 'Reading comprehension', inTest: 11, pages: 58, practiceText: '8 passages, 2 section tests', color: '#0b6b4a', page: `${P}bocconi-reading.webp` },
  'bocconi-online-test-2027-numerical-reasoning': { exam: 'bocconi', name: 'Numerical reasoning', inTest: 6, pages: 50, practiceText: '12 data sets, 3 section tests', color: '#b35409', page: `${P}bocconi-numerical.webp` },
  'bocconi-online-test-2027-critical-thinking': { exam: 'bocconi', name: 'Critical thinking', inTest: 9, pages: 43, practiceText: '4 sets of 9 questions', color: '#57267f', page: `${P}bocconi-critical.webp` },
};

export const EXAMS = {
  'cent-s': {
    key: 'cent-s',
    name: 'CEnT-S',
    total: 65,
    minutes: 140,
    when: 'Next window: February and March 2027',
    kind: 'theory books',
    set: 'cent-s-2027-complete-theory-book-bundle',
    setName: 'All six CEnT-S books',
    setHeading: 'CEnT-S 2027 books: complete set of 6 PDFs',
    setText: 'One theory book for each subject of the CEnT-S. 707 pages and more than 465 practice questions, every answer explained.',
    count: 'six',
    free: { text: 'Free CEnT-S mock tests', href: 'https://italostudy.com/cent-s-mock' },
  },
  imat: {
    key: 'imat',
    name: 'IMAT',
    total: 60,
    minutes: 100,
    when: 'Usually held in September',
    kind: 'theory books',
    set: 'imat-2027-complete-book-bundle',
    setName: 'All five IMAT books',
    setHeading: 'IMAT 2027 books: complete set of 5 PDFs',
    setText: 'One book for each part of the IMAT. 543 pages and 1,016 questions, every answer explained.',
    count: 'five',
    practice: 1016,
    free: { text: 'Free IMAT past papers', href: 'https://italostudy.com/imat-past-papers' },
  },
  bocconi: {
    key: 'bocconi',
    name: 'Bocconi',
    total: 50,
    minutes: 75,
    when: 'Last winter test: 21 January 2027',
    kind: 'subject books',
    set: 'bocconi-online-test-2027-subject-bundle',
    setName: 'All four Bocconi books',
    setHeading: 'Bocconi Online Test 2027 books: complete set of 4 PDFs',
    setText: 'One book for each part of the Bocconi Online Test. 266 pages, 322 questions and 7 section tests, every answer explained.',
    count: 'four',
    practice: 322,
    free: { text: 'Free Bocconi sample questions', href: 'https://italostudy.com/bocconi-test-sample-questions-pdf' },
  },
};

export const EXAM_ORDER = ['cent-s', 'imat', 'bocconi'];

export const MOCK_LADDER = 'cent-s-mock-ladder-5-full-length-mock-tests-2027';

/** Short, plain names for the mock packs; any other product keeps its own title. */
const MOCK_PACKS = {
  [MOCK_LADDER]: { name: 'Mock Ladder', text: '5 tests with 65 questions each, every one harder than the last' },
  'cent-s-pulse-mini-5-mock-tests': { name: 'Pulse Mini', text: '5 tests with 55 questions each' },
  'cent-s-pulse-practice-10-mock-tests': { name: 'Pulse Practice', text: '10 tests with 55 questions each' },
  'cent-s-pulse-complete-15-mock-test-series': { name: 'Pulse Complete', text: '15 tests with 55 questions each' },
  'cent-s-international-5-mock-test-series-2027': { name: 'International series', text: '5 tests with 55 questions each' },
  'cent-s-ultimate-20-mock-test-bundle-2027': { name: 'Ultimate bundle', text: '20 tests: Pulse Complete and the International series' },
};

export const slugOf = (product) => String(product?.slug || '').trim();
export const bookOf = (product) => BOOKS[slugOf(product)] || null;
export const packOf = (product) => MOCK_PACKS[slugOf(product)] || null;
export const isMock = (product) => /mock/i.test(`${product?.slug || ''} ${product?.title || ''}`);

/** The exam whose complete set this product is, or null. */
export const setExamOf = (product) =>
  Object.values(EXAMS).find((exam) => exam.set === slugOf(product)) || null;

export const practiceText = (book) =>
  book.practiceText || `${book.practice}${book.more ? '+' : ''} practice questions`;

/** Price of the books in a set when bought one at a time, or 0 if a book is missing. */
export function separatePrice(set, products) {
  const ids = Array.isArray(set?.bundle_items) ? set.bundle_items : [];
  const items = ids.map((id) => products.find((p) => p.id === id));
  if (!items.length || items.some((item) => !item)) return 0;
  return items.reduce((sum, item) => sum + Number(item.price || 0), 0);
}

/** H1 of a book page. Sets get the words people search for, everything else its own title. */
export function productHeading(product) {
  const exam = setExamOf(product);
  return exam ? exam.setHeading : String(product?.title || '').replace(/\s+/g, ' ').trim();
}

/** All active products of one exam, split into the parts the home page shows. */
export function examShelf(key, products, examOf) {
  const exam = EXAMS[key];
  const mine = products.filter((p) => examOf(p) === key);
  const order = Object.keys(BOOKS);
  const books = mine
    .filter((p) => bookOf(p))
    .sort((a, b) => order.indexOf(slugOf(a)) - order.indexOf(slugOf(b)));
  const set = mine.find((p) => slugOf(p) === exam.set) || null;
  const rest = mine.filter((p) => !bookOf(p) && p !== set);
  return { exam, books, set, mocks: rest.filter(isMock), others: rest.filter((p) => !isMock(p)) };
}

/**
 * The logic book is linked to the sample of the reading book in the admin panel.
 * Until that link is corrected there, show the right pages.
 */
export function sampleUrl(product) {
  const url = product?.sample_url || '';
  if (/logical-reasoning/.test(slugOf(product)) && /reading(%20|\s|-)skills/i.test(url)) {
    return '/guides/samples/imat-2027-logical-reasoning-free-sample.pdf';
  }
  return url || null;
}

const ONE = {
  'cent-s': 'CEnT-S',
  imat: 'IMAT',
  bocconi: 'Bocconi Online Test',
};

/** Questions and answers for a product page: the ones typed in the admin panel, or these. */
export function productFaqs(product) {
  if (Array.isArray(product?.faqs) && product.faqs.length > 0) {
    return product.faqs.map((f) => ({
      question: String(f.question || '').replace(/^\s*\d+\.\s*/, '').trim(),
      answer: String(f.answer || '').trim(),
    }));
  }
  if (product?.type === 'physical') {
    return [
      { question: 'Is this a printed book?', answer: 'Yes. It is printed and sent to your address with a tracking number.' },
      { question: 'Who do I ask if something goes wrong?', answer: 'Write to info@italostudy.com with your order number.' },
    ];
  }
  const book = bookOf(product);
  const exam = setExamOf(product);
  const faqs = [];
  if (book) {
    const facts = EXAMS[book.exam];
    faqs.push(
      {
        question: `How many questions of the ${ONE[book.exam]} are ${book.name.toLowerCase().replace('maths', 'mathematics')}?`,
        answer: `${book.inTest} of the ${facts.total}. The book has ${book.pages} pages on this part, with ${practiceText(book)} and explained answers.`,
      },
      {
        question: 'Should I buy this book or the whole set?',
        answer: `If this is your only weak part, this book is enough. If you need most of the ${facts.count} books, compare the price of the set first: it costs less than all of them one at a time.`,
      }
    );
  }
  if (exam) {
    const parts = Object.values(BOOKS).filter((b) => b.exam === exam.key);
    faqs.push(
      {
        question: `Which books are in the ${ONE[exam.key]} set?`,
        answer: `${exam.count[0].toUpperCase()}${exam.count.slice(1)} PDF books: ${parts.map((b) => b.name.toLowerCase().replace('maths', 'mathematics')).join(', ')}. Together they cover all ${exam.total} questions of the test.`,
      },
      {
        question: 'Can I buy only one of the books?',
        answer: 'Yes. Every book is also sold on its own. If only one or two subjects are weak, that is the cheaper way.',
      }
    );
  }
  if (isMock(product)) {
    faqs.push({
      question: 'Do the tests come with answers?',
      answer: 'Yes. Each test has a full answer key and worked solutions, so you can see where a mistake came from.',
    });
  }
  faqs.push(
    {
      question: 'Is it a printed book?',
      answer: 'No. It is a PDF. You read it online or download a copy with your name on it, and you can print that copy for yourself.',
    },
    {
      question: 'When can I open it after I pay?',
      answer: 'Right away. It is in My books on store.italostudy.com as soon as the payment goes through.',
    },
    {
      question: 'How can I pay?',
      answer: 'In euros by card, Apple Pay or Google Pay. In India you pay in rupees by UPI, card or net banking.',
    },
    {
      question: 'Can I get a refund?',
      answer: `A digital book can’t be refunded once you have opened or downloaded it.${sampleUrl(product) ? ' That is why there are free pages to read first.' : ''} If a technical problem keeps you out of it, write to info@italostudy.com.`,
    }
  );
  return faqs;
}
