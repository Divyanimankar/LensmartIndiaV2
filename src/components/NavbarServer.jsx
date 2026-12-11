import Navbar from "./Navbar";
import { getNavMenu } from "@/lib/shopify-menu";

/* Shopify "Main menu" ka data lekar Navbar ko deta hai.
   layout.jsx me Navbar ki jagah ye use karo. */
export default async function NavbarServer() {
  const menu = await getNavMenu("main-menu");
  return <Navbar menu={menu} />;
}