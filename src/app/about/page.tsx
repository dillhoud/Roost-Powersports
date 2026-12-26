import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "About Roost",
  description: "Roost is a Canadian marketplace for dealer powersports inventory, with deal ratings, model research and buyer's checklists.",
};

export default function AboutPage() {
  return (
    <LegalPage
      eyebrow="About"
      title="About Roost"
      updated={false}
      intro="Roost is a Canadian marketplace for ATVs, side-by-sides, snowmobiles and motorcycles from dealers, built to help riders find a good machine at a fair price."
    >
      <section>
        <h2>What we do</h2>
        <p>
          Every listing on Roost comes from a dealer. We compare each unit&apos;s price with what similar machines sell for and show a deal rating, so you can tell
          a good price from a high one at a glance. Alongside the listings you&apos;ll find model research, a buyer&apos;s checklist of what to look at on each
          model, side-by-side comparisons and payment estimates with your provincial sales tax.
        </p>
      </section>
      <section>
        <h2>How we make money</h2>
        <p>
          Buyers never pay to use Roost. Listings are free for dealers during launch. Later, dealers may pay for extras such as featured placement. Paid
          placement never changes a unit&apos;s deal rating, and featured units are always labelled.
        </p>
      </section>
      <section>
        <h2>Canada only</h2>
        <p>Roost lists units from Canadian dealers, with prices in Canadian dollars and Canadian model catalogs.</p>
      </section>
      <section>
        <h2>Get in touch</h2>
        <p>
          Shopping? <Link href="/listings">Browse listings</Link>. A dealer? <Link href="/dealers/join">List your inventory</Link>. Anything else,{" "}
          <Link href="/contact">contact us</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
