import JSZip from "jszip";

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

/** Map of relationship id → target path, resolved against the folder the .rels file describes. */
function readRels(xml: string, baseDir: string) {
  const map = new Map<string, string>();
  for (const m of xml.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /Id="([^"]+)"/.exec(m[0])?.[1];
    const target = /Target="([^"]+)"/.exec(m[0])?.[1];
    if (!id || !target) continue;
    const parts = `${baseDir}/${target}`.split("/");
    const resolved: string[] = [];
    for (const p of parts) {
      if (p === "..") resolved.pop();
      else if (p && p !== ".") resolved.push(p);
    }
    map.set(id, resolved.join("/"));
  }
  return map;
}

/** Plain text of a notes slide, one line per paragraph, without the slide-number field. */
function notesText(xml: string) {
  const body = xml.replace(/<a:fld\b[\s\S]*?<\/a:fld>/g, "");
  return body
    .split(/<\/a:p>/)
    .map((p) => [...p.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => decode(m[1])).join(""))
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

/** Slide count and speaker notes (in presentation order) from a .pptx file. */
export async function readPptx(data: ArrayBuffer): Promise<{ slideCount: number; notes: string[] }> {
  const zip = await JSZip.loadAsync(data);
  const read = (p: string) => zip.file(p)?.async("string") ?? Promise.resolve(null);

  const presentation = await read("ppt/presentation.xml");
  const presRels = await read("ppt/_rels/presentation.xml.rels");
  if (!presentation || !presRels) throw new Error("This doesn't look like a PowerPoint (.pptx) file.");

  const rels = readRels(presRels, "ppt");
  const slidePaths = [...presentation.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)]
    .map((m) => rels.get(m[1]))
    .filter((p): p is string => Boolean(p));

  const notes = await Promise.all(
    slidePaths.map(async (slidePath) => {
      const dir = slidePath.slice(0, slidePath.lastIndexOf("/"));
      const name = slidePath.slice(slidePath.lastIndexOf("/") + 1);
      const slideRels = await read(`${dir}/_rels/${name}.rels`);
      if (!slideRels) return "";
      const notesPath = [...readRels(slideRels, dir).values()].find((t) => t.includes("notesSlides/"));
      const xml = notesPath ? await read(notesPath) : null;
      return xml ? notesText(xml) : "";
    }),
  );

  return { slideCount: slidePaths.length, notes };
}
