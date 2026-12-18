import { redirect } from "next/navigation";

// The login screen sends signed-in users on to their own section.
export default function Home() {
  redirect("/login");
}
