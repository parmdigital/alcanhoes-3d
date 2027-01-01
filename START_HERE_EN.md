# Start here

This folder is already the repo, with the corrected kit. What is left is to connect it to GitHub and create two Claude Projects, one per account.
The instructions to paste into each Project are in `D:\3D-ALC\alcanhoes-3d-kit\alcanhoes-3d-kit\project-instructions`. Pick one language.

Account A builds the village. Account B builds the game. They share files and pull requests, never chats.

## 1. Create the repo
1. On github.com, create an empty repo called `alcanhoes-3d`, without a README. Projects need github.com, not GitLab or Bitbucket.
2. In PowerShell:
   ```
   cd D:\3D-ALC\alcanhoes-3d
   git add -A
   git status
   git commit -m "Add project kit"
   git remote add origin https://github.com/YOUR-USER/alcanhoes-3d.git
   git push -u origin main
   ```
   `git status` must list `.claude/settings.json` and `.gitignore`.
3. If Account B uses another GitHub user, invite it to the repo with write access.

## 2. Protect `main` before any work
In the repo: **Settings > Rules > Rulesets** (or **Branches**). Require a pull request, block force-push and deletion. After task A0.1, also require the CI check. On GitHub Free this needs a public repo.

## 3. Create the two Projects
Do this once in **each** Claude account. A Project belongs to one user and cannot be shared between two personal accounts, so each account gets its own.

1. Connect GitHub and install the Claude GitHub App on this repo only.
2. Open claude.ai/code/projects/browse and choose **New project**.
3. Name: `Alcanhões 3D - A World` or `Alcanhões 3D - B Play`. Under **Context**, add the repo.
4. **Create project**. On your first one Claude may start a turn by itself. Ignore its setup suggestions, especially scheduled tasks.
5. **Project settings > General > Project instructions**: paste `INSTRUCTIONS_A` or `INSTRUCTIONS_B`.
6. In the same place, turn **off** "Continue threads automatically when usage limits reset". It is on by default and would spend your next window without asking.

No need to upload the files in `docs/`: threads already read them from the repo.

**No New project button?** The new Projects may not be on for your account yet. Create a normal project at claude.ai/projects, paste the same instructions, add `docs/en` or `docs/pt` as knowledge, and do the coding in local Claude Code.

## 4. Set up local Claude Code (cheapest way to work)
1. In each clone, create `CLAUDE.local.md` with one line:
   ```
   I am Account A (World).
   ```
   or `I am Account B (Play).` Git ignores this file.
2. Both accounts on the same computer? Use a second clone, `D:\3D-ALC\alcanhoes-3d-b`, and a separate login folder for B:
   ```
   cd D:\3D-ALC\alcanhoes-3d-b
   $env:CLAUDE_CONFIG_DIR="$HOME\.claude-b"
   claude
   ```

## 5. First messages
Send them in this order. Merge each pull request before moving on, except A0.2: B reviews it while it is still open.

1. To **A**: `Do task A0.1. Show me the plan first.`
2. To **A**: `Do task A0.2. Show me the plan first.`
3. To **B**: `Do task B0.1. Review only, do not change code.`
4. You: merge the A0.2 pull request once its comments are resolved, then set G0 to `done` in `tasks/GATES.md` with a small pull request.
5. From here in parallel. To **A**: `Do task A1.1.` To **B**: `Do task B1.1.`

Before A1.1, create the folder `data/raw` in Account A's clone and save your map export there as `alcanhoes.osm`, together with the building outlines (task H1).

## 6. Every day
- Start: `/usage`, then `Read the task files and tell me the next task.`
- Between tasks: `/clear`.
- End: `Finish the session as CLAUDE.md says.`
- You: merge the pull requests and play the result.

## About the two accounts
Each account should be used only by its own owner: Anthropic's terms forbid sharing a login. The kit divides work by role, not to get around limits. If both accounts are yours, one larger plan does the same with less coordination. Check Anthropic's current terms if in doubt.
