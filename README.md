# Kowkab Media Initiative website

Static site. Edit content at `/admin` (Decap CMS) after deploying on Netlify with Identity and Git Gateway enabled.
Content lives in `content/site.json`; uploaded pictures go to `img/uploads/`.
ok
done

## Admin panel
Edit content at https://kowkabmedia.com/admin (sign in with GitHub account carab147).

## Blog
Articles are Markdown files in `content/blog/`, and the about, contact and privacy pages are in `content/pages/`.
Add or edit articles in the admin panel under "Blog articles". When a change reaches `main`, a GitHub Action rebuilds the pages.
To build by hand: `npm ci --prefix tools && npm run build --prefix tools`.
Do not edit `blog/`, `about/`, `contact/`, `privacy/`, `404.html`, `sitemap.xml`, `robots.txt` or `ads.txt`. The build overwrites them.

Google ads: put the AdSense publisher ID in the admin panel under "Blog settings". That adds the ad code to the English articles, puts the account tag on every page including the home page, and creates `ads.txt`.
