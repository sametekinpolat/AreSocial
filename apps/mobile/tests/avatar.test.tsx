import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { themeColors } from "@aresocial/shared/design";
import { Avatar } from "@/components/ui";
import { ThemeProvider } from "@/theme/theme-provider";
import { loadAppStyles } from "./styled";

loadAppStyles();

const PHOTO = "https://cdn.example.com/avatars/maya.webp";

const styleOf = (name: string) => StyleSheet.flatten(screen.getByLabelText(name).props.style);
const box = (name: string) => {
  const { width, height, borderRadius } = styleOf(name);
  return { width, height, borderRadius };
};

describe("Avatar", () => {
  it.each(
    (["xs", "sm", "md", "lg", "xl"] as const).flatMap((size) => (["circle", "squircle"] as const).map((shape) => ({ size, shape }))),
  )("gives a photo the same box as initials: $size $shape (#386)", async (props) => {
    await render(
      <>
        <Avatar name="photo" uri={PHOTO} {...props} />
        <Avatar name="initials" {...props} />
      </>,
    );
    expect(box("initials")).toEqual({ width: expect.any(Number), height: expect.any(Number), borderRadius: expect.any(Number) });
    expect(box("photo")).toEqual(box("initials"));
  });

  it("keeps the caller's border on a photo, as in the tab bar (#386)", async () => {
    await render(
      <ThemeProvider scheme="light">
        <Avatar name="photo" uri={PHOTO} className="border-2 border-tint" />
        <Avatar name="initials" className="border-2 border-tint" />
      </ThemeProvider>,
    );
    const { borderWidth, borderColor } = styleOf("initials");
    expect({ borderWidth, borderColor }).toEqual({ borderWidth: 2, borderColor: expect.any(String) });
    expect(styleOf("photo")).toMatchObject({ borderWidth, borderColor });
  });

  it("has a background while the photo loads (#386)", async () => {
    await render(
      <ThemeProvider scheme="light">
        <Avatar name="maya" uri={PHOTO} />
      </ThemeProvider>,
    );
    expect(styleOf("maya").backgroundColor).toBe(themeColors("light")["surface-2"]);
  });

  it("shows initials when the photo fails, and tries a new address (#386)", async () => {
    const { rerender } = await render(<Avatar name="maya" uri={PHOTO} />);
    expect(screen.queryByText("MA")).toBeNull();
    await fireEvent(screen.getByLabelText("maya"), "error", { nativeEvent: { error: "404" } });
    expect(screen.getByText("MA")).toBeOnTheScreen();

    const next = "https://cdn.example.com/avatars/maya-2.webp";
    await rerender(<Avatar name="maya" uri={next} />);
    expect(screen.queryByText("MA")).toBeNull();
    expect(screen.getByLabelText("maya").props.source).toEqual([{ uri: next }]);
  });

  it("clears the previous photo when a list reuses the row (#386)", async () => {
    const { rerender } = await render(<Avatar name="maya" uri={PHOTO} />);
    expect(screen.getByLabelText("maya").props.recyclingKey).toBe(PHOTO);
    const other = "https://cdn.example.com/avatars/deniz.webp";
    await rerender(<Avatar name="deniz" uri={other} />);
    expect(screen.getByLabelText("deniz").props.recyclingKey).toBe(other);
  });
});
