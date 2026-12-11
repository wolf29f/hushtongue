import { statusTranslated, statusUnknown, statusUntranslated } from "../../api/translate.ts";

/** statusStyles gives each status a style besides its color. */
export const statusStyles = {
  [statusTranslated]: "text-success",
  [statusUntranslated]: "text-notice underline decoration-dotted underline-offset-4",
  [statusUnknown]: "text-danger underline decoration-wavy underline-offset-4",
};
