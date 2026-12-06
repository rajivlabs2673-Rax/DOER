/** Settings for the DOER website. */
export const site = {
  /** The site's full address: GitHub Pages, or the Vercel domain when built there (see vite.config.js). */
  url: import.meta.env.VITE_SITE_URL,
  /** Date shown at the top of the privacy policy. Change it whenever the policy changes. */
  legalUpdated: '6 December 2026',
  /**
   * Where people ask questions or request deletion. GitHub Issues for now; swap in a
   * support email (e.g. 'mailto:…') once there is one, and update Support/Privacy wording.
   */
  contactUrl: 'https://github.com/rajivlabs2673-Rax/DOER/issues',
  contactLabel: 'github.com/rajivlabs2673-Rax/DOER/issues',
  /** Chrome Web Store link once the extension is approved. Empty = "Coming soon". */
  chromeUrl: '',
  /** App Store link once the iPhone app is live. Empty = "Coming soon". */
  appStoreUrl: '',
};

/** Builds an address inside the site (under /DOER/ on GitHub Pages, at the root on Vercel). */
export const to = (path = '') => import.meta.env.BASE_URL + path;
