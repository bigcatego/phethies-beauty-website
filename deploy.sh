#!/usr/bin/env bash

set -euo pipefail

BUCKET="phethies-beauty-437860542285"
DISTRIBUTION_ID="E90XOUCAX1Q2H"
WEBSITE="https://d260k120swgcmk.cloudfront.net"

cd "$(dirname "$0")"

# Optional preview mode
DRY_RUN=false

if [[ "${1:-}" == "--dry-run" ]]; then
    DRY_RUN=true
fi

echo "======================================"
echo " Phethie's Beauty and Glamour"
echo " AWS Deployment"
echo "======================================"

echo ""
echo "S3 Bucket: $BUCKET"
echo "CloudFront: $DISTRIBUTION_ID"
echo "Dry Run: $DRY_RUN"

# --------------------------------------
# Step 1: Verify required files
# --------------------------------------

echo ""
echo "Step 1: Checking website files..."

REQUIRED_FILES=(
    "index.html"
    "css/style.css"
    "js/script.js"
    "js/comments.js"
    "js/config.js"
    "admin.html"
    "assets/logo.png"
    "assets/services/nails-black-stiletto.webp"
    "assets/services/lashes-extension-closeup.webp"
    "assets/services/hair-braided-updo.webp"
    "assets/services/massage-spa.webp"
)

for file in "${REQUIRED_FILES[@]}"; do
    if [[ ! -f "$file" ]]; then
        echo "ERROR: Missing required file: $file"
        exit 1
    fi
done

echo "All required files found."

# --------------------------------------
# Step 2: Upload HTML
# --------------------------------------

echo ""
echo "Step 2: Uploading HTML..."

HTML_ARGS=()

if [[ "$DRY_RUN" == true ]]; then
    HTML_ARGS+=(--dryrun)
fi

aws s3 cp index.html "s3://$BUCKET/index.html" \
    --content-type "text/html; charset=utf-8" \
    --cache-control "public,max-age=300" \
    "${HTML_ARGS[@]}"

aws s3 cp admin.html "s3://$BUCKET/admin.html" \
    --content-type "text/html; charset=utf-8" \
    --cache-control "no-store" \
    "${HTML_ARGS[@]}"

# --------------------------------------
# Step 3: Upload CSS
# --------------------------------------

echo ""
echo "Step 3: Uploading CSS..."

CSS_ARGS=(
    --exclude "*"
    --include "style.css"
    --cache-control "public,max-age=3600"
)

if [[ "$DRY_RUN" == true ]]; then
    CSS_ARGS+=(--dryrun)
fi

aws s3 sync css/ "s3://$BUCKET/css/" \
    "${CSS_ARGS[@]}"

# --------------------------------------
# Step 4: Upload JavaScript
# --------------------------------------

echo ""
echo "Step 4: Uploading JavaScript..."

JS_ARGS=(
    --exclude "*"
    --include "script.js"
    --include "comments.js"
    --include "config.js"
    --include "gallery.js"
    --cache-control "public,max-age=3600"
)

if [[ "$DRY_RUN" == true ]]; then
    JS_ARGS+=(--dryrun)
fi

aws s3 sync js/ "s3://$BUCKET/js/" \
    "${JS_ARGS[@]}"

# --------------------------------------
# Step 5: Upload images
# --------------------------------------

echo ""
echo "Step 5: Uploading website images..."

IMAGE_ARGS=(
    --exclude "*"
    --include "logo.png"
    --include "*.webp"
    --include "social-preview.jpg"
    --include "services/*.webp"
    --cache-control "public,max-age=2592000"
)

if [[ "$DRY_RUN" == true ]]; then
    IMAGE_ARGS+=(--dryrun)
fi

aws s3 sync assets/ "s3://$BUCKET/assets/" \
    "${IMAGE_ARGS[@]}"

# --------------------------------------
# Step 6: Refresh CloudFront
# --------------------------------------

if [[ "$DRY_RUN" == false ]]; then

    echo ""
    echo "Step 6: Creating CloudFront invalidation..."

    aws cloudfront create-invalidation \
        --distribution-id "$DISTRIBUTION_ID" \
        --paths "/*"

else
    echo ""
    echo "Dry run: CloudFront invalidation skipped."
fi

# --------------------------------------
# Step 7: Deployment summary
# --------------------------------------

echo ""
echo "======================================"

if [[ "$DRY_RUN" == true ]]; then
    echo " DRY RUN COMPLETED"
    echo " No files were uploaded."
else
    echo " DEPLOYMENT COMPLETED"
fi

echo "======================================"

echo ""
echo "Website: $WEBSITE"
