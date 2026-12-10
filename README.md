# Starseed in Saigon: RSVP site

```
index.html            the full page (fonts and images are built in)
apps-script/Code.gs   the backend: paste into Google Apps Script (not served by Vercel)
.vercelignore         keeps apps-script/ and this README off the live site
```

How it works: **your domain (Vercel)** → form → **Google Apps Script** → row in **Google Sheet** + emails via **Resend**.
No API key lives in this repo.

## 1. Put the site online
1. Upload this folder to a new GitHub repo.
2. In Vercel, go to **Add New → Project**, import the repo and click **Deploy**.
3. In the Vercel project, go to **Settings → Domains** and add your domain.

The page works now. Until step 3 is done, guests go straight to the WhatsApp step.

## 2. Google Sheet and Apps Script
1. Create a new Google Sheet. The "RSVP" tab is created automatically on the first RSVP.
2. Go to **Extensions → Apps Script**, delete the sample code and paste in `apps-script/Code.gs`.
3. At the top of the code, set `FROM` to your domain, e.g. `Starseed <rsvp@send.yourdomain.com>`.
4. Click **Deploy → New deployment → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Allow the permissions. If you see "Google hasn't verified this app", click **Advanced → Go to project**.
6. Copy the web app URL (it ends in `/exec`).
7. In `index.html`, search for `PASTE_YOUR_APPS_SCRIPT_URL_HERE`, replace it with that URL and commit. Vercel redeploys by itself.

## 3. Resend (emails)
1. On resend.com, go to **Domains → Add domain** and enter `send.yourdomain.com`.
2. Copy each DNS record into **Vercel → Domains → yourdomain.com → DNS Records**.
3. In Resend, click **Verify**.
4. Under **API Keys**, create a key with sending access.
5. In Apps Script, open **Project Settings → Script Properties** and add `RESEND_API_KEY` with the key as its value.
6. In the editor, select the `testSend` function and click **Run**. You should get a test email at the host address.

## 4. Test
Fill in the form on your domain. You should see three things:
- a new row in the Sheet (column H shows the email status)
- a confirmation email for the guest
- a notification email for the host

## Changing things later
- **Page:** edit `index.html` and commit, and Vercel updates the site. Keep your `SCRIPT_URL`.
- **Emails:** edit them in Apps Script, then go to **Deploy → Manage deployments → Edit → Version: New version → Deploy**. The URL stays the same.
