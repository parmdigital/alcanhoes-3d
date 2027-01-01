# 03. Working rules

## 1. One coordinator, one helper
1. Account A coordinates: it plans, builds, writes the helper tasks and reviews them.
2. Account B does only the tasks in `tasks/B.md`, and edits only the files each one names. If there is no task, it stops.
3. A helper task is small and closed: goal, exact files, a check that proves it. Nothing in `tasks/A.md` may wait for it.
4. Account A cannot talk to Account B. The human tells B which task to do. Everything else goes through the repo.
5. The task is set to `done` inside its pull request: merged means done. The human updates `tasks/GATES.md`, also through a small pull request because `main` is protected.
6. After G0, `src/contracts/` changes only through a small `[CONTRACT]` pull request, one open at a time, checked with the `reviewer` agent.
7. English documents are the reference. At each gate, Account A updates `docs/pt/` for whatever changed.
8. Work goes to the helper because it is secondary, not because one account has usage left.

## 2. Branches and pull requests
1. One task, one branch, one pull request. Name: `a/A1.1-osm-converter`.
2. Under about 400 changed lines, not counting generated files. Split it if larger.
3. Before opening: merge the latest `main` into the branch and pass `npm run check`.
4. The description says: task, what changed, how to test, what was not done.
5. Only the human merges.

## 3. Serial or parallel
Run in parallel only if **all** are true:
- the pieces touch different files;
- neither needs the other's result;
- each has its own check;
- both are specified well enough to need no questions.

Otherwise run in series. Always serial: contracts, `main.ts`, dependencies, gates, debugging.

## 4. Subagents
1. Main session first. A subagent costs its own tokens.
2. At most 2 at once per account. They never start others.
3. Give each one: goal, exact files, check, length of answer.
4. They return a summary, never logs or full files.
5. No agent teams in this project.

## 5. Budget
The percentages are starting points. Adjust them after the first week.

| When | Do |
|---|---|
| Start of session | Run `/usage`. Above 70% of the session limit: only finish or review |
| New task | `/clear`. One task, one session |
| Long session, same task | `/compact` at a natural break |
| 80% of the session limit | Stop new work. Commit, push, write the handoff |
| 60% of the weekly limit by midweek | Only tasks that the next gate needs |
| Same error twice | Stop and ask |

Model per job:
- **Haiku:** searching, running tests.
- **Sonnet:** normal building. This is the default.
- **Opus:** contracts, terrain, car physics, mission system, reviews at gates.

Save tokens:
- Name the file and the function instead of "look at the project".
- Never read `data/` (except the photos in `data/reference/` that the task needs), `public/data/`, `dist/` or `docs/pt/`.
- Write scripts for data. Do not paste data into the chat.
- Plan mode first for tasks marked Opus.
- Use a screenshot only to check something visual, one at a time.

## 6. Definition of done
- [ ] The "Done when" in the plan is true
- [ ] `npm run check` passes
- [ ] Only own files changed
- [ ] `CREDITS.md` updated if data or assets were added
- [ ] Task file and handoff updated

## 7. Explaining
The project owner has done a little coding. In each pull request, explain in two or three plain sentences what the code does and why it was done that way.
