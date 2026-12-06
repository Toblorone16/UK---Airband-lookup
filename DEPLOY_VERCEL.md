# UK & Global Airband Lookup

A static HTML airband lookup app with Vercel serverless ADS-B proxy routes.

## Deploy on Vercel

1. Import this GitHub repository in Vercel.
2. Select the `copilot/vercel-adsb-proxy` branch, or create a pull request and merge it into the default branch.
3. Vercel will automatically publish `index.html` and `/api/adsb/*` routes.
4. Open the Vercel URL and test `Track Live` or `Refresh Overhead Radar`.

The live aircraft data is requested from the public `adsb.lol` service through same-origin proxy routes.
