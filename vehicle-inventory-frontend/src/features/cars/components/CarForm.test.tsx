import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CarForm } from "./CarForm";

describe("CarForm", () => {
  it("validates required fields before submitting", () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    render(<CarForm onSubmit={onSubmit} submitting={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Add car" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Make, model, year and color are all required.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits normalized car details", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    render(<CarForm onSubmit={onSubmit} submitting={false} />);

    fireEvent.change(screen.getByLabelText("Make"), { target: { value: "  Honda " } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: " Civic " } });
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "2024" } });
    fireEvent.change(screen.getByLabelText("Color"), { target: { value: " Blue " } });
    fireEvent.click(screen.getByRole("button", { name: "Add car" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        make: "Honda",
        model: "Civic",
        year: 2024,
        color: "Blue",
      });
    });
  });
});
