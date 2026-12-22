import type { Metadata } from "next";
import { Page } from "@/components/ui/page";
import { listUsers } from "@/modules/identity/queries";
import { requirePermission } from "@/modules/identity/session";
import { UserList } from "./_components/user-list";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsersPage() {
  const actor = await requirePermission("users:write");
  return (
    <Page title="Usuarios">
      <UserList users={await listUsers()} currentUserId={actor.userId} />
    </Page>
  );
}
