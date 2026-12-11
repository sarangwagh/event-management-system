export type FormFieldType =
  | "short_text"
  | "long_text"
  | "email"
  | "phone"
  | "number"
  | "dropdown"
  | "radio"
  | "checkbox"
  | "date"
  | "file_upload";

export interface FormFieldConfig {
  id?: number;
  field_key: string;
  label: string;
  field_type: FormFieldType;
  is_required: boolean;
  placeholder: string | null;
  options: string[];
  order_index?: number;
}

export const FIELD_TYPE_OPTIONS: { value: FormFieldType; label: string }[] = [
  { value: "short_text", label: "Short Text" },
  { value: "long_text", label: "Long Text" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "number", label: "Number" },
  { value: "dropdown", label: "Dropdown" },
  { value: "radio", label: "Radio Buttons" },
  { value: "checkbox", label: "Checkboxes" },
  { value: "date", label: "Date" },
  { value: "file_upload", label: "File Upload (PDF / Image, max 5 MB)" },
];
