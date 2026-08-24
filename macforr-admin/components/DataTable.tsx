'use client'

import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search, Download, Filter, CheckCircle, UserPlus, PlusCircle } from 'lucide-react';
import { useInAppNavigate } from '@/components/layout/NavigationLoader';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './ui/table';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  searchable?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchPlaceholder?: string;
  emptyMessage?: string;
  itemsPerPage?: number;
  showSearch?: boolean;
  customSearch?: (row: T, query: string) => boolean;
  searchValue?: string;
  onSearchValueChange?: (value: string) => void;
  disableClientSearch?: boolean;
  disableClientPagination?: boolean;
  primaryActionLabel?: string;
  primaryActionHref?: string;
  primaryActionIcon?: React.ReactNode;
  showActiveButton?: boolean;
  showDownloadButton?: boolean;
  showFilterButton?: boolean;
  showAddUserButton?: boolean;
  showAddLoanButton?:boolean;
  onPrimaryActionClick?: () => void;
  onActiveClick?: () => void;
  onDownloadClick?: () => void;
  onFilterClick?: () => void;
  onAddUserClick?: () => void;
  onAddLoanClick?: () => void;
  filterModal?: React.ReactNode;
  toolbarActions?: React.ReactNode;
}

type SortDirection = 'asc' | 'desc' | null;

export default function DataTable<T extends object>({
  data,
  columns,
  searchPlaceholder = 'Search...',
  emptyMessage = 'No data available',
  itemsPerPage = 10,
  showSearch = true,
  customSearch,
  searchValue,
  onSearchValueChange,
  disableClientSearch = false,
  disableClientPagination = false,
  primaryActionLabel,
  primaryActionHref,
  primaryActionIcon,
  showActiveButton = false,
  showDownloadButton = false,
  showFilterButton = false,
  showAddUserButton = false,
  showAddLoanButton = false,
  onPrimaryActionClick,
  onActiveClick,
  onDownloadClick,
  onFilterClick,
  onAddUserClick,
  onAddLoanClick,
  filterModal,
  toolbarActions,
}: DataTableProps<T>) {
  const { navigate, startNavigation } = useInAppNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const effectiveSearchQuery = searchValue ?? searchQuery;

  // Filter data based on search query
  const filteredData = disableClientSearch
    ? data
    : data.filter((row) => {
    if (!effectiveSearchQuery) return true;

    if (customSearch) {
      return customSearch(row, effectiveSearchQuery);
    }
    
    const searchableColumns = columns.filter(col => col.searchable !== false);
    return searchableColumns.some(col => {
      const value = (row as Record<string, unknown>)[col.key];
      return String(value).toLowerCase().includes(effectiveSearchQuery.toLowerCase());
    });
  });

  // Sort data
  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortColumn || !sortDirection) return 0;

    const aVal = (a as Record<string, unknown>)[sortColumn];
    const bVal = (b as Record<string, unknown>)[sortColumn];

    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    }

    const aStr = String(aVal).toLowerCase();
    const bStr = String(bVal).toLowerCase();
    
    if (sortDirection === 'asc') {
      return aStr < bStr ? -1 : aStr > bStr ? 1 : 0;
    } else {
      return aStr > bStr ? -1 : aStr < bStr ? 1 : 0;
    }
  });

  // Paginate data
  const totalPages = disableClientPagination ? 1 : Math.ceil(sortedData.length / itemsPerPage);
  const safeCurrentPage = totalPages === 0 ? 1 : Math.min(currentPage, totalPages);
  const startIndex = disableClientPagination ? 0 : (safeCurrentPage - 1) * itemsPerPage;
  const paginatedData = disableClientPagination
    ? sortedData
    : sortedData.slice(startIndex, startIndex + itemsPerPage);
  const visibleStart = sortedData.length === 0 ? 0 : startIndex + 1;
  const visibleEnd = sortedData.length === 0 ? 0 : Math.min(startIndex + itemsPerPage, sortedData.length);

  const handleSort = (columnKey: string) => {
    if (sortColumn === columnKey) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortColumn(null);
        setSortDirection(null);
      }
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Search and Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {showSearch ? (
          <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={effectiveSearchQuery}
                onChange={(e) => {
                  if (onSearchValueChange) {
                    onSearchValueChange(e.target.value);
                  } else {
                    setSearchQuery(e.target.value);
                  }
                  setCurrentPage(1);
                }}
                className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
          </div>
        ) : (
          <div />
        )}
        <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:gap-3">
          {toolbarActions}
          {primaryActionLabel && (
            <Button
              variant="primary"
              size="sm"
              type="button"
              onClick={() => {
                if (primaryActionHref) {
                  navigate(primaryActionHref);
                  return;
                }

                startNavigation();
                onPrimaryActionClick?.();
              }}
              className="flex items-center gap-2"
            >
              {primaryActionIcon}
              {primaryActionLabel}
            </Button>
          )}
          {showAddUserButton && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                startNavigation();
                onAddUserClick?.();
              }}
              className="flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Add User
            </Button>
          )}
          {showAddLoanButton && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                startNavigation();
                onAddLoanClick?.();
              }}
              className="flex items-center gap-2"
            >
              <PlusCircle className="h-4 w-4" />
              Add Loan
            </Button>
          )}
          {showActiveButton && (
            <Button
              variant="outline"
              size="sm"
              onClick={onActiveClick}
              className="flex items-center gap-2 text-green-600 border-green-200 hover:bg-green-50"
            >
              <CheckCircle className="h-4 w-4" />
              Active
            </Button>
          )}
          {showDownloadButton && (
            <Button
              variant="outline"
              size="sm"
              onClick={onDownloadClick}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Download Excel
            </Button>
          )}
          {showFilterButton && (
            <Button
              variant="outline"
              size="sm"
              onClick={onFilterClick}
              className="flex items-center gap-2 "
            >
              <Filter className="h-4 w-4" />
              Filter
            </Button>
          )}
        </div>
      </div>

      {/* Filter Modal */}
      {filterModal}

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={String(column.key)}>
                {column.sortable !== false ? (
                  <button
                    onClick={() => handleSort(String(column.key))}
                    className="flex items-center gap-2 font-medium hover:text-gray-900"
                  >
                    {column.header}
                    {sortColumn === column.key && (
                      <>
                        {sortDirection === 'asc' ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </>
                    )}
                  </button>
                ) : (
                  <span className="font-medium">{column.header}</span>
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedData.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="h-32 text-center text-gray-500"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            paginatedData.map((row, index) => (
              <TableRow key={index}>
                {columns.map((column) => (
                  <TableCell key={column.key}>
                    {column.render ? column.render(row) : String((row as Record<string, unknown>)[column.key])}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Pagination */}
      {!disableClientPagination && totalPages > 1 && (
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">
            Showing {visibleStart}-{visibleEnd} out of {sortedData.length}
          </p>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safeCurrentPage === 1}
              className="border-slate-300 bg-white px-3 text-slate-600 hover:bg-slate-50"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(page)}
                className={cn(
                  'min-w-10 border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-50',
                  safeCurrentPage === page && 'border-slate-950 bg-slate-950 text-white hover:bg-slate-900 hover:text-white',
                )}
              >
                {page}
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safeCurrentPage === totalPages}
              className="border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-50"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
