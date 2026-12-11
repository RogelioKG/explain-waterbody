# Contributing

The explainer pages in `Docs` are written with a set of agent skills. Each task is an issue holding one prompt: install the skills, copy the prompt, and let the agent do the work.

## 1. Install the skills

Install them globally with [skills.sh](https://skills.sh), so nothing is added to this repo:

```sh
npx skills add RogelioKG/agent-config -g --skill explainer design-principles static-diagram interactive-diagram
```

`explainer` writes the pages; the other three draw the diagrams and set the visual style.

## 2. Pick a task

Browse the [open issues labelled `documentation`](https://github.com/RogelioKG/explain-waterbody/issues?q=is%3Aissue+is%3Aopen+label%3Adocumentation) and leave a comment on the one you take, so no one else starts on it.

## 3. Run the prompt

1. Fork the repo and create a branch.
2. Copy the prompt from the issue (the copy button sits at the top right of the block) and paste it into Claude Code at the repo root.
3. Follow the agent: it plans, writes, and reviews the pages itself.

## 4. Open a pull request

Commit only the changes under `Docs`, then open a pull request with `Closes #<issue number>` in its description.
