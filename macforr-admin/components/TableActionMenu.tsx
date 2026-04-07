'use client';

import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type TableActionMenuItem = {
  label: string;
  href?: string;
  onSelect?: () => void;
  destructive?: boolean;
  separatorBefore?: boolean;
};

type TableActionMenuProps = {
  items: TableActionMenuItem[];
};

export default function TableActionMenu({ items }: TableActionMenuProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 rounded-xl text-slate-900 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Open actions"
        >
          <MoreHorizontal className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-36 rounded-xl border border-slate-200 bg-white p-1 text-slate-900 shadow-lg"
      >
        {items.map((item, index) => (
          <div key={`${item.label}-${index}`}>
            {item.separatorBefore && <DropdownMenuSeparator className="my-1 bg-slate-200" />}
            {item.href ? (
              <DropdownMenuItem
                asChild
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-slate-900 focus:bg-slate-50 focus:text-slate-900 ${
                  item.destructive ? 'text-red-500 focus:bg-slate-50 focus:text-red-500' : ''
                }`}
              >
                <Link href={item.href}>{item.label}</Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onSelect={item.onSelect}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-slate-900 focus:bg-slate-50 focus:text-slate-900 ${
                  item.destructive ? 'text-red-500 focus:bg-slate-50 focus:text-red-500' : ''
                }`}
              >
                {item.label}
              </DropdownMenuItem>
            )}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
