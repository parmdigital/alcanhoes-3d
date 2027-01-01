# 03. Working rules

## 1. Two accounts, one repo
1. Each account edits only its own folders (table in `CLAUDE.md`).
2. Each account edits only its own task file and sets the task to `done` inside its pull request: merged means done. The human updates `tasks/GATES.md`, also through a small pull request because `main` is protected. Both accounts read all three.
3. Shared files change only through a `[CONTRACT]` pull request: small, alone, one open at a time, reviewed by the other account. After the merge, both update their branches before continuing.
4. Accounts talk through the repo only: task files and pull requests. Nothing important stays in a chat.
5. English documents are the reference. At each gate, Account A updates `docs/pt/` for whatever changed.
6. Work is divided by role, not by who has usage left. If one account reaches its limit, its tasks wait.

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
