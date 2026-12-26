import { expect, it } from "vitest";
import { menuColours } from "./menuContrast";

it.each([
  ["#fff", "#fff", "#000000"],
  ["#000", "#000", "#ffffff"],
  ["#064e2a", "#ffffff", "#ffffff"],
  ["#fff", "#767676", "#767676"],
  ["#fff", "#777777", "#000000"],
  ["#757575", "#757575", "#ffffff"],
  ["#767676", "#767676", "#000000"],
  ["#ffdf00", "#fff", "#000000"],
])("checks %s against %s", (background, foreground, expected) => {
  expect(menuColours(background, foreground).color).toBe(expected);
});

it("checks the inherited page surface when the header has no colour", () => {
  expect(menuColours(undefined, "#111", "#111")).toEqual({ backgroundColor: "#111111", color: "#ffffff" });
});
