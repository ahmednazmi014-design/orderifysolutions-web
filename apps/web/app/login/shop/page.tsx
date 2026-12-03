import { redirect } from "next/navigation";

export default function ShopLoginEntry() {
  redirect("/login?business=shop");
}
