import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

export default async function Root() {
  const user = await getUser();
  if (!user) redirect("/login");
  redirect(user.onboarded ? "/home" : "/onboarding");
}
