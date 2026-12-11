import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getAdmin } from "@/lib/auth";
import Panel from "@/components/AdminPanel";

export const dynamic = "force-dynamic";

export default async function Admin() {
  const cookieStore = await cookies();
  const adm = cookieStore.get("adm")?.value;
  const admin = await getAdmin({ cookies: { get: (k) => adm && k === "adm" ? { value: adm } : undefined } });
  if (!admin) redirect("/admin/login");
  return <Panel adminUser={admin.username} />;
}
