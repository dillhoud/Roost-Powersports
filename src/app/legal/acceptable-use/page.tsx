import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { BetaDraftNote } from "@/components/BetaDraftNote";

export const metadata: Metadata = { title: "Acceptable use policy", description: "What isn't allowed on Roost." };

// Plain-language beta draft written without a lawyer. Have it reviewed before full launch.
export default function AcceptableUse() {
  return (
    <LegalPage eyebrow="Legal" title="Acceptable use policy" intro="Everyone who uses Roost (buyers, dealers and their staff) agrees not to misuse it. Breaking these rules can get content removed and accounts suspended.">
      <BetaDraftNote />
      <section>
        <h2>Don&apos;t</h2>
        <ul>
          <li>Post anything false or misleading, including bait prices, fake listings, or units you don&apos;t have.</li>
          <li>Use buyer or dealer contact details for spam, resale, or anything other than the enquiry they were shared for.</li>
          <li>Upload content you don&apos;t have the right to use, or anything unlawful, hateful, harassing or sexually explicit.</li>
          <li>Upload viruses or files that aren&apos;t what they claim to be.</li>
          <li>Scrape, copy or bulk-download listings or data, or overload the site with automated requests.</li>
          <li>Try to get into accounts or areas you aren&apos;t allowed into, or test Roost&apos;s security without our written permission.</li>
          <li>Share your login, or keep using Roost after we&apos;ve suspended your account.</li>
          <li>Submit fake enquiries or reports.</li>
        </ul>
      </section>
      <section>
        <h2>Reporting</h2>
        <p>Use &ldquo;Report this listing&rdquo; on any listing, or contact us. Found a security problem? Tell us privately through the contact page and we&apos;ll respond.</p>
      </section>
    </LegalPage>
  );
}
