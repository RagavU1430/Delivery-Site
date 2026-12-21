import type { Metadata } from "next";
import { PolicyPage } from "@/components/policies/PolicyPage";
import { getPolicyBySlug } from "@/lib/policies";

const policy = getPolicyBySlug("shipping");

export const metadata: Metadata = {
  title: `${policy.title} · Sirunalli`,
  description: policy.summary,
};

export default function ShippingPolicyPage() {
  return <PolicyPage policy={policy} />;
}
