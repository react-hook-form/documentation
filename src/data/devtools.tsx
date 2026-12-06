export default {
  title: "DevTools",
  description:
    "Inspect field values, errors, and form state in real time. The DevTool ships with React Hook Form, so there's nothing extra to install.",
  install: "npm install react-hook-form",
  importPath: 'import { DevTool } from "react-hook-form/devtools"',
  minVersion: "7.93.0",
  features: [
    {
      title: "Built in",
      description:
        "Ships with React Hook Form from v7.93.0. Import it from react-hook-form/devtools.",
    },
    {
      title: "Live updates",
      description:
        "Values, errors, and form state update as you type. You don't need to press refresh.",
    },
    {
      title: "Open source",
      description:
        "The DevTool lives in the React Hook Form repo, so you can report issues and send fixes there.",
    },
  ],
  steps: [
    {
      title: "Use React Hook Form v7.93.0 or later",
      description:
        "The DevTool is part of the react-hook-form package. If you installed @hookform/devtools before, you can remove it.",
    },
    {
      title: "Render it next to your form",
      description:
        "Import DevTool from react-hook-form/devtools and pass it the control from useForm. Inside a <FormProvider>, you can leave out the control prop.",
    },
  ],
  props: [
    {
      name: "control",
      type: "Control",
      description:
        "The control object from useForm. Optional inside a <FormProvider>, where the DevTool reads it from context.",
    },
    {
      name: "placement",
      type: '"top-left" | "top-right" | "bottom-left" | "bottom-right"',
      description:
        'The corner where the toggle button starts. The default is "top-right".',
    },
    {
      name: "id",
      type: "string",
      description:
        "Saves the panel state under its own key. Use it when a page has more than one DevTool.",
    },
    {
      name: "styles",
      type: "{ button?: CSSProperties; panel?: CSSProperties }",
      description: "Inline styles for the toggle button and the panel.",
    },
  ],
  demoDescription:
    "Turn on the DevTool, open the panel, and then use the form to see the state change.",
  functionality: [
    "See every registered field with its value, error, and touched or dirty status.",
    "See form state such as isValid, isDirty, isSubmitting, and submitCount.",
    "Filter fields by name, and expand or collapse all fields.",
    "Click Scroll into view to find a field's input on a long form.",
    "Drag the toggle button to move it. The DevTool remembers its position and whether the panel is open.",
  ],
}
