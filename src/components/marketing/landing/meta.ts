import type { Metadata } from "next";

/** Metadatos de una página pública. Next no fusiona openGraph/twitter entre layout y página: van completos acá. */
export function marketingMetadata({ title, description, path, absoluteTitle }: {
  title: string; description: string; path: string; absoluteTitle?: boolean;
}): Metadata {
  const full = absoluteTitle ? title : `${title} | Glød`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { title: full, description, url: path, siteName: "Glød", locale: "es_PY", type: "website" },
    twitter: { card: "summary_large_image", title: full, description },
  };
}
