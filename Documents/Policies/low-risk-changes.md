# Low-risk changes policy

**Status:** proposed, for a TSC vote. **Applies to:** the Accord Project repositories the
project's automation works on, listed in `config/network.yaml` in
[virtual-agent-org](https://github.com/accordproject/virtual-agent-org).

## Why

Small documentation and test changes from maintainers wait days for a second
maintainer's review. The checks that matter for code add little to them. This policy
says which changes count as low risk, who may approve them, and when the project's
automation may approve them, so maintainers spend their review time on code.

## 1. What counts as a low-risk change

A pull request is low risk when all of these hold:

1. **It only changes low-risk paths:** documentation (`*.md`, `*.txt`, `docs/`,
   `website/`) and tests (`test/`, `tests/`, `__tests__/`, `*.test.*`, `*.spec.*`).
   The canonical list is `risk.low_paths` in virtual-agent-org's `config/review.yaml`.
2. **It is small:** 100 changed lines or fewer.
3. **It touches none of these, wherever they are and however they are spelt:**
   instructions for AI agents (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `SKILL.md`,
   `llms.txt`, and folders such as `.claude/`, `.agents/` and `.cursor/`), because a
   malicious prompt in one reaches every agent that later works on the repository;
   guidance for reviewers (`CONTRIBUTING.md`, `REVIEWING.md`); `SECURITY.md`,
   `GOVERNANCE.md`, `MAINTAINERS.md`, `CODEOWNERS`, licences and notices, anything
   under `.github/`, dependency manifests and lock files, build, test-runner and release
   configuration, and scripts.

Anything else is not low risk, whatever its size.

## 2. Who may approve

- A low-risk change needs **one approving review from anyone with write access** to the
  repository. It doesn't need a code owner's review.
- Every other change keeps each repository's existing rules, including code-owner review.
- The author never approves their own change.

Each repository puts this into effect with a standard block at the end of its
`CODEOWNERS` file. The block leaves low-risk paths without a code owner and keeps the
files in point 3 with the default owners. It is written by
`npm run codeowners` in virtual-agent-org, so every repository has the same block.
Don't edit it by hand. A repository without a `CODEOWNERS` file needs nothing.
Repositories whose rules require a review from a named team should limit that rule to
code paths.

## 3. Automatic approval

The project's GitHub App may approve a low-risk change **only when all of these hold**:

- the author is a maintainer of that repository, as recorded in virtual-agent-org's
  `config/people.yaml`, and not a bot. Contributors who aren't maintainers always get a
  person's review, because review is how they learn and grow into maintainers;
- the automated review found nothing blocking or should-fix, and nothing about security
  or API compatibility;
- the reviewer judged every change to be documentation, comments, added tests,
  formatting, typo fixes, removed dead code, added logging, or refactoring with no
  change in behaviour, with confidence of at least 8 out of 10;
- CI is green, there are no conflicts, nobody has requested changes and every thread is
  resolved;
- the pull request has never been reverted or needed a follow-up fix.

The App **approves and never merges**. The author merges. New commits withdraw the
approval, and the new head is reviewed again.

## 4. Safeguards

- **Shadow first.** Each repository starts with automatic approval recorded but not
  posted. It is switched on one repository at a time, by a reviewed change to
  virtual-agent-org's `config/review.yaml`, after at least 15 eligible pull requests over
  about four weeks, none of which later met a changes-requested review, a revert or a
  follow-up fix.
- **At most 3 automatic approvals a day** across the project.
- **Pause on revert.** If a pull request the App approved is reverted or needs a
  follow-up fix, automatic approval pauses on every repository until the TSC chair
  resumes it.
- **Reporting.** A weekly report gives every automatic decision, why pull requests
  didn't qualify, and any approved change that later went wrong.

## 5. Changing this policy

Changes to this policy, including the list of low-risk paths and the conditions in
point 3, are made by pull request to this repository and approved by the TSC.
Repositories may opt out by asking the TSC.

Background: virtual-agent-org decision 85.
