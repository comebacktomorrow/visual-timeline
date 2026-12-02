# Upstream updates: Dependabot, scaffold, security

How to take in the dependency, scaffold and security changes that arrive from
upstream (Dependabot, `@grafana/create-plugin`, new advisories) without
breaking the build or the plugin's Grafana range. Written for a person or an
agent session starting cold.

Run it after the scaffold job on the 1st of each month, or whenever the
Dependabot queue piles up. Most of the time is spent waiting on CI;
the decisions are in steps 2 and 6.

## Ground rules

- **Never edit `.config/`.** It belongs to `@grafana/create-plugin` and only
  changes through the scaffold update (step 5). `CLAUDE.md`, `AGENTS.md`,
  `GEMINI.md` and `.claude/` are also scaffold templates.
- **Keep `grafanaDependency` at `>=12.0.0`** in all three `plugin.json`
  files (`src/`, `src/panel/`, `src/datasource/`). New scaffolds default to
  the newest Grafana (`>=13.2.0` in October 2026); copying that would drop
  12.x installs for no benefit. 12.0 was chosen for 1.1 (2026-10-15): it is
  where the extension-link API, the Scenes dashboards and the data source
  features 1.1 uses are all present. The e2e matrix (12.0 up to nightly)
  decides whether the range still holds.
- **The plugin is an app with two nested plugins.** `src/plugin.json` is the
  app (`savvycocoa1919-visualtimeline-app`); the panel
  (`savvycocoa1919-visualtimeline-panel`, an id dashboards depend on) and the
  data source live in `src/panel/` and `src/datasource/`. The scaffold builds
  nested plugins natively. Two files extend it from outside `.config/`:
  `webpack.config.ts` (copies the nested plugins' logos; `npm run build` and
  `npm run dev` must keep pointing at it, so check a scaffold PR's
  `package.json` scripts) and `docker-compose.yaml` (allows all three ids to
  load unsigned). The scaffold derives `.config/docker-compose-base.yaml`'s
  container name and plugin mount folder from `src/plugin.json`, so they
  switch from `-panel` to `-app` on the next scaffold update. Nothing here
  depends on those names.
- **`@grafana/*` and `react` are webpack externals.** Grafana supplies them at
  runtime, so bumping them here only changes typings, tests and tooling, not
  what the panel runs against. That's why a React major can land safely as
  long as e2e on the oldest supported Grafana stays green.
- **Run `npm ci` on this repo with npm 11.** Dependabot writes lockfiles with
  npm 11, which prunes nested entries that npm 10 still demands. When a
  dependency carries a nested pin, npm 10 (bundled with Node 20/22) rejects
  the lockfile with `Missing: <pkg> from lock file`. That happened from July
  to 2026-09-25 with `@grafana/runtime`'s nested `typescript@5.9.3`, until the
  React 19 bump removed it. npm 10 accepts today's lockfile, but the next
  nested pin brings the failure back, so the npm 11 pins stay: `ci.yml` runs
  `npm install -g npm@11`, `cp-update.yml` passes `node-version: "24"`, and
  the demo build stage uses `node:24`.
- **Merging is the maintainer's call.** An agent session merges only the PRs
  the maintainer has named by number.
- **None of this needs a redeploy** unless `worker/`, `web/` or `src/` changed.
  Dependency and scaffold bumps change how the project builds, not what's
  serving traffic.

## 1. Survey

