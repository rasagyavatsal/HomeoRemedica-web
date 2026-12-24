import { CONTACT_EMAIL } from '@/data/content'

export function PrivacyPage() {
  return (
    <main className="flex-1 px-5 pt-10 pb-20 md:px-8">

      <article className="mx-auto max-w-[44rem]">
        <header className="mb-9 border-b border-[var(--hr-border)] pb-7">
          <h1 className="font-brand text-[clamp(2.25rem,4.5vw,3.15rem)] leading-[1.08] font-semibold tracking-[-0.025em] text-[var(--hr-text)]">
            Privacy Policy
          </h1>
          <p className="mt-2.5 text-[13px] text-[var(--hr-text-subtle)]">Effective 24 December 2026</p>
        </header>

        <div className="space-y-3 text-[15.5px] leading-[1.7] text-[var(--hr-text-muted)] [&_a]:text-[var(--hr-accent-text)] [&_a]:underline [&_a]:underline-offset-3 [&_h2]:mt-9 [&_h2]:font-brand [&_h2]:text-[1.4rem] [&_h2]:leading-[1.25] [&_h2]:font-semibold [&_h2]:tracking-[-0.015em] [&_h2]:text-[var(--hr-text)] [&_h2:first-child]:mt-0 [&_li+li]:mt-1.5 [&_strong]:font-semibold [&_strong]:text-[var(--hr-text)] [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-[var(--hr-text-subtle)]">
          <h2>Who we are</h2>
          <p>
            HomeoRemedica is operated by Rasagya Vatsal, Mandi, Himachal Pradesh, India. Write to{' '}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> about this policy or your data.
            The same address reaches our grievance officer.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Account.</strong> Your email address and how you sign in: a password, or the
              name and email Google shares when you continue with Google. Firebase Authentication
              holds these; we never see your password.
            </li>
            <li>
              <strong>Chats.</strong> Your questions and the answers are saved to your account so
              they stay in sync across devices.
            </li>
            <li>
              <strong>Ratings.</strong> When you rate an answer, we keep the question, the answer,
              your rating, the reasons you chose and any comment.
            </li>
            <li>
              <strong>Billing.</strong> If you subscribe on our website, we store your subscription
              status, Dodo Payments customer and subscription IDs, billing period dates, and monthly
              Fast and Deep question counts. We never receive or store your card or UPI details.
            </li>
            <li>
              <strong>Technical.</strong> Your IP address, held briefly in memory to enforce rate
              limits and never saved.
            </li>
          </ul>
          <p>
            The app also stores on your device your theme, that you have seen the reference notice,
            the open chat and your sign-in session. We use no advertising, analytics or tracking
            cookies, and we do not sell data.
          </p>

          <h2>How we use it</h2>
          <p>
            To answer your questions, keep your chats on every device you sign in on, prevent abuse,
            and improve answers using your ratings.
          </p>

          <h2>Who processes it</h2>
          <ul>
            <li>
              <strong>Google Cloud and Firebase</strong> host the service and HomeoLM-1 memory
              model, sign you in and store accounts, chats and ratings.
            </li>
            <li>
              <strong>OpenRouter</strong> receives each question, recent conversation context, and
              retrieved historical notes to prepare the answer.
            </li>
            <li>
              <strong>Dodo Payments</strong> processes web subscription payments, taxes, invoices
              and billing portal sessions as Merchant of Record.
            </li>
          </ul>
          <p>These providers may process data outside India under their own terms.</p>

          <h2>Personal details</h2>
          <p>
            Do not enter personal details that identify anyone, such as names, contact details or ID
            numbers. If you do, you are responsible for having a lawful basis to share it.
          </p>

          <h2>How long we keep it</h2>
          <p>
            Until you delete it. Deleting a chat removes it. Deleting all chats removes your chats
            and ratings. Deleting your account removes your chats, your ratings and your sign-in.
            To prevent monthly allowance abuse if an account is deleted and recreated, we retain a
            one-way cryptographic hash of the normalized email address alongside that calendar
            month&apos;s usage count without storing the email address itself.
          </p>

          <h2>Your rights</h2>
          <p>
            You can ask to see, correct or erase your data, withdraw consent, or raise a grievance
            by writing to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We respond within
            30 days. You may also complain to the Data Protection Board of India.
          </p>

          <h2>Changes</h2>
          <p>
            We will update the effective date above and tell you in the app about significant
            changes.
          </p>
        </div>
      </article>
    </main>
  )
}
