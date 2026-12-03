import { redirect } from "next/navigation";

export default function ShopSignupEntry() {
  redirect("/signup?business=shop");
}
