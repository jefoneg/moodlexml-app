"use client";

import { useState } from "react";
import { LogOut01, Moon01, Settings01, Sun, User01 } from "@untitledui/icons";
import type { Selection } from "react-aria-components";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Button as AriaButton } from "react-aria-components";
import { Avatar } from "@/components/base/avatar/avatar";
import { Button } from "@/components/base/buttons/button";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { api } from "@/methods/api";
import { SessionStorageService } from "@/methods/session-storage";
import { User } from "@/types/user.type";
import { cx } from "@/utils/cx";
import { AvatarLabelGroup } from "../avatar/avatar-label-group";

type DropdownAvatarProps = {
  user: User;
};

export const DropdownAvatar = ({ user }: DropdownAvatarProps) => {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isDarkMode = resolvedTheme === "dark";
  const selectedTheme: Selection = new Set(isDarkMode ? ["theme"] : []);
  const initials = user.name.split(/\s+/).map((part) => part.charAt(0)).join("").slice(0, 2).toUpperCase();

  async function signOut() {
    setIsSigningOut(true);
    try {
      await api("POST", false, "account/signout", null);
    } finally {
      SessionStorageService.removeItem("session");
      router.replace("/auth");
      router.refresh();
    }
  }

  return (
    <Dropdown.Root>
      <AriaButton
        aria-label="Open profile menu"
        className={({ isPressed, isFocusVisible }) =>
          cx("group relative inline-flex cursor-pointer rounded-full outline-offset-2 outline-focus-ring", (isPressed || isFocusVisible) && "outline-2")
        }
      >
        <Avatar alt={user.name} src={user.image} initials={initials} size="sm" />
      </AriaButton>

      <Dropdown.Popover className="w-64">
        <div className="flex gap-3 border-b border-secondary p-3">
          <AvatarLabelGroup size="md" src={user.image ?? undefined} title={user.name} subtitle={user.email} />
        </div>
        <Dropdown.Menu onAction={(key) => {
          if (key === "profile") router.push("/profile");
          if (key === "settings") router.push("/settings");
          if (key === "theme") setTheme(isDarkMode ? "light" : "dark");
        }}>
          <Dropdown.Item id="profile" icon={User01}>View profile</Dropdown.Item>
          <Dropdown.Item id="settings" icon={Settings01}>Settings</Dropdown.Item>
          <Dropdown.Section selectionMode="single" selectedKeys={selectedTheme}>
            <Dropdown.Item id="theme" icon={isDarkMode ? Sun : Moon01} selectionIndicator="toggle">
              {isDarkMode ? "Light mode" : "Dark mode"}
            </Dropdown.Item>
          </Dropdown.Section>
        </Dropdown.Menu>
        <div className="flex flex-col gap-3 border-t border-secondary p-3">
          <Button size="xs" color="secondary" iconLeading={LogOut01} isLoading={isSigningOut} onClick={signOut} className="text-center">
            Sign out
          </Button>
        </div>
      </Dropdown.Popover>
    </Dropdown.Root>
  );
};
