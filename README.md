# Piffle Web

A web port of [Piffle](https://apps.apple.com/app/piffle/id1094912377) by Hipster Whale, built with a custom JS/Canvas 2D engine.  
Port by **c00lkiddtech**.

## Play

Just serve the `web/` folder — no build step needed.

```bash
npx serve web
```

Then open http://localhost:3000

Or with Python:

```bash
cd web && python3 -m http.server 8080
```

Then open http://localhost:8080

## Structure

```
web/
  index.html          entry point
  src/
    main.js           boot + game loop
    engine/
      math.js         vector math + collision
      assets.js       image/audio loading
      render.js       Canvas 2D renderer
    game/
      levels.js       levelBake parser + LevelDB
      physics.js      ball physics
      game.js         game state machine
      ui.js           menu / level select screens
  gamedata/
    textures/         extracted game textures
    text/             levelBake level data (500+ levels)
```

## Credits

Original game by [Hipster Whale](https://hipsterwhale.com). All assets are property of their respective owners.
