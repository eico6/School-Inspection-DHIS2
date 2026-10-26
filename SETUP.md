## Getting started

Requires Node 22 or newer, npm and Git.

```bash
git clone git@github.uio.no:eivinhn/School-Inspection-DHIS2.git
cd School-Inspection-DHIS2
npm install
```

Then run these in two terminals:

```bash
npm run portal
```

```bash
npm start
```

`npm run portal` starts dhis-portal, a local proxy to our group instance
(https://research.im.dhis2.org/in5320g12) at http://localhost:9999. It keeps the
DHIS2 session cookie itself, which avoids the browser's cookie restrictions.
(The built-in `--proxy` option logs in but loops back to the login page with
this instance.)

Open http://localhost:3000 and log in with:

- Server: `http://localhost:9999`
- Username and password: the group login from the technical starting point

Keep the repo outside OneDrive. Use npm only (no yarn or pnpm).
