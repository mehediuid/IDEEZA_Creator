"use client";

// Order Details (plan C17, X8). The Figma draws it only for an hourly order (S33, builder E's
// HourlyDetails); a Fixed or Milestone order reuses that page's parts: Orders › title › Order
// Details, the Order Overview (price, delivery, revisions, when you hired), the cover letter with
// See More, the attachments, and the Freelancer card in the rail. A part with nothing in it is
// left out.

import { PageHeader, WITH_RAIL } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { HourlyDetails } from "@/components/freelance/hourly/hourly-details";
import { agoText, usd } from "@/lib/freelance/money";
import { freelancerOf } from "@/lib/freelance/people";
import { ORDERS_HREF, freelancerProfileHref, orderHref } from "@/lib/freelance/routes";
import { useFreelance } from "@/lib/freelance/store";
import type { Order } from "@/lib/freelance/types";
import { FreelanceFrame } from "../freelance-frame";
import { AttachmentGrid, FreelancerCard, Panel, SeeMore } from "../kit";
import { OrderNotFound } from "./order-page";

export function OrderDetailsPage({ orderId }: { orderId: string }) {
  return (
    <FreelanceFrame active="orders">
      <DetailsBody orderId={orderId} />
    </FreelanceFrame>
  );
}

function DetailsBody({ orderId }: { orderId: string }) {
  const { hydrated, data, now } = useFreelance();
  if (!hydrated) return null;
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return <OrderNotFound />;
  if (order.payType === "hourly") return <HourlyDetails orderId={orderId} />;
  return <StepOrderDetails order={order} now={now} />;
}

/** The overview's facts, label over value as the Figma's Order Overview sets them. */
function overviewOf(order: Order): { label: string; value: string; brand?: true }[] {
  const total = order.steps.reduce((s, x) => s + x.amount, 0);
  const out: { label: string; value: string; brand?: true }[] = [
    { label: order.payType === "milestone" ? "Milestone" : "Fixed Price", value: usd(total), brand: true },
  ];
  if (order.delivery) out.push({ label: "Delivery", value: order.delivery });
  out.push({ label: "Revisions", value: `${order.revisions} ${order.revisions === 1 ? "revision" : "revisions"} included` });
  return out;
}

function StepOrderDetails({ order, now }: { order: Order; now: number }) {
  const f = freelancerOf(order.freelancerId);
  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Orders", href: ORDERS_HREF }, { label: order.title, href: orderHref(order.id) }, { label: "Order Details" }]} />}
        title="Order Details"
      />
      <div className={WITH_RAIL}>
        <div className="flex min-w-0 flex-col gap-12">
          <Panel title="Order Overview" actions={<span className="text-md leading-md text-text-tertiary">{agoText(order.createdAt, now)}</span>}>
            <dl className="m-0 grid grid-cols-1 gap-8 [@container(min-width:560px)]:grid-cols-3">
              {overviewOf(order).map((it) => (
                <div key={it.label} className="flex flex-col gap-1">
                  <dt className="text-sm leading-sm text-text-secondary">{it.label}</dt>
                  <dd className={it.brand ? "m-0 text-md font-medium leading-md text-text-brand" : "m-0 text-md leading-md text-text-primary"}>{it.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          {order.coverLetter.trim() && (
            <Panel title="Cover Letter">
              <SeeMore text={order.coverLetter} lines={3} />
            </Panel>
          )}
          {order.attachments.length > 0 && (
            <Panel title="Attachments">
              <AttachmentGrid files={order.attachments} />
            </Panel>
          )}
        </div>
        <FreelancerCard f={f} profileHref={freelancerProfileHref(order.jobId, f.id)} />
      </div>
    </>
  );
}
