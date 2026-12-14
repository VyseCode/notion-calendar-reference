import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getUserById } from "@/lib/domain/auth/service";
import { CalendarApp } from "@/components/calendar/CalendarApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  const user = await getUserById(session.id);
  if (!user) redirect("/login");
  return <CalendarApp initialUser={user} />;
}
