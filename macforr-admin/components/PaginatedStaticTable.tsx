'use client';

import { useMemo } from 'react';

import DataTable, { type Column } from '@/components/DataTable';
import { cn } from '@/lib/utils';

export type PaginatedStaticTableRow = {
  key: string | number;
  cells: React.ReactNode[];
};

type PaginatedStaticTableProps = {
  headers: React.ReactNode[];
  rows: PaginatedStaticTableRow[];
  emptyMessage: string;
  pageSize?: number;
  className?: string;
};

export default function PaginatedStaticTable({
  headers,
  rows,
  emptyMessage,
  pageSize = 10,
  className,
}: PaginatedStaticTableProps) {
  const columns = useMemo<Column<PaginatedStaticTableRow>[]>(() => {
    return headers.map((header, index) => ({
      key: `cell-${index}`,
      header,
      sortable: false,
      searchable: false,
      render: (row) => row.cells[index] ?? null,
    }));
  }, [headers]);

  return (
    <div className={cn('space-y-4', className)}>
      <DataTable
        data={rows}
        columns={columns}
        emptyMessage={emptyMessage}
        itemsPerPage={pageSize}
        showSearch={false}
      />
    </div>
  );
}
