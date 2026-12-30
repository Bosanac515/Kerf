/* Settings you may want to change. */
// true on phones and tablets (a finger is the main pointer), false on computers, including touchscreen laptops
window.KERF_TOUCH = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
window.KERF_CONFIG = {
  // Address of the leaderboard server. Set it to '' to play without online scores.
  // How it is set up: server/README.md
  leaderboard: 'https://kerf-leaderboard.hello-fd6.workers.dev',
};
