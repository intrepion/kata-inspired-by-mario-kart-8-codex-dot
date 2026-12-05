# Sunset Circuit extended coverage

Install the existing locked tools and their pinned headless browser:

```sh
npm --prefix coverage-tools ci
npm --prefix coverage-tools exec -- playwright install chromium --only-shell
node .github/test-fixtures/sunset-circuit/report.cjs
```

This opt-in command runs the additional assertions against the shipped game in
the existing simulation fixture, then reports combined Istanbul coverage for
`game.ts` using the same tests and the existing Chromium smoke against a
loopback HTTP server. Set `COVERAGE_OUTPUT` to save the machine-readable report
outside the repository. The coverage job on GitHub still runs its unextended
suite. Simulated focus, touch and audio scheduling checks do not measure
physical controls, rendered pixels or audible playback.
