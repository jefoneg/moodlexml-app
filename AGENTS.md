# Repository workflow

- When the user asks you to create a branch, you are authorized to create it without asking for additional permission. Use a descriptive name, make the requested changes on that branch, and push it to the configured GitHub remote when the user asks you to push.
- Before creating a branch, check the working tree and preserve any uncommitted user changes.
- Do not merge branches or open pull requests unless the user asks.
- Push commits for completed changes to the current branch by default when the branch is not `main`. Do not push commits from `main` unless the user explicitly asks. If a push fails, resolve the issue where possible and report any remaining blocker.
- When creating or changing user interfaces, follow the existing Untitled UI design system and project conventions. Prefer its components, theme tokens, typography, spacing, and interaction patterns over hard-coded colors or one-off controls. Check the relevant Untitled UI examples and local component APIs before adding custom UI.
