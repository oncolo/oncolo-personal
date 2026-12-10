import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import Panel from "@/components/AdminPanel";

export const dynamic = "force-dynamic";

export default function Admin() {
  const admin = getAdmin();
  if (!admin) redirect("/admin/login");
  return <Panel adminUser={admin.username} />;
}
