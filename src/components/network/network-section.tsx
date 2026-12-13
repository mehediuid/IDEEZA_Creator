"use client";

// NetworkSection — the project page's Network (Figma 01 / 10), in the
// project page's own section style. No network: what one is and the one way
// to make it (spec D10 — this is Create Network's home). A network: its
// summary, its connections, its products and their roles, and the way to
// the Connection Map.
//
// A project may have several networks (dev team's gap list, item 23): each is its own section with
// View Network (the Connection Map, where its settings are edited) and Delete (confirmed with its name);
// "Add network" sits at the tab's head once there is one, and runs the same Create Network steps for
// a further network, saved beside the others.

import * as React from "react";
import Link from "next/link";
import { Add01Icon, ArrowRight01Icon, ConnectIcon, Delete02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog } from "@/components/ideeza";
import { cn } from "@/lib/utils";
import type { BuildRef } from "@/lib/manual/project-read";
import type { ManualProject } from "@/lib/manual/projects";
import { protocolInfo } from "@/lib/network/catalog";
import { linkTitle, nodeName, rolesOf } from "@/lib/network/derive";
import { networkProducts } from "@/lib/network/products";
import { deleteNetwork, FIRST_NETWORK_ID, newNetworkId, useProjectNetworks } from "@/lib/network/store";
import type { Network } from "@/lib/network/types";
import { useRouter } from "next/navigation";
import { AddNetworkDialog } from "./add-network-dialog";
import { networkMeta } from "./summary";
import { RoleChip, SectionTitle, btn } from "./ui";

/** The Connection Map of one of the project's networks (`?net=`; the first needs none). */
export const networkHref = (projectId: string, networkId?: string | null) =>
  `/projects/${projectId}/network${networkId && networkId !== FIRST_NETWORK_ID ? `?net=${encodeURIComponent(networkId)}` : ""}`;

export function NetworkSection({ project, refs }: { project: ManualProject; refs: BuildRef[] }) {
  const router = useRouter();
  const { hydrated, networks } = useProjectNetworks(project.id);
  // The network being made: the first (no id) or a further one (its new id).
  const [open, setOpen] = React.useState<{ id?: string } | null>(null);
  const [deleting, setDeleting] = React.useState<Network | null>(null);
  const products = React.useMemo(() => networkProducts(project, refs), [project, refs]);
  const network = networks[0] ?? null;

  return (
    <section aria-labelledby="network-heading">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="network-heading" className="text-lg font-bold text-text-primary">
          {networks.length > 1 ? `Networks · ${networks.length}` : "Network"}
        </h2>
        {hydrated && network && (
          <Button
            type="button"
            hierarchy="secondary"
            size="sm"
            iconLeading={<Icon icon={Add01Icon} size={16} />}
            onClick={() => setOpen({ id: newNetworkId() })}
            data-add-network
            className="max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
          >
            Add network
          </Button>
        )}
      </div>
      {!hydrated ? null : !network ? (
        <div className="mt-7 flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-bg-surface px-10 py-16 text-center">
          <span aria-hidden className="text-text-tertiary">
            <Icon icon={ConnectIcon} size={24} />
          </span>
          <p className="text-md font-semibold text-text-primary">No network yet</p>
          <p className="max-w-[56ch] text-sm text-text-secondary">
            A network records which products in this project talk to each other, over which protocol, and what each one does.
          </p>
          <button
            type="button"
            className={cn(btn.quiet, "mt-2 max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
            onClick={() => setOpen({})}
          >
            Create Network
          </button>
        </div>
      ) : (
        networks.map((n, i) => (
          <div key={n.id ?? i} data-network-section={n.id} className={cn(i > 0 && "mt-12 border-t border-solid border-border pt-4")}>
            <NetworkSummary project={project} network={n} products={products} onDelete={() => setDeleting(n)} />
          </div>
        ))
      )}
      {open && (
        <AddNetworkDialog
          project={project}
          refs={refs}
          networkId={open.id}
          defaultName={open.id ? `${project.name} network ${networks.length + 1}` : undefined}
          onClose={() => setOpen(null)}
          onViewNetwork={() => router.push(networkHref(project.id, open.id))}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name || "Unnamed Network"}?`}
        confirmLabel="Delete network"
        icon={Delete02Icon}
        onConfirm={() => {
          if (deleting) deleteNetwork(project.id, deleting.id);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      >
        Its connections, roles and product settings go. The products themselves and the project&apos;s other
        networks stay as they are.
      </ConfirmDialog>
    </section>
  );
}

export function NetworkSummary({
  project,
  network,
  products,
  readOnly = false,
  onDelete,
}: {
  project: ManualProject;
  network: Network;
  /** Delete this network (asks first, with its name); absent where it can't be deleted. */
  onDelete?: () => void;
  products: ReturnType<typeof networkProducts>;
  /** Preview as buyer (COR-49): the summary without View Network, its one
   *  write control — connections, products and roles are facts, so they
   *  still show. The summary carries no violet in either mode: the page
   *  keeps its one violet for its primary action, and a buyer's page has
   *  none (PPL-6). */
  readOnly?: boolean;
}) {
  const members = products.filter((p) => network.productIds.includes(p.id));
  const roles = rolesOf(network.productIds, network.links, network.masterId);
  const name = (id: string) => nodeName(id, products, network.cloudType);
  const row = "flex items-center gap-6 border-b border-solid border-border px-7 py-5 last:border-b-0";
  return (
    <div className="mt-7 flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="truncate text-md font-semibold text-text-primary">{network.name || "Unnamed Network"}</p>
          <p className="mt-1 text-sm text-text-secondary">{networkMeta(network)}</p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-3">
            {onDelete && (
              <Button
                type="button"
                hierarchy="ghost"
                size="sm"
                iconLeading={<Icon icon={Delete02Icon} size={16} />}
                onClick={onDelete}
                data-network-delete
                aria-label={`Delete ${network.name || "Unnamed Network"}`}
                className="max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
              >
                Delete
              </Button>
            )}
            <Link href={networkHref(project.id, network.id)} className={cn(btn.quiet, "no-underline")}>
              View Network
              <Icon icon={ArrowRight01Icon} size={16} />
            </Link>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <SectionTitle>Connections</SectionTitle>
        <ul role="list" className="overflow-hidden rounded-lg border border-solid border-border bg-bg-surface">
          {network.links.map((l) => (
            <li key={l.id} className={row}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text-primary">{linkTitle(l, name)}</p>
                <p className="truncate text-xs text-text-secondary">{l.label}</p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-text-secondary">
                {l.from === "app" || l.to === "app" ? "Cloud" : protocolInfo(l.protocol).name}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        <SectionTitle>Products</SectionTitle>
        <ul role="list" className="overflow-hidden rounded-lg border border-solid border-border bg-bg-surface">
          {members.map((p) => (
            <li key={p.id} className={row}>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">{p.name}</span>
              <RoleChip role={roles[p.id] ?? "Standby"} quiet />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
