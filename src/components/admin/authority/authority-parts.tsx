"use client";

// What Authority Content's list and View share: their addresses, the status badge and the ⋮ menu.

import { MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, IconButton, Menu, type MenuItem } from "@/components/ideeza";
import { STATUS_WORD, type AuthorityStatus } from "@/lib/admin/authority";
import { adminHref } from "../nav";

export const AUTHORITY_TITLE = "Authority Content";
export const AUTHORITY_HREF = adminHref("authority-content");
export const contentHref = (id: string) => `${AUTHORITY_HREF}/${encodeURIComponent(id)}`;

export function StatusBadge({ status }: { status: AuthorityStatus }) {
  return <Badge tone={status === "published" ? "success" : "warning"}>{STATUS_WORD[status]}</Badge>;
}

export function ContentMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      items={items}
      align="end"
      trigger={(props) => <IconButton {...props} type="button" hierarchy="ghost" size="sm" aria-label={label} icon={<Icon icon={MoreVerticalIcon} size={16} />} />}
    />
  );
}
