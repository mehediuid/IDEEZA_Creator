import { AdminShell } from "@/components/admin/admin-shell";

// The Super Admin panel (Figma Super Admin V2): its own route group, so the Creator panel's sidebar
// (components/dashboard/app-shell.tsx, groups (dashboard) and (create) only) never wraps it.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
