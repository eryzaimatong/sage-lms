import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { SlideViewer } from "@/components/slide-viewer";
import { EmptyState } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { formatDue } from "@/lib/queries";

type MaterialRow = {
  id: string;
  kind: string;
  title: string;
  storage_path: string | null;
  pdf_path: string | null;
  url: string | null;
  slide_count: number | null;
  speaker_notes: string[] | null;
  allow_download: boolean;
  published_at: string | null;
  created_at: string;
  module: { title: string; course: { id: string; code: string; title: string } | null } | null;
};

const SIGNED_URL_SECONDS = 60 * 60;

async function loadMaterial(materialId: string) {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("materials")
    .select(
      "id, kind, title, storage_path, pdf_path, url, slide_count, speaker_notes, allow_download, published_at, created_at, module:modules(title, course:courses(id, code, title))",
    )
    .eq("id", materialId)
    .maybeSingle<MaterialRow>();
  return { supabase, profile, material: data };
}

export async function generateMetadata({ params }: { params: Promise<{ materialId: string }> }): Promise<Metadata> {
  const { materialId } = await params;
  const { material } = await loadMaterial(materialId);
  return { title: material?.title ?? "Slides" };
}

const extOf = (p: string) => p.split(".").pop()?.toLowerCase() ?? "";

export default async function MaterialPage({ params }: { params: Promise<{ id: string; materialId: string }> }) {
  const { id, materialId } = await params;
  const { supabase, profile, material } = await loadMaterial(materialId);
  const course = material?.module?.course;
  if (!material || !course || course.id !== id) notFound();

  const notes = Array.isArray(material.speaker_notes) ? material.speaker_notes.map(String) : [];
  const store = supabase.storage.from("materials");

  let source: { kind: "pdf" | "office"; url: string } | null = null;
  let downloadUrl: string | null = null;
  let fileName = material.title;

  if (material.storage_path) {
    const ext = extOf(material.storage_path);
    fileName = `${material.title.replace(/[\\/:*?"<>|]/g, "-")}.${ext}`;
    const viewPath = material.pdf_path ?? material.storage_path;
    const { data: view } = await store.createSignedUrl(viewPath, SIGNED_URL_SECONDS);
    if (view) source = { kind: extOf(viewPath) === "pdf" ? "pdf" : "office", url: view.signedUrl };
    if (material.allow_download) {
      const { data: dl } = await store.createSignedUrl(material.storage_path, SIGNED_URL_SECONDS, { download: fileName });
      downloadUrl = dl?.signedUrl ?? null;
    }
  } else if (material.url && extOf(material.url) === "pdf") {
    source = { kind: "pdf", url: material.url };
    fileName = `${material.title}.pdf`;
    downloadUrl = material.allow_download ? material.url : null;
  }

  return (
    <>
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href="/courses" className="font-semibold text-ink-2 hover:text-jade-strong">
          {profile.role === "student" ? "My courses" : "Classes"}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <Link href={`/courses/${course.id}`} className="font-semibold text-ink-2 hover:text-jade-strong">
          {course.title}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>{material.title.split(" · ")[0]}</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold leading-tight">{material.title}</h1>
          <p className="mt-1 text-ink-2">
            {[
              material.module?.title,
              material.slide_count ? `${material.slide_count} slides` : null,
              material.published_at ? `Posted ${formatDue(material.published_at)}` : "Draft · not visible to students",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>

      {source ? (
        <SlideViewer source={source} notes={notes} downloadUrl={downloadUrl} fileName={fileName} />
      ) : (
        <EmptyState icon="slides" title="These slides haven't been uploaded yet">
          {profile.role === "student"
            ? "Your instructor listed this lesson but hasn't attached the file. Check back later."
            : "Upload the .pptx or .pdf from Materials to make this lesson viewable."}
        </EmptyState>
      )}
    </>
  );
}
