---
name: api-zod duplicate export fix
description: lib/api-zod has a duplicate export that breaks tsc --build
---

`lib/api-zod/src/index.ts` must only re-export from `./generated/api` (Zod schemas). Do NOT also re-export `./generated/types` — both generate a symbol named `GetRelatedVideosParams` (one is a `const` Zod object, one is a TypeScript type), causing TS2308 ambiguity.

**Why:** Orval generates both a Zod schema file and TypeScript interface files from the same OpenAPI spec, giving the same names to both. TypeScript cannot merge a `const` and a `type` with the same name from two separate re-exports.

**How to apply:** Keep `index.ts` as `export * from "./generated/api";` only. Types are accessible through `@workspace/api-client-react` which already has full TypeScript type declarations from Orval.