```bash
R=comebacktomorrow/visual-timeline
git fetch origin && git status -sb
gh pr list --repo $R --state open
gh issue list --repo $R --state open

# per-PR CI and mergeability
for n in $(gh pr list --repo $R --state open --json number --jq '.[].number'); do
  mm=$(gh pr view $n --repo $R --json mergeable,mergeStateStatus --template '{{.mergeable}}/{{.mergeStateStatus}}')
  ck=$(gh pr checks $n --repo $R 2>/dev/null | awk -F'\t' '{print $2}' | sort | uniq -c | tr '\n' ' ')
  echo "#$n [$mm] $ck"
done

# scaffold: ours vs npm latest
jq -r .version .config/.cprc.json
npm view @grafana/create-plugin version

# what upstream changed (release notes)
gh api repos/grafana/plugin-tools/releases --jq \
  '.[] | select(.tag_name | startswith("@grafana/create-plugin@")) | "\(.tag_name) \(.published_at)"' | head

# advisories: highs fail the catalog validator (step 4)
npm audit | grep -E "vulnerabilities|Severity: (high|critical)"
```

`mergeable` often reads `UNKNOWN` right after a push while GitHub computes
it. Re-query before drawing conclusions.

## 2. Triage the red PRs

Almost every red Dependabot PR fails at `npm ci` with a peer-dependency
`ERESOLVE`. Read the three lines that matter:

```bash
gh run view <run-id> --repo $R --log-failed \
  | grep -E "While resolving|Found:|peer .* from|Conflicting" | sed 's/.*Z //'
```

Then check whether **upstream's own template** has already moved, because it
is the reference for what's supported:

```bash
TAG=@grafana/create-plugin@$(npm view @grafana/create-plugin version)
gh api "repos/grafana/plugin-tools/contents/packages/create-plugin/templates/common/_package.json?ref=$TAG" \
  --jq .content | base64 -d | grep -E '"(react|@grafana/[a-z-]+|eslint[a-z-]*|typescript)"'
```

Decide:

| Situation | Action |
|---|---|
| The bump needs a companion package, and upstream's template already has it (for example, `@grafana/data` 13.2 needs React 19, and the template moved to React 19) | Do the companion bump in your own PR (step 3). It supersedes the Dependabot PR, which closes itself once yours merges. |
| Nothing upstream supports it yet (for example, eslint 10 while `eslint-plugin-react` stops at 9, or TypeScript 7 while `typescript-eslint` requires <6.1) | Ignore that major version (below). |
| The bump changes a config shape that lives in `.config/` (for example, `@grafana/eslint-config` 10 dropping the `flat.js` export that `.config/eslint.config.mjs` imports) | Ignore it. It arrives through the scaffold update's migration, not by hand. |

Ignore commands. These are PR comments; Dependabot confirms and closes the
PR or rebuilds the group itself:

```text
@dependabot ignore this major version            # single-dependency PR
@dependabot ignore <dependency> major version    # one member of a grouped PR
@dependabot show <dependency> ignore conditions  # see what's recorded
```

**Ignores live on GitHub, not in `.github/dependabot.yml`.** Record them in
the [current state](#current-state) section below, or the next session
won't know they exist.

## 3. Companion bump in your own PR

A plain `npm install` after editing `package.json` usually fails with
`ERESOLVE`, because it resolves against the old pins in the lockfile.
Regenerating the whole lockfile works, but it churns every transitive
dependency and makes the PR unreviewable. Instead, prune only the entries
for the packages being bumped:

```bash
git checkout -b deps/<name>
# edit package.json versions, then:
python3 - <<'EOF'
import json, re
p = 'package-lock.json'
d = json.load(open(p)); pk = d['packages']
# list exactly the packages being bumped
pat = re.compile(r'(^|/)node_modules/(@grafana/(data|i18n|runtime|schema|ui)|react|react-dom|scheduler|@types/react|@types/react-dom)$')
drop = [k for k in pk if k and pat.search(k)]
for k in drop: del pk[k]
json.dump(d, open(p, 'w'), indent=2); open(p, 'a').write('\n')
print(len(drop), 'entries dropped')
EOF
rm -rf node_modules && npm install --no-audit --no-fund
```

Then diff the lockfile against main and make sure only the intended closure
moved:

```bash
python3 - <<'EOF'
import json, subprocess
old = json.loads(subprocess.check_output(['git','show','main:package-lock.json']))['packages']
new = json.load(open('package-lock.json'))['packages']
for k in sorted(set(old) & set(new)):
    if k and old[k].get('version') != new[k].get('version'):
        print(k, old[k].get('version'), '->', new[k].get('version'))
print('added', sorted(set(new) - set(old)))
print('removed', sorted(set(old) - set(new)))
EOF
```

If an unrelated package moved because your pattern was too broad, copy its
entry back from `git show main:package-lock.json` and run `npm install` again.

Verify under npm 11 before pushing:

```bash
rm -rf node_modules && npm ci && npm run typecheck && npm run lint && npm run build
```

The PR description should say what it supersedes, why it's safe (externals,
the e2e range), and what the lockfile diff contains. Wait for the whole e2e
matrix, especially the **oldest** Grafana. That's the one a dependency major
can break.

