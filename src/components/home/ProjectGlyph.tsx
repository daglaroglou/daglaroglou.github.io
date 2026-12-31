import { useMemo } from "react";
import GlyphDisc from "@/components/GlyphDisc";
import { PROJECT_GLYPHS } from "@/glyph/icons";
import { drawIcon } from "@/glyph/morph";

export const ProjectGlyph = ({ id, className }: { id: string; className?: string }) => {
  const draw = useMemo(() => drawIcon(PROJECT_GLYPHS[id] ?? PROJECT_GLYPHS.rigtree), [id]);
  return <GlyphDisc draw={draw} className={className} />;
};
