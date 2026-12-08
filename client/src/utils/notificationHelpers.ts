import { NotificationType } from "@/types/dto/notificationDto";
import { BadgeVariant } from "@/components/ui/badge";
import {
  FileText,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  PackageX,
  UserPlus,
  Users,
  ShieldCheck,
  MailCheck,
  KeyRound,
  Bell,
  LucideIcon,
} from "lucide-react";

export function formatRelativeTime(dateStr: string | Date): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (isNaN(date.getTime())) return "Unknown date";
  if (diffInSeconds < 60) return "Just now";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export interface NotificationMeta {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  borderColor: string;
  badgeLabel: string;
  badgeVariant: BadgeVariant;
}

export function getNotificationMeta(type: NotificationType): NotificationMeta {
  switch (type) {
    case "INVOICE_CREATED":
      return {
        icon: FileText,
        iconBg: "bg-info/5 hover:bg-info/10",
        iconColor: "text-primary",
        borderColor: "border-info/20",
        badgeLabel: "Invoice",
        badgeVariant: "info",
      };
    case "INVOICE_PAID":
      return {
        icon: CheckCircle2,
        iconBg: "bg-success/5 hover:bg-success/10",
        iconColor: "text-success",
        borderColor: "border-success/20",
        badgeLabel: "Paid",
        badgeVariant: "success",
      };
    case "INVOICE_OVERDUE":
      return {
        icon: AlertCircle,
        iconBg: "bg-destructive/5 hover:bg-destructive/10",
        iconColor: "text-destructive",
        borderColor: "border-destructive/20",
        badgeLabel: "Overdue",
        badgeVariant: "danger",
      };
    case "STOCK_LOW":
      return {
        icon: AlertTriangle,
        iconBg: "bg-warning/5 hover:bg-warning/10",
        iconColor: "text-warning",
        borderColor: "border-warning/20",
        badgeLabel: "Low Stock",
        badgeVariant: "warning",
      };
    case "STOCK_OUT":
      return {
        icon: PackageX,
        iconBg: "bg-destructive/5 hover:bg-destructive/10",
        iconColor: "text-destructive",
        borderColor: "border-destructive/20",
        badgeLabel: "Out of Stock",
        badgeVariant: "danger",
      };
    case "STORE_USER_INVITED":
      return {
        icon: UserPlus,
        iconBg: "bg-accent hover:bg-primary/10",
        iconColor: "text-primary",
        borderColor: "border-primary/20",
        badgeLabel: "Invite",
        badgeVariant: "secondary",
      };
    case "STORE_USER_JOINED":
      return {
        icon: Users,
        iconBg: "bg-accent hover:bg-primary/10",
        iconColor: "text-primary",
        borderColor: "border-primary/20",
        badgeLabel: "Team",
        badgeVariant: "info",
      };
    case "STORE_USER_ROLE_CHANGED":
      return {
        icon: ShieldCheck,
        iconBg: "bg-success/5 hover:bg-success/10",
        iconColor: "text-success",
        borderColor: "border-success/20",
        badgeLabel: "Role",
        badgeVariant: "dark",
      };
    case "EMAIL_VERIFIED":
      return {
        icon: MailCheck,
        iconBg: "bg-success/5 hover:bg-success/10",
        iconColor: "text-success",
        borderColor: "border-success/20",
        badgeLabel: "Account",
        badgeVariant: "success",
      };
    case "PASSWORD_CHANGED":
      return {
        icon: KeyRound,
        iconBg: "bg-warning/5 hover:bg-warning/10",
        iconColor: "text-warning",
        borderColor: "border-warning/20",
        badgeLabel: "Security",
        badgeVariant: "warning",
      };
    default:
      return {
        icon: Bell,
        iconBg: "bg-muted/50 hover:bg-muted",
        iconColor: "text-muted-foreground",
        borderColor: "border-border",
        badgeLabel: "System",
        badgeVariant: "outline",
      };
  }
}

export function getNotificationNavigation(
  type: NotificationType,
  metadata: Record<string, any>,
): string | null {
  const storeId = metadata?.storeId;
  switch (type) {
    case "INVOICE_CREATED":
    case "INVOICE_PAID":
    case "INVOICE_OVERDUE":
      return storeId ? `/stores/${storeId}/invoices` : null;
    case "STOCK_LOW":
    case "STOCK_OUT":
      if (storeId && metadata?.productId) {
        return `/stores/${storeId}/inventory/product/${metadata.productId}/edit`;
      }
      return storeId ? `/stores/${storeId}/inventory` : null;
    case "STORE_USER_INVITED":
    case "STORE_USER_JOINED":
    case "STORE_USER_ROLE_CHANGED":
      return storeId ? `/stores/${storeId}/settings` : null;
    case "EMAIL_VERIFIED":
    case "PASSWORD_CHANGED":
      return "/profile";
    default:
      return null;
  }
}
