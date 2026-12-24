import Link from "next/link"

export default {
  copy: "Copy",
  codeCopied: "Copied",
  copyFailed: "Copy failed",
  required: "Required",
  learnMore: {
    title: "Want to learn more?",
    description:
      "Check out the React Hook Form documentation and learn all about the API.",
    buttonText: "Checkout API",
  },
  advanceUsage: {
    title: "Advanced",
    description: `Learn how to build complex and accessible forms`,
    buttonText: `Explore Advanced Patterns`,
  },
  needYourSupport: {
    title: "Thank you for your support",
    description: `If you find React Hook Form to be useful in your project, please consider starring and supporting it.`,
    buttonText: `Star us on GitHub`,
  },
  codeExample: "Code Examples",
  menu: "Menu",
  note: "Note",
  select: "Select",
  name: "Name",
  type: "Type",
  default: "Default",
  description: "Description",
  features: "Features",
  delete: "Delete",
  example: "Example",
  edit: "Edit",
  cancelEdit: "Cancel Edit",
  reset: "Reset",
  deleteAll: "Delete All",
  create: "Create",
  update: "Update",
  copied: "Copy code",
  return: "Return",
  blog: "Articles/Blog",
  video: "Videos",
  newsletter: "Newsletter",
  binding: "Community Integrations",
  liveDemo: "Live Demo",
  control: (
    <>
      <Link href="/docs/useform/control">
        <code>control</code>
      </Link>{" "}
      object provided by <code>useForm</code>. It's optional if you are using
      FormProvider.
    </>
  ),
}
