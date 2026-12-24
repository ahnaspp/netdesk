"use client";

import type { StaffSection } from "@/components/staff/types";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Share2 } from "lucide-react";
import { createStaff } from "@/lib/data/admin";
import { APP_NAME } from "@/lib/config";
import { roleLabel } from "@/lib/format";
import type { Role } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StaffForm } from "@/components/StaffForm";
import { Button, Card } from "@/components/ui";

interface Created {
  id: string;
  name: string;
  phone: string;
  password: string;
  role: Role;
}

export function NewStaffScreen({ section }: { section: StaffSection }) {
  const base = `/${section}/staff`;
  // Office staff manage field staff only.
  const office = section === "office";
  const [created, setCreated] = useState<Created | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [copied, setCopied] = useState(false);

  if (created) {
    const message = `Your ${APP_NAME} sign-in\nLink: ${window.location.origin}\nMobile number: ${created.phone}\nPassword: ${created.password}`;
    const share = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ text: message });
          return;
        } catch {
          /* Share sheet closed; fall back to copying. */
        }
      }
      try {
        await navigator.clipboard.writeText(message);
        setCopied(true);
      } catch {
        /* The details stay on screen to copy by hand. */
      }
    };

    return (
      <>
        <PageHeader title="Staff added" backHref={base} />
        <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green"
          >
            <CheckCircle2 className="size-5 shrink-0" />
            {created.name} can now sign in as {roleLabel[created.role].toLowerCase()}.
          </p>
          <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold text-muted">Sign-in details to share</h2>
          <Card className="divide-y divide-line">
            <div className="flex justify-between gap-4 px-4 py-3">
              <span className="text-muted">Mobile number</span>
              <span className="truncate font-medium tabular-nums">{created.phone}</span>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <span className="text-muted">Password</span>
              <span className="font-mono font-semibold">{created.password}</span>
            </div>
          </Card>
          <p className="mt-2 px-1 text-sm text-muted">Share this password now. It won&rsquo;t be shown again.</p>
          <Button className="mt-4 w-full lg:w-auto" onClick={share}>
            <Share2 className="size-5" /> {copied ? "Copied" : "Share sign-in details"}
          </Button>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:flex">
            <Button
              variant="secondary"
              onClick={() => {
                setCreated(null);
                setCopied(false);
                setFormKey((k) => k + 1);
              }}
            >
              Add another
            </Button>
            <Link
              href={base}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 font-semibold"
            >
              Done
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={office ? "Add field staff" : "Add staff"} backHref={base} />
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        <StaffForm
          key={formKey}
          withPassword
          submitLabel={office ? "Add field staff" : "Add staff"}
          fieldOnly={office}
          onSubmit={async (input) => {
            const id = await createStaff(input);
            setCreated({
              id,
              name: input.fullName.trim(),
              phone: input.phone.replace(/\D/g, "").slice(-10),
              password: input.password,
              role: input.role,
            });
            window.scrollTo(0, 0);
          }}
        />
      </div>
    </>
  );
}
