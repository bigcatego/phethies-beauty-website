# Comments backend (AWS)

API Gateway + Lambda + DynamoDB in `af-south-1` (Cape Town), same region as the website bucket.
Cost: pay per request, which is close to R0 for a salon website.

## One-time setup

1. Install the SAM tool (once): https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html
   (on Ubuntu `pipx install aws-sam-cli` also works).
2. Make an admin password and SAVE IT somewhere safe:
   ```
   openssl rand -hex 16
   ```
3. Deploy:
   ```
   cd backend
   sam build
   sam deploy --stack-name phethies-comments --region af-south-1 \
     --resolve-s3 --capabilities CAPABILITY_IAM \
     --parameter-overrides "AdminKey=PASTE_YOUR_PASSWORD_HERE"
   ```
4. Get the API address:
   ```
   aws cloudformation describe-stacks --stack-name phethies-comments --region af-south-1 \
     --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text
   ```
5. Paste it into `js/config.js`:
   `window.PHETHIE_API = "https://xxxx.execute-api.af-south-1.amazonaws.com";`
6. Test locally at http://127.0.0.1:8000 then deploy the website (`./deploy.sh` or push to main).

## Using it

- Visitors leave a star rating, name and comment. It is saved as PENDING and is NOT public.
- Open `https://www.phethiesbeauty.co.za/admin.html`, enter your password, press Approve or Delete.
- Approved comments appear on the site straight away.

## Protection built in

Approval before anything is public, a hidden trap field for bots, links are rejected,
length limits, request rate limits on the API, and text is always shown as plain text.

## Updating or removing

- Change code: edit, then run `sam build && sam deploy` again with the same command.
- Change the password: deploy again with a new `AdminKey`.
- The comments table is kept even if the stack is deleted (so comments are never lost by accident).
