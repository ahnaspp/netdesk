"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createCustomer, getAreas, getPlans } from "@/lib/data/office";
import type { Area, Plan } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { CustomerForm } from "@/components/CustomerForm";
import { Card } from "@/components/ui";

/** Add a customer from the Customers menu (office staff and admins). */
export function NewCustomerView({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [areas, setAreas] = useState<Area[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    getAreas().then(setAreas);
    getPlans().then(setPlans);
  }, []);

  return (
    <>
      <PageHeader title="Add customer" backHref={basePath} />
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        <Card className="p-4">
          <CustomerForm
            areas={areas}
            plans={plans}
            isNew
            submitLabel="Add customer"
            onCancel={() => router.push(basePath)}
            onSubmit={async (input) => {
              const c = await createCustomer(input);
              router.replace(`${basePath}/${c.id}?added=1`);
            }}
          />
        </Card>
      </div>
    </>
  );
}
