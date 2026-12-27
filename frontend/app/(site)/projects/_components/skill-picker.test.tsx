// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SkillPicker } from "./skill-picker";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  cleanup();
  push.mockReset();
});

const skills = [
  { slug: "php", name: "PHP" },
  { slug: "python", name: "Python" },
];
const picker = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Built with" });

describe("SkillPicker", () => {
  it("opens the projects built with the skill, on the same tab", async () => {
    render(<SkillPicker skills={skills} type="hobby" />);
    await userEvent.selectOptions(picker(), "Built with PHP");
    expect(push).toHaveBeenCalledExactlyOnceWith("/projects?type=hobby&skill=php");
  });

  it("shows the current skill and drops it with the first choice", async () => {
    render(<SkillPicker skills={skills} current="php" />);
    expect(picker().value).toBe("php");
    await userEvent.selectOptions(picker(), "Built with anything");
    expect(push).toHaveBeenCalledExactlyOnceWith("/projects");
  });

  it("is a form that works without JavaScript", () => {
    const { container } = render(<SkillPicker skills={skills} type="hobby" />);
    const form = container.querySelector("form");
    expect(form?.getAttribute("action")).toBe("/projects");
    expect(form?.querySelector<HTMLInputElement>("input[name=type]")?.value).toBe("hobby");
    expect(picker().name).toBe("skill");
  });
});
