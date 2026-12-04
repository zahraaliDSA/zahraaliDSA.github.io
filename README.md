# Zahra Ali — portfolio

My personal portfolio site. Plain HTML, CSS and JavaScript, with no build step and no dependencies.

```
index.html          the page
assets/styles.css   all styling
assets/sky.js       the live sky: star positions, twilight, lensing, the Big Dipper
assets/stars.js     the star catalogue (data only)
assets/charts.js    research charts
assets/site.js      phone menu, tappable stars, project markers
assets/figures/     charts from the research repositories
projects/           one case-study page per project
```

## Put it online with GitHub Pages

1. Create a new public repository on GitHub named **`zahraaliDSA.github.io`**. (GitHub usernames are case-insensitive here, so `zahraalidsa.github.io` works too.)
2. Upload `index.html`, the `assets` folder and this README to the repository: **Add file → Upload files** (you can drag the whole folder in), then commit.
3. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, then pick `main` and `/ (root)`, and save.
4. After a minute or two, the site is live at `https://zahraaliDSA.github.io`.

If you'd rather use a different repository name (for example `portfolio`), the steps are the same. The site will then be at `https://zahraaliDSA.github.io/portfolio`.

## Editing

- **Text:** everything is plain HTML in `index.html`. Search for a phrase and change it.
- **Résumé:** when the PDF is ready, add it as `resume.pdf` and a link next to LinkedIn and GitHub in the contact section.
- **Colors:** they're defined at the top of `assets/styles.css` (`--gold`, `--ink`, and so on).
- **Constellation:** the star positions are in the `wide` and `narrow` arrays in the script at the bottom. There's one star per project, in date order.

## The constellation

The eight gold project stars are the Big Dipper plus 23 Ursae Majoris, a star in the Great Bear's head, placed from their real J2000 positions (Alkaid, Mizar, Alioth, Megrez, Phecda, Merak, Dubhe, 23 UMa; see `DIPPER` in `assets/sky.js`). They're joined in date order, and the last line closes the bowl. The shape is tilted 10°, one of the real orientations the Dipper takes as it circles Polaris.

## The sky

The background is the real sky over Calgary on the night of each visit, from dusk to dawn, computed live in the browser:

- **Stars:** 3,232 stars brighter than magnitude 5.6 from the Hipparcos catalogue (XHIP compilation), using data from the [d3-celestial](https://github.com/ofrohn/d3-celestial) project. The data is in `assets/stars.js`.
- **Motion:** each star's altitude and azimuth come from `sin a = sin φ sin δ + cos φ cos δ cos H`, using local sidereal time. Scrolling maps to time between the sun reaching 11° below the horizon at dusk and at dawn.
- **Lensing:** the cursor acts as a point-mass gravitational lens (`β = θ − θE²/θ`), with two images per star and magnification applied.
- **Research charts:** the Buried Signals recovery chart and the Observer Effect dot field are drawn from the measured results in `assets/charts.js`. The dot field shows group sizes only; dot positions are random.
- **Location:** to show a different city, change `LAT` and `LON` near the top of `assets/sky.js`.

## Performance

The sky redraws every frame only while something is moving, at most 30 times a second on phones. With *reduce motion* turned on in the visitor's system settings, it holds still and redraws only on scroll, resize or cursor movement.
