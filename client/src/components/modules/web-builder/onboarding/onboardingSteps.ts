import type { StorefrontColors } from "../shared/StorefrontPreview";

type OnboardingStep = {
  id: "business" | "look" | "content";
  /** Introduces the answer in the first request. */
  requestLabel: string;
  question: string;
  helper: string;
  placeholder: string;
  suggestions: string[];
  isOptional: boolean;
};

export type OnboardingAnswers = Record<OnboardingStep["id"], string>;

export const EMPTY_ANSWERS: OnboardingAnswers = {
  business: "",
  look: "",
  content: "",
};

const LOOK_COLORS: Record<string, StorefrontColors> = {
  "Clean and minimal": {
    background: "#ffffff",
    surface: "#f1f1ef",
    accent: "#1c1c1a",
    text: "#1c1c1a",
  },
  "Warm and natural": {
    background: "#fbf6ee",
    surface: "#efe1cc",
    accent: "#a4552b",
    text: "#432c1e",
  },
  "Fresh and bright": {
    background: "#f7fcf8",
    surface: "#d5efdd",
    accent: "#177a4b",
    text: "#123524",
  },
  "Bold and colourful": {
    background: "#fff8f6",
    surface: "#ffd35c",
    accent: "#d92662",
    text: "#331340",
  },
  "Dark and elegant": {
    background: "#17171a",
    surface: "#29292e",
    accent: "#d3ae6a",
    text: "#f3efe6",
  },
};

const CONTENT_PAGES: Record<string, string> = {
  "About page": "About",
  "Contact page": "Contact",
  "Opening hours": "Hours",
  "Customer reviews": "Reviews",
  FAQ: "FAQ",
};

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "business",
    requestLabel: "What we sell",
    question: "What do you sell?",
    helper: "Pick what fits, then add what makes your business different.",
    placeholder: "Fresh sourdough, cakes and pastries, baked every morning",
    suggestions: [
      "Clothing and accessories",
      "Food and bakery",
      "Home and decor",
      "Electronics",
      "Beauty and care",
    ],
    isOptional: false,
  },
  {
    id: "look",
    requestLabel: "How it should look",
    question: "How should your store look?",
    helper: "Pick a style or describe your own. Colours and fonts help too.",
    placeholder: "Clean and warm, in cream and brown",
    suggestions: Object.keys(LOOK_COLORS),
    isOptional: true,
  },
  {
    id: "content",
    requestLabel: "What it should include",
    question: "What should it include?",
    helper: "Your products are added for you. Pick anything else you need.",
    placeholder: "An about page with our story, and our opening hours",
    suggestions: Object.keys(CONTENT_PAGES),
    isOptional: true,
  },
];

const SEPARATOR = ", ";

const toItems = (answer: string) =>
  answer
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const getSelectedSuggestions = (
  answer: string,
  suggestions: string[],
): string[] => toItems(answer).filter((item) => suggestions.includes(item));

/** Applies a new selection of suggestions and keeps what the user wrote. */
export const applySuggestions = (
  answer: string,
  suggestions: string[],
  selected: string[],
): string => {
  const items = toItems(answer);
  const kept = items.filter(
    (item) => !suggestions.includes(item) || selected.includes(item),
  );
  const added = selected.filter((item) => !items.includes(item));
  return [...kept, ...added].join(SEPARATOR);
};

export const getPreviewColors = (look: string): StorefrontColors | undefined => {
  const style = toItems(look).findLast((item) => item in LOOK_COLORS);
  return style ? LOOK_COLORS[style] : undefined;
};

export const getPreviewPages = (content: string): string[] =>
  toItems(content).flatMap((item) => CONTENT_PAGES[item] ?? []);

export const toFirstRequest = (answers: OnboardingAnswers): string =>
  ONBOARDING_STEPS.filter((step) => answers[step.id].trim())
    .map((step) => `${step.requestLabel}: ${answers[step.id].trim()}`)
    .join("\n");
