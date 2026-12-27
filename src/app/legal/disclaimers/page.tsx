import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { DISCLAIMER_KEYS } from "@/lib/disclaimers";
import { getDisclaimers } from "@/lib/disclaimers-server";

export const metadata: Metadata = { title: "Disclaimers", description: "What Roost is, and what to check before you buy." };

export default async function DisclaimersPage() {
  const d = await getDisclaimers();
  return (
    <LegalPage eyebrow="Legal" title="Disclaimers" updated={false} intro="Roost helps you find and compare powersports vehicles from Canadian dealers. Please read these before you rely on anything you see here.">
      {DISCLAIMER_KEYS.map((k) => (
        <section key={k.id}>
          <h2>{k.label}</h2>
          <p>{d[k.id]}</p>
        </section>
      ))}
    </LegalPage>
  );
}
