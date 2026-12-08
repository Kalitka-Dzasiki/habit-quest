# Habit Quest

A gamified habit tracker inspired by Habitica. Good habits, daily tasks and to-dos earn XP and gold and damage a boss. Skipping dailies costs health.

**Live demo:** https://kalitka-dzasiki.github.io/habit-quest/

![Habit Quest screenshot](docs/screenshot.png)

## Features

- **Habits** with + / − buttons: reward good habits, track bad ones
- **Dailies** that reset at midnight, with streaks and a penalty for missed tasks
- **To-dos** for one-off tasks
- **Rewards shop**: spend gold on your own rewards, a sword, a shield or health potions
- **Boss quest**: 10 bosses per chapter, each cycle 1.5x stronger
- Levels, XP curve, 5-week activity heatmap and a quest log
- Responsive layout (tabs on mobile), keyboard accessible, `prefers-reduced-motion` support
- Data is stored locally in the browser (`localStorage`), no account and no server

## Tech

- Plain HTML, CSS and JavaScript, no framework, no build step
- Pixel sprites drawn on `<canvas>` from 12×12 grids
- Hosted on GitHub Pages

## Run locally

```bash
git clone https://github.com/Kalitka-Dzasiki/habit-quest.git
cd habit-quest
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly in a browser also works.

## Project structure

```
index.html   page markup
style.css    styles
app.js       game logic, rendering, storage
docs/        screenshot
```

## Roadmap

- [ ] Export / import progress as JSON
- [ ] Telegram Mini App version
- [ ] Docker image with nginx for self-hosting
- [ ] Quiz mode: AI-generated questions as boss battles

## License

MIT
