# crowleyconsulting.ca

Website for **Noah Crowley Asbestos and Designated Substances Consulting** (legal name: Noah Crowley Consulting).
Plain HTML, CSS and JavaScript, hosted free on GitHub Pages. No build step is needed to publish.

## What's here

| Page | Purpose |
| --- | --- |
| `index.html` | Home: building owners, landlords, contractors, reports |
| `building-owners.html`, `landlords.html` | Building owners and landlords: the Annual Asbestos Reassessment Program, full-building and pre-demolition DSS |
| `contractors.html` | Contractors: renovation-scope DSS, Bulk Material Sampling and call-outs, clearance air testing, training |
| `employers.html` | O. Reg. 490/09 duties; exposure monitoring not available yet (waits on a hygienist arrangement) |
| `obligation-check.html` | The Obligation Check quiz (routing rules in `assets/ncc-rules.js`, shared with NCC Office) |
| `services.html` | Service menu with three public starting prices; the rest by quote |
| `asbestos-testing-*.html` | Local search pages: Windsor, Leamington, Chatham, Sarnia, London |
| `designated-substance-survey.html`, `commercial-asbestos-survey.html`, `designated-substance-list-tender.html`, `asbestos-management-program.html`, `designated-substances-ontario.html`, `lead-paint-survey.html`, `asbestos-in-commercial-buildings.html` | Commercial search pages (Nov 25, 2026): one page per thing commercial buyers search for, each with its own FAQ |
| `asbestos-testing-before-renovation.html` and three more | Trigger pages for search |
| `guide-*.html` | The four lead-magnet checklists |
| `about.html`, `contact.html`, `privacy.html`, `404.html` | Supporting pages |
| `assets/config.js` | **Your form and booking links go here** |
| `tools/build.py` | Regenerates every page from one place (copy and contact details). The site quotes only its public "from" prices |
| `tools/prices.json` | **The public figures only:** three starting prices, turnarounds and counts, cut from the NCC price list. Never edit by hand, and never put the full list here |
| `tools/prices.py` | Fills the `[[tokens]]` in the copy from `prices.json`, and runs the two price guards on every build |

## Settings

Edit `assets/config.js` on GitHub (pencil icon) and commit:

```js
FORM_ENDPOINT: "https://formspree.io/f/xxxxxxx",   // where form submissions go
BOOKING_URL:   "https://calendly.com/your-link"    // where "Book a call" goes
```

Phone and email are written into every page for search engines. To change them, edit `SITE` at the top of
`tools/build.py` and run `python3 tools/build.py`, or ask Claude to rebuild with your details.

## Prices

Copy never types a price, percentage, turnaround or inclusion count. It writes a token such as `[[from.reno]]` or
`[[labDays]]`, and the build fills it from `tools/prices.json`. Every build then runs two guards and stops if either fails:

- **No typed prices:** `tools/build.py`, `assets/site.js` and `assets/ncc-rules.js` may not contain an NCC price or
  promise outside the documented `NOT_PRICES` list in `tools/prices.py` (fines, municipal fees, example lab results).
- **Nothing on the site the price list doesn't hold:** every price, percentage and turnaround on the built pages and
  `llms.txt` must be a value from `tools/prices.json`, and no token may be left unfilled.

The site shows three starting prices only: renovation-scope DSS, full-building DSS and Bulk Material Sampling, all "plus
samples". Everything else is by quote. `PUBLIC_PRICES` in `tools/prices.py` holds that list, and the build stops if the copy
uses any other price.

To change a price: change the Price Guide first, then ask Claude to run the price change routine. It rebuilds the
price list, cuts the public figures into `tools/prices.json`, rebuilds the site and opens the pull request.

