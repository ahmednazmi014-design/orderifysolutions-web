import { redirect } from "next/navigation";

export default function RestaurantLoginEntry() {
  redirect("/login?business=restaurant");
}
