import { fireEvent, render, screen } from "@testing-library/react-native";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { TestProviders, testQueryClient } from "./providers";

/** The flair picker (#320) shared by the composer, editing and mod tools. */

const EXAM = { id: "f1", name: "Exam", colorHex: "#FF4A47" };
const EVENT = { id: "f2", name: "Event", colorHex: null };
const wrap = (ui: React.ReactElement) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);

describe("FlairPicker", () => {
  it("offers None when a flair is optional", async () => {
    const onChange = jest.fn();
    await wrap(<FlairPicker flairs={[EXAM, EVENT]} value="f1" onChange={onChange} />);
    expect(screen.getByLabelText("Flair")).toBeOnTheScreen();
    expect(screen.getByText("(optional)")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Exam" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "None" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    await fireEvent.press(screen.getByRole("radio", { name: "Event" }));
    expect(onChange).toHaveBeenLastCalledWith("f2");
  });

  it("has no None when a flair is required", async () => {
    await wrap(<FlairPicker flairs={[EXAM]} required value={null} onChange={jest.fn()} />);
    expect(screen.getByLabelText("Flair (required)")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "None" })).toBeNull();
    expect(screen.queryByText("(optional)")).toBeNull();
  });

  it("keeps a post's retired flair as the first choice", async () => {
    await wrap(<FlairPicker flairs={[EXAM]} current={{ id: "f-old", name: "Old", colorHex: null }} value="f-old" onChange={jest.fn()} />);
    expect(screen.getByRole("radio", { name: "Old" })).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(3); // None, Old, Exam
  });

  it("shows nothing when there is nothing to pick", async () => {
    await wrap(<FlairPicker flairs={[]} value={null} onChange={jest.fn()} />);
    expect(screen.queryByText("Flair")).toBeNull();
  });
});
