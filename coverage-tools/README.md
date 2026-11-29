# Sunset Circuit authored coverage

This report expects the race regression additions in tests/smoke.cjs. To run it on
a fresh development or GitHub Actions machine with Node 24 and dependencies already approved:

```sh
npm ci
npm --prefix coverage-tools ci
cd coverage-tools
npx --no-install playwright install chromium --only-shell
cd ..
npm --prefix coverage-tools run coverage
```

On Linux CI the Playwright browser provision step can include --with-deps. A previously
installed matching browser can instead be selected with PLAYWRIGHT_BROWSERS_PATH.

The report measures the complete authored game.ts source before transpilation. It checks the
committed game.js matches the compiler output but does not count emitted JS or vendored Three
again. Runtime remains untouched. It merges real Chromium over an ephemeral loopback server
(software WebGL2 and the Web Audio API) with the repository's original simulation fixture and
its race regressions. The simulation uses platform doubles for graphics and sound, and no
physical graphics adapter or audio device is verified. Rival events can make the hit counts vary.

Coverage is report-only. The 85% line and 80% branch targets are informational. A failed assertion,
build, browser or coverage collection still fails the command. Set COVERAGE_OUTPUT to save
the raw map and summary JSON outside the tracked tree. GitHub Actions receives a Markdown
job summary without needing any upload action.
