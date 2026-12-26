import { JigsawInfo } from './jigsaw-info';
import Link from 'next/link';
import { useProducts } from './jigsaw-products';

const ROOT = '/dashboard/ai-jigsaw';

export const JIGSAW_SETUP_STEPS = [
  { title: 'Team Access', description: 'Add users. Each signs in with their email and a verification code.', href: '/dashboard/users', label: 'Manage users' },
  { title: 'Business Telephone Numbers', description: 'Connect your Telnyx number. Set extensions, voicemail, recording notice and routing.', href: '/dashboard/phone-numbers', label: 'Phone numbers' },
  { title: 'ATS/CRM', description: 'Authorise API access, then map statuses and skills.', href: `${ROOT}/ats`, label: 'Connect ATS' },
  { title: 'WhatsApp & SMS', description: 'Link your WhatsApp Business Account, load approved templates and set SMS fallback.', href: `${ROOT}/whatsapp`, label: 'WhatsApp settings' },
  { title: 'AI Providers', description: 'Connect OpenAI and Claude.', href: `${ROOT}/ai`, label: 'Connect AI' },
  { title: 'Microsoft 365', description: 'Your administrator approves CallPilot in Microsoft Entra, then you select mailboxes.', href: `${ROOT}/microsoft365`, label: 'Connect 365' },
  { title: 'Timesheets', description: 'Link your timesheet system by API, or import a CSV export.', href: `${ROOT}/timesheets`, label: 'Connect timesheets' },
  { title: 'Accounting', description: 'Connect Xero to bring in client, revenue and margin data.', href: `${ROOT}/xero`, label: 'Connect Xero' },
  { title: 'Automations', description: 'Choose workflows, triggers and schedules for each layer.', href: `${ROOT}/automations`, label: 'Set up automations' },
  { title: 'Test & Go Live', description: 'Run test calls and messages, then switch each layer live.', href: `${ROOT}/workspace/phone`, label: 'Run tests' },
] as const;

/** Setup navigation uses the existing integration screens; it never changes credentials or live mode. */
// The plan key each step needs; steps without one apply to every client.
const STEP_PLAN: Record<string, string> = { 'Business Telephone Numbers': 'voip', 'ATS/CRM': 'ats', 'WhatsApp & SMS': 'whatsapp', 'AI Providers': 'ai', 'Microsoft 365': 'microsoft365', Timesheets: 'timesheets', Accounting: 'xero', Automations: 'automations', 'Test & Go Live': 'voip' };

export function JigsawSetup() {
  const products = useProducts();
  const steps = JIGSAW_SETUP_STEPS.filter((step) => !products || !STEP_PLAN[step.title] || products.includes(STEP_PLAN[step.title]));
  return <div className="jigsaw-setup">
    <header className="jigsaw-setup-heading">
      <div>
        <h1>AI Jigsaw Setup</h1>
      </div>
      <Link href={ROOT} className="jigsaw-setup-back">Back to overview</Link>
    </header>
    <ol className="jigsaw-setup-grid" aria-label="Connection steps">
      {steps.map((step, index) => <li className="jigsaw-setup-step" key={step.title}>
        <span className="jigsaw-setup-number">{index + 1}</span>
        <div className="jigsaw-setup-copy">
          <h2>{step.title}</h2><JigsawInfo>{step.description}</JigsawInfo>
        </div>
        <Link href={step.href} className="jigsaw-setup-action">{step.label}</Link>
      </li>)}
    </ol>
    <p className="jigsaw-setup-note">Only an authorised administrator should approve integrations and save credentials.</p>
  </div>;
}