## 4. Security gate

When the plugin is submitted, the catalog validator runs osv-scanner on the
**pushed** lockfile and fails on any high or critical finding. New advisories
appear between runs, so main can go red without any change on our side.

```bash
npm audit | grep -B1 -A6 "Severity: high"
npm audit fix            # never --force: it jumps @grafana majors
```

If a high sits in a dev-only chain that `audit fix` can't reach, pin it with
`overrides` in `package.json`, like the existing `js-cookie` pin. Commit
audit fixes as their own commit (they can ride on a dependency PR, since
separate PRs would conflict on the lockfile anyway).

If no fixed release exists at all, the catalog validator will fail the
submission whatever we accept: since 0.49.16 it scans with its own
configuration, not ours. So the advisory has to leave the
lockfile, by an upstream fix (the package itself, or the scaffold dropping
it; check `@grafana/create-plugin`'s release notes) or by removing the
dependency. `.github/audit-accept.toml` lists advisories that CI's own gate
(`.github/scripts/audit-gate.mjs`) accepts, with an `ignoreUntil` about
three months out and the reason, so main stays green while that happens.
Remove the entry as soon as the advisory is gone.

The accept list was `osv-scanner.toml` at the repository root until
December 2026. The validator looks for that name and warned "osv-scanner.toml
is ignored" on every submission, even with nothing in it, so it moved to
`.github/audit-accept.toml`, where the validator doesn't look. Older
validators (0.49.13 and before) did honour `osv-scanner.toml`, so a release
built before the move could pass there and fail the latest; run the latest
before submitting.

Example, October 2026: `braces` (CVE-2026-93687) had no fix and came in only
through the scaffold's dev-mode ESLint plugin. CI accepted it, but the
latest validator failed 1.2.0 on it. create-plugin 7.13.0 replaced that
plugin (`diagnostics-webpack-plugin`), which took `braces` out of the
lockfile, and 1.2.1 shipped with the scaffold update.

osv-scanner and `npm audit` use different databases, so an advisory can
reach one first. Run the validator as well as `npm audit` before deciding a
lockfile is clean.

To check it the way the catalog will, push first, then run the validator
against the GitHub source. The scaffold's `validate-plugin` skill omits the
source argument, so it skips this check. A local `file://` source also hangs
walking `node_modules` in some setups (it ran in about a minute on
2026-10-06, but don't count on it), so point it at GitHub instead:

```bash
npm run build
PID=savvycocoa1919-visualtimeline-app; ZIP=$PID-$(date +%Y%m%d-%H%M%S).zip
rm -rf /tmp/$PID && cp -r dist /tmp/$PID && (cd /tmp && zip -qr $ZIP $PID)
docker run --platform linux/amd64 --rm -v /tmp:/archives grafana/plugin-validator-cli \
  -sourceCodeUri https://github.com/comebacktomorrow/visual-timeline /archives/$ZIP
```

The expected result is exit 0, with only the "unsigned plugin" warning and
the optional sponsorship-link note.

## 5. Scaffold update

`.github/workflows/cp-update.yml` runs on the 1st of each month. It compares
`.config/.cprc.json` against npm's `latest` tag for `@grafana/create-plugin`
and opens a "bump @grafana/create-plugin configuration" PR when they differ.

- **Token.** It pushes with the `GH_PAT_TOKEN` repo secret: a fine-grained
  PAT on this repo only, with Contents, Pull requests and Workflows set to
  read/write. The token is kept in 1Password as **Github Visual Timeline
  PAT** (Employee vault). Store it without printing it, then check its expiry
  from the response header:

  ```bash
  op read "op://Employee/Github Visual Timeline PAT/credential" \
    | gh secret set GH_PAT_TOKEN --repo comebacktomorrow/visual-timeline
  op read "op://Employee/Github Visual Timeline PAT/credential" \
    | sed 's/^/Authorization: Bearer /' \
    | curl -s -o /dev/null -D - -H @- https://api.github.com/repos/comebacktomorrow/visual-timeline \
    | grep -i github-authentication-token-expiration
  ```

  An expired token looks like `fatal: Authentication failed` in the run log.
  GitHub's default expiry for fine-grained tokens is **30 days**. Pick a
  custom expiry when regenerating.
- **Run it now** instead of waiting for the 1st: Actions → *Create Plugin
  Update* → *Run workflow*, or `gh workflow run cp-update.yml --repo $R`.
- **npm's `latest` tag can lag a GitHub release by days.** The job follows
  npm, so a release in the plugin-tools changelog may not be picked up yet.
- The scaffold PR usually touches only `.config/`. Its migrations may also
  add or remove `devDependencies`, so read its `package.json` diff before
  merging. If it rewrites the `build`/`dev` scripts back to
  `.config/webpack/webpack.config.ts`, restore `./webpack.config.ts`, or the
  nested plugins ship without their logos.

## 6. Merge order

Lockfile PRs have to go in one at a time. **Dependabot rebases only on a
textual conflict**, so a PR can show `MERGEABLE/CLEAN` with green checks
while sitting on a base that never saw another PR's lockfile changes. A clean
text merge of two lockfile edits doesn't prove the result installs.

1. **Your own lockfile PRs first.** Dependabot won't rebase them for you.
2. **PRs that don't touch `package.json` or the lockfile** (workflow and
   scaffold `.config/` bumps) can go in any order.
3. **Dependabot lockfile PRs, one at a time.** Before each, check whether the
   PR is missing any main commit that touched package files:

   ```bash
   n=<pr>; br=$(gh pr view $n --repo $R --json headRefName --jq .headRefName)
   base=$(gh api "repos/$R/compare/main...$br" --jq .merge_base_commit.sha)
   gh api "repos/$R/compare/${base}...main" \
     --jq '[.files[].filename] | map(select(. == "package-lock.json" or . == "package.json")) | length'
   ```

   If that prints anything but `0`, comment `@dependabot rebase`, wait for
   the **new head commit's** checks to go green, then merge. Checks that turn
   green seconds after a rebase request are the old head's; wait until the
   head SHA changes. After each merge, the remaining lockfile PRs become
   stale again, so repeat the check.

`gh pr merge <n> --squash --delete-branch` for each.

## 7. Verify main

```bash
git checkout main && git pull --ff-only
rm -rf node_modules && npm ci && npm run typecheck && npm run lint && npm run build
npm audit | grep vulnerabilities
gh run list --repo $R --branch main --event push --workflow ci.yml --limit 1
```

Main's push CI includes the full e2e matrix. Wait for it on the final merge
commit before calling the job done.

## Current state

Update this section whenever an ignore, pin or token changes.

As of **2026-10-16**:

| What | State | When to revisit |
|---|---|---|
| Scaffold | create-plugin 7.13.0 (#107), with the `@grafana/eslint-config` v10 migration and `diagnostics-webpack-plugin` in place of `eslint-webpack-plugin` | the next monthly scaffold PR |
| Ignore: `eslint` 10.x | blocked by `eslint-plugin-react`, which requires eslint ≤9.7; the upstream template is still on eslint 9 | when the template moves to eslint 10 |
| Ignore: `typescript` 7.x | blocked by `typescript-eslint`, which requires <6.1 | when `typescript-eslint` supports 7 |
| `@grafana/eslint-config` | on 10.x since the 7.13.0 scaffold | the old Dependabot ignore for 10.x is moot; lift it with `@dependabot unignore @grafana/eslint-config` on a Dependabot PR if one is still recorded |
| Pin: `overrides.js-cookie ^3.0.6` | floor under a dev-only high (GHSA-qjx8-664m-686j) reached through `@grafana/data` → `react-use` / `@react-hookz/web`, whose `^3.0.0` range still allows the vulnerable ≤3.0.5 | drop once they require ≥3.0.6 themselves |
| Pin: `overrides.basic-ftp ^6.2.1` | floor under a dev-only high (GHSA-c475-qrg2-pj4r) reached through `@grafana/sign-plugin` → `proxy-agent` → `pac-proxy-agent` → `get-uri`, whose `^5.3.1` range has no fixed release; get-uri's FTP calls (`access`, `lastMod`, `list`, `downloadTo`, `close`) are unchanged in 6.x | drop once `get-uri` requires ≥6.2.1 itself |
| Pin: `overrides.source-map-js ^1.2.2` | floor under a dev-only high (CVE-2026-93749, osv only; not yet in `npm audit`) reached through `postcss`, `sass` and `imports-loader`, whose ranges still allow 1.2.1 | drop once they require ≥1.2.2 themselves |
| React | 19 (dev only), since 2026-09-25 | — |
| `GH_PAT_TOKEN` | regenerated 2026-10-16, expires **2027-01-14** | regenerate before then; `pat-expiry.yml` opens an issue 14 days ahead |
| Open advisories | one high, accepted in `.github/audit-accept.toml` until 2027-03-02: `react-router` 6.30.6 (GHSA-x8j4-g9rr-8j87), only through `@grafana/ui`'s `react-router-dom-v5-compat`, with no fixed 6.x release. The latest validator doesn't flag it (checked 2026-12-02). Also the moderate `sprintf-js`, dev only through Jest's coverage tooling. Seven others published in November were fixed in range (#180), with `ws` overridden in the worker, where miniflare pins it | lift the `react-router` entry when `@grafana/ui` moves off it; re-check before the date passes. Drop the worker's `ws` override once miniflare requires ≥8.23.1 |

## Checks that watch for this between passes

`.github/workflows/project-checks.yml` runs on every PR, on pushes to main and weekly:

- **Advisories:** `.github/scripts/audit-gate.mjs` runs `npm audit` and fails on any high or critical
  advisory that `.github/audit-accept.toml` hasn't accepted (or whose acceptance has expired), the same threshold
  as the catalog validator (which doesn't read the accept list). The weekly run catches advisories published against an unchanged
  lockfile. GitHub's Dependabot alerts and security updates are also on, so a fix PR often arrives on its own.
- **vt-core.js drift:** fails if the committed `web/vt-core.js` isn't what `npm run build:web` produces.
- **Worker tests:** `cd worker && npm test`, contract tests against an in-memory R2.

`.github/workflows/pat-expiry.yml` checks `GH_PAT_TOKEN` every Monday and opens (or comments on) a
"GH_PAT_TOKEN needs regenerating" issue when it has under 14 days left or has stopped working.

## Pitfalls seen in practice

- **zsh doesn't word-split.** `set -- $var` or `for x in $list` in scripts
  run under zsh gets one argument holding the whole string. Query one field
  at a time, or use `${=var}`.
- **`gh pr checks` rows are tab-separated.** Split with `awk -F'\t'`.
- **The scaffold template is not a spec for this plugin.** Copy its
  dependency versions, not its `grafanaDependency`.
- **A green Dependabot PR can be a month old.** It was tested against a main
  that no longer exists. Check the base (step 6) before trusting it.
