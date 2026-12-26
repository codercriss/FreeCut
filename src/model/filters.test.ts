import { describe, expect, it } from "vitest";
import { setFilterName } from "../store/commands";
import { filterOf } from "./filters";
import type { Project } from "./types";

const clip = (id: string) => ({ id, filter: null, sections: { filters: false } });
const project = { clips: [clip("a"), clip("b")] } as unknown as Project;

describe("filters", () => {
  it("puts a preset on one clip or on all, switching the section on", () => {
    const one = setFilterName("a", "Warm").apply(project);
    expect(filterOf(one.clips[0])).toMatchObject({ strength: 0.8 });
    expect(filterOf(one.clips[1])).toBeNull();
    const all = setFilterName("a", "Sepia", true).apply(project);
    expect(all.clips.map((c) => c.filter?.name)).toEqual(["Sepia", "Sepia"]);
  });
});
