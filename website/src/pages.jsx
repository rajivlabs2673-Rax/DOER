import Home, { meta as homeMeta } from './pages/Home';
import Privacy, { meta as privacyMeta } from './pages/Privacy';
import Support, { meta as supportMeta } from './pages/Support';

export const pages = {
  index: { Component: Home, meta: homeMeta },
  privacy: { Component: Privacy, meta: privacyMeta },
  support: { Component: Support, meta: supportMeta },
};
