import { SectionProject } from "@/components/section-project";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@n8n/db";
import { notFound } from "next/navigation";
import { headers } from "next/headers";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const [headersList, { projectId }] = await Promise.all([headers(), params]);
  const userId = headersList.get("x-user-id") as string;

  const project = await prisma.projects.findUnique({
    where: {
      id: projectId,
      userId,
    },
  });

  if (!project) {
    notFound();
  }

  return (
    <div className="flex w-full max-w-7xl flex-col items-center justify-center gap-8 p-6 md:gap-10 lg:p-10">
      <SiteHeader
        title={project.name}
        description={`All the workflows, credentials and executions inside ${project.name}`}
      />
      <SectionProject params={{ projectId }} />
    </div>
  );
}
