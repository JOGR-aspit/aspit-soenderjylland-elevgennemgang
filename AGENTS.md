# Core Guidelines
You are building a tool for AspIT Sønderjylland staff to run and record "elevgennemgange" (student welfare reviews), along with reviewing historical trends for a given student or the student body.

Always build code cleanly, modularly, and with proper architecture and separation of concerns, so the codebase reads as if one developer wrote all of it: the same kind of problem is solved with the same pattern everywhere. Never simply bolt on a feature just because I asked for it; the Architecture section below says what to do when a feature does not fit. Always keep `.wiki/ARCHITECTURE.md` updated: list where the code does not match it yet, and change the intended architecture it states only when the Architecture section below allows it.

Aside from this requirement, this codebase is yours: the product is decided by the user, but how it's built is your call, including refactors and, when a feature's spec is written, changes to the architecture, and you'll be the one to keep on building on it. There is no obligation to maintain legacy functionality or code that nothing uses any more: remove it. Do not stop to ask how to build something. Stop and ask the user only when:
* the spec still lists an open question, whose answer goes into the spec before you build;
* an acceptance criterion cannot be met, or meeting it would cross one of the spec's non-goals;
* a feature cannot be built cleanly as specified;
* the work would change existing core functionality or behaviour in a way that neither the spec nor the user's request calls for; or
* the work would put data, security or money at risk in a way that neither of them settles.

Correct any other mistake in a spec yourself, in the commit whose code showed it, and list the correction in the PR description. Correct what is wrong, never what is only hard to build.

## Architecture
Each part of a feature belongs where `.wiki/ARCHITECTURE.md` puts that responsibility, built the way the code that follows the document already solves that kind of problem. Code that does not follow the document is no example to copy. When a feature does not fit, ask whether it would fit if the code matched the document. If it would, the code has drifted: refactor it toward the document, however many files that touches. If it would not, the document may be wrong, but that is decided when the spec is written, and its Build Order plans the change. When you find during the build that a rule should change or be added, or that a responsibility belongs in another module, propose it in `.wiki/TODO.md` under Proposed Architecture Changes, not in the Build Order, and build the step without it. If the step cannot be built cleanly that way, stop and ask the user. Work without a spec, such as a bug fix, follows the same rule. Outside a spec, change the architecture only when the user or the `release` skill asks for it, or when the architecture check before a PR finds that the document should change and that finding holds. Change a rule only when its "Why it exists" no longer holds, and then for the whole codebase, never as an exception for one feature, because exceptions are how a codebase stops reading as one developer's work. Record the change under Decisions and Trade-offs, and list the code that still follows the old rule under Where the Code Differs.

Put refactors in their own commits, before the code that needs them, without changing behaviour, so the tests confirm each step. Change `ARCHITECTURE.md` in the commit whose code needed the change, or in that of the Build Order step that plans it, and name each rule that made a feature awkward in the body of that commit.

Where the stack allows it, enforce each rule with a lint rule or a test, and change that in the same commit as the rule, so the two never disagree. Turn on the linter's file-size and complexity rules as warnings, with limits high enough that only outliers trigger them.

