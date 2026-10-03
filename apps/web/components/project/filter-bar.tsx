"use client";

import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { IconSearch } from "@tabler/icons-react";
import type { PaginatedParams } from "@/lib/pagination";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SortOptionKey = "createdAtDesc" | "updatedAtDesc" | "nameAsc" | "nameDesc";

const SORT_OPTIONS: Record<
  SortOptionKey,
  {
    label: string;
    orderByField: PaginatedParams["orderByField"];
    orderBy: PaginatedParams["orderBy"];
  }
> = {
  createdAtDesc: {
    label: "Sort by last created",
    orderByField: "createdAt",
    orderBy: "desc",
  },
  updatedAtDesc: {
    label: "Sort by last updated",
    orderByField: "updatedAt",
    orderBy: "desc",
  },
  nameAsc: {
    label: "Sort by name (A-Z)",
    orderByField: "name",
    orderBy: "asc",
  },
  nameDesc: {
    label: "Sort by name (Z-A)",
    orderByField: "name",
    orderBy: "desc",
  },
};

type FilterBarProps = {
  params: PaginatedParams;
  setParams: Dispatch<SetStateAction<PaginatedParams>>;
};

export function FilterBar({ params, setParams }: FilterBarProps) {
  const [searchTerm, setSearchTerm] = useState(params.query || "");

  useEffect(() => {
    const syncId = window.setTimeout(() => {
      setSearchTerm(params.query || "");
    }, 0);

    return () => window.clearTimeout(syncId);
  }, [params.query]);

  useEffect(() => {
    const debounceId = window.setTimeout(() => {
      setParams((prev) => ({
        ...prev,
        query: searchTerm || undefined,
        skip: 0,
      }));
    }, 300);

    return () => window.clearTimeout(debounceId);
  }, [searchTerm, setParams]);

  const handleSortChange = (value: SortOptionKey) => {
    const sort = SORT_OPTIONS[value];
    if (!sort) return;

    setParams((prev) => ({
      ...prev,
      orderByField: sort.orderByField,
      orderBy: sort.orderBy,
      skip: 0,
    }));
  };

  const selectedSortKey = useMemo(
    () =>
      (Object.entries(SORT_OPTIONS).find(
        ([, option]) =>
          option.orderByField === params.orderByField &&
          option.orderBy === params.orderBy,
      )?.[0] as SortOptionKey | undefined) || "createdAtDesc",
    [params.orderBy, params.orderByField],
  );

  return (
    <div className="flex flex-col sm:flex-row max-w-xl gap-2 ml-auto">
      <InputGroup>
        <InputGroupInput
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search..."
        />
        <InputGroupAddon>
          <IconSearch />
        </InputGroupAddon>
      </InputGroup>

      <Select
        value={selectedSortKey}
        onValueChange={(value) => handleSortChange(value as SortOptionKey)}
      >
        <SelectTrigger className="w-full sm:min-w-[180px] sm:w-[180px]">
          <SelectValue placeholder="Sort by" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(SORT_OPTIONS).map(([key, option]) => (
            <SelectItem key={key} value={key}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
