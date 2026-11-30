# CRM + ERP sync
Node.js 20+, no dependencies. Run `npm test` for synthetic tests. Local: set API_TOKEN then `npm start`; GET http://localhost:3000/.

## Render deployment
Create a Web Service from this repository, choose Node, build command `npm install`, start command `npm start`. Set API_TOKEN in environment variables; never commit the token. Use the public service URL to receive JSON. The app binds to PORT on 0.0.0.0.

## Vercel
Import as Other, set API_TOKEN in environment variables, deploy. Root and /api/index return JSON.

Each request fetches a fresh snapshot; no persistent writes. Shared contacts heuristic: count independent components supported by low-frequency contacts, also collapse identical normalized names for detection only. This is not guaranteed to identify all shared contacts without actual data. No minimum amount filter: the task mentions «мелочёвка» but supplies no rule. Records left without contacts after removing shared contacts are retained, since the task specifies drops before merging only. Real endpoint unavailable in development environment.
