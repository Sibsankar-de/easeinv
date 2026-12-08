"use client";

import { useContext, useState } from "react";
import { LogOut, Store, User } from "lucide-react";
import { useSelector } from "react-redux";
import AuthContext from "@/contexts/AuthContext";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import { selectUserSate } from "@/store/features/userSlice";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/utils/cn";

/** Header account menu (shadcn DropdownMenu). */
export const ProfileDropdown = () => {
  const router = useRouter();
  const { logoutUser, isAuthenticated } = useContext(AuthContext)!;
  const { data: user } = useSelector(selectUserSate);
  const [loading, setLoading] = useState(false);

  if (!isAuthenticated) {
    return (
      <button
        type="button"
        onClick={() => router.push("/auth/login")}
        className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-medium hover:bg-muted"
      >
        <UserAvatar size={30} />
        <span className="max-sm:hidden">Sign in</span>
      </button>
    );
  }

  const handleLogout = async () => {
    setLoading(true);
    await logoutUser();
    setLoading(false);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center gap-2.5 rounded-lg py-1 pr-1 pl-1 outline-none sm:pl-2.5",
          "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-muted",
        )}
      >
        <div className="text-right max-sm:hidden">
          <p className="max-w-36 truncate text-sm leading-tight font-medium">
            {user?.userName}
          </p>
          <p className="text-xs leading-tight text-muted-foreground">Member</p>
        </div>
        <UserAvatar size={32} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
            <UserAvatar size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {user?.userName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user?.email}
              </p>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => router.push("/profile")}>
            <User />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push("/profile#stores")}>
            <Store />
            My stores
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={loading}
          closeOnClick={false}
          onClick={handleLogout}
        >
          <LogOut />
          {loading ? "Logging out…" : "Log out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
