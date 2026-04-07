'use client';

import { useState } from 'react';
import { CheckCircle2, Save, SearchCheck, XCircle } from 'lucide-react';

import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import type { KYCDocument, KYCStatus } from '@/types';

export function KycReviewClient({ document }: { document: KYCDocument }) {
  const [status, setStatus] = useState<KYCStatus>(document.status);
  const [reviewNote, setReviewNote] = useState(document.rejectionReason ?? '');
  const [savedMessage, setSavedMessage] = useState('');

  const saveReview = () => {
    setSavedMessage('KYC review updated locally. Connect this panel to your API to persist changes.');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>KYC Update Options</CardTitle>
        <CardDescription>
          Update the verification state directly from the details page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm font-medium text-gray-500">Selected Status</p>
          <div className="mt-2">
            <StatusBadge status={status} />
          </div>
        </div>

        <div className="grid gap-3">
          <Button
            type="button"
            variant={status === 'approved' ? 'default' : 'outline'}
            className="justify-start rounded-xl"
            onClick={() => {
              setStatus('approved');
              setSavedMessage('');
            }}
          >
            <CheckCircle2 className="size-4 text-green-600" />
            Approve KYC
          </Button>
          <Button
            type="button"
            variant={status === 'under_review' ? 'secondary' : 'outline'}
            className="justify-start rounded-xl"
            onClick={() => {
              setStatus('under_review');
              setSavedMessage('');
            }}
          >
            <SearchCheck className="size-4 text-blue-600" />
            Mark Under Review
          </Button>
          <Button
            type="button"
            variant="outline"
            className={
              status === 'rejected'
                ? 'justify-start rounded-xl border-red-600 bg-red-600 text-white hover:bg-red-700 hover:text-white'
                : 'justify-start rounded-xl border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700'
            }
            onClick={() => {
              setStatus('rejected');
              setSavedMessage('');
            }}
          >
            <XCircle className="size-4" />
            Reject KYC
          </Button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-500">Internal Review Note</p>
          <Textarea
            value={reviewNote}
            onChange={(event) => {
              setReviewNote(event.target.value);
              setSavedMessage('');
            }}
            placeholder="Add approval note, follow-up items, or rejection reason..."
            className="min-h-28"
          />
        </div>

        <Button type="button" onClick={saveReview} className="w-full rounded-xl">
          <Save className="size-4" />
          Save KYC Update
        </Button>

        {savedMessage && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {savedMessage}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
