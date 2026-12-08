import { HeaderNavigationBase } from "@/components/application/app-navigation/header-navigation";
import { DropdownAvatar } from "@/components/base/dropdown/dropdown-avatar";
import { User } from "@/types/user.type";

export default function Navbar({ user }: { user: User }) {
  // const items = [{ label: "", href: "/" }];
  const items = [] as { label: string; href: string }[];
  return (
    <HeaderNavigationBase
      activeUrl="/dashboard"
      items={items}
      user={user}
      actions={
        <>
          <DropdownAvatar user={user} />
        </>
      }
    />
  );
}
