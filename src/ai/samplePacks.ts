import { normalize, shuffleChoices, toCard, type GeneratedQuestion } from './mcq';
import type { Card, Day } from '../engine';

/**
 * Ready-made decks that need no AI, no key and no network. They guarantee that anyone who opens the app,
 * including judges, can play the whole loop. Hand-written; each pack has 12 questions and the correct
 * answer sits in every position equally often (shuffled again at load time).
 */
export interface SamplePack {
  id: string;
  title: string;
  description: string;
  questions: GeneratedQuestion[];
}

type Four = [string, string, string, string];
const q = (prompt: string, choices: Four, correctIndex: number, explanation: string): GeneratedQuestion =>
  ({ prompt, choices: [...choices], correctIndex, explanation });

export const SAMPLE_PACKS: SamplePack[] = [
  {
    id: 'cell-biology', title: 'Cell Biology', description: 'Organelles, DNA and photosynthesis.',
    questions: [
      q('Which organelle is the main site of ATP production?', ['Ribosome', 'Golgi apparatus', 'Mitochondrion', 'Lysosome'], 2, 'Mitochondria make most of the cell\'s ATP through cellular respiration.'),
      q('Where does photosynthesis take place?', ['Chloroplast', 'Nucleus', 'Vacuole', 'Mitochondrion'], 0, 'Chloroplasts contain the chlorophyll that captures light energy.'),
      q('Which molecule carries an organism\'s genetic instructions?', ['ATP', 'Cellulose', 'Hemoglobin', 'DNA'], 3, 'DNA encodes the instructions for building proteins.'),
      q('Which structures assemble proteins from amino acids?', ['Centrioles', 'Ribosomes', 'Peroxisomes', 'Vacuoles'], 1, 'Ribosomes translate mRNA into chains of amino acids.'),
      q('What controls which substances enter and leave a cell?', ['Cell wall', 'Cell membrane', 'Cytoskeleton', 'Nucleolus'], 1, 'The cell membrane is selectively permeable.'),
      q('Which organelle stores genetic material in eukaryotic cells?', ['Lysosome', 'Vacuole', 'Golgi apparatus', 'Nucleus'], 3, 'The nucleus holds the cell\'s DNA.'),
      q('What is the main job of the Golgi apparatus?', ['Modify, package and ship proteins', 'Produce ATP', 'Store DNA', 'Digest waste'], 0, 'The Golgi processes proteins and sends them where they are needed.'),
      q('Which pigment captures light energy for photosynthesis?', ['Melanin', 'Keratin', 'Chlorophyll', 'Collagen'], 2, 'Chlorophyll absorbs light, mostly red and blue wavelengths.'),
      q('Which organelle breaks down worn-out cell parts and waste?', ['Ribosome', 'Nucleus', 'Chloroplast', 'Lysosome'], 3, 'Lysosomes contain digestive enzymes.'),
      q('Which structure gives plant cells their rigid shape?', ['Cell membrane', 'Cell wall', 'Cytoplasm', 'Nucleolus'], 1, 'The cellulose cell wall supports and protects plant cells.'),
      q('Which process produces most of a cell\'s ATP in the mitochondria?', ['Fermentation', 'Osmosis', 'Cellular respiration', 'Mitosis'], 2, 'Aerobic cellular respiration releases energy from glucose.'),
      q('Which molecule carries instructions from DNA to the ribosome?', ['mRNA', 'tRNA', 'ATP', 'Glucose'], 0, 'Messenger RNA carries the genetic message out of the nucleus.'),
    ],
  },
  {
    id: 'computer-science', title: 'Computer Science Basics', description: 'Hardware, data structures and the web.',
    questions: [
      q('What does CPU stand for?', ['Central Program Unit', 'Central Processing Unit', 'Computer Personal Unit', 'Core Processing Utility'], 1, 'The CPU executes the instructions of a program.'),
      q('Which data structure follows last-in, first-out (LIFO) order?', ['Queue', 'Array', 'Linked list', 'Stack'], 3, 'In a stack the most recently added item is removed first.'),
      q('Which of these is a markup language rather than a programming language?', ['HTML', 'Python', 'Rust', 'Go'], 0, 'HTML describes the structure of a page; it does not express logic.'),
      q('What is the binary number 101 in decimal?', ['3', '4', '5', '6'], 2, '1x4 + 0x2 + 1x1 = 5.'),
      q('What is the time complexity of binary search on a sorted array?', ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1, 'Each step halves the search range, giving logarithmic time.'),
      q('What is RAM mainly used for?', ['Temporary working memory for running programs', 'Permanent file storage', 'Cooling the processor', 'Displaying graphics'], 0, 'RAM holds data that programs are actively using and is cleared on power-off.'),
      q('What does a compiler do?', ['Executes code one line at a time', 'Stores variables in memory', 'Connects computers to a network', 'Translates source code into machine code'], 3, 'A compiler converts a whole program into lower-level code before it runs.'),
      q('Which protocol is used to load web pages securely?', ['FTP', 'SMTP', 'HTTPS', 'DNS'], 2, 'HTTPS is HTTP over TLS encryption.'),
      q('In Git, which command records your staged changes as a snapshot?', ['git push', 'git commit', 'git clone', 'git fetch'], 1, 'git commit saves the staged changes to the repository history.'),
      q('What is a variable in programming?', ['A named place that stores a value', 'A type of loop', 'A syntax error', 'A network address'], 0, 'A variable is a named storage location whose value can change.'),
      q('Which simple sorting algorithm repeatedly swaps adjacent out-of-order items?', ['Merge sort', 'Quick sort', 'Heap sort', 'Bubble sort'], 3, 'Bubble sort lets larger values "bubble" toward the end.'),
      q('What does SQL stand for?', ['Simple Question Language', 'System Query Logic', 'Structured Query Language', 'Sequential Query List'], 2, 'SQL is the standard language for querying relational databases.'),
    ],
  },
  {
    id: 'world-history', title: 'World History Essentials', description: 'Revolutions, empires and turning points.',
    questions: [
      q('In which year did World War II end?', ['1939', '1945', '1950', '1918'], 1, 'The war ended in 1945, with Germany surrendering in May and Japan in September.'),
      q('Which civilization built Machu Picchu?', ['Aztec', 'Maya', 'Olmec', 'Inca'], 3, 'The Inca built the citadel in the Andes in the 15th century.'),
      q('The Renaissance began in which country?', ['Italy', 'France', 'England', 'Spain'], 0, 'It began in 14th-century Italy, notably in Florence.'),
      q('In which year did the French Revolution begin?', ['1689', '1776', '1789', '1815'], 2, 'The storming of the Bastille in July 1789 is its symbolic start.'),
      q('What fell in 1989, becoming a symbol of the end of the Cold War division of Europe?', ['Hadrian\'s Wall', 'The Berlin Wall', 'The Iron Gate', 'The Maginot Line'], 1, 'The Berlin Wall opened on 9 November 1989.'),
      q('Which leader is best known for championing nonviolent resistance in India\'s independence struggle?', ['Mahatma Gandhi', 'Subhas Chandra Bose', 'Bhagat Singh', 'Bal Gangadhar Tilak'], 0, 'Gandhi led campaigns of satyagraha, or nonviolent resistance.'),
      q('In which year did India gain independence from British rule?', ['1935', '1942', '1950', '1947'], 3, 'India became independent on 15 August 1947.'),
      q('The Magna Carta was sealed in 1215 by which English king?', ['Henry VIII', 'Richard I', 'John', 'Edward I'], 2, 'Barons forced King John to accept limits on royal power.'),
      q('Which people developed cuneiform, one of the earliest writing systems?', ['Egyptians', 'Sumerians', 'Phoenicians', 'Greeks'], 1, 'The Sumerians of Mesopotamia pressed wedge shapes into clay tablets.'),
      q('Which country was the birthplace of the Industrial Revolution?', ['Great Britain', 'Germany', 'United States', 'France'], 0, 'Mechanized textile production and steam power took off in 18th-century Britain.'),
      q('Which treaty formally ended World War I with Germany in 1919?', ['Treaty of Paris', 'Treaty of Tordesillas', 'Peace of Westphalia', 'Treaty of Versailles'], 3, 'The Treaty of Versailles was signed on 28 June 1919.'),
      q('Who became the first emperor of a unified China in 221 BCE?', ['Kublai Khan', 'Sun Yat-sen', 'Qin Shi Huang', 'Emperor Wu of Han'], 2, 'Qin Shi Huang unified the warring states and founded the Qin dynasty.'),
    ],
  },
  {
    id: 'chemistry', title: 'Chemistry Basics', description: 'Atoms, bonds and reactions.',
    questions: [
      q('What is the chemical symbol for sodium?', ['So', 'S', 'Na', 'Sd'], 2, 'Na comes from the Latin name natrium.'),
      q('The atomic number of an element equals its number of what?', ['Protons', 'Neutrons', 'Electron shells', 'Isotopes'], 0, 'Atomic number is the count of protons in the nucleus.'),
      q('What is the pH of pure water at 25 degrees Celsius?', ['0', '5', '14', '7'], 3, 'A pH of 7 is neutral.'),
      q('Which gas makes up most of Earth\'s atmosphere?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Argon'], 1, 'Nitrogen is about 78 percent of dry air.'),
      q('What is the chemical formula of table salt?', ['KCl', 'NaCl', 'NaOH', 'CaCl2'], 1, 'Table salt is sodium chloride.'),
      q('Which group of the periodic table contains the noble gases?', ['Group 1', 'Group 2', 'Group 17', 'Group 18'], 3, 'Group 18 elements have full outer electron shells.'),
      q('Which subatomic particle carries a negative charge?', ['Electron', 'Proton', 'Neutron', 'Positron'], 0, 'Electrons are negatively charged; protons are positive.'),
      q('How is an ionic bond formed?', ['By sharing electron pairs', 'By sharing protons', 'By transferring electrons between atoms', 'By merging nuclei'], 2, 'One atom gives electrons to another, creating oppositely charged ions.'),
      q('Approximately how many particles are in one mole of a substance?', ['3.0 x 10^8', '6.02 x 10^23', '1.6 x 10^-19', '9.8 x 10^1'], 1, 'Avogadro\'s number is about 6.022 x 10^23.'),
      q('What color does an acid turn blue litmus paper?', ['Red', 'Green', 'Yellow', 'Colorless'], 0, 'Acids turn blue litmus red.'),
      q('Which element is the most abundant in the universe?', ['Oxygen', 'Carbon', 'Helium', 'Hydrogen'], 3, 'Hydrogen makes up roughly three quarters of ordinary matter.'),
      q('What do we call a reaction that releases heat to its surroundings?', ['Endothermic', 'Isothermal', 'Exothermic', 'Catalytic'], 2, 'Exothermic reactions give off energy as heat.'),
    ],
  },
];

/**
 * Turns a pack into ready-to-add cards. Choices are shuffled again so positions are not memorizable.
 * `skipPrompts` holds normalized prompts already in the deck, so adding a pack twice never duplicates.
 */
export function packToCards(
  pack: SamplePack, deckId: string, today: Day, makeId: () => string,
  rand: () => number = Math.random, skipPrompts: ReadonlySet<string> = new Set(),
): Card[] {
  return pack.questions
    .filter((x) => !skipPrompts.has(normalize(x.prompt)))
    .map((x) => toCard(shuffleChoices(x, rand), deckId, makeId(), today));
}
