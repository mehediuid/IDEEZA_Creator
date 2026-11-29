// Every /manufacturing page shares one toast host, so a toast shown just before moving on
// ("Quote request sent to 3 manufacturers", "Saved") is still on screen on the next page, and
// keeps the Messages conversations with the sample manufacturers in step with the record
// (the sidebar's unread count moves as soon as a quote lands, whichever page is open).

import { PostToastProvider } from "@/components/innovations/toast";
import { CancelledUnitsReturn } from "@/components/manufacturing/units-return";
import { RfqThreadSync } from "@/components/messages/rfq-sync";

export default function ManufacturingLayout({ children }: { children: React.ReactNode }) {
  return (
    <PostToastProvider>
      <RfqThreadSync />
      <CancelledUnitsReturn />
      {children}
    </PostToastProvider>
  );
}
