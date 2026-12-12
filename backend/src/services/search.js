// Product search: Hindi (Devanagari), Hinglish, English, typos and partial typing.
// Catalog is small, so ranking is done in memory (no Atlas Search / Elasticsearch needed).

// Each row = one thing, every way people type it. Add new names here.
export const SYNONYMS = [
  ['apple', 'seb', 'saib', 'sev', 'सेब', 'सेव'],
  ['mango', 'aam', 'आम'],
  ['banana', 'kela', 'केला', 'केले'],
  ['orange', 'santra', 'santara', 'narangi', 'संतरा', 'नारंगी'],
  ['mosambi', 'musambi', 'sweet lime', 'मौसंबी', 'मोसंबी'],
  ['grapes', 'angoor', 'angur', 'अंगूर'],
  ['pomegranate', 'anar', 'अनार'],
  ['papaya', 'papita', 'पपीता'],
  ['guava', 'amrud', 'amrood', 'अमरूद'],
  ['watermelon', 'tarbooz', 'tarbuj', 'तरबूज'],
  ['muskmelon', 'kharbuja', 'kharbooja', 'खरबूजा'],
  ['pear', 'nashpati', 'naashpati', 'नाशपाती'],
  ['plum', 'aloo bukhara', 'alubukhara', 'आलू बुखारा', 'आलूबुखारा'],
  ['peach', 'aadu', 'aaru', 'आड़ू'],
  ['apricot', 'khubani', 'khumani', 'खुबानी', 'खुमानी'],
  ['cherry', 'cherries', 'चेरी'],
  ['strawberry', 'स्ट्रॉबेरी'],
  ['kiwi', 'कीवी'],
  ['pineapple', 'ananas', 'अनानास'],
  ['litchi', 'lychee', 'leechi', 'लीची'],
  ['coconut', 'nariyal', 'नारियल'],
  ['lemon', 'nimbu', 'neembu', 'नींबू', 'निम्बू'],
  ['chikoo', 'chiku', 'sapota', 'चीकू'],
  ['custard apple', 'sitaphal', 'sharifa', 'सीताफल', 'शरीफा'],
  ['potato', 'aloo', 'alu', 'आलू'],
  ['onion', 'pyaz', 'pyaaz', 'pyaj', 'kanda', 'प्याज', 'प्याज़'],
  ['tomato', 'tamatar', 'टमाटर'],
  ['cauliflower', 'phool gobhi', 'phool gobi', 'gobhi', 'gobi', 'फूलगोभी', 'फूल गोभी', 'गोभी'],
  ['cabbage', 'patta gobhi', 'patta gobi', 'band gobhi', 'पत्ता गोभी', 'पत्तागोभी', 'बंद गोभी'],
  ['brinjal', 'baingan', 'baigan', 'eggplant', 'बैंगन'],
  ['lady finger', 'ladyfinger', 'okra', 'bhindi', 'भिंडी'],
  ['carrot', 'gajar', 'गाजर'],
  ['radish', 'mooli', 'muli', 'मूली'],
  ['beetroot', 'chukandar', 'चुकंदर'],
  ['cucumber', 'kheera', 'khira', 'खीरा'],
  ['bottle gourd', 'lauki', 'loki', 'ghiya', 'लौकी', 'घीया'],
  ['bitter gourd', 'karela', 'करेला'],
  ['ridge gourd', 'torai', 'turai', 'tori', 'तोरई', 'तोरी'],
  ['pumpkin', 'kaddu', 'कद्दू'],
  ['spinach', 'palak', 'पालक'],
  ['coriander', 'dhania', 'dhaniya', 'धनिया'],
  ['mint', 'pudina', 'पुदीना'],
  ['fenugreek', 'methi', 'मेथी'],
  ['mustard leaves', 'sarson', 'सरसों'],
  ['green chilli', 'chilli', 'chili', 'mirch', 'mirchi', 'hari mirch', 'मिर्च', 'हरी मिर्च'],
  ['capsicum', 'shimla mirch', 'bell pepper', 'शिमला मिर्च'],
  ['ginger', 'adrak', 'अदरक'],
  ['garlic', 'lehsun', 'lahsun', 'लहसुन'],
  ['green peas', 'peas', 'matar', 'mutter', 'मटर'],
  ['beans', 'french beans', 'fali', 'phali', 'बीन्स', 'फली'],
  ['broccoli', 'ब्रोकली', 'ब्रोकोली'],
  ['mushroom', 'khumb', 'मशरूम', 'खुम्ब'],
  ['sweet potato', 'shakarkand', 'शकरकंद'],
  ['corn', 'bhutta', 'makka', 'भुट्टा', 'मक्का'],
  ['jackfruit', 'kathal', 'कटहल'],
  ['amla', 'gooseberry', 'आंवला', 'आँवला'],
  ['fruits', 'fruit', 'fal', 'phal', 'फल'],
  ['vegetables', 'vegetable', 'sabji', 'sabzi', 'subzi', 'सब्जी', 'सब्ज़ी', 'सब्जियां'],
  ['dry fruits', 'mewa', 'मेवा', 'ड्राई फ्रूट'],
  ['walnut', 'akhrot', 'अखरोट'],
  ['almond', 'badam', 'बादाम'],
];

