const WORD_BANK = [
  'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog',
  'bright', 'light', 'keyboard', 'typing', 'practice', 'focus',
  'speed', 'accuracy', 'skill', 'learn', 'create', 'build', 'future',
  'small', 'world', 'great', 'simple', 'power', 'music', 'time',
  'space', 'dream', 'challenge', 'improve', 'develop', 'think',
  'random', 'words', 'every', 'moment', 'computer', 'screen',
  'design', 'code', 'system', 'program', 'change', 'explore',
  'steady', 'progress', 'rhythm', 'effort', 'curious'
];

function hashSeed(value) {
  let hash = 2166136261;
  for (let i = 0; i < String(value).length; i++) {
    hash ^= String(value).charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTextGenerator(seed = null) {
  const random = seed === null
    ? Math.random
    : mulberry32(hashSeed(seed));

  return {
    next(wordCount = 100) {
      const words = [];
      for (let i = 0; i < wordCount; i++) {
        words.push(WORD_BANK[Math.floor(random() * WORD_BANK.length)]);
      }
      return words.join(' ');
    }
  };
}

export function generateTextChunk(wordCount = 100) {
  return createTextGenerator().next(wordCount);
}

export function createSeededTextGenerator(seed) {
  return createTextGenerator(seed);
}
