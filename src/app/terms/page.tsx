import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL, legalWho } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of use", description: "The terms for using Roost." };

export default function TermsPage() {
  const law = LEGAL.province ? `the laws of ${LEGAL.province} and the federal laws of Canada that apply there` : "the laws of Canada and of the province where we are based";
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of use"
      intro={`These terms apply when you use Roost, the website run by ${legalWho()}. By using the site you agree to them. If you don't agree, please don't use the site.`}
    >
      <section>
        <h2>What Roost is</h2>
        <p>
          Roost is a place where Canadian dealers advertise powersports vehicles and buyers can find them. We don&apos;t own or sell the vehicles, and we
          aren&apos;t part of any sale. Any deal is between you and the dealer.
        </p>
      </section>
      <section>
        <h2>Listings</h2>
        <p>
          Dealers write their own listings and are responsible for their accuracy. Prices, availability, equipment and other details can change or be wrong.
          Always confirm the details, the vehicle&apos;s history and the final price with the dealer, and inspect the vehicle (or have it inspected) before you buy.
        </p>
      </section>
      <section>
        <h2>Deal ratings, values and research</h2>
        <p>
          Deal ratings, market values, payment estimates, buyer&apos;s checklists, offers and other research on Roost are estimates and general information
          to help you shop. They aren&apos;t appraisals, financial advice or a substitute for an inspection or a VIN and recall check. Paid placement never
          changes a deal rating, and featured listings are labelled.
        </p>
      </section>
      <section>
        <h2>Using the site</h2>
        <p>Please don&apos;t:</p>
        <ul>
          <li>send spam, false enquiries or false reports, or use the site to harass anyone;</li>
          <li>copy listings or data from the site in bulk, or use bots to collect it, without our written permission;</li>
          <li>try to break, overload or get around the security of the site.</li>
        </ul>
      </section>
      <section>
        <h2>Dealers</h2>
        <p>If you list on Roost as a dealer, you also agree that:</p>
        <ul>
          <li>you&apos;re a licensed dealer where your province requires one, and you&apos;re allowed to sell the units you list;</li>
          <li>your listings are accurate, describe real units you have for sale, and are updated or marked sold promptly;</li>
          <li>you follow the advertising and consumer protection laws that apply to you, including rules about how prices must be shown;</li>
          <li>you have the right to use the photos and text you post, and you allow us to show them on Roost and in links to Roost;</li>
          <li>you handle buyers&apos; enquiries in line with privacy law.</li>
        </ul>
        <p>Any pricing for dealers is set out separately, and we&apos;ll give notice before any change to it.</p>
      </section>
      <section>
        <h2>Our right to remove content</h2>
        <p>We may hide or remove any listing, or suspend any account, that breaks these terms, is reported as inaccurate or fraudulent, or that we reasonably think could harm buyers or the site.</p>
      </section>
      <section>
        <h2>Our content</h2>
        <p>The Roost name, design, research and other content we create belong to us. Listings belong to the dealers who post them. Brand names belong to their owners.</p>
      </section>
      <section>
        <h2>No warranty and limits on liability</h2>
        <p>
          We provide Roost &ldquo;as is&rdquo;. We work to keep it accurate and available, but we can&apos;t promise it will always be either. To the extent the
          law allows, we aren&apos;t responsible for any vehicle, any dealer&apos;s actions, or any loss that comes from using the site or relying on its
          information. Nothing in these terms limits rights you have under consumer protection law that can&apos;t be limited.
        </p>
      </section>
      <section>
        <h2>Links</h2>
        <p>Roost links to dealer and manufacturer websites. We don&apos;t control those sites and aren&apos;t responsible for them.</p>
      </section>
      <section>
        <h2>Changes and governing law</h2>
        <p>
          We may update these terms. We&apos;ll post the new version here and update the date at the top. These terms are governed by {law}. See our{" "}
          <Link href="/privacy">privacy policy</Link> for how we handle personal information.
        </p>
      </section>
    </LegalPage>
  );
}
