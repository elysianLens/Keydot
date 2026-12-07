const adjectives = [
  'Neon',
  'Cosmic',
  'Rapid',
  'Turbo',
  'Pixel',
  'Frosty',
  'Electric',
  'Shadow',
  'Mighty',
  'Lunar'
];

const nouns = [
  'Falcon',
  'Penguin',
  'Racer',
  'Ninja',
  'Tiger',
  'Phoenix',
  'Wolf',
  'Comet',
  'Panda',
  'Dragon'
];

export function generateRandomName() {
  const randomAdjective =
    adjectives[Math.floor(Math.random() * adjectives.length)];

  const randomNoun =
    nouns[Math.floor(Math.random() * nouns.length)];

  return randomAdjective + randomNoun;
}