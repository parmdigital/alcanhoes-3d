# Start here

One Claude account, **Mestre** (A), coordinates and builds. A second one, **Servente** (B), is optional and only does small tasks that A writes in `tasks/B.md`.

## Already done
- Public repo on GitHub, with `main` protected: every change needs a pull request.

## 1. Mestre (Account A, coordinator)
1. Work in local Claude Code, in the folder of this repo.
2. Create `CLAUDE.local.md` with one line. Git ignores it:
   ```
   I am Mestre, Account A (coordinator).
   ```
3. Say which task to do, for example: `Do task A0.2. Show me the plan first.`

Create the folder `data/raw` before A1.1 and A2.1, and save the map and height files there (tasks H1 and H2 in `docs/en/02_PLAN.md`).

## 2. Servente (Account B, helper), only when `tasks/B.md` has a task
1. If it uses another GitHub user, invite that user to the repo with write access.
2. **On this computer:** make a second clone with its own login folder:
   ```
   cd D:\3D-ALC
   git clone https://github.com/parmdigital/alcanhoes-3d.git alcanhoes-3d-b
   cd alcanhoes-3d-b
   $env:CLAUDE_CONFIG_DIR="$HOME\.claude-b"
   claude
   ```
   Create `CLAUDE.local.md` there with `I am Servente, Account B (helper).`
3. **In the cloud:** create a Project at claude.ai/code/projects/browse, add this repo under **Context**, and paste `project-instructions/HELPER_EN.md` into **Project settings > General > Project instructions**. In the same place, turn **off** "Continue threads automatically when usage limits reset".
4. Tell it: `Do task <ID> from tasks/B.md.`

## 3. Every day
- Start: `/usage`, then `Read the task files and tell me the next task.`
- Between tasks: `/clear`.
- End: `Finish the session as CLAUDE.md says.`
- You: merge the pull requests and play the result.

## About the two accounts
Each account should be used only by its own owner: Anthropic's terms forbid sharing a login. Do not use the second account to get around limits. Check Anthropic's current terms if in doubt.
