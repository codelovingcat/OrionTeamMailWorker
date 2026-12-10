# Repository rename checklist (#39)

Verified 2026-12-10:
- Personal fork `codelovingcat/OrionTeamMailWorker`, repository ID 1434805980; desired name `team-mail-worker`. Owner has admin permission. Preserve repository ID, issues, branches, PRs and history.
- Upstream `oriontechcommunitydev/community-team-mail-worker` already has a neutral name. Render service `srv-dccm34dbedkc73eni0kg` tracks upstream main; no change to that connection is required when renaming the personal fork.
- Task Manager repository `codelovingcat/community-task-management` already has a neutral name; queue CI explicitly checks out that repository. Reviewed workflows do not consume an action published by the personal fork. The Render blueprint uses the neutral upstream URL. README clone instructions are corrected in this PR.
- Before rename, merge outstanding PRs and complete the next approved upstream transfer to avoid complicating in-flight cross-repository PRs. Then use GitHub Settings > General > Repository name > team-mail-worker > Rename. Connector does not expose the repository rename mutation.
- GitHub redirects most old repository URLs, but action references and Pages URLs have exceptions. Update local remotes, saved links and any GitHub App/CI integration still referring to the old path. Do not recreate the old repository name; that could invalidate redirects.
- After rename verify repository ID 1434805980, default branch main, open issues/PR history, action execution, fork relationship and Render/Vercel connections. No new repository, no deployment or role change.

Reference: https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository

Actual rename is pending; do not close #39 until the new URL and same repository ID are verified.
