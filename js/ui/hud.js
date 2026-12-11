// hud.js – the texts and bars on top of the game.
const $ = (id) => document.getElementById(id);

let bannerTimer = 0;
export const hud = {
  show(on) { $('hud').classList.toggle('hidden', !on); },
  counts(runners, tungs) {
    $('nRunners').textContent = runners;
    $('nTungs').textContent = tungs;
  },
  storm(text) { $('stormInfo').textContent = text; },
  stamina(v) { $('staminaFill').style.width = Math.round(v * 100) + '%'; },
  stormTint(on) { $('stormTint').classList.toggle('on', on); },
  // A message on the right side that goes away after a while
  feed(text) {
    const f = $('feed');
    const d = document.createElement('div');
    d.textContent = text;
    f.prepend(d);
    while (f.children.length > 5) f.lastChild.remove();
    setTimeout(() => d.remove(), 6000);
  },
  clearFeed() { $('feed').innerHTML = ''; },
  // Big text in the middle of the screen
  banner(big, small = '', seconds = 3) {
    $('bannerBig').textContent = big;
    $('bannerSmall').textContent = small;
    $('banner').classList.add('show');
    clearTimeout(bannerTimer);
    if (seconds > 0) bannerTimer = setTimeout(() => $('banner').classList.remove('show'), seconds * 1000);
  },
  hideBanner() { $('banner').classList.remove('show'); },
  // which buttons can be seen: 'bus', 'air', 'ground'
  mode(m) {
    $('btnDrop').classList.toggle('hidden', m !== 'bus');
    $('btnJump').classList.toggle('hidden', m !== 'ground');
    $('btnSprint').classList.toggle('hidden', m !== 'ground');
    $('stamina').classList.toggle('hidden', m !== 'ground');
  },
};
