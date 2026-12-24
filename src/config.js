// The game's name. Change it here and it changes everywhere in the game.
// (Also change the <title> in index.html, which shows while the page loads.)
export const TITLE = 'NTU Explorer';

export const HERO = 'Orbie';                  // the player's name, after the golden orb-weavers in NTU's forests

export const START = 'north-spine-plaza';   // where the player begins (an id from data/places.json)
export const FIRST_ROUTE = 'the-hive';      // the first guided route

export const WALK_SPEED = 5.5;              // metres per second in the game
export const RUN_SPEED = 10;
export const SWING_SPEED = 25;             // swinging on silk
export const BUS_SPEED = 15;
export const BUS_EVERY = 75;                // seconds between buses on a route (real ones: 5 to 13 minutes in term)
export const REAL_WALK_SPEED = 1.3;         // used for the "real walk" estimate

// Phones and tablets get lighter graphics, to stay smooth and save battery.
export const PHONE = matchMedia('(pointer: coarse)').matches;
