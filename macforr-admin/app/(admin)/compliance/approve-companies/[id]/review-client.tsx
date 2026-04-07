'use client'

import { useState } from "react";
import { CheckCircle2, Save, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { CompanyApplication, CompanyStatus } from "@/lib/approve-companies-data";

function statusBadgeClass(status: CompanyStatus) {
  if (status === "approved") return "bg-green-100 text-green-700 hover:bg-green-100";
  if (status === "rejected") return "bg-red-100 text-red-700 hover:bg-red-100";
  return "bg-orange-100 text-orange-700 hover:bg-orange-100";
}

export function ApproveCompanyDetailsClient({
  company,
}: {
  company: CompanyApplication;
}) {
  const [status, setStatus] = useState<CompanyStatus>(company.status);
  const [remark, setRemark] = useState(company.remarks);
  const [savedMessage, setSavedMessage] = useState("");

  const saveReview = () => {
    setSavedMessage("Review updated locally. Connect this action to your API to persist changes.");
  };

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 shadow-[0_12px_28px_rgba(15,23,42,0.05)]">
        <CardHeader>
          <CardTitle>Review status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Badge className={statusBadgeClass(status)}>{status}</Badge>

          <div className="grid gap-3">
            <Button
              type="button"
              variant={status === "approved" ? "default" : "outline"}
              className="justify-start rounded-xl"
              onClick={() => setStatus("approved")}
            >
              <CheckCircle2 className="size-4 text-green-600" />
              Approve application
            </Button>
            <Button
              type="button"
              variant={status === "rejected" ? "destructive" : "outline"}
              className="justify-start rounded-xl"
              onClick={() => setStatus("rejected")}
            >
              <XCircle className="size-4" />
              Reject application
            </Button>
            <Button
              type="button"
              variant={status === "pending" ? "secondary" : "outline"}
              className="justify-start rounded-xl"
              onClick={() => setStatus("pending")}
            >
              Keep pending review
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-[0_12px_28px_rgba(15,23,42,0.05)]">
        <CardHeader>
          <CardTitle>Internal remark</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={remark}
            onChange={(event) => {
              setRemark(event.target.value);
              if (savedMessage) setSavedMessage("");
            }}
            placeholder="Add review notes, missing documents, or approval remarks..."
            className="min-h-36 rounded-xl border-slate-200 bg-white"
          />

          <Button type="button" onClick={saveReview} className="w-full rounded-xl">
            <Save className="size-4" />
            Save review update
          </Button>

          {savedMessage && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {savedMessage}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
