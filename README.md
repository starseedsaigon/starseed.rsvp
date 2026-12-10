# Starseed site (Vercel)

Files
- index.html        the whole page (static)
- api/spots.js      GET  live number of places taken
- api/rsvp.js       POST a reservation (atomic, stops at 30, one row per phone number)
- api/guests.js     GET  your private guest list (needs ADMIN_KEY)

## Set up once
1. Push these files to your GitHub repo (replace the old index.html). Vercel deploys on every push.
2. Vercel dashboard > your project > Storage > Marketplace > "Upstash for Redis" (free plan) > Create, and connect it to the project.
   This adds the KV_REST_API_URL and KV_REST_API_TOKEN environment variables by itself.
3. Project > Settings > Environment Variables: add ADMIN_KEY = a long private password you choose.
   (Optional: SPOT_CAP = 30 to change the number of places.)
4. Redeploy (Deployments > ... > Redeploy) so the variables load.

## Use
- Guest list: https://www.starseed.asia/api/guests?key=YOUR_ADMIN_KEY  (add &format=csv for a spreadsheet)
- To reset the counter, in the Upstash console delete the keys starting with `starseed:`.