const DEVANAGARI = /[ऀ-ॿ]/;

export const normalize = (s) => String(s || '')
  .normalize('NFD').replace(/़/g, '').normalize('NFC') // drop nukta: प्याज़ = प्याज
  .replace(/ँ/g, 'ं') // chandrabindu = anusvara: आँवला = आंवला
  .toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
  .trim()
  .slice(0, 80);

const CONSONANTS = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l' };
const VOWELS = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri', ऑ: 'o' };
const MATRAS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o' };

// Rough Devanagari → Latin, so words missing from SYNONYMS still match English names
export function transliterate(word) {
  const chars = [...word];
  let out = '';
  chars.forEach((c, i) => {
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      const next = chars[i + 1];
      if (next && !MATRAS[next] && next !== '्') out += 'a';
    } else out += VOWELS[c] || MATRAS[c] || (c === 'ं' ? 'n' : /[a-z0-9]/.test(c) ? c : '');
  });
  return out;
}

// Consonant skeleton: "brokali" and "broccoli" give the same key
export function phonetic(word) {
  const w = word.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/ck|c(?!h)|q/g, 'k').replace(/(.)\1+/g, '$1');
  return w[0] + w.slice(1).replace(/[aeiouy]/g, '');
}

// Damerau-Levenshtein, stops early once the limit is crossed
export function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      row[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}
const allowedTypos = (w) => (w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0);

const GROUPS = SYNONYMS.map((g) => g.map(normalize));

// Alternatives for one query unit (word or phrase). loose = typos/sound-alike allowed
function expand(text) {
  const alts = new Map();
  const add = (t, weight, loose = false) => {
    const old = alts.get(t);
    if (!old || old.weight < weight) alts.set(t, { text: t, weight, loose });
  };
  add(text, 1, true);
  if (DEVANAGARI.test(text)) add(text.split(' ').map(transliterate).join(' '), 0.9, true);

  const addGroup = (group, weight) => group.forEach((t) => add(t, weight));
  const exact = GROUPS.filter((g) => g.includes(text));
  if (exact.length) exact.forEach((g) => addGroup(g, 0.95));
  else {
    // still typing ("से" → सेब) or a typo ("tamatr")
    const min = DEVANAGARI.test(text) ? 2 : 3;
    for (const g of GROUPS) {
      if (text.length >= min && g.some((t) => t.startsWith(text))) addGroup(g, 0.7);
      else if (g.some((t) => allowedTypos(text) && t.length >= 4 && distance(text, t, allowedTypos(text)) <= allowedTypos(text))) addGroup(g, 0.55);
    }
  }
  return [...alts.values()];
}

// "shimla mirch" must stay one unit, "red apple" becomes two
export function parseQuery(q) {
  const words = normalize(q).split(' ').filter(Boolean).slice(0, 6);
  const units = [];
  for (let i = 0; i < words.length;) {
    let size = 1;
    for (let n = Math.min(3, words.length - i); n > 1; n--) {
      const phrase = words.slice(i, i + n).join(' ');
      if (GROUPS.some((g) => g.includes(phrase))) { size = n; break; }
    }
    units.push(expand(words.slice(i, i + size).join(' ')));
    i += size;
  }
  return units;
}

function wordScore(word, tokens, loose) {
  let best = 0;
  for (const t of tokens) {
    if (t === word) return 1;
    if (word.length >= 2 && t.startsWith(word)) best = Math.max(best, 0.8);
    else if (loose && allowedTypos(word)) {
      if (distance(word, t, allowedTypos(word)) <= allowedTypos(word)) best = Math.max(best, 0.6);
      else if (!DEVANAGARI.test(word) && phonetic(word).length >= 3 && phonetic(word) === phonetic(t)) best = Math.max(best, 0.5);
    }
  }
  return best;
}

function unitScore(alts, doc) {
  let best = 0;
  for (const { text, weight, loose } of alts) {
    const words = text.split(' ').filter(Boolean);
    if (!words.length) continue;
    for (const [tokens, fieldWeight] of [[doc.name, 10], [doc.tags, 6], [doc.other, 2]]) {
      const score = Math.min(...words.map((w) => wordScore(w, tokens, loose)));
      best = Math.max(best, score * weight * fieldWeight);
    }
  }
  return best;
}

const tokens = (s) => normalize(s).split(' ').filter(Boolean);

export const toDoc = (p) => ({
  id: String(p._id),
  name: tokens(p.name),
  tags: [...(p.tags || []), ...(p.badges || [])].flatMap(tokens), // "imported", "new arrival" also work
  other: tokens(`${p.shortDescription || ''} ${p.category?.name || ''}`),
});

// All words must match. If nothing does, fall back to "any word"
export function rank(q, docs) {
  const units = parseQuery(q);
  if (!units.length) return [];
  const scored = docs.map((d) => {
    const scores = units.map((u) => unitScore(u, d));
    const hits = scores.filter(Boolean).length;
    const starts = d.name.join(' ').startsWith(normalize(q)) ? 5 : 0;
    return { id: d.id, hits, score: scores.reduce((a, b) => a + b, 0) + starts };
  });
  let found = scored.filter((s) => s.hits === units.length);
  if (!found.length) found = scored.filter((s) => s.hits);
  return found.sort((a, b) => b.score - a.score);
}
