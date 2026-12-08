# Frontend

The Angular 22 app (`ng serve`, port 4400) with one route per doc page and a chrome-free `<route>/demo` for each,
plus the Copilot Runtime it talks to (`server.ts`, port 8640; the Angular quickstart shows no runtime server, so it
is marked HARNESS). `auth-runtime.ts` is the Authentication page's runtime. `doc-verbatim/` holds doc snippets kept
as published that do not compile, outside `src/` so the other pages still build.

## Run

```bash
npm install
npm run dev        # runtime (8640) + ng serve (4400), via concurrently
```

Or separately: `npm run runtime` and `npm start`. The agent server (`../backend`, port 8641) must be up too;
`bash ../start-all.sh` starts everything.

## Generated files

`prestart` and `prebuild` run `gen:sources`, which reads the real implementation files off disk into
`src/app/lib/generated-sources.ts`, so a doc route renders byte-identical code rather than a re-typed copy.
`VERSIONS.md` (what the declared ranges resolved to) is written by `../autorecorder/scripts/write-versions.mjs`
and is not committed.
