# Phethie's Beauty and Glamour — Static Website V1

A responsive, single-page website built with HTML, CSS and vanilla JavaScript. No dependencies, build tools, server or database are required.

## Run on Ubuntu

Open `index.html` in Chrome, or from this folder run:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000

## Features

- Responsive homepage and branding
- Services plus an accordion price list for nails and toes (lowest to highest). Lashes, hair and massage say "on request"
- Gallery of nail photos cropped from the supplied Facebook screenshots
- WhatsApp booking enquiry form with name, service, preferred date/time and notes
- About section (without an invented biography)
- Location and Google Maps search link
- Reviews section awaiting genuine customer testimonials
- Promotions section awaiting confirmed specials
- Opening-hours enquiry and FAQs

## Business information

- Name: Phethie's Beauty and Glamour
- WhatsApp: 074 343 4539 (+27 74 343 4539) and 063 187 9586 (+27 63 187 9586)
- Facebook: https://www.facebook.com/profile.php?id=61589387414254
- Address: 91 Juta Street, Braamfontein, Johannesburg

## Before going live

1. Replace `assets/nails-1.jpg` through `nails-8.jpg` with original, high-resolution salon photos. These starter images are cropped from screenshots and may be blurry.
2. Confirm business address and Google Maps pin. The current Maps link performs an address search; it is not a verified pinned location.
3. Add an owner-approved biography, prices, treatment descriptions, opening hours, policies and genuine customer reviews.
4. Confirm any offers before publishing them. No unverified promotions, ratings or testimonials have been invented.
5. Check the WhatsApp number and test the booking form on a mobile phone.
6. Confirm permission to publish photos featuring clients.

## Editing

- Main content: `index.html`
- Colours and layout: `css/style.css` (`:root` variables at the top)
- Booking form and mobile navigation: `js/script.js`
- Images: `assets/`

## AWS hosting

Recommended: private S3 bucket with CloudFront Origin Access Control (OAC), CloudFront HTTPS and optionally Route 53 custom domain. Upload the contents of this directory (not the enclosing directory) to the S3 bucket. Configure CloudFront default root object `index.html`. Do not enable public S3 website hosting if using private S3 + OAC.


## Comments

Visitor comments run on AWS (API Gateway, Lambda, DynamoDB). See `backend/README.md` to deploy, then set the API address in `js/config.js`. Approve comments at `/admin.html`.
