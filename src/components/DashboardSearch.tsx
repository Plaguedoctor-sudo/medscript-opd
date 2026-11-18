'use client'

import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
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

  // Sync internal value if external URL search parameter changes
  useEffect(() => {
    setValue(searchParams.get('q') || '');
  }, [searchParams]);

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
        router.push(queryString ? `${targetPath}?${queryString}` : targetPath);
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [value, targetPath, router, searchParams]);

  return (
    <div className={`relative ${className}`}>
      <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isPending ? 'text-blue-500 animate-pulse' : 'text-slate-400'}`} />
      <Input 
        className="pl-9" 
        placeholder={placeholder} 
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
    </div>
  );
}
