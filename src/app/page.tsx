import { redirect } from "next/navigation";

// The middleware sends logged-out users to /login, so "/" only needs to
// forward logged-in users to the dashboard.
export default function Home() {
  redirect("/products");
}
