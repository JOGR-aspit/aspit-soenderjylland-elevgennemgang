# Project Wiki

This directory holds durable project knowledge. Keep one document as the owner of each fact and link to it instead of maintaining competing copies. Temporary investigation notes belong outside the wiki and should not be treated as project truth.

## Document map

- [Ideas](IDEAS.md) holds exploratory directions, possible features, questions, and loose plans. Its contents are not accepted scope or commitments.
- [Product concept](CONCEPT.md) owns accepted product purpose, intended users, principles, and boundaries.
- [Product requirements](PRD.md) owns product-level goals, success metrics, user journeys, functional and non-functional requirements, and release criteria.
- [Architecture](ARCHITECTURE.md) owns the intended shape of the system, the rules code must follow, the reasons behind decisions, and the known gaps between that intent and the code.
- [Design system](DESIGN.md) owns visual language, tokens, and UI conventions.
- [Planned work](TODO.md) owns committed or imminent work, and lists architecture changes proposed during a build until they are decided.
- [Backlog](BACKLOG.md) owns accepted but unscheduled work.
- [Feature specs](features/README.md) own the detailed requirements of individual features.

Ideas, planned work, and the backlog are git-ignored planning notes, so their links work only in the main checkout. Every other document is tracked in git.

## Documentation lifecycle

1. Explore unformed direction in `IDEAS.md`. Distill accepted product purpose and boundaries into `CONCEPT.md`; move only deferred or committed work to `BACKLOG.md` or `TODO.md`.
2. Translate the concept into testable requirements in `PRD.md` before planning a release.
3. Create a feature spec in `features/` before building a new feature or changing what an existing one does, and link it from the functional requirements it covers in `PRD.md`. The [format](features/README.md) also says which work needs no spec.
4. When work changes something a document owns, bring that document up to date as part of the work, as the project's `AGENTS.md` describes.

## Source of truth

Code, tests, and configuration show what the product does now. The documents here say what it is meant to do and how it is meant to be built, so a difference between the two does not mean that the document is wrong:

- **`ARCHITECTURE.md`:** the Architecture section of the project's `AGENTS.md` says whether the code or the document changes.
- **Feature specs, `PRD.md` and `DESIGN.md`:** change the code, unless the document is the one that is wrong. Then correct `DESIGN.md` yourself and propose the edit to `PRD.md`. For a feature spec, the project's `AGENTS.md` says what you correct yourself and when to ask the user.

Treat proposals and plans as intent, not as proof that a behavior has shipped.
