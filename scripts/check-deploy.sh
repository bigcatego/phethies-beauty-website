#!/usr/bin/env bash
# Read-only health check for the deployment chain. Changes nothing.
# Usage: ./scripts/check-deploy.sh
set -uo pipefail
cd "$(dirname "$0")/.."
BUCKET="phethies-beauty-437860542285"; REGION="af-south-1"; DIST="E90XOUCAX1Q2H"
ROLE="PhethiesBeautyGitHubDeployRole"; CF="https://d260k120swgcmk.cloudfront.net"
ok(){ echo "  [ OK ] $*"; }; bad(){ echo "  [FAIL] $*"; FAILS=$((FAILS+1)); }; FAILS=0

echo "1. Git"
git rev-parse --git-dir >/dev/null 2>&1 && ok "this is a git repository" || bad "not a git repository"
echo "   remote : $(git remote get-url origin 2>/dev/null || echo none)"
echo "   branch : $(git branch --show-current)   (workflow triggers on: main)"
[ "$(git branch --show-current)" = "main" ] && ok "on main" || bad "not on main, pushes to this branch will NOT deploy"
for f in .github/workflows/deploy.yml sitemap.xml robots.txt admin.html js/comments.js js/config.js; do
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && ok "tracked: $f" || bad "NOT committed to git: $f"
done
[ -n "$(git status --porcelain)" ] && bad "uncommitted changes exist (git status)" || ok "working tree clean"
git fetch origin >/dev/null 2>&1 && { [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main 2>/dev/null)" ] && ok "local main == origin/main (pushed)" || bad "local main differs from origin/main (not pushed?)"; } || echo "   (could not reach GitHub to compare)"

echo "2. AWS identity and region"
aws sts get-caller-identity --query Account --output text >/dev/null 2>&1 && ok "AWS credentials work (account $(aws sts get-caller-identity --query Account --output text))" || bad "AWS credentials missing/expired"
LOC=$(aws s3api get-bucket-location --bucket "$BUCKET" --query LocationConstraint --output text 2>/dev/null)
[ "$LOC" = "$REGION" ] && ok "bucket is in $REGION" || bad "bucket region is '$LOC' (expected $REGION)"

echo "3. GitHub deploy role (OIDC)"
aws iam list-open-id-connect-providers --query 'OpenIDConnectProviderList[].Arn' --output text 2>/dev/null | grep -q token.actions.githubusercontent.com && ok "GitHub OIDC provider exists" || bad "no GitHub OIDC provider in this account"
TRUST=$(aws iam get-role --role-name "$ROLE" --query 'Role.AssumeRolePolicyDocument' --output json 2>/dev/null)
if [ -z "$TRUST" ]; then bad "role $ROLE does not exist"; else
  ok "role $ROLE exists"
  echo "$TRUST" | grep -q "refs/heads/main" && ok "trust policy allows branch main" || bad "trust policy does not mention refs/heads/main"
  echo "$TRUST" | grep -q "bigcatego/phethies-beauty-website" && ok "trust policy names the right repo" || bad "trust policy repo name differs from bigcatego/phethies-beauty-website"
  echo "$TRUST" | grep -q "sts.amazonaws.com" && ok "audience is sts.amazonaws.com" || bad "audience condition missing"
fi

echo "4. What is live"
LIVE=$(curl -s "$CF/" | grep -c reviewForm); [ "$LIVE" -ge 1 ] && ok "CloudFront serves the new Reviews form" || bad "CloudFront still serves an OLD index.html"
aws s3 ls "s3://$BUCKET/js/" 2>/dev/null | grep -q comments.js && ok "comments.js is in S3" || bad "comments.js is NOT in S3"
echo; [ "$FAILS" -eq 0 ] && echo "All checks passed." || echo "$FAILS check(s) failed. Fix the first FAIL first."
