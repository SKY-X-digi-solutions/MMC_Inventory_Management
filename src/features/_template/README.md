# Feature Module Starter Template

Every feature slice inside `src/features/<module-name>/` follows this exact file contract:

- `<module>.schema.ts` — Canonical TypeScript interfaces + field validation & normalizers
- `<module>.repo.ts` — Only file calling `FirestoreHelper` / DB persistence
- `<module>.service.ts` — Pure calculations, grouping & parsing rules
- `use<Module>.ts` — Client state hook managing loading, filters & actions
- `components/*.tsx` — Focused React UI components (`<= 300 lines` each, zero direct DB calls)
- `index.ts` — Public exports for `(protected)` routes & sibling features

