import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { BetaDraftNote } from "@/components/BetaDraftNote";

export const metadata: Metadata = { title: "Listing rules", description: "What every listing on Roost needs, and what isn't allowed." };

// Plain-language beta draft written without a lawyer. Have it reviewed before full launch.
export default function ListingRules() {
  return (
    <LegalPage eyebrow="Legal · Dealers" title="Listing rules" intro="These rules keep listings on Roost accurate and comparable, so buyers trust them and dealers compete fairly.">
      <BetaDraftNote />
      <section>
        <h2>Every listing</h2>
        <ul>
          <li>One real unit per listing, that you have for sale (or have on order, clearly marked).</li>
          <li>The year, make, model, condition and price as they really are. Used units show their actual kilometres or hours.</li>
          <li>The price is in Canadian dollars and is a real price a buyer can pay. Say what isn&apos;t included (freight, PDI, fees, taxes) in the description if your price excludes them.</li>
          <li>Photos of the actual unit for used units. Stock photos only for new units, and never for a used one.</li>
          <li>The VIN, when you list it, matches the unit.</li>
          <li>Disclose known damage, salvage or rebuilt status, liens you won&apos;t clear before sale, and open recalls you know of.</li>
        </ul>
      </section>
      <section>
        <h2>Not allowed</h2>
        <ul>
          <li>Bait-and-switch: advertising a unit or price to draw buyers in when it isn&apos;t available.</li>
          <li>Duplicate listings of the same unit, or relisting to look new.</li>
          <li>Contact details, links or promotions for other sites in the photos or description.</li>
          <li>Anything other than powersports vehicles (no parts-only, services or general ads), or vehicles for sale outside Canada.</li>
        </ul>
      </section>
      <section>
        <h2>Sold and pending units</h2>
        <p>Mark units sold or sale-pending promptly. If you upload a full inventory file, units missing from it can be marked sold automatically.</p>
      </section>
      <section>
        <h2>Review and removal</h2>
        <p>Roost may review listings, ask for changes, and hide or remove listings that break these rules or get buyer reports. Repeated problems can lead to suspension.</p>
      </section>
    </LegalPage>
  );
}
