'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, Filter, Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type TableFilterOption = {
  label: string;
  value: string;
};

export type TableFilterSection = {
  id: string;
  label: string;
  options: TableFilterOption[];
};

type TableFilterPopoverProps = {
  sections: TableFilterSection[];
  selectedValues: Record<string, string[]>;
  onSelectionChange: (sectionId: string, values: string[]) => void;
  onClear?: () => void;
  buttonLabel?: string;
  className?: string;
  activeFilterCount?: number;
  extraContent?: React.ReactNode;
};

export default function TableFilterPopover({
  sections,
  selectedValues,
  onSelectionChange,
  onClear,
  buttonLabel = 'Filter',
  className,
  activeFilterCount,
  extraContent,
}: TableFilterPopoverProps) {
  const computedActiveFilterCount = sections.reduce(
    (count, section) => count + (selectedValues[section.id]?.filter((value) => value !== 'all').length ?? 0),
    0,
  );
  const totalActiveFilterCount = activeFilterCount ?? computedActiveFilterCount;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="flex items-center gap-2">
          <Filter className="h-4 w-4" />
          {buttonLabel}
          {totalActiveFilterCount > 0 && (
            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
              {totalActiveFilterCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent
        className={cn(
          'top-20 max-h-[calc(100vh-6rem)] translate-y-0 overflow-y-auto rounded-3xl border-slate-200 bg-white p-8 shadow-2xl sm:max-w-2xl',
          className,
        )}
      >
        <DialogHeader>
          <DialogTitle>Filters</DialogTitle>
          <DialogDescription>Narrow the visible records.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {sections.map((section) => (
            <div key={section.id} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                {section.label}
              </p>
              <FilterMultiSelect
                section={section}
                values={selectedValues[section.id] ?? []}
                onChange={(values) => onSelectionChange(section.id, values)}
              />
            </div>
          ))}
          {extraContent}
        </div>

        <DialogFooter className="sm:justify-between">
          {onClear ? (
            <Button variant="ghost" onClick={onClear}>
              Clear all
            </Button>
          ) : (
            <div />
          )}
          <DialogClose asChild>
            <Button variant="primary">Apply</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type FilterMultiSelectProps = {
  section: TableFilterSection;
  values: string[];
  onChange: (values: string[]) => void;
};

function FilterMultiSelect({ section, values, onChange }: FilterMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const triggerLabel = useMemo(() => {
    if (values.length === 0) {
      return `Select ${section.label.toLowerCase()}`;
    }

    const selectedLabels = section.options
      .filter((option) => values.includes(option.value))
      .map((option) => option.label);

    return selectedLabels.join(', ');
  }, [section.label, section.options, values]);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return section.options;
    }

    return section.options.filter((option) =>
      option.label.toLowerCase().includes(normalizedQuery),
    );
  }, [searchQuery, section.options]);

  const toggleValue = (value: string) => {
    if (values.includes(value)) {
      onChange(values.filter((currentValue) => currentValue !== value));
      return;
    }

    onChange([...values, value]);
  };

  const toggleAll = () => {
    if (values.length === section.options.length) {
      onChange([]);
      return;
    }

    onChange(section.options.map((option) => option.value));
  };

  const allSelected = values.length > 0 && values.length === section.options.length;

  return (
    <div className="space-y-2">
      <div className="relative">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen((current) => !current)}
          className="h-11 w-full justify-between rounded-xl border-slate-200 bg-white px-3 text-left text-sm font-normal text-slate-700 hover:bg-white hover:text-slate-900"
        >
          <span className="truncate">{triggerLabel}</span>
          <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} />
        </Button>
        {open && (
          <div className="mt-2 rounded-2xl border border-slate-200 bg-white shadow-lg">
            <div className="border-b border-slate-200 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search options..."
                  className="h-10 border-slate-200 bg-white pl-9"
                />
              </div>
            </div>
            <div className="scrollbar-visible max-h-64 space-y-1 overflow-y-auto p-2">
            <button
              type="button"
              onClick={toggleAll}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-800 transition hover:bg-slate-100"
            >
              <span
                className={cn(
                  'flex size-5 items-center justify-center rounded-md border border-slate-300 bg-white',
                  allSelected && 'border-slate-900 bg-slate-900 text-white',
                )}
              >
                {allSelected ? <Check className="h-3.5 w-3.5" /> : null}
              </span>
              <span>(Select All)</span>
            </button>
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-slate-500">No options found.</p>
              ) : (
                filteredOptions.map((option) => {
                  const isSelected = values.includes(option.value);

                  return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggleValue(option.value)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-800 transition hover:bg-slate-100"
                  >
                    <span
                      className={cn(
                        'flex size-5 items-center justify-center rounded-md border border-slate-300 bg-white',
                        isSelected && 'border-slate-900 bg-slate-900 text-white',
                      )}
                    >
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                    </span>
                    <span>{option.label}</span>
                  </button>
                );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
