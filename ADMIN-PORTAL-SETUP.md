# Grace Photography Admin Portal

The media manager is available at `/admin.html` after the Vercel deployment completes.

## Secure connection

The portal uses a GitHub fine-grained personal access token. The token is entered by the site owner at sign-in and kept only in the current browser tab's `sessionStorage`. It is not stored in the repository, HTML, CSS, JavaScript, or a public Vercel environment variable.

1. Sign in to GitHub as `gracephoto27-debug`.
2. Open https://github.com/settings/personal-access-tokens/new.
3. Create a fine-grained token. Choose an expiry date (a short expiry is recommended).
4. Under **Repository access**, choose **Only select repositories**, then select `gracyphotography`.
5. Under **Repository permissions**, set **Contents** to **Read and write**. Metadata read permission is automatic.
6. Generate the token and paste it into the Admin Portal connection screen.
7. The portal verifies the GitHub account and repository write permission before opening the dashboard.

The portal accepts the repository owner account `gracephoto27-debug` only. Never share the token. Sign out after making updates. If a token expires, create a new one and connect again.

## Admin sections

- **Dashboard** — repository connection and publishing overview.
- **Home Page** — replace the three hero slide images.
- **Images** — replace images in Wedding & Reception (36), Christian & Muslim Wedding (6), Pre & Post-Wedding (10), Baby Photography (11), Maternity Photography (19), Housewarming & Grahapravesam (10), Puberty Photography (10), Featured Gallery (6), and the site logo.
- **Videos** — edit the six YouTube links, titles and Cinematic / Traditional category. The first two videos also appear on the homepage.

## How image replacement works

The manager replaces the image at the existing GitHub path. For example, Wedding image 01 remains:

`assets/portfolio/wedding-reception/wedding-01.jpg`

The portal converts the uploaded picture to the target slot's existing format, limits its longest side to 2600px, and optimizes it before committing. Image uploads are limited to 10 MB after optimization. The filename and page layout do not change.

The first homepage hero image is also Featured Gallery image 01, so it is shown as a shared slot and cannot be removed from the portal. Other portfolio image files can be removed; the corresponding site image slot will then be blank until a replacement is uploaded.

## How video updates work

The six YouTube entries are stored in `assets/video-manifest.json`. The homepage and `cinematic-videos.html` read that manifest when they load. The portal updates the YouTube ID, title and category in the manifest. Videos continue to open in the website's in-page player.

Large MP4 files are not uploaded to GitHub by this portal. Use YouTube links for the video manager.

## Publishing

Each successful replacement creates a commit on the `main` branch. When the repository is connected to Vercel with Git deployments enabled, Vercel builds and publishes the new site automatically. Use a hard refresh (Ctrl + Shift + R) after deployment if a browser shows cached images.
