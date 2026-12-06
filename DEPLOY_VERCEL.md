# Fix: ADS-B proxy on Vercel

The API files need to be deployed with the site. They are in the `copilot/vercel-adsb-proxy` branch, but the repository's `main` branch did not contain them; linking Vercel to the repository normally deploys `main`. These routes are now also added to `main`.

## Check deployment

1. In Vercel, open the project and confirm **Production Branch** is `main`.
2. Redeploy the latest `main` commit (`Fix Vercel ADS-B route handlers`).
3. Test the routes directly in your browser:
   - `https://YOUR-SITE.vercel.app/api/adsb/track?q=BAW117`
   - `https://YOUR-SITE.vercel.app/api/adsb/point?lat=51.5&lon=-0.1&dist=35`
4. A working route returns JSON. `{"ac":[],...}` means the route is working but the provider did not find an aircraft; a Vercel 404 means the deployed project is still using a branch/deployment without the API files.

These routes use Vercel's standard Node.js API handler format and query adsb.lol server-to-server. They do not combine or scrape other flight-tracking websites.
