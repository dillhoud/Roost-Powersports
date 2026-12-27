import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { BetaDraftNote } from "@/components/BetaDraftNote";
import { legalWho } from "@/lib/legal";

export const metadata: Metadata = { title: "Dealer agreement", description: "The terms for dealers who list inventory on Roost." };

// Plain-language beta draft written without a lawyer. Have it reviewed before full launch.
export default function DealerAgreement() {
  return (
    <LegalPage eyebrow="Legal · Dealers" title="Dealer agreement" intro={`This agreement is between your dealership and ${legalWho()}. It applies when you create a dealer account or list inventory on Roost, alongside our Terms of use and Privacy policy.`}>
      <BetaDraftNote />
      <section>
        <h2>Who can list</h2>
        <p>Roost is for licensed, registered businesses that sell powersports vehicles in Canada. You confirm the business details you give us are true, and you&apos;ll keep them up to date. We may ask for proof before verifying your dealership, and we can decline or end any account.</p>
      </section>
      <section>
        <h2>Your listings</h2>
        <ul>
          <li>You&apos;re responsible for everything in your listings: price, condition, equipment, photos, VIN, history and availability.</li>
          <li>You only list units you have, or can get, for sale, and you remove or mark sold units promptly.</li>
          <li>You follow the <Link href="/legal/listing-rules">listing rules</Link> and the <Link href="/legal/acceptable-use">acceptable-use policy</Link>, plus the consumer-protection, advertising and dealer-licensing laws of your province.</li>
          <li>You have the right to use the photos and text you upload, and you let Roost show, resize and store them to run the marketplace and promote your listings.</li>
        </ul>
      </section>
      <section>
        <h2>Buyer enquiries</h2>
        <p>Roost passes buyer enquiries to you. Use a buyer&apos;s contact details only to answer their enquiry and for follow-up they&apos;d reasonably expect, and follow Canada&apos;s anti-spam law (CASL) and privacy law. Don&apos;t sell or share them.</p>
      </section>
      <section>
        <h2>Your team</h2>
        <p>You&apos;re responsible for the staff logins you create and what they do. Keep passwords private and remove access when someone leaves.</p>
      </section>
      <section>
        <h2>What Roost does</h2>
        <p>Roost shows your listings to buyers, sends you their enquiries and gives you tools to manage inventory. Roost isn&apos;t part of any sale and doesn&apos;t guarantee a number of views or leads. Deal ratings and market values are Roost&apos;s own estimates. Roost may review, hide or remove listings that break these rules or that buyers report.</p>
      </section>
      <section>
        <h2>Price</h2>
        <p>Roost is free during the beta. Roost doesn&apos;t take payment, run subscriptions or send invoices. If that changes, we&apos;ll tell you at least 60 days ahead, and you can close your account before any charge.</p>
      </section>
      <section>
        <h2>Suspension and closing</h2>
        <p>You can close your account at any time by <Link href="/contact">contacting us</Link>. Roost can suspend or close an account that breaks this agreement, misleads buyers, or puts buyers or the marketplace at risk. While suspended, your listings are hidden and logins stop working.</p>
      </section>
      <section>
        <h2>Liability</h2>
        <p>The service is provided as it is during the beta. To the extent the law allows, Roost isn&apos;t liable for lost sales or indirect losses, and you&apos;re responsible for claims that come from your listings or your dealings with buyers.</p>
      </section>
    </LegalPage>
  );
}
