'use client'

import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

interface DashboardSearchProps {
  basePath?: string;
  placeholder?: string;
  className?: string;
}

export function DashboardSearch({
  basePath,
  placeholder = "Search patients or diagnosis...",
  className = "w-72",
}: DashboardSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const urlQuery = searchParams.get('q') || '';
  const [value, setValue] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);

  // Sync internal value if external URL search parameter changes.
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setValue(urlQuery);
  }

  const targetPath = basePath || pathname || '/';

  useEffect(() => {
    const timer = setTimeout(() => {
      const currentParam = searchParams.get('q') || '';
      const trimmed = value.trim();
      if (trimmed === currentParam) return;

      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) {
        params.set('q', trimmed);
      } else {
        params.delete('q');
      }

      startTransition(() => {
        const queryString = params.toString();
        const nextUrl = queryString ? `${targetPath}?${queryString}` : targetPath;
        router.replace(nextUrl, { scroll: false });
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [value, targetPath, router, searchParams]);

  const handleClear = () => {
    setValue('');
    const params = new URLSearchParams(searchParams.toString());
    params.delete('q');
    startTransition(() => {
      const queryString = params.toString();
      const nextUrl = queryString ? `${targetPath}?${queryString}` : targetPath;
      router.replace(nextUrl, { scroll: false });
    });
  };

  return (
    <div className={`relative group ${className}`}>
      <Search
        className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${
          isPending
            ? 'text-blue-600 animate-spin'
            : value
            ? 'text-blue-600'
            : 'text-slate-400 group-focus-within:text-blue-600'
        }`}
      />
      <Input
        className="pl-9 pr-14 h-9 text-xs bg-slate-50/70 border-slate-200/90 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs transition-all font-medium placeholder:text-slate-400"
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        {value ? (
          <button
            type="button"
            onClick={handleClear}
            className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition-colors"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 bg-slate-100 border border-slate-200 rounded">
            /
          </kbd>
        )}
      </div>
    </div>
  );
}
