import { requireDealer } from "@/lib/dealer-auth";
import { SettingsForms } from "./SettingsForms";

export default async function DealerSettings() {
  const d = await requireDealer();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">Shown on your public dealer page and every listing. Login email: {d.email}</p>
      </div>
      <SettingsForms
        d={{
          name: d.name,
          phone: d.phone,
          website: d.website,
          street: d.street,
          city: d.city,
          province: d.province,
          postalCode: d.postalCode,
          nearestCity: d.nearestCity,
          leadEmail: d.leadEmail,
          about: d.about,
          financing: d.financing,
          delivery: d.delivery,
        }}
      />
    </div>
  );
}
