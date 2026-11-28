export const PROMPTS: readonly string[] = [
  'a cat doing its taxes',
  'a horse riding a bicycle',
  'a shark at a job interview',
  'your fridge at 3am',
  'a giraffe in a tiny car',
  'a snowman on vacation',
  'a dog walking a human',
  'a pizza who is in love',
  'a frog wearing a tuxedo',
  'an octopus playing drums',
  'a dinosaur trying to floss',
  'a penguin in a sauna',
  'a toaster having a nightmare',
  'a raccoon robbing a vending machine',
  'a snail winning a marathon',
  'a pigeon running for mayor',
  'a banana lifting weights',
  'an alien ordering drive-thru',
  'a ghost afraid of the dark',
  'a duck driving a forklift',
  'a llama on a skateboard',
  'a crab holding two scissors',
  'a sleepy owl drinking espresso',
  'a cactus trying to hug',
  'a turtle with rocket boosters',
  'a bear at a tea party',
  'a wizard who lost his glasses',
  'a flamingo balancing on a unicycle',
  'a hamster piloting a mech',
  'a seagull stealing french fries',
  'a knight fighting a roomba',
  'a mermaid in a bathtub',
  'a skeleton at the dentist',
  'a squirrel hoarding gold coins',
  'a cow jumping over a minivan',
  'a potato watching TV',
  'a lobster at a nail salon',
  'a kangaroo with groceries in its pouch',
  'a vampire eating garlic bread',
  'a bee carrying a giant suitcase',
  'a robot walking a goldfish',
  'a moose stuck in a hammock',
  'a broccoli lifting a dumbbell',
  'a pirate with a rubber duck',
  'a sloth late for the bus',
  'a yeti blowing dry its hair',
  'an astronaut walking a pug',
  'a taco running away',
  'a hedgehog at a balloon shop',
  'a ninja tripping over a cat',
  'a crocodile brushing its teeth',
  'a jellyfish wearing sunglasses',
  'a goat eating a diploma',
  'a donut meditating',
  'a chef chased by a lobster',
  'a sheep getting a mohawk',
  'a crow hoarding shiny spoons',
  'a walrus in a tiny kayak',
  'a superhero doing laundry',
  'a mushroom with an umbrella',
  'a pug in a business suit',
  'a cloud sneezing rain',
  'a pelican carrying a bicycle',
  'a detective magnifying a cookie',
  'a monkey trying to use chopsticks',
  'a whale in a kiddie pool',
  'a frog on a tiny throne',
  'a grumpy teacup',
  'a goose stealing a traffic cone',
  'a snowman in a microwave',
  'an elephant hiding behind a lamp',
  'a sleepy moon wearing pajamas',
  'a pineapple on a surfboard',
  'a badger baking cupcakes',
  'a pigeon on a Zoom call',
  'a dragon roasting a marshmallow',
  'a crab playing the piano',
  'a caterpillar wearing 12 sneakers',
  'a koala hugging a traffic sign',
  'a hotdog in a trench coat',
  'a witch on a vacuum cleaner',
  'a chicken crossing a tightrope',
  'a giraffe wearing a turtleneck',
  'a bear stuck in a lawn chair',
  'a vampire getting a sunburn',
  'a sleepy volcano',
  'a shrimp lifting a barbell',
  'a cat DJing at a club',
  'a tortoise on roller skates',
  'a friendly monster baking bread',
];

const EPOCH_UTC_MS = Date.UTC(2026, 10, 30); // 2026-11-30 00:00:00 UTC (Day 1)
const MS_PER_DAY = 86_400_000;

export type DayInfo = {
  dateStr: string;
  yesterdayStr: string;
  day: number;
  dayIndex: number;
  prompt: string;
};

export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getDayInfo(now: Date = new Date()): DayInfo {
  const utcMidnightMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const dateStr = formatUtcDate(new Date(utcMidnightMs));
  const yesterdayStr = formatUtcDate(new Date(utcMidnightMs - MS_PER_DAY));
  const dayIndex = Math.floor((utcMidnightMs - EPOCH_UTC_MS) / MS_PER_DAY) + 1;
  const day = Math.max(1, dayIndex);
  const idx = ((dayIndex % PROMPTS.length) + PROMPTS.length) % PROMPTS.length;
  const prompt = PROMPTS[idx] ?? 'a cat doing its taxes';

  return {
    dateStr,
    yesterdayStr,
    day,
    dayIndex,
    prompt,
  };
}
