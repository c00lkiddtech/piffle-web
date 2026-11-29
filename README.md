# Piffle Web

A web port of Piffle (by Hipster Whale) built with a custom JS/Canvas 2D engine.  
Port by **c00lkiddtech**.

## Setup

1. Obtain `com.hipsterwhale.piffle-*.ipa` and place it on your Desktop.
2. Unzip the IPA (rename to `.zip`, extract) to get `Payload/Piffle.app/`.
3. Run the extractor:
   ```bash
   ./tools/build.sh /path/to/Payload/Piffle.app
   ```
   This populates `web/gamedata/` with real textures, audio, and level data.
4. Serve the game:
   ```bash
   npm run dev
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
  gamedata/           populated by build.sh (gitignored)
    textures/
    audio/
    text/
tools/
  extract.py          UnityPy asset extractor
  build.sh            venv + extractor runner
```
