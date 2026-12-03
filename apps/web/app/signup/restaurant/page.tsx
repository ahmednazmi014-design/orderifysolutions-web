import { redirect } from "next/navigation";

export default function RestaurantSignupEntry() {
  redirect("/signup?business=restaurant");
}
