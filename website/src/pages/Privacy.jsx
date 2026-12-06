import { site } from '../config';
import { DocPage } from '../components/Layout';

export const meta = {
  title: 'Privacy Policy',
  description: 'What DOER stores, what it never sends anywhere, and how to delete your data. DOER checks pages on your device and never tracks what you browse.',
};

const toc = [
  ['local', 'Without signing in'],
  ['pages', 'Pages you visit'],
  ['sync', 'If you sign in'],
  ['voice', 'iPhone app: voice planning'],
  ['never', 'What we never do'],
  ['extensions', 'Other extensions'],
  ['delete', 'Deleting your data'],
  ['children', 'Children'],
  ['changes', 'Changes'],
  ['contact', 'Contact'],
];

export default function Privacy() {
  return (
    <DocPage>
      <h1>Privacy Policy</h1>
      <p className="meta">For the DOER — Lock In browser extension and the DOER iPhone app. Last updated: {site.legalUpdated}.</p>

      <div className="summary-grid">
        <div className="summary-card"><h3>Checked on your device</h3><p>Blocking, the page check and YouTube Focus mode all run in your browser. Your browsing never leaves it.</p></div>
        <div className="summary-card"><h3>No account needed</h3><p>Everything works without signing in. Sign in only if you want sync between your devices.</p></div>
        <div className="summary-card"><h3>Never sold</h3><p>No ads, no analytics, no trackers. We don’t sell or share your data with anyone.</p></div>
      </div>

      <nav className="toc" aria-label="On this page">
        {toc.map(([id, label]) => <a key={id} href={'#' + id}>{label}</a>)}
      </nav>

      <h2 id="local">1. Without signing in</h2>
      <p>Everything stays in your browser’s own storage on your device. Nothing is sent to us. This includes:</p>
      <ul>
        <li>your lock (start time, end time and the goal you typed),</li>
        <li>your settings (categories, your own blocked sites, YouTube mode, block page theme and picture),</li>
        <li>your to-do list,</li>
        <li>your stats (sessions, hours locked in, day streak, and how often each blocked site was tried),</li>
        <li>sites the page check caught as adult content.</li>
      </ul>
      <p>Uninstalling the extension deletes all of it.</p>

      <h2 id="pages">2. Pages you visit</h2>
      <p>
        To block sites, DOER looks at the address of each page you open. For pages that aren’t on a block list it reads the page’s
        title, description and text to tell whether it’s porn. On YouTube it reads a video’s length, category, title and description to
        decide whether it’s a study video. <strong>All of this happens on your device.</strong> No page address, page content or browsing
        history ever leaves your browser or is stored on a server.
      </p>

      <h2 id="sync">3. If you sign in (optional sync)</h2>
      <p>
        Signing in with Google lets a lock, your to-do list and your settings sync between your browsers and the DOER iPhone app. Sign-in
        is handled by Supabase (our database provider) and Google. We then store:
      </p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>What</th><th>Why</th></tr></thead>
          <tbody>
            <tr><td>Your Google account email, name and profile picture, and a user ID</td><td>To know which data is yours. We don’t use them for anything else.</td></tr>
            <tr><td>Your current lock: start time, end time, the goal you typed, and which device started it</td><td>So a lock started anywhere locks all your devices.</td></tr>
            <tr><td>Your to-dos: text, details, steps, day, done or not, and when they changed</td><td>So your to-do list is the same everywhere.</td></tr>
            <tr><td>Your blocking settings: categories, your own blocked sites, YouTube mode, lock length, block page theme, “Back to work” address</td><td>So your settings are the same everywhere. Your own block page picture is <em>not</em> uploaded.</td></tr>
            <tr><td>iPhone app only: a random key for each device you connect, and an optional 4-digit passcode you choose to give a trusted person</td><td>So iPhone Shortcuts can check the lock, and so the passcode can be shown to you later.</td></tr>
          </tbody>
        </table>
      </div>
      <p>Your browsing history, stats and caught sites are never synced. Each account can only read its own data. Data is sent over HTTPS and stored with Supabase.</p>

      <h2 id="voice">4. iPhone app: voice planning</h2>
      <p>
        If you use voice planning in the DOER iPhone app, what you say is turned into text on your iPhone. That text, with your recent
        to-dos (to understand misheard words), is sent to Anthropic’s Claude API to turn it into to-dos. It is not used to train AI
        models and we don’t keep it. The browser extension does not use this.
      </p>

      <h2 id="never">5. What we never do</h2>
      <ul>
        <li>We don’t sell, rent or share your data with anyone, and we don’t use it for ads.</li>
        <li>We don’t use analytics, tracking or crash-reporting tools, in the apps or on this website.</li>
        <li>We don’t use your data for anything except running DOER’s features.</li>
      </ul>
      <p>
        DOER’s use of information received from Google APIs adheres to the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the
        Limited Use requirements. Data from the Chrome Web Store is handled under the{' '}
        <a href="https://developer.chrome.com/docs/webstore/program-policies/limited-use">Chrome Web Store Limited Use policy</a>.
      </p>

      <h2 id="extensions">6. Other extensions</h2>
      <p>
        During a lock, DOER switches off other extensions that can route your traffic (VPN and proxy extensions) and switches them back on
        when the lock ends. It only reads their name and permissions to find them, and keeps the list of ones it switched off on your device.
      </p>

      <h2 id="delete">7. Deleting your data</h2>
      <p>
        Signing out stops syncing. To delete your synced account and everything stored with it, contact us as described below and we’ll
        delete it within 30 days. Deleting your account removes your lock, to-dos, settings and device keys for good.
      </p>

      <h2 id="children">8. Children</h2>
      <p>DOER is not directed at children under 13 and we don’t knowingly collect data from them.</p>

      <h2 id="changes">9. Changes</h2>
      <p>If this policy changes, we’ll update the date at the top of this page. Big changes will also be shown in the apps.</p>

      <h2 id="contact">10. Contact</h2>
      <p>
        Questions or deletion requests: open an issue at <a href={site.contactUrl}>{site.contactLabel}</a>. For a deletion request, don’t
        post your email there: just ask, and we’ll reply with a private way to confirm it’s your account.
      </p>
    </DocPage>
  );
}
