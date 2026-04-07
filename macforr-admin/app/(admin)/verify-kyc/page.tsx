'use client'

import PaginatedStaticTable from "@/components/PaginatedStaticTable";
import TableActionMenu from "@/components/TableActionMenu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { XCircle, UserCheck, AlertCircle, Search } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";

const kycData = [
  {
    id: 1,
    name: "Rajesh Kumar",
    email: "rajesh.k@email.com",
    role: "investor",
    documentType: "Aadhaar Card",
    documentNumber: "XXXX-XXXX-1234",
    submittedDate: "2024-03-22",
    status: "pending",
    riskLevel: "low",
  },
  {
    id: 2,
    name: "Priya Sharma",
    email: "priya.s@email.com",
    role: "investor",
    documentType: "PAN Card",
    documentNumber: "ABCDE1234F",
    submittedDate: "2024-03-21",
    status: "pending",
    riskLevel: "low",
  },
  {
    id: 3,
    name: "Amit Patel",
    email: "amit.p@email.com",
    role: "investor",
    documentType: "Passport",
    documentNumber: "P1234567",
    submittedDate: "2024-03-20",
    status: "pending",
    riskLevel: "medium",
  },
  {
    id: 4,
    name: "Sunita Verma",
    email: "sunita.v@email.com",
    role: "corporate",
    documentType: "Voter ID",
    documentNumber: "VOT123456",
    submittedDate: "2024-03-19",
    status: "verified",
    riskLevel: "low",
  },
  {
    id: 5,
    name: "Vikram Singh",
    email: "vikram.s@email.com",
    role: "corporate",
    documentType: "Driving License",
    documentNumber: "DL-1234567890",
    submittedDate: "2024-03-18",
    status: "rejected",
    riskLevel: "high",
  },
];

export default function VerifyKYC() {
  const [kycRecords, setKycRecords] = useState(kycData);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredRecords = kycRecords.filter((record) => {
    const query = searchTerm.toLowerCase();

    return (
      record.name.toLowerCase().includes(query) ||
      record.email.toLowerCase().includes(query) ||
      record.documentType.toLowerCase().includes(query) ||
      record.documentNumber.toLowerCase().includes(query)
    );
  });

  const handleVerify = (id: number) => {
    setKycRecords(kycRecords.map(k => k.id === id ? { ...k, status: "verified" } : k));
  };

  const handleReject = (id: number) => {
    setKycRecords(kycRecords.map(k => k.id === id ? { ...k, status: "rejected" } : k));
  };

  const pendingCount = kycRecords.filter(k => k.status === "pending").length;
  const verifiedCount = kycRecords.filter(k => k.status === "verified").length;
  const rejectedCount = kycRecords.filter(k => k.status === "rejected").length;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pending Verification</p>
                <p className="text-2xl font-bold text-orange-600 mt-1">{pendingCount}</p>
              </div>
              <AlertCircle className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Verified</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{verifiedCount}</p>
              </div>
              <UserCheck className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Rejected</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{rejectedCount}</p>
              </div>
              <XCircle className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* KYC Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle>KYC Submissions</CardTitle>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value)
                  }}
                  placeholder="Search companies..."
                  className="h-10 rounded-xl border-slate-200 bg-white pl-9 pr-10"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("")
                    }}
                    className="absolute right-3 top-1/2 inline-flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <XCircle className="size-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <PaginatedStaticTable
            headers={['Customer Name', 'Type', 'Document Type', 'Document Number', 'Submitted Date', 'Risk Level', 'Status', 'Actions']}
            rows={filteredRecords.map((record) => ({
              key: record.id,
              cells: [
                <div key={`${record.id}-customer`}>
                  <p className="font-medium text-gray-900">{record.name}</p>
                  <p className="text-sm text-gray-500">{record.email}</p>
                </div>,
                <Badge key={`${record.id}-role`} variant="secondary" className="bg-blue-100 text-blue-700">
                  {record.role}
                </Badge>,
                <span key={`${record.id}-doc-type`}>{record.documentType}</span>,
                <span key={`${record.id}-doc-number`} className="font-mono text-sm">{record.documentNumber}</span>,
                <span key={`${record.id}-submitted`}>{record.submittedDate}</span>,
                <Badge
                  key={`${record.id}-risk`}
                  variant="secondary"
                  className={
                    record.riskLevel === "high"
                      ? "bg-red-100 text-red-700"
                      : record.riskLevel === "medium"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-green-100 text-green-700"
                  }
                >
                  {record.riskLevel}
                </Badge>,
                <Badge
                  key={`${record.id}-status`}
                  variant={
                    record.status === "verified"
                      ? "default"
                      : record.status === "rejected"
                        ? "destructive"
                        : "secondary"
                  }
                  className={
                    record.status === "verified"
                      ? "bg-green-100 text-green-700 hover:bg-green-100"
                      : record.status === "pending"
                        ? "bg-orange-100 text-orange-700 hover:bg-orange-100"
                        : ""
                  }
                >
                  {record.status}
                </Badge>,
                <TableActionMenu
                  key={`${record.id}-actions`}
                  items={[
                    {
                      label: 'View',
                    },
                    ...(record.status === 'pending'
                      ? [
                          {
                            label: 'Verify',
                            onSelect: () => handleVerify(record.id),
                          },
                          {
                            label: 'Reject',
                            onSelect: () => handleReject(record.id),
                            destructive: true,
                            separatorBefore: true,
                          },
                        ]
                      : []),
                  ]}
                />,
              ],
            }))}
            emptyMessage="No KYC submissions match your search."
            pageSize={10}
          />
        </CardContent>
      </Card>
    </div>
  );
}
