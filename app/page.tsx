import { redirect } from "next/navigation";

// Later this will check the Supabase session and send each role to its own
// section. For now everyone starts at the login screen.
export default function Home() {
  redirect("/login");
}
