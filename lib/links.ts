/**
 * Every outside page DOER opens, in one place. The pages live on the DOER website
 * (the `website/` folder in this repo, hosted on Vercel; a copy stays on GitHub Pages).
 */
const website = 'https://doer-rosy.vercel.app';

export const links = {
  /** The website's home page. */
  website: website + '/',
  /** Privacy Policy (needed for the App Store and the Chrome Web Store). */
  privacy: website + '/privacy/',
  /** Support page (setup help, FAQ and how to reach us). */
  support: website + '/support/',
};
