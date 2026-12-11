// config.js – all the numbers of the game in one place.
// Change a number, save, and reload the page to try it.

export const CFG = {
  // ----- the world -----
  PLAY_R: 380,          // how far from the middle you can run (meters)
  WORLD_SIZE: 1400,     // the whole ground, mountains included
  SEED: 7,              // a different number makes a different world

  // ----- players -----
  RUNNERS: 20,          // all runners at the start, you included
  TUNGS_START: 3,       // how many Tung-Tungs come out of the ground
  GRACE: 15,            // seconds to run and hide before they come

  // ----- speeds (meters per second) -----
  WALK: 4.6,            // normal running
  SPRINT: 7.6,          // fast running (uses stamina)
  TUNG_SPEED: 5.5,      // how fast a Tung-Tung walks at first
  TUNG_SPEED_PER_MIN: 0.3, // a Tung-Tung gets this much faster every minute
  TUNG_MAX: 7.0,        // ...but never faster than this
  TUNG_LUNGE: 7.3,      // a Tung-Tung's speed when it is very close
  PLAYER_TUNG_SPEED: 6.8, // how fast YOU walk when you are a Tung-Tung
  STAMINA_TIME: 6,      // seconds of fast running when stamina is full
  STAMINA_REFILL: 8,    // seconds to fill stamina from empty
  CATCH_DIST: 1.15,     // how close a Tung-Tung must be to catch you
  JUMP_V: 6.5,          // how high you jump
  GRAVITY: 18,

  // ----- the storm: it shrinks so every game ends -----
  STORM_START_R: 420,
  STORM: [              // wait = seconds before shrinking, shrink = seconds it shrinks, r = new size
    { wait: 40, shrink: 35, r: 250 },
    { wait: 35, shrink: 30, r: 150 },
    { wait: 30, shrink: 30, r: 85 },
    { wait: 30, shrink: 25, r: 40 },
    { wait: 25, shrink: 25, r: 12 },
  ],
  STORM_SLOW: 0.6,      // in the storm you run this much slower

  // ----- the drum bus -----
  BUS_HEIGHT: 130,
  BUS_SPEED: 26,
  GLIDE_OPEN: 45,       // the glider opens this high above the ground
};
