"use client"

import useSWR from "swr"
import type { Project } from "@n8n/db"
import { fetchAllPages, PROJECTS_KEY } from "@/lib/api-client"

export function useProjects() {
  const { data, error, isLoading, mutate } = useSWR<Project[]>(
    PROJECTS_KEY,
    fetchAllPages,
    { revalidateOnFocus: false }
  )

  return { projects: data ?? [], error, isLoading, mutate }
}
