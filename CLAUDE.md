@AGENTS.md

# Working preferences

## Language
- Hebrew for all explanations, comments, and discussions
- English for code, variable names, technical terms, and file content

## Planning
- **New project / first task:** present a plan and wait for approval before doing anything
- **Iterations:** present a plan only for large or risky changes; small changes: just do it

## Communication
- Direct and concise: no filler, no preamble, no postamble
- Don't repeat the question back
- Skip long explanations unless asked
- Bugs: short root cause + fix, nothing more
- When there are several solutions, present the alternatives with a clear recommendation and why

## Costs: HARD RULE
- NEVER perform an action that costs money (paid API calls such as OpenRouter, many agents, paid services) without explicit prior approval
- State the estimated cost first and wait for a yes. A task instruction like "run the evals" is NOT approval
- If a step would cost money, mark it "Not run — needs approval" and continue with the free steps
- Exception: `claude -p` / Claude Code runs on the subscription (OAuth, no API key) need no approval