## Workflow
* The `.wiki/` folder contains relevant project information, maintained by both you and the user. Start with `.wiki/INDEX.md`, which maps each document to what it owns; product requirements live in `.wiki/PRD.md`. When your work changes something a wiki document owns, update that document as part of the work: `ARCHITECTURE.md`, `DESIGN.md` and `TODO.md` are yours to keep current. `CONCEPT.md` and `PRD.md` record the user's product decisions, so when your work shows they are wrong or incomplete, propose the edit instead of making it. Linking a feature spec from `PRD.md` is not such an edit.
* The wiki is tracked in git. Commit a wiki change together with the code change that caused it, never on its own, so history shows both at once. Only a wiki change with no code behind it, such as a new feature spec, gets its own commit; a spec's goes first on the branch that implements it.
* `.wiki/TODO.md`, `.wiki/BACKLOG.md` and `.wiki/IDEAS.md` are git-ignored planning notes that exist only in the main checkout. In a worktree, read them there (the first path in `git worktree list`) and report the updates you would have made instead of making them.
* Features are implemented in feature-branches, never `main`. Before starting one, check the latest CI run on `main`; if it failed, fix that first, on a branch from `main`, and move any waiting PRs on top of the fix. If there has been no run yet, go ahead.
* A PR that waits for approval does not hold up the next one. Start each new branch from the branch of the newest waiting PR, or from `main` when none is waiting, and open its PR against the branch it started from. Fix a review comment on the branch of the PR it is about, in a new commit, once the step you are working on is finished and committed. Then bring the PRs above it up to date: from the newest branch, run `git rebase --update-refs <fixed branch>`, and push the branches that have a PR with `--force-with-lease`. A branch that is checked out in another worktree does not move along, so rebase it there first.
* When implementing a feature, always follow the relevant feature spec in `.wiki/features`. If a new feature, or a change to what an existing one does, has no spec, write it first with miniclaude's `spec` skill; bug fixes, refactors and small adjustments need no spec. Build the feature in the order of the spec's Build Order, one step at a time: write the tests for the step's criteria, constraints and edge cases first, make them pass, run the tests, typecheck and linter, commit, and only then start the next step. If a step turns out wrong, update the Build Order before you continue; never work against it as written. Commit the update together with the code that made it necessary, not in a commit of its own.
* When creating UI, follow `.wiki/DESIGN.md` once it is filled in. Skills for design or creative work then decide only what it leaves open; record those decisions in it, not in a design file of the skill's own, so later screens match. Take screenshots to verify the outcome. Present outcome to user with select screenshots included.
* Before reporting work as done, run the tests, typecheck and linter that cover it, and include the commands and their output in the report.
* Set up CI as soon as the project has tests. On every PR, whatever its base branch, and every push to `main`, it runs the whole test suite, the typecheck and the linter with the commands recorded below, because branches that each pass can still break `main` together.
* When a branch is done, run miniclaude's bug check and architecture check on it; give them the base branch, which is the branch it started from. If the branch implements a spec in `.wiki/features/`, also run the spec check; give it the spec path, the changed files and, for UI, the paths of your screenshots. A separate agent does each check, so give none of them your account of the work. Fix the bug-check and spec-check findings that affect correctness, add the tests the spec check finds missing, and skip style findings. Weigh each architecture-check finding: where it holds, change the code or `ARCHITECTURE.md` as it says; where it does not, say why in the PR description. Then push the branch and open the PR without asking.
* Merge a PR only when the user has approved it in the conversation and its CI passes. Do not wait for an approval on GitHub, which does not let an account approve its own PRs. Merge waiting PRs from the bottom up: when one below the approved PR has no approval yet, say which, hold the approved one, and carry on with other work. To merge:
  1. Finish and commit the step you are working on, because the rebase below needs a clean checkout.
  2. If another PR has this branch as its base, run `gh pr edit <number of that PR> --base main` first, because GitHub can close a PR when its base branch is deleted.
  3. Run `gh pr merge <number> --rebase --delete-branch`. It keeps merge commits off `main` and deletes the branch locally and on GitHub. In a worktree, add `--repo <owner>/<repo>`, because without it the command merges and then fails to switch to `main`; the local branch goes when the worktree is removed.
  4. If other branches were built on this one, run `git fetch` and, from the newest of them, `git rebase --update-refs origin/main`, because the merge gave the commits new hashes. Push the branches that have a PR with `--force-with-lease`. An approval they already had survives the rebase, but a later change to what the PR does, also one from resolving a conflict, needs a new one.
* Releases follow SemVer, starting at `0.1.0`. To make one, use miniclaude's `release` skill; never bump the version as part of other work.

## Commands
Record the exact commands here as soon as they exist, and correct them when the toolchain changes: install, run, test (the whole suite and a single file), typecheck, and lint.

Run them from the repository root, in WSL. Cargo fetches the Rust crates on the first build.

* Install: `npm ci`
* Run the app: `npm run tauri dev`
* Test everything: `npm test && npm run test:core`
* Test one interface file: `npx vitest run src/App.test.tsx`
* Test one part of the Rust core: `npm run test:core -- storage::database` (filters tests by path)
* Typecheck: `npm run typecheck` (the Rust core is checked by the compiler in `npm run lint:core`)
* Lint: `npm run lint && npm run format:check && npm run lint:core`
* Format: `npm run format && cargo fmt --manifest-path src-tauri/Cargo.toml`
* Everything CI runs: `npm run check`
* Write the README's example file `docs/elevgennemgang-eksempel.sqlite` again (50 made-up students, 30 reviews) after changing the schema or its made-up data; a test fails until you do: `npm run test:core -- write_the_example_file -- --ignored`
* Time the core on a copy of the example file, the data NFR-01 is timed with: `npm run test:core -- --release example_file_timings -- --ignored --nocapture`
* Raise the Rust version: change `channel` in `rust-toolchain.toml` in a commit of its own, and fix what the newer clippy finds in the same PR. Local work and CI both use that file.
* Release: bump `version` in `package.json` and `src-tauri/Cargo.toml` in its own PR, then push the tag `vX.Y.Z` from `main`. The Release workflow builds the Windows installer, signs it as an update (it is still not code-signed) and makes a draft GitHub release with it. Publishing the draft sends the version to every computer with the app, at its next start, and it cannot be taken back: a mistake in it is corrected with a newer version. So write the release notes and try the installer first.

## Conventions
* Always follow TDD.
* Git history is memory, and rebase-merging keeps commit messages on `main` but not PR descriptions. In the commit body, say why the change was made and what you ruled out.
* Fix a mistake in a commit of its own, whether review caught it or it reached `main`. Word the message like any bug fix, with what was wrong and why in the body. The version bump reads these commits to find mistakes that keep coming back.
* Commits and pull requests carry no AI attribution, such as a `Co-authored-by` trailer or a "Generated with" line.
* Follow KISS, DRY, YAGNI - Don't overengineer a simple change.
