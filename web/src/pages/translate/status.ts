import { statusTranslated, statusUnknown, statusUntranslated } from "../../api/translate.ts";

/** statusStyles gives each status a style besides its color. */
export const statusStyles = {
  [statusTranslated]: "text-green-700",
  [statusUntranslated]: "text-orange-600 underline decoration-dotted underline-offset-4",
  [statusUnknown]: "text-red-700 underline decoration-wavy underline-offset-4",
};
