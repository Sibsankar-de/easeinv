import { MetadataRoute } from "next";
import { allDocPages } from "@/constants/docs-nav";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://easeinv.app";

  const publicRoutes = [
    "",
    "/about",
    "/contact",
    "/faq",
    "/features",
    "/pricing",
    "/privacy-policy",
    "/terms-of-service",
    "/docs",
    ...allDocPages.map((p) => p.href),
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: route === "" ? 1.0 : route.startsWith("/docs") ? 0.6 : 0.8,
  }));
}
