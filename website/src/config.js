/** Settings for the DOER website. */
export const site = {
  /** Where the site lives (GitHub Pages, served from the repo's docs/ folder). */
  url: 'https://rajivlabs2673-rax.github.io/DOER',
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

/** Builds an address inside the site (the site is served under /DOER/). */
export const to = (path = '') => import.meta.env.BASE_URL + path;
