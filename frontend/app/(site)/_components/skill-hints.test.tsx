// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SkillHints } from "./skill-hints";

afterEach(cleanup);

function board() {
  render(
    <SkillHints>
      <h1>A headline</h1>
      <div data-project-row data-testid="row">
        <a href="#one" data-skills="php laravel">
          <b>One</b>
        </a>
        <a href="#two" data-skills="python">
          Two
        </a>
      </div>
      <ul>
        <li data-skill="php">PHP</li>
        <li data-skill="python">Python</li>
        <li data-skill="java">Java</li>
      </ul>
    </SkillHints>,
  );
}

const lit = () => [...document.querySelectorAll("[data-lit]")].map((element) => element.textContent);
const isPointing = () => screen.getByTestId("row").hasAttribute("data-pointing");

describe("SkillHints", () => {
  it("lights the projects built with the skill the visitor points at", () => {
    board();
    fireEvent.pointerOver(screen.getByText("PHP"), { pointerType: "mouse" });
    expect([lit(), isPointing()]).toEqual([["One"], true]);

    fireEvent.pointerOver(screen.getByText("Python"), { pointerType: "mouse" });
    expect([lit(), isPointing()]).toEqual([["Two"], true]);
  });

  it("lights the skills of the project the visitor points at", () => {
    board();
    fireEvent.pointerOver(screen.getByText("One"), { pointerType: "mouse" });
    expect([lit(), isPointing()]).toEqual([["PHP"], false]);
  });

  it("leaves every project bright for a skill none of them uses", () => {
    board();
    fireEvent.pointerOver(screen.getByText("Java"), { pointerType: "mouse" });
    expect([lit(), isPointing()]).toEqual([[], false]);
  });

  it("clears when the pointer goes elsewhere or leaves", () => {
    board();
    fireEvent.pointerOver(screen.getByText("PHP"), { pointerType: "mouse" });
    fireEvent.pointerOver(screen.getByText("A headline"), { pointerType: "mouse" });
    expect([lit(), isPointing()]).toEqual([[], false]);

    fireEvent.pointerOver(screen.getByText("PHP"), { pointerType: "mouse" });
    fireEvent.pointerLeave(screen.getByText("A headline").parentElement as HTMLElement);
    expect([lit(), isPointing()]).toEqual([[], false]);
  });

  it("does the same for the keyboard", () => {
    board();
    fireEvent.focus(screen.getByText("Two"));
    expect(lit()).toEqual(["Python"]);
    fireEvent.blur(screen.getByText("Two"));
    expect(lit()).toEqual([]);
  });

  it("stays off under a finger, where it would only flash before the page opens", () => {
    board();
    fireEvent.pointerOver(screen.getByText("PHP"), { pointerType: "touch" });
    expect([lit(), isPointing()]).toEqual([[], false]);
  });
});
