import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileCheck2, FileText, ShieldCheck } from "lucide-react";

import { ApproveCompanyDetailsClient } from "./review-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getCompanyById } from "@/lib/approve-companies-data";

function statusBadgeClass(status: string) {
  if (status === "approved") return "bg-green-100 text-green-700 hover:bg-green-100";
  if (status === "rejected") return "bg-red-100 text-red-700 hover:bg-red-100";
  return "bg-orange-100 text-orange-700 hover:bg-orange-100";
}

export default async function CompanyReviewPage(
  props: PageProps<"/compliance/approve-companies/[id]">
) {
  const { id } = await props.params;
  const company = getCompanyById(Number(id));

  if (!company) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-sky-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">{company.name}</h1>
                <Badge className={`border-white/20 ${statusBadgeClass(company.status)}`}>
                  {company.status}
                </Badge>
              </div>
              <p className="max-w-3xl text-sm text-slate-300">
                Review company details, verify uploaded documents, update approval status, and
                save internal compliance remarks.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <FileCheck2 className="mb-2 h-5 w-5 text-blue-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Documents</p>
              <p className="mt-1 text-sm font-medium">{company.documents} uploaded files</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <ShieldCheck className="mb-2 h-5 w-5 text-emerald-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Review State</p>
              <p className="mt-1 text-sm font-medium capitalize">{company.status}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-6">
          <Card className="border-slate-200 shadow-[0_12px_28px_rgba(15,23,42,0.05)]">
            <CardHeader>
              <CardTitle>Company profile</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-slate-500">Registration Number</p>
                <p className="mt-1 text-sm text-slate-900">{company.registrationNo}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Industry</p>
                <p className="mt-1 text-sm text-slate-900">{company.industry}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Company Type</p>
                <p className="mt-1 text-sm text-slate-900">{company.companyType}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Employees</p>
                <p className="mt-1 text-sm text-slate-900">{company.employeeRange}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Submitted Date</p>
                <p className="mt-1 text-sm text-slate-900">{company.submittedDate}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Documents</p>
                <p className="mt-1 text-sm text-slate-900">{company.documents} files</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Contact Person</p>
                <p className="mt-1 text-sm text-slate-900">{company.contactPerson}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Phone</p>
                <p className="mt-1 text-sm text-slate-900">{company.phone}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Email</p>
                <p className="mt-1 text-sm text-slate-900">{company.email}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Website</p>
                <p className="mt-1 text-sm text-slate-900">{company.website}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-slate-500">Address</p>
                <p className="mt-1 text-sm text-slate-900">{company.address}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-slate-500">Business Description</p>
                <p className="mt-1 text-sm leading-6 text-slate-700">{company.description}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-[0_12px_28px_rgba(15,23,42,0.05)]">
            <CardHeader>
              <CardTitle>Uploaded documents</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {company.documentList.map((document) => (
                <div
                  key={document}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-slate-100 p-3 text-slate-600">
                      <FileText className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{document}</p>
                      <p className="text-xs text-slate-500">Uploaded with application bundle</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-xl">
                    <Download className="size-4" />
                    Download
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <ApproveCompanyDetailsClient company={company} />
      </div>
    </div>
  );
}
