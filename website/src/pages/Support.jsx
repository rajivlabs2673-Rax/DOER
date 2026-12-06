import { site, to } from '../config';
import { DocPage } from '../components/Layout';
import { FAQ } from './Home';

export const meta = {
  title: 'Support',
  description: 'Help with DOER: setting it up in your browsers and on iPhone, how locks work, and how to reach us.',
};

const SETUP = [
  ['In your browser', 'Install DOER, then open its Details on the extensions page and turn on “Allow in Incognito”, so private windows are blocked too. Install it in every browser you use.'],
  ['On iPhone', 'Open DOER › Settings › Protect this iPhone and follow the steps in order. Each one closes a way around the lock.'],
  ['Sync', 'Sign in with Google in DOER’s Settings on each device. A lock started anywhere then locks everything.'],
];

export default function Support() {
  return (
    <DocPage>
      <h1>Support</h1>
      <p className="meta">Setting DOER up, and answers to common questions.</p>

      <h2>Set it up properly</h2>
      <div className="summary-grid">
        {SETUP.map(([title, body]) => <div key={title} className="summary-card"><h3>{title}</h3><p>{body}</p></div>)}
      </div>

      <h2>Questions</h2>
      <div className="faq-list">
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}<span aria-hidden="true" /></summary>
            <p>{a}</p>
          </details>
        ))}
      </div>

      <h2>Still stuck?</h2>
      <p>
        Open an issue at <a href={site.contactUrl}>{site.contactLabel}</a> and describe what happened, which browser or iPhone you use, and
        what you expected. Please don’t post personal details there. To delete your account, see the{' '}
        <a href={to('privacy/#delete')}>privacy policy</a>.
      </p>
    </DocPage>
  );
}
