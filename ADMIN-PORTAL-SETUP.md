# Grace Photography Admin Portal

The media manager is available at `/admin.html` after the Vercel deployment completes.

## Secure admin login

The portal uses server-side username/password authentication. The password is stored only as a scrypt hash in Vercel, and the GitHub token is stored only as a Vercel Secret. The browser receives an `HttpOnly; Secure; SameSite=Strict` session cookie that expires after 8 hours. GitHub API writes are proxied through Vercel Functions and restricted to this repository's `assets/` folder on the `main` branch.

### One-time Vercel setup

Open **Vercel → gracyphotography project → Settings → Environment Variables** and add these four variables for **Production** (also add Preview if you intend to test the portal on preview deployments):

| Variable | Type | Value |
|---|---|---|
| `ADMIN_USERNAME` | Config | Choose the admin login name |
| `ADMIN_PASSWORD_HASH` | Secret | Scrypt hash generated using the command below |
| `ADMIN_SESSION_SECRET` | Secret | A random secret of at least 32 characters |
| `GITHUB_TOKEN` | Secret | Fine-grained GitHub token for this repository |

Generate a password hash on your computer with Node.js. Replace `YOUR_NEW_PASSWORD` locally; do not send the password or hash in chat:

```bash
node -e "const c=require('crypto');const p=process.argv[1];const s=c.randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+c.scryptSync(p,s,64).toString('hex'))" "YOUR_NEW_PASSWORD"
```

Generate the session secret locally:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

For `GITHUB_TOKEN`, create a fine-grained token while signed in as `gracephoto27-debug`: https://github.com/settings/personal-access-tokens/new. Select **Only select repositories → gracyphotography** and grant **Contents: Read and write**. Do not add the token to GitHub source files, browser storage, or chat.

After saving the variables, redeploy the Production deployment in Vercel. The admin portal will then accept the configured username and password.

## Admin sections

- **Dashboard** — repository connection and publishing overview.
- **Home Page** — replace the three hero slide images.
- **Images** — replace images in Wedding & Reception (36), Christian & Muslim Wedding (6), Pre & Post-Wedding (10), Baby Photography (11), Maternity Photography (19), Housewarming & Grahapravesam (10), Puberty Photography (10), Featured Gallery (6), and the site logo.
- **Videos** — edit the six YouTube links, titles and Cinematic / Traditional category. The first two videos also appear on the homepage.

## How image replacement works

The manager replaces the image at the existing GitHub path. For example, Wedding image 01 remains:

`assets/portfolio/wedding-reception/wedding-01.jpg`

The portal converts the uploaded picture to the target slot's existing format, limits its longest side to 2600px, and optimizes it before committing. Because Vercel Function requests have a payload limit, optimized image uploads are limited to 3 MB. The filename and page layout do not change.

The first homepage hero image is also Featured Gallery image 01, so it is shown as a shared slot and cannot be removed from the portal. Other portfolio image files can be removed; the corresponding site image slot will then be blank until a replacement is uploaded.

## How video updates work

The six YouTube entries are stored in `assets/video-manifest.json`. The homepage and `cinematic-videos.html` read that manifest when they load. The portal updates the YouTube ID, title and category in the manifest. Videos continue to open in the website's in-page player.

Large MP4 files are not uploaded to GitHub by this portal. Use YouTube links for the video manager.

## Publishing

Each successful replacement creates a commit on the `main` branch. When the repository is connected to Vercel with Git deployments enabled, Vercel builds and publishes the new site automatically.
