# Flappy Template

A drop-in, brandable Flappy-Bird-style game. Pure HTML/CSS/JS — no build step, no dependencies. Open `index.html` in a browser and it runs.

## Run it locally

Easiest way:

```sh
cd flappy-template
python3 -m http.server 8000
# then open http://localhost:8000
```

Or just double-click `index.html` (some browsers will limit `localStorage` from `file://`, so the local server is preferable).

## Deploy it

Drop the folder onto [vercel.com/new](https://vercel.com/new), or use the Vercel CLI:

```sh
cd flappy-template
vercel deploy --prod
```

It's a static site so it works anywhere — Netlify, GitHub Pages, S3, Cloudflare Pages, etc.

## Re-brand it

Everything brandable lives in the `CONFIG` block at the top of `game.js`. No need to read the rest of the file.

```js
const CONFIG = {
  // Text
  titleLine1: 'FLAPPY',
  titleLine2: 'GAME',
  startPrompt: 'tap to start',
  retryPrompt: 'tap to retry',
  deathHeadline: 'GAME OVER',
  ...

  // Colours
  bgTop: '#1c2533',
  bgBottom: '#4a6080',
  charFill: '#f59e0b',
  obstacleFill1: '#34d399',
  ...

  // Tuning
  gravity: 0.42,
  flapVelocity: -7.2,
  startSpeed: 2.2,
  startGap: 220,
  easyUntilScore: 15,
  rampPeakScore: 50,
  ...
};
```

### Common changes

- **Rename the game**: `titleLine1` + `titleLine2`. Change the `<title>` in `index.html` and the `storageKey` (so high scores don't collide with other versions).
- **Re-skin**: change the colour values (`bgTop`, `charFill`, `obstacleFill1`, etc).
- **Replace the character with an image**: in `game.js`, in `drawCharacter()`, swap the `ctx.ellipse(...)` call for `ctx.drawImage(myImg, -CONFIG.charWidth/2, -CONFIG.charHeight/2, CONFIG.charWidth, CONFIG.charHeight)`. Load `myImg` at the top:
  ```js
  const myImg = new Image();
  myImg.src = 'character.png';
  ```
- **Make it harder / easier**: `gravity`, `flapVelocity`, `startGap`, `peakGap`, `startSpeed`, `peakSpeed`.
- **Tune the difficulty ramp**: `easyUntilScore` (score below which difficulty is 0) and `rampPeakScore` (score where it caps).
- **Bias gaps to extremes**: `extremeBias` — 0 = uniform, higher = harder placement at high scores.

## File layout

```
flappy-template/
├── index.html      # canvas + script tag, nothing fancy
├── style.css       # centres the canvas, locks scroll
├── game.js         # all the game logic. CONFIG at the top.
└── README.md
```

## Mechanics

- Tap / click / Space / ArrowUp to flap.
- Pass through gaps to score.
- Hitting an obstacle, the ground, or the ceiling = game over.
- Difficulty ramps after `easyUntilScore`: speed increases, gap shrinks, and gap placement biases toward the top/bottom of the screen.
- A short cooldown on the death screen (configurable via `deathCooldownMs`) prevents accidentally dismissing it mid-flap.
- Best score is saved to `localStorage` under `storageKey`.

## License

Do whatever you like with it.
