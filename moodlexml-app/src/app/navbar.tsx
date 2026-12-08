import { Bell01, Settings01, Zap } from "@untitledui/icons";
import { HeaderNavigationBase } from "@/components/application/app-navigation/header-navigation";
import { NavButton } from "@/components/application/app-navigation/sidebar-navigation-base";
import { Button } from "@/components/base/buttons/button";
import { DropdownAvatar } from "@/components/base/dropdown/dropdown-avatar";

export default function Navbar() {
  // const items = [{ label: "", href: "/" }];
  const items = [] as { label: string; href: string }[];
  return (
    <HeaderNavigationBase
      activeUrl="/dashboard"
      items={items}
      actions={
        <>
          <DropdownAvatar />
        </>
      }
    />
  );
}
