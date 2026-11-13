# Integrations

One folder per outside service. Each has three files:

- `adapter.ts`: the interface the app uses, and `pick()` which returns the real or the fake one.
- `real.ts`: the calls to the outside service. Loaded by dynamic `import()` only when used.
- `fake.ts`: fixtures for local runs and CI (`DATA_MODE=fake`). Never loaded in production: `env.dataMode` answers `live` there whatever the variable says.

Nothing outside the folder imports `real.ts` or `fake.ts`.
