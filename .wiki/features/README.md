# Feature Specs

> Authority: Feature specs own the detailed requirements of a single feature — its data, journeys, rules, edge cases, interface behavior, and acceptance criteria. They also suggest the order to build the feature's parts in. They do not own product-level requirements, the delivery schedule (when the feature is worked on and released), visual design tokens, or current architecture.

Feature specs live at `.wiki/features/<FEATURE-NAME>.md`.

Create a feature spec file when the feature is next to be built; [When to write](#when-to-write) says which work needs one. Copy the Markdown block below into the feature spec file, and link it from the functional requirements it covers in [PRD.md](../PRD.md).

## Template

```markdown
# Feature: [Feature Name]

## Open Questions

[Only consequential choices that remain unresolved after repository inspection and conventional defaults. For each question, name the affected section and what its answer unblocks. Do not list routine component mechanics, implementation details, or choices settled by existing product, accessibility, security, or platform conventions. Write `None.` when no consequential question remains. Any other entry marks this feature spec provisional: the feature is not built until the user has answered it.]

## 1. Executive Summary

**High-Level Goal:** [One sentence: what does this feature do and why does it exist?]

**Context:** [Where does this feature sit in the product? What does it consume? What consumes it? What other features does it depend on or interact with?]

**Non-Goals:** [Name behavior deliberately outside this feature. Do not invent exclusions solely to fill the field.]

**Requirements Covered:** [The PRD requirement and use-case IDs this feature delivers, e.g. `FR-001`, `FR-002`, `UC-01`. Write `None — not in PRD.` if the feature has no PRD requirement. That alone is not an open question.]

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **[Input name]:** [Description, type, constraints, default value if any]

### Displayed Data

- **[Data name]:** [Description, when it is visible, what it depends on]

### Persistent Data

[Persistence location and mechanism:]

- **[Data name]:** [What is stored, when, and why]
- **The system must NOT persist** [anything explicitly ephemeral with rationale]

## 3. The User Journey (Step-by-Step)

### [Journey Name]

1. **Entry Point:** [How does the user arrive here?]
2. **Action 1:** [What the user does]
3. **System Response 1:** [What the system does in return]
4. ...
N. **Success State:** [What does "done" look like?]

## 4. Logical Constraints (The "Rules of the Road")

### [Constraint Group Name]

- **IF** [condition], **THEN** [consequence].
- ...

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **[Error scenario]:** [System response; include exact copy only when wording is contractual]

### Empty States

- **[Empty scenario]:** [System response; include exact copy only when wording is contractual]

### Boundary Cases

- **[Boundary scenario]:** [System behavior]

### Interruptions

- **[Interruption scenario]:** [System behavior — is state preserved? rolled back? How?]

## 6. Interface & Interaction (The "Look and Feel")

[Specify feature-specific behavior and deliberate deviations. Routine control mechanics inherit established components, accessibility requirements, and platform conventions.]

### Visual Style

[Follows [DESIGN.md](../DESIGN.md). Name only the components and tokens this feature relies on, and any deliberate deviation from the design system with its rationale.]

### Layout

[High-level component structure and spatial arrangement]

### Copywriting

[Require exact text only when wording is contractually significant. Otherwise state the intended meaning, tone, or established component label.]

- **[UI element]:** [Exact text or semantic intent]

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- **AC-1:** [Single verifiable criterion] ([FR-xxx] where it verifies a PRD requirement)
- **AC-2:** ...

## 8. Build Order

[As many or as few steps as the feature needs, in the order to build them. Each step is the smallest change that is worth a commit of its own and leaves the tests passing. Each step names the acceptance criteria it delivers by ID, and the constraint groups from section 4 and the cases from section 5 it handles by name, and never restates them. A step may deliver no criteria when it handles constraints or cases, or when other steps depend on it, such as a migration; it then names those steps. Give a reason only where the order is not the obvious one.

Steps the feature needs in order to fit the architecture come first, and deliver no criteria. A refactor step names the rule or section of [ARCHITECTURE.md](../ARCHITECTURE.md) it brings the code back in line with, or the existing code it follows when the document has no rule for it, and states that behaviour does not change. A rule-change step gives the rule as it will read for the whole codebase, and says why its "Why it exists" no longer holds. A new-rule step gives the rule, how it is enforced, and what breaks without it. When `ARCHITECTURE.md` still holds only placeholders, the first step writes the first architecture: `First architecture: [system shape]`, with a nested bullet for each rule this feature needs and each decision behind it, so the build has nothing left to decide. The same step sets up whatever the project lacks of the typecheck, linter and test runner, so the rules are enforced from the start. CI goes in the first step that has tests. Leave these steps out when the feature already fits.]

1. Refactor: [what moves or merges], in line with [rule or section]. Behaviour does not change. Needed by step 5.
2. Rule change: [the rule as it will read], because [why the old reason no longer holds]. Needed by step 6.
3. New rule: [the rule], enforced by [lint rule, test or convention], because [what breaks without it]. Needed by step 6.
4. [What this step builds]. Needed by steps 5 and 6.
5. [What this step builds]. Delivers AC-2. Handles [constraint group] and [case].
6. [What this step builds]. Delivers AC-1 and AC-3. Handles [case]. [Why it comes here, if that is not obvious.]
```

## When to write

Before building any new feature, and before changing what an existing feature does. In the second case, revise the feature's spec if it has one. Bug fixes, refactors, and small adjustments that leave the requirements as they are, such as new copy or spacing, need no spec.

After repository facts, conventional defaults, and consequential developer decisions produce a coherent contract, write the spec to `.wiki/features/<FEATURE-NAME>.md`.

## Validation

Before finalizing, verify:

- Every feature-specific or consequential user action has a corresponding system response — no orphaned actions.
- Every IF has a THEN — no partial logical constraints.
- Relevant empty, error, boundary, and interruption states have an observable outcome. Exact copy is required only when wording is contractual.
- Routine interaction mechanics inherit established product, accessibility, and platform conventions instead of becoming open questions.
- Every open question changes a requirement, scope boundary, invariant, journey, or acceptance criterion and names what its answer unblocks.
- A section that does not apply says why instead of inventing feature behavior.
- No section is blank or contains only "TBD" without being flagged as an open question at the top.
- Every requirement listed under Requirements Covered is verified by at least one acceptance criterion, and the matching rows of the PRD's functional requirements link back to this feature spec. The other PRD tables hold no links.
- Every acceptance criterion appears in exactly one Build Order step.
- Every constraint group in section 4 and every case in section 5 appears in at least one Build Order step.
- Every refactor step names the rule, section or existing code it follows, states that behaviour does not change, and names a step that needs it.
- Every rule-change or new-rule step gives its reason and names a step that needs it.

## Changing the Build Order

The Build Order guides the build; it does not bind it. The acceptance criteria say what must be true at the end, and the order is only the best known way to get there. When the code shows a better order, update the section, and commit the update together with the code that made it necessary, not in a commit of its own. Edit the steps in place instead of adding corrections or notes, so the section always shows one current order.
