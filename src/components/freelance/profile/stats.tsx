// The stats strip of a freelancer's profile, as the Freelancer Panel's header has it: Total earned ·
// Jobs completed · Job success · On-time delivery · Repeat clients. Two columns (the fifth across
// the row) until its container is 560 px wide, then all five in a row; the 1 px gaps over the
// border colour draw the dividers at every width. The full profile and the Browse drawer share it.

import { earnedShort } from "@/lib/freelance/profiles";
import type { Freelancer, FreelancerProfile } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";

export function ProfileStats({ f, p, className }: { f: Freelancer; p: FreelancerProfile; className?: string }) {
  const stats: [string, string][] = [
    ["Total earned", earnedShort(f.earned)],
    ["Jobs completed", p.jobsCompleted.toLocaleString("en-US")],
    ["Job success", `${f.jobSuccess}%`],
    ["On-time delivery", `${p.onTime}%`],
    ["Repeat clients", `${p.repeatClients}%`],
  ];
  return (
    <dl className={cn("m-0 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-solid border-border bg-border [@container(min-width:560px)]:grid-cols-5", className)}>
      {stats.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse justify-end gap-1 bg-bg-surface px-8 py-6 last:col-span-2 [@container(min-width:560px)]:px-6 [@container(min-width:560px)]:last:col-span-1 [@container(min-width:960px)]:px-8">
          <dt className="text-sm leading-sm text-text-secondary">{label}</dt>
          <dd className="m-0 text-2xl font-semibold leading-2xl tabular-nums text-text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
