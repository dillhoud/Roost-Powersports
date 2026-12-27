import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { legalWho } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy policy", description: "How Roost collects, uses and protects your personal information." };

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy policy"
      intro={`${legalWho()} respects your privacy. This policy explains what personal information we collect, why, who we share it with, and the choices you have. We handle personal information in line with Canada's Personal Information Protection and Electronic Documents Act (PIPEDA).`}
    >
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><b className="text-zinc-200">When you contact a dealer:</b> your name, email, and anything else you choose to give, such as your phone number, message, trade-in and whether you&apos;re interested in financing.</li>
          <li><b className="text-zinc-200">When you report a listing or use our contact form:</b> what you write, and your name and email if you give them.</li>
          <li><b className="text-zinc-200">If you sign in to save things:</b> your email address, the listings and searches you save, the price when you saved each listing, and whether you turned on email alerts. Dealers don&apos;t see your saved listings or searches.</li>
          <li><b className="text-zinc-200">Dealer accounts:</b> the dealership&apos;s business details, and the names and work emails of the owner and any staff they give a login.</li>
          <li><b className="text-zinc-200">Basic technical information:</b> like most websites, our hosting provider records things such as IP address, browser type and pages requested, for security and to keep the site running.</li>
        </ul>
        <p>You can browse Roost without giving us any personal information.</p>
      </section>
      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To send your enquiry to the dealer you contacted, so they can reply.</li>
          <li>To answer your messages and look into listings you report.</li>
          <li>To run dealer accounts, including emailing dealers about their leads.</li>
          <li>To email you sign-in links, and new listings that match a saved search, only if you turned those alerts on. Every alert email has a link to pause it, and you can delete saved searches anytime.</li>
          <li>To protect the site from spam, fraud and abuse, and to fix problems.</li>
        </ul>
        <p>We don&apos;t sell your personal information, and we don&apos;t use it for advertising.</p>
      </section>
      <section>
        <h2>Who we share it with</h2>
        <ul>
          <li><b className="text-zinc-200">The dealer you contact.</b> Your enquiry goes to that dealer only (the people at the dealership they give access to leads), along with where on Roost you found the unit, such as a saved search alert or a featured listing. Once they have it, the dealer is responsible for how they handle it under their own privacy practices.</li>
          <li><b className="text-zinc-200">Service providers</b> who run parts of the site for us: website hosting, our database, file storage and email delivery. They may only use the information to provide their service to us.</li>
          <li><b className="text-zinc-200">When the law requires it,</b> for example in response to a valid legal order.</li>
        </ul>
      </section>
      <section>
        <h2>Where it&apos;s stored</h2>
        <p>
          Some of our service providers store or process information outside Canada, including in the United States. While it&apos;s there, it may be subject to
          the laws of that country, including lawful access by its authorities.
        </p>
      </section>
      <section>
        <h2>Cookies and browser storage</h2>
        <p>
          We use a cookie only to keep dealers, signed-in buyers and Roost staff logged in. The &ldquo;compare&rdquo; list is saved in your own browser and isn&apos;t sent to us.
          We don&apos;t use advertising or tracking cookies. To see how the site is used (for example, how many people searched or viewed a listing),
          we count page events with a random number kept in your browser tab only for that visit. These counts don&apos;t include your IP address or
          anything that identifies you.
        </p>
      </section>
      <section>
        <h2>How long we keep it</h2>
        <p>
          We keep enquiries, reports and messages for as long as we need them for the purposes above, then delete them. Dealers can see the leads sent to them
          for as long as they have a Roost account.
        </p>
      </section>
      <section>
        <h2>Keeping it safe</h2>
        <p>We use reasonable safeguards, including encrypted connections and limited staff access. No system is perfectly secure, but we work to protect your information.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can ask to see the personal information we hold about you, have it corrected, or have it deleted, and you can withdraw your consent, subject to
          legal limits. To ask, <Link href="/contact">contact us</Link> and choose &ldquo;Privacy or my data&rdquo;. If you aren&apos;t satisfied with our answer,
          you can complain to the Office of the Privacy Commissioner of Canada.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>If we change this policy, we&apos;ll post the new version here and update the date at the top.</p>
      </section>
    </LegalPage>
  );
}
