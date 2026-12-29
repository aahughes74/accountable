# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. For a change to colors, check that each surface and state, such as an open picker or a dragged card, stands apart from what's behind it in every mode.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the spec and the current change's plan.md say, with nothing missing and nothing extra. The spec is docs/spec.md and the area files in docs/specs/; check against each area the change touches.
- **Described in the spec:** flag any code that neither docs/spec.md nor an area file describes.
- **Spec kept up to date:** flag an area file, or the summary and index in docs/spec.md, that the change makes wrong or leaves incomplete.
- **Standards:** the change follows docs/STANDARDS.md.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.