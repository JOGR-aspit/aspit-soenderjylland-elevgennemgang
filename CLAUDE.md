@AGENTS.md

## Claude Code
How to run the checks named in the workflow above:
* Bug check: `/code-review <base>...<branch>`, for example `/code-review main...my-feature`. Commit your work first, because the range covers only commits.
* Architecture check: the `miniclaude:architecture-checker` agent.
* Spec check: the `miniclaude:spec-checker` agent.
