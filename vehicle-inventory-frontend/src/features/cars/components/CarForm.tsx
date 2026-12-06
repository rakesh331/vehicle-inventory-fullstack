import { useState, type FormEvent } from "react";
import { Alert, Button, Stack, TextField } from "@mui/material";
import type { CreateCarInput } from "../types/car";

type CarFormProps = {
  onSubmit: (input: CreateCarInput) => Promise<void>;
  submitting: boolean;
  serverError?: string;
};

const EMPTY_FORM = { make: "", model: "", year: "", color: "" };

export function CarForm({ onSubmit, submitting, serverError }: CarFormProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const handleChange = (field: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setValidationError(null);
      setSubmissionError(null);
    };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);
    setSubmissionError(null);

    if (!form.make.trim() || !form.model.trim() || !form.color.trim() || !form.year.trim()) {
      setValidationError("Make, model, year and color are all required.");
      return;
    }

    const year = Number(form.year);
    if (!Number.isInteger(year)) {
      setValidationError("Year must be a whole number.");
      return;
    }

    try {
      await onSubmit({
        make: form.make.trim(),
        model: form.model.trim(),
        year,
        color: form.color.trim(),
      });
      setForm(EMPTY_FORM);
    } catch (cause) {
      setSubmissionError(cause instanceof Error ? cause.message : "Unable to add the car.");
    }
  };

  return (
    <Stack component="form" onSubmit={handleSubmit} spacing={2} noValidate>
      {(validationError || submissionError || serverError) && (
        <Alert severity="error">{validationError ?? submissionError ?? serverError}</Alert>
      )}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="Make" value={form.make} onChange={handleChange("make")} size="small" fullWidth />
        <TextField label="Model" value={form.model} onChange={handleChange("model")} size="small" fullWidth />
        <TextField label="Year" type="number" value={form.year} onChange={handleChange("year")} size="small" fullWidth />
        <TextField label="Color" value={form.color} onChange={handleChange("color")} size="small" fullWidth />
      </Stack>
      <Button type="submit" variant="contained" disabled={submitting} sx={{ alignSelf: "start" }}>
        {submitting ? "Adding…" : "Add car"}
      </Button>
    </Stack>
  );
}
